import { useEffect, useState, useSyncExternalStore } from 'react';
import { CHAPTERS, LOOP_CHAPTERS, LOOP_DURATION, CINE_DURATION, chapterAt, type CineChapter } from '../data/cinematic';
import type { EdgeId, NodeId } from '../types';

/**
 * Cinematic mode driver.
 *
 * The clock, camera transform and node/edge illumination are applied
 * IMPERATIVELY (rAF + direct DOM writes) so a 60fps choreography never
 * re-renders the React tree. React state is published only at chapter
 * boundaries and control changes through a tiny external store.
 */

export type CineMode = 'film' | 'loop';

export interface CineState {
  active: boolean;
  playing: boolean;
  /** ms within the current timeline */
  t: number;
  duration: number;
  mode: CineMode;
  /** index of the active chapter (-1 before first publish) */
  chapter: number;
  /** export hooks active (?cinematic=export): controls hidden, cursor hidden */
  exportMode: boolean;
  /** true once the timeline has run to the end */
  finished: boolean;
}

type Listener = () => void;

const state: CineState = {
  active: false,
  playing: false,
  t: 0,
  duration: CINE_DURATION,
  mode: 'film',
  chapter: -1,
  exportMode: false,
  finished: false,
};

const listeners = new Set<Listener>();
function publish() {
  for (const l of listeners) l();
}
function patch(p: Partial<CineState>) {
  Object.assign(state, p);
  publish();
}

export const cinema = {
  get: () => state,
  subscribe(l: Listener): () => void {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

/* ------------------------------ cue bus ------------------------------ */
/* Edges registers a packet-firing callback; the driver schedules beats.
   In export mode the driver instead reports in-flight cues each frame so a
   static renderer can place packets deterministically (seek-safe). */

export const CUE_FLIGHT_MS = 1150;

interface CueRequest {
  edge: EdgeId;
  label?: string;
}
export interface CueFrame {
  edge: EdgeId;
  label?: string;
  /** 0..1 position along the edge */
  progress: number;
}
let cueEmitter: ((c: CueRequest) => void) | null = null;
let cueRenderer: ((items: CueFrame[]) => void) | null = null;
export function registerCueEmitter(fn: ((c: CueRequest) => void) | null) {
  cueEmitter = fn;
}
export function registerCueRenderer(fn: ((items: CueFrame[]) => void) | null) {
  cueRenderer = fn;
}
function fireCue(edge: EdgeId, label?: string) {
  cueEmitter?.({ edge, label });
}
function emitCueFrames(t: number) {
  if (!state.exportMode || !cueRenderer) return;
  const items: CueFrame[] = [];
  for (const ch of chapters()) {
    for (const cue of ch.cues) {
      if (t >= cue.at && t < Math.min(cue.at + CUE_FLIGHT_MS, ch.end)) {
        items.push({ edge: cue.edge, label: cue.label, progress: (t - cue.at) / CUE_FLIGHT_MS });
      }
    }
  }
  cueRenderer(items);
}

/* ------------------------------ engine refs ------------------------------ */

let stageInner: HTMLElement | null = null;
let stageHost: HTMLElement | null = null;
let savedStage: 'mvp' | 'scale' | 'vision' = 'mvp';
let savedLayout: string = 'columns';

/** Called by ArchitectureCanvas so the driver owns .stage-inner while active. */
export function bindStage(inner: HTMLElement | null, host: HTMLElement | null) {
  stageInner = inner;
  stageHost = host;
  if (state.active && stageInner) applyFrame(state.t, true);
}

/* ------------------------------ timeline ------------------------------ */

let raf = 0;
/** wall-clock anchor: timeline t maps to performance.now() via speed */
let playStartReal = 0;
let playStartT = 0;
/** last rendered t — cues fire in (lastT, t] so catch-up frames stay ordered */
let lastT = 0;
let speed: 0.5 | 1 | 1.5 = 1;
const fired = new Set<number>();
let appliedChapter: CineChapter | null = null;
let litTimers: number[] = [];
/** React publishes at most ~4×/s; the heavy work stays imperative */
let lastCoarse = -1;

function chapters() {
  return state.mode === 'loop' ? LOOP_CHAPTERS : CHAPTERS;
}
function duration() {
  return state.mode === 'loop' ? LOOP_DURATION : CINE_DURATION;
}

const NODE_SELECTOR = '[data-nodeid]';
const GOV_ID = 'governance';

function clearLitTimers() {
  for (const id of litTimers) window.clearTimeout(id);
  litTimers = [];
}

/** Apply a chapter's illumination immediately (used on scrub + chapter change). */
function applyChapterLighting(ch: CineChapter, staggered: boolean) {
  clearLitTimers();
  const host = stageHost;
  if (!host) return;
  const litSet = new Set(ch.lit);
  const all = Array.from(host.querySelectorAll<HTMLElement>(NODE_SELECTOR));
  const ordered = all.filter((el) => el.dataset.nodeid !== GOV_ID);
  ordered.forEach((el, i) => {
    const on = litSet.has(el.dataset.nodeid as NodeId);
    if (!staggered) {
      el.setAttribute('data-cine', on ? 'lit' : 'dim');
    } else if (on) {
      el.setAttribute('data-cine', 'dim');
      const delay = (i / ordered.length) * 2_400;
      litTimers.push(window.setTimeout(() => el.setAttribute('data-cine', 'lit'), delay));
    } else {
      el.setAttribute('data-cine', 'dim');
    }
  });
  /* governance always participates */
  const gov = host.querySelector<HTMLElement>(`[data-nodeid="${GOV_ID}"]`);
  if (gov) gov.setAttribute('data-cine', 'lit');

  host.querySelectorAll<SVGPathElement>('.edge').forEach((p) => {
    const spec = p.dataset.edgeid;
    p.setAttribute('data-cine', spec && ch.edges.includes(spec as EdgeId) ? 'lit' : 'dim');
  });
}

/** Camera framing for a rect in design px → transform on .stage-inner. */
function applyCamera(t: number, instant: boolean) {
  if (!stageInner || !stageHost) return;
  const ch = chapterAt(chapters(), t);
  const fit = parseFloat(stageInner.dataset.fit ?? '1');
  const vw = stageHost.clientWidth;
  const vh = stageHost.clientHeight;
  const gw = parseFloat(stageInner.dataset.gw ?? '1080');
  const gh = parseFloat(stageInner.dataset.gh ?? '780');

  let zoom = 1;
  let tx = 0;
  let ty = 0;
  if (ch.cam && vw > 0 && vh > 0) {
    /* zoom so the rect fills the viewport (min 1.35× for a real move) */
    const zFit = Math.min(vw / (ch.cam.w * fit), vh / (ch.cam.h * fit));
    zoom = Math.max(zFit, 1.35);
    const cx = (ch.cam.x + ch.cam.w / 2 - gw / 2) * fit;
    const cy = (ch.cam.y + ch.cam.h / 2 - gh / 2) * fit;
    tx = -cx * zoom;
    ty = -cy * zoom;
  }
  stageInner.style.transitionDuration = instant ? '0ms' : '1150ms';
  stageInner.style.transform = `translate(${tx}px, ${ty}px) scale(${fit * zoom})`;
}

function applyFrame(t: number, instant: boolean) {
  applyCamera(t, instant);
  const ch = chapterAt(chapters(), t);
  if (appliedChapter !== ch) {
    appliedChapter = ch;
    applyChapterLighting(ch, ch.stagger != null && t <= ch.start + 120);
    if (state.active) {
      patch({ chapter: chapters().indexOf(ch) });
    }
  }
  /* export mode draws packets deterministically from the timeline */
  emitCueFrames(t);
}

function tick(now: number) {
  if (!state.active || !state.playing) return;
  /* derive t from the wall clock — correct even when rAF is throttled */
  const t = playStartT + (now - playStartReal) * speed;

  /* fire every cue in (lastT, t] deterministically — live playback only;
     export mode derives packet positions from the clock instead */
  const chs = chapters();
  for (const ch of chs) {
    for (const cue of ch.cues) {
      if (state.exportMode) break;
      if (!fired.has(cue.at) && cue.at > lastT && cue.at <= t && cue.at < ch.end) {
        fired.add(cue.at);
        fireCue(cue.edge, cue.label);
      }
    }
  }
  lastT = t;

  if (t >= duration()) {
    patch({ t: duration(), playing: false, finished: true });
    if (state.exportMode) {
      window.__GEOS_CINEMATIC.done = true;
    }
    applyFrame(duration(), false);
    return;
  }
  const coarse = Math.floor(t / 250);
  if (coarse !== lastCoarse) {
    lastCoarse = coarse;
    patch({ t });
  }
  applyFrame(t, false);
  raf = requestAnimationFrame(tick);
}

function resetTimeline() {
  fired.clear();
  appliedChapter = null;
  lastT = 0;
  lastCoarse = -1;
  patch({ t: 0, finished: false, chapter: 0 });
  applyFrame(0, false);
}

function startPlayback(fromT: number) {
  cancelAnimationFrame(raf);
  playStartT = fromT;
  playStartReal = performance.now();
  lastT = fromT;
  raf = requestAnimationFrame(tick);
}

/* ------------------------------ public api ------------------------------ */

export function openCinema(mode: CineMode = 'film', opts?: { exportMode?: boolean }) {
  if (state.active) return;
  const host = document.querySelector<HTMLElement>('.stage');
  const inner = document.querySelector<HTMLElement>('.stage-inner');
  bindStage(inner, host);

  /* the film always plays on the canonical composition */
  const engine = (window as unknown as { __GEOS_ENGINE?: { setLayout: (l: 'columns') => void; setStage: (s: 'vision') => void } }).__GEOS_ENGINE;
  if (engine) {
    savedLayout = document.documentElement.dataset.layout ?? 'columns';
    savedStage = (document.querySelector('.app')?.getAttribute('data-stage') as 'mvp' | 'scale' | 'vision') ?? 'mvp';
    engine.setLayout('columns');
    engine.setStage('vision');
  }
  document.documentElement.dataset.cinema = mode;
  if (opts?.exportMode) {
    document.documentElement.dataset.cineExport = '1';
  }

  state.mode = mode;
  state.exportMode = opts?.exportMode ?? false;
  state.duration = duration();
  resetTimeline();
  patch({ active: true, playing: true });
  if (state.exportMode) {
    window.__GEOS_CINEMATIC.ready = true;
  }
  speed = 1;
  startPlayback(0);
}

export function closeCinema() {
  if (!state.active) return;
  cancelAnimationFrame(raf);
  clearLitTimers();
  if (stageInner) {
    stageInner.style.transform = '';
    stageInner.style.transitionDuration = '';
  }
  const host = stageHost;
  if (host) {
    host.querySelectorAll<HTMLElement>(NODE_SELECTOR).forEach((el) => el.removeAttribute('data-cine'));
    host.querySelectorAll<SVGPathElement>('.edge').forEach((el) => el.removeAttribute('data-cine'));
  }
  cueRenderer?.([]);
  const engine = (window as unknown as { __GEOS_ENGINE?: { setLayout: (l: string) => void; setStage: (s: string) => void } }).__GEOS_ENGINE;
  if (engine) {
    engine.setLayout(savedLayout);
    engine.setStage(savedStage);
  }
  delete document.documentElement.dataset.cinema;
  delete document.documentElement.dataset.cineExport;
  window.__GEOS_CINEMATIC.done = false;
  window.__GEOS_CINEMATIC.ready = false;
  patch({ active: false, playing: false, t: 0, chapter: -1, finished: false, exportMode: false });
  appliedChapter = null;
  fired.clear();
}

export function playCinema() {
  if (state.playing) return;
  if (state.finished) resetTimeline();
  patch({ playing: true });
  startPlayback(state.t);
}

export function pauseCinema() {
  if (!state.playing) return;
  cancelAnimationFrame(raf);
  patch({ playing: false });
}

export function toggleCinema() {
  if (state.playing) pauseCinema();
  else playCinema();
}

export function restartCinema() {
  resetTimeline();
  patch({ playing: true });
  startPlayback(0);
}

export function seekCinema(t: number) {
  const clamped = Math.min(Math.max(t, 0), duration());
  fired.clear();
  appliedChapter = null;
  lastT = clamped;
  lastCoarse = Math.floor(clamped / 250);
  patch({ t: clamped, finished: false });
  if (state.playing) startPlayback(clamped);
  applyFrame(clamped, true);
}

export function setSpeed(s: 0.5 | 1 | 1.5) {
  /* rebase the wall-clock anchor so speed changes never jump the timeline */
  playStartT = state.t;
  playStartReal = performance.now();
  speed = s;
}

export function getSpeed() {
  return speed;
}

/** Convenience for chapter pills: seek to the chapter start + ε. */
export function seekChapter(i: number) {
  const chs = chapters();
  if (i < 0 || i >= chs.length) return;
  seekCinema(chs[i].start + 1);
}

/* ------------------------------ react hook ------------------------------ */

export function useCinema(): CineState {
  const [, force] = useState(0);
  useEffect(() => cinema.subscribe(() => force((n) => n + 1)), []);
  return state;
}

/** Lightweight read for canvas-level side effects (ambient off, etc.). */
export function useCinemaActive(): boolean {
  return useSyncExternalStore(cinema.subscribe, () => state.active, () => false);
}

/* ------------------------------ export hooks ------------------------------ */

declare global {
  interface Window {
    __GEOS_CINEMATIC: {
      ready: boolean;
      done: boolean;
      /** deterministic seek for the media exporter */
      seek?: (ms: number) => void;
      /** restart playback (used by the exporter after a frozen seek) */
      play?: () => void;
    };
    __GEOS_ENGINE?: unknown;
  }
}
if (typeof window !== 'undefined') {
  window.__GEOS_CINEMATIC = {
    ready: false,
    done: false,
    seek: (ms: number) => {
      pauseCinema();
      seekCinema(ms);
    },
    play: () => {
      restartCinema();
    },
  };
}

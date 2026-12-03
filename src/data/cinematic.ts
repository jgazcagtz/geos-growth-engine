import type { EdgeId, NodeId } from '../types';

/**
 * Cinematic timeline — a deterministic, 50-second walkthrough of the
 * architecture. Every beat is an absolute millisecond offset from t=0, so
 * playback, scrubbing and exports are reproducible frame for frame.
 *
 * Camera rects are expressed in COLUMNS-layout design px (1080×780) — the
 * cinematic mode always plays on that layout for a canonical composition.
 */

export interface CineCue {
  /** absolute ms when the packet fires */
  at: number;
  edge: EdgeId;
  label?: string;
}

export interface CineChapter {
  id: string;
  /** tiny uppercase kicker, i18n key */
  kickerKey: string;
  /** caption sentence, i18n key */
  captionKey: string;
  start: number;
  end: number;
  /** nodes illuminated during this chapter (all others recede) */
  lit: NodeId[];
  /** edges highlighted during this chapter */
  edges: EdgeId[];
  /** camera framing rect in design px — null = show everything */
  cam: { x: number; y: number; w: number; h: number } | null;
  cues: CineCue[];
  /** progressive illumination: stagger node lighting over this window (ms) */
  stagger?: number;
}

const FULL: NodeId[] = [
  'signals-1p', 'signals-ext', 'account-graph', 'orchestrator', 'lifecycle',
  'channels', 'human', 'outcomes', 'experiments', 'governance',
];

export const CINE_DURATION = 50_000;

export const CHAPTERS: CineChapter[] = [
  {
    id: 'intro',
    kickerKey: 'cine.k.intro',
    captionKey: 'cine.c.intro',
    start: 0,
    end: 5_000,
    lit: FULL,
    edges: ['e-signals-1p', 'e-graph-orch', 'e-orch-lanes', 'e-channels-human', 'e-human-outcomes', 'e-experiments-orch'],
    cam: null,
    stagger: 3_600,
    cues: [
      { at: 1_600, edge: 'e-signals-1p', label: 'signal.stream' },
      { at: 2_400, edge: 'e-graph-orch', label: 'account.intel' },
      { at: 3_200, edge: 'e-orch-lanes', label: 'next.best.action' },
      { at: 4_100, edge: 'e-channels-human', label: 'approval' },
    ],
  },
  {
    id: 'signals',
    kickerKey: 'cine.k.signals',
    captionKey: 'cine.c.signals',
    start: 5_000,
    end: 13_000,
    lit: ['signals-1p', 'signals-ext', 'account-graph'],
    edges: ['e-signals-1p', 'e-signals-ext', 'e-graph-orch'],
    cam: { x: -30, y: -10, w: 560, h: 690 },
    cues: [
      { at: 5_800, edge: 'e-signals-1p', label: 'web.pricing ×3 · 48h' },
      { at: 7_400, edge: 'e-signals-ext', label: 'apollo.intent · high' },
      { at: 9_400, edge: 'e-graph-orch', label: 'account.updated' },
      { at: 11_200, edge: 'e-signals-1p', label: 'apollo.visitors · mx.co' },
    ],
  },
  {
    id: 'graph',
    kickerKey: 'cine.k.graph',
    captionKey: 'cine.c.graph',
    start: 13_000,
    end: 20_000,
    lit: ['signals-ext', 'account-graph', 'orchestrator'],
    edges: ['e-signals-ext', 'e-graph-orch'],
    cam: { x: 180, y: 90, w: 560, h: 560 },
    cues: [
      { at: 13_900, edge: 'e-signals-ext', label: 'apollo.enrich · batch' },
      { at: 15_800, edge: 'e-graph-orch', label: 'icp 92 · a-list' },
      { at: 18_200, edge: 'e-graph-orch', label: 'identity.resolved' },
    ],
  },
  {
    id: 'ai',
    kickerKey: 'cine.k.ai',
    captionKey: 'cine.c.ai',
    start: 20_000,
    end: 28_000,
    lit: ['account-graph', 'orchestrator', 'channels', 'human'],
    edges: ['e-graph-orch', 'e-orch-lanes', 'e-channels-human'],
    cam: { x: 380, y: 40, w: 700, h: 620 },
    cues: [
      { at: 21_000, edge: 'e-graph-orch', label: 'why.now' },
      { at: 23_200, edge: 'e-orch-lanes', label: 'next.best.action' },
      { at: 25_600, edge: 'e-channels-human', label: 'human.gate' },
    ],
  },
  {
    id: 'execution',
    kickerKey: 'cine.k.execution',
    captionKey: 'cine.c.execution',
    start: 28_000,
    end: 38_000,
    lit: ['orchestrator', 'lifecycle', 'channels', 'human', 'outcomes'],
    edges: ['e-orch-lanes', 'e-lanes-channels', 'e-channels-human', 'e-human-outcomes', 'e-channels-outcomes'],
    cam: { x: 470, y: 0, w: 640, h: 700 },
    cues: [
      { at: 28_900, edge: 'e-orch-lanes', label: 'playbook.select' },
      { at: 30_600, edge: 'e-lanes-channels', label: 'apollo.sequence' },
      { at: 33_000, edge: 'e-channels-human', label: 'gate.open' },
      { at: 35_200, edge: 'e-human-outcomes', label: 'approved.send' },
      { at: 36_800, edge: 'e-channels-outcomes', label: 'auto · low-risk' },
    ],
  },
  {
    id: 'outcomes',
    kickerKey: 'cine.k.outcomes',
    captionKey: 'cine.c.outcomes',
    start: 38_000,
    end: 45_000,
    lit: ['human', 'outcomes', 'experiments', 'orchestrator'],
    edges: ['e-human-outcomes', 'e-channels-outcomes', 'e-outcomes-experiments', 'e-experiments-orch'],
    cam: { x: 300, y: 330, w: 780, h: 450 },
    cues: [
      { at: 38_800, edge: 'e-human-outcomes', label: 'meeting.booked' },
      { at: 40_400, edge: 'e-outcomes-experiments', label: 'results.measured' },
      { at: 42_400, edge: 'e-experiments-orch', label: 'learning.shipped' },
    ],
  },
  {
    id: 'finale',
    kickerKey: 'cine.k.finale',
    captionKey: 'cine.c.finale',
    start: 45_000,
    end: CINE_DURATION,
    lit: FULL,
    edges: ['e-signals-1p', 'e-signals-ext', 'e-graph-orch', 'e-orch-lanes', 'e-experiments-orch'],
    cam: null,
    cues: [
      { at: 46_000, edge: 'e-graph-orch', label: 'loop.closed' },
      { at: 47_600, edge: 'e-experiments-orch', label: 'learning → decisioning' },
    ],
  },
];

/**
 * Loop variant for the shareable GIF — a 14-second cut that begins and ends
 * on the same frame (everything lit, camera at rest) so the cut is seamless.
 * Leading and trailing 700ms holds absorb any capture-offset drift.
 */
export const LOOP_DURATION = 14_700;

export const LOOP_CHAPTERS: CineChapter[] = [
  {
    id: 'l-hold0',
    kickerKey: 'cine.k.intro',
    captionKey: 'cine.c.intro',
    start: 0,
    end: 700,
    lit: FULL,
    edges: [],
    cam: null,
    cues: [],
  },
  {
    id: 'l-signals',
    kickerKey: 'cine.k.signals',
    captionKey: 'cine.c.signals',
    start: 700,
    end: 3_700,
    lit: ['signals-1p', 'signals-ext', 'account-graph'],
    edges: ['e-signals-1p', 'e-signals-ext'],
    cam: { x: -30, y: -10, w: 560, h: 690 },
    cues: [{ at: 1_400, edge: 'e-signals-1p', label: 'web.pricing ×3' }],
  },
  {
    id: 'l-graph',
    kickerKey: 'cine.k.graph',
    captionKey: 'cine.c.graph',
    start: 3_700,
    end: 6_700,
    lit: ['signals-ext', 'account-graph', 'orchestrator'],
    edges: ['e-signals-ext', 'e-graph-orch'],
    cam: { x: 180, y: 90, w: 560, h: 560 },
    cues: [{ at: 4_400, edge: 'e-signals-ext', label: 'apollo.enrich' }],
  },
  {
    id: 'l-ai',
    kickerKey: 'cine.k.ai',
    captionKey: 'cine.c.ai',
    start: 6_700,
    end: 9_300,
    lit: ['orchestrator', 'channels', 'human'],
    edges: ['e-orch-lanes', 'e-channels-human'],
    cam: { x: 380, y: 40, w: 700, h: 620 },
    cues: [{ at: 7_300, edge: 'e-orch-lanes', label: 'next.best.action' }],
  },
  {
    id: 'l-outcomes',
    kickerKey: 'cine.k.outcomes',
    captionKey: 'cine.c.outcomes',
    start: 9_300,
    end: 11_300,
    lit: ['outcomes', 'experiments', 'orchestrator'],
    edges: ['e-outcomes-experiments', 'e-experiments-orch'],
    cam: { x: 300, y: 330, w: 780, h: 450 },
    cues: [{ at: 10_100, edge: 'e-experiments-orch', label: 'learning.shipped' }],
  },
  {
    id: 'l-final',
    kickerKey: 'cine.k.finale',
    captionKey: 'cine.c.intro',
    start: 11_300,
    end: LOOP_DURATION,
    lit: FULL,
    edges: [],
    cam: null,
    cues: [],
  },
];

export function chapterAt(chapters: CineChapter[], t: number): CineChapter {
  for (let i = chapters.length - 1; i >= 0; i--) {
    if (t >= chapters[i].start) return chapters[i];
  }
  return chapters[0];
}

/** Eased progress 0→1 across a chapter (smoothstep). */
export function chapterProgress(ch: CineChapter, t: number): number {
  const raw = Math.min(Math.max((t - ch.start) / (ch.end - ch.start), 0), 1);
  return raw * raw * (3 - 2 * raw);
}

import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, X, Maximize2, Minimize2 } from 'lucide-react';
import {
  cinema, closeCinema, pauseCinema, toggleCinema, restartCinema,
  seekCinema, seekChapter, setSpeed, getSpeed, useCinema,
} from '../../state/cinema';
import { CHAPTERS, LOOP_CHAPTERS, LOOP_DURATION } from '../../data/cinematic';
import { ApolloBadge } from '../brand/ApolloBadge';
import { useEngine } from '../../state/EngineContext';

const SPEEDS: (0.5 | 1 | 1.5)[] = [0.5, 1, 1.5];

function fmt(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Fullscreen storytelling overlay: captions, chapter progress and playback
 * controls. The heavy choreography lives in the cinema driver; this layer
 * re-renders only on control/chapter changes.
 */
export function CinematicOverlay() {
  const cine = useCinema();
  const { t, lang } = useEngine();
  const chapters = cine.mode === 'loop' ? LOOP_CHAPTERS : CHAPTERS;
  const duration = cine.mode === 'loop' ? LOOP_DURATION : 50_000;
  const ch = chapters[Math.max(cine.chapter, 0)];

  /* controls fade away after ~2.6s of no pointer/keyboard activity while
     playing — the canvas stays unobstructed, any movement brings them back */
  const [controlsVisible, setControlsVisible] = useState(true);
  const idleTimer = useRef<number | null>(null);
  useEffect(() => {
    if (!cine.active) return;
    const wake = () => {
      setControlsVisible(true);
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => setControlsVisible(false), 2600);
    };
    wake();
    const events: (keyof DocumentEventMap)[] = ['mousemove', 'pointerdown', 'touchstart', 'keydown'];
    events.forEach((e) => document.addEventListener(e, wake));
    return () => {
      events.forEach((e) => document.removeEventListener(e, wake));
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
    };
  }, [cine.active]);

  const hideControls = cine.playing && !controlsVisible;

  useEffect(() => {
    if (!cine.active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCinema();
      if (e.key === ' ') {
        e.preventDefault();
        toggleCinema();
      }
      if (e.key === 'ArrowRight') seekCinema(cinema.get().t + 2_500);
      if (e.key === 'ArrowLeft') seekCinema(cinema.get().t - 2_500);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [cine.active]);

  if (!cine.active || !ch) return null;

  const progress = Math.min(cine.t / duration, 1);

  return (
    <div className="cine-ui" aria-label={t('cine.label')}>
      {/* top bar — identity + platform + exit */}
      <div className="cine-top">
        <span className="cine-brand">
          <span className="cine-brand-mark" aria-hidden>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
              <path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M20.9 2.6v4.2h-4.2" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          {t('brand.headlineShort')}
          <span className="cine-brand-sep" aria-hidden />
          <ApolloBadge variant="chip" />
        </span>
        <div className="cine-top-actions">
          <button
            type="button"
            className="cine-icon-btn"
            onClick={() => {
              const el = document.documentElement;
              if (document.fullscreenElement) void document.exitFullscreen();
              else void el.requestFullscreen?.().catch(() => undefined);
            }}
            aria-label={document.fullscreenElement ? t('cine.exitFs') : t('cine.fs')}
            title={document.fullscreenElement ? t('cine.exitFs') : t('cine.fs')}
          >
            {document.fullscreenElement ? <Minimize2 size={14} aria-hidden /> : <Maximize2 size={14} aria-hidden />}
          </button>
          <button type="button" className="cine-icon-btn" onClick={closeCinema} aria-label={t('cine.exit')} title={`${t('cine.exit')} (Esc)`}>
            <X size={15} aria-hidden />
          </button>
        </div>
      </div>

      {/* caption stage — bottom center (announced politely for screen readers) */}
      <div className="cine-caption-zone">
        <div className="cine-caption" role="status" aria-live="polite" key={ch.id + String(lang)}>
          <span className="cine-kicker">{t(ch.kickerKey)}</span>
          <span className="cine-line">{t(ch.captionKey)}</span>
        </div>

        {/* controls */}
        <div className={`cine-controls${hideControls ? ' cine-controls--hidden' : ''}`}>
          <div className="cine-progress" role="slider" aria-label={t('cine.progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}
            tabIndex={0}
            onClick={(e) => {
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              seekCinema(((e.clientX - r.left) / r.width) * duration);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') seekCinema(cinema.get().t + 2_500);
              if (e.key === 'ArrowLeft') seekCinema(cinema.get().t - 2_500);
            }}
          >
            <div className="cine-progress-track">
              <div className="cine-progress-fill" style={{ width: `${progress * 100}%` }} />
            </div>
            <div className="cine-progress-chapters">
              {chapters.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  className={`cine-chapter-dot${i === cine.chapter ? ' cine-chapter-dot--on' : ''}`}
                  style={{ left: `${(c.start / duration) * 100}%` }}
                  title={t(c.kickerKey)}
                  aria-label={`${t(c.kickerKey)} — ${fmt(c.start)}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    seekChapter(i);
                  }}
                />
              ))}
            </div>
          </div>

          <div className="cine-btn-row">
            <span className="cine-time mono">
              {fmt(cine.t)} <em>/ {fmt(duration)}</em>
            </span>
            <button type="button" className="cine-play" onClick={toggleCinema} aria-label={cine.playing ? t('cine.pause') : t('cine.play')}>
              {cine.playing ? <Pause size={13} aria-hidden /> : <Play size={13} aria-hidden />}
              <span>{cine.playing ? t('cine.pause') : cine.finished ? t('cine.replay') : t('cine.play')}</span>
            </button>
            <button type="button" className="cine-icon-btn" onClick={restartCinema} aria-label={t('cine.restart')} title={t('cine.restart')}>
              <RotateCcw size={13} aria-hidden />
            </button>
            <div className="cine-speed" role="group" aria-label={t('cine.speed')}>
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`cine-speed-btn${getSpeed() === s ? ' cine-speed-btn--on' : ''}`}
                  onClick={() => setSpeed(s)}
                >
                  {s}×
                </button>
              ))}
            </div>
            <span className="cine-chapters-label">
              {chapters.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  className={`cine-chip${i === cine.chapter ? ' cine-chip--on' : ''}`}
                  onClick={() => seekChapter(i)}
                >
                  {t(c.kickerKey).split('·').pop()?.trim() ?? ''}
                </button>
              ))}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Routes the export-mode key (used by the recorder). */
export function cinemaExportReady() {
  return cinema.get().exportMode;
}

export function startCinemaExport(mode: 'film' | 'loop') {
  pauseCinema();
  restartCinema();
  void mode;
}

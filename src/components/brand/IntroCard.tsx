import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { openCinema } from '../../state/cinema';
import { useEngine } from '../../state/EngineContext';
import { ApolloBadge } from './ApolloBadge';

const STORAGE_KEY = 'cge-intro-v2';

/**
 * Editorial cover — the public-facing entry moment. States the headline in
 * the author's voice, positions Apollo as the sales-intelligence layer,
 * and labels the whole thing as an independent conceptual demonstration.
 */
export function IntroCard() {
  const { t, lang, setLang } = useEngine();
  const [open, setOpen] = useState(() => {
    if (new URLSearchParams(window.location.search).has('cinematic')) return false;
    try {
      return window.localStorage.getItem(STORAGE_KEY) !== 'seen';
    } catch {
      return true;
    }
  });
  const [leaving, setLeaving] = useState(false);

  const dismiss = (remember = true) => {
    setLeaving(true);
    window.setTimeout(() => {
      setOpen(false);
      if (remember) {
        try {
          window.localStorage.setItem(STORAGE_KEY, 'seen');
        } catch {
          /* private mode */
        }
      }
    }, 380);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') dismiss();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div className={`intro-card${leaving ? ' intro-card--leaving' : ''}`} role="dialog" aria-modal="true" aria-label={t('intro.aria')}>
      <div className="intro-grid" aria-hidden>
        {Array.from({ length: 14 }).map((_, i) => (
          <span key={i} className="intro-grid-line" style={{ '--i': i } as React.CSSProperties} />
        ))}
      </div>

      <div className="intro-content">
        <div className="intro-topbar">
          <span className="intro-project">
            <span className="intro-mark" aria-hidden>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M20.9 2.6v4.2h-4.2" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M6.6 15.4l3.1-3.4 2.3 2.1 4-4.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            {t('intro.project')}
          </span>
          <div className="intro-langs" role="group" aria-label="Language">
            <button type="button" className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
            <button type="button" className={lang === 'es' ? 'on' : ''} onClick={() => setLang('es')}>ES</button>
          </div>
        </div>

        <p className="intro-kicker">{t('intro.kicker')}</p>
        <h1 className="intro-headline">
          {t('intro.headline1')} <em>{t('intro.headlineEm')}</em>{' '}
          {t('intro.headline2')} <em>{t('intro.headlineEm2')}</em>
        </h1>
        <p className="intro-sub">{t('intro.sub')}</p>

        <div className="intro-platform">
          <ApolloBadge variant="chip" />
          <span className="intro-platform-note">{t('intro.platformNote')}</span>
        </div>

        <div className="intro-actions">
          <button type="button" className="btn btn-primary intro-enter" onClick={() => dismiss()}>
            {t('intro.enter')}
          </button>
          <button
            type="button"
            className="btn intro-film"
            onClick={() => {
              dismiss();
              window.setTimeout(() => openCinema('film'), 300);
            }}
          >
            <Play size={13} aria-hidden />
            {t('intro.film')}
          </button>
        </div>

        <p className="intro-disclaimer">{t('intro.disclaimer')}</p>
      </div>
    </div>
  );
}

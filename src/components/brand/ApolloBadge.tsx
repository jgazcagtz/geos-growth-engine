import { useEffect, useState } from 'react';
import { APOLLO, apolloLogoUrl } from '../../config/apollo';
import { useEngine } from '../../state/EngineContext';

/**
 * The Apollo integration mark. Renders the official logo when the
 * configurable asset exists (public/brand/apollo-logo.svg), otherwise a
 * clean text label with a spark glyph. Indicates the powering platform —
 * never endorsement, never Apollo's palette.
 */
export function ApolloBadge({ variant = 'chip' }: { variant?: 'chip' | 'tag' | 'mini' }) {
  const { t, theme } = useEngine();
  const [logo, setLogo] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void apolloLogoUrl(theme).then((url) => {
      if (alive) setLogo(url);
    });
    return () => {
      alive = false;
    };
  }, [theme]);

  if (variant === 'mini') {
    return (
      <span className="apollo-mini" data-tip={t('apollo.tip')}>
        {logo ? (
          <img src={logo} alt={APOLLO.name} height={11} />
        ) : (
          <svg width="9" height="9" viewBox="0 0 12 12" fill="none" aria-hidden>
            <path d="M6.6 1 10 6.4H7.4L8 11 2 5.6h2.8L4.2 1h2.4Z" fill="currentColor" />
          </svg>
        )}
        <span className="visually-hidden">{t('apollo.tip')}</span>
      </span>
    );
  }

  return (
    <span className={`apollo-badge apollo-badge--${variant}`} data-tip={t('apollo.tip')}>
      {logo ? (
        <>
          <img src={logo} alt="" height={13} />
          <span>{APOLLO.name}</span>
        </>
      ) : (
        <>
          <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden>
            <path d="M6.6 1 10 6.4H7.4L8 11 2 5.6h2.8L4.2 1h2.4Z" fill="currentColor" />
          </svg>
          <span>{variant === 'tag' ? APOLLO.short : APOLLO.name}</span>
        </>
      )}
    </span>
  );
}

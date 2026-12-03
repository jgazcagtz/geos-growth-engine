/**
 * Apollo.io brand configuration — the ONLY place logo assets are declared.
 *
 * Two variants ship side by side (both the official mark, recolored for
 * contrast on each theme):
 *   public/brand/apollo-logo.svg        white fill   → dark backgrounds
 *   public/brand/apollo-logo-dark.svg   #1F1F1E fill → light backgrounds
 *
 * Without the files, a clean text label with a spark glyph renders instead.
 * Usage is referential — indicates the powering platform, never endorsement.
 */

export const APOLLO = {
  /** Display name used in text labels. */
  name: 'Apollo.io',
  /** Short form for tight chips. */
  short: 'Apollo',
  /** Logo asset per theme — empty string means "use the text label". */
  logoSrc: '/brand/apollo-logo.svg',
  logoSrcDark: '/brand/apollo-logo-dark.svg',
  /** Public docs, cited on the About card. */
  docsUrl: 'https://docs.apollo.io/',
  knowledgeUrl: 'https://knowledge.apollo.io/',
} as const;

const probeCache = new Map<string, Promise<string | null>>();

/** Resolve the logo for a theme ('dark' | 'light'); null → use text label. */
export function apolloLogoUrl(theme: 'dark' | 'light' = 'dark'): Promise<string | null> {
  const src = theme === 'light' ? APOLLO.logoSrcDark : APOLLO.logoSrc;
  const hit = probeCache.get(src);
  if (hit) return hit;
  const probe = new Promise<string | null>((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0 ? src : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  probeCache.set(src, probe);
  return probe;
}

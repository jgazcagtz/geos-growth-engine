/**
 * Apollo.io brand configuration — the ONLY place logo assets are declared.
 *
 * The experience ships with a clean text label. To render the official
 * Apollo logo at integration points, drop an SVG/PNG at
 * `public/brand/apollo-logo.svg` (dark-background variant, ~24px tall)
 * — the runtime picks it up and every label upgrades automatically.
 * Keep the file under 8KB and follow Apollo's brand guidelines: the mark
 * indicates integration, never endorsement, and this palette stays ours.
 */

export const APOLLO = {
  /** Display name used in text labels. */
  name: 'Apollo.io',
  /** Short form for tight chips. */
  short: 'Apollo',
  /** Optional logo asset — empty string means "use the text label". */
  logoSrc: '/brand/apollo-logo.svg',
  /** Public docs, cited on the About card. */
  docsUrl: 'https://docs.apollo.io/',
  knowledgeUrl: 'https://knowledge.apollo.io/',
} as const;

/**
 * Runtime check for the optional logo asset. The promise resolves to the
 * URL when the file exists, or null when the text label should be used.
 * Result is memoized — one probe per session.
 */
let logoProbe: Promise<string | null> | null = null;

export function apolloLogoUrl(): Promise<string | null> {
  if (!logoProbe) {
    logoProbe = new Promise((resolve) => {
      if (!APOLLO.logoSrc) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img.naturalWidth > 0 ? APOLLO.logoSrc : null);
      img.onerror = () => resolve(null);
      img.src = APOLLO.logoSrc;
    });
  }
  return logoProbe;
}

# Media export — cinematic walkthrough

Deterministic, reproducible recording of the 50-second GTM Engine walkthrough
plus the 14-second seamless loop, driven by Playwright and composed with ffmpeg.

## Deliverables

| File | Format | Use |
| --- | --- | --- |
| `exports/gtm-engine-1080x1350.mp4` | 1080×1350 · 4:5 | LinkedIn feed |
| `exports/gtm-engine-1920x1080.mp4` | 1920×1080 · 16:9 | presentations |
| `exports/gtm-engine-loop.gif` | 720w · 14fps · 14s · HQ sierra | seamless loop (`-sm.gif` = 640w light variant) |
| `exports/preview-1080x1350@2x.png` | 2160×2700 | high-res static preview |
| `public/og-cover.png` | 1200×630 | Open Graph / LinkedIn card |

Clean output guaranteed: the app's `?cinematic=export` mode hides browser
chrome, controls and cursor, disables entrance animations, and gates the
recording on `window.__GEOS_CINEMATIC { ready, done }` fenceposts.

## Regenerate

From the repository root:

```bash
npm install          # once
npm run build        # production bundle (dist/)
cd export
npm install          # once — playwright-core + ffmpeg-static
npm run export       # serves dist/, records, composes → exports/
```

Requirements: Node 18+, one local Chromium-family browser (Chrome or Edge —
no browser download needed), internet access on first `npm install` for the
ffmpeg binary.

## How it works

1. `vite preview` serves the production build on port 4173.
2. Playwright (system Chrome/Edge, headless) opens `/?cinematic=export` in
   1080×1350 and 1920×1080 contexts with `recordVideo`.
3. The app autoplays the deterministic timeline (wall-clock derived, so
   capture cadence doesn't distort it) until `__GEOS_CINEMATIC.done`.
4. ffmpeg transcodes WebM → H.264 MP4 (yuv420p, faststart) and cuts exactly
   one 14s loop for the GIF (palettegen/paletteuse, infinite loop).
5. Stills seek deterministically to the finale reveal (t=46s) via
   `__GEOS_CINEMATIC.seek(46000)` and screenshot at 2× DPR.

The workflow is independent of the dev server and of any manual interaction —
same inputs, same frames, every run.

/**
 * GTM Engine — cinematic media export.
 *
 * Records the deterministic 50-second walkthrough (and the 14-second loop)
 * straight from the production build, then composes deliverables with ffmpeg:
 *
 *   exports/gtm-engine-1080x1350.mp4   4:5   LinkedIn feed
 *   exports/gtm-engine-1920x1080.mp4   16:9  presentation
 *   exports/gtm-engine-loop.gif        seamless 14s loop
 *   exports/preview-1080x1350.png      high-res static preview (2× DPR)
 *   public/og-cover.png                Open Graph thumbnail 1200×630
 *
 * Usage (from the repo root):
 *   npm run build                 # production bundle first
 *   cd export && npm install
 *   npm run export                # serves dist/, records, composes
 *
 * The recorder drives the app through ?cinematic=export — the app-side
 * export mode hides chrome and animations and exposes
 * window.__GEOS_CINEMATIC {ready, done} as recording fenceposts.
 */

import { spawn } from 'node:child_process';
import { mkdir, copyFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'exports');
const TMP = path.join(OUT, 'tmp');
const PUBLIC = path.join(ROOT, 'public');

const PORT = 4173;
const BASE = `http://127.0.0.1:${PORT}`;

const FILM_MS = 52_000; // 50s film + tail
const LOOP_MS = 17_500; // 14.7s loop (with end hold) + tail

const ffmpegPath = require('ffmpeg-static');
const { chromium } = require('playwright-core');

const log = (...m) => console.log('[export]', ...m);

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------ static server ------------------------------ */

function serveDist() {
  return new Promise((resolve, reject) => {
    // run vite's JS entry directly — no .cmd shim, no shell on win32
    const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
    const child = spawn(process.execPath, [viteBin, 'preview', '--port', String(PORT), '--host', '127.0.0.1', '--strictPort'], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let ready = false;
    const onData = (d) => {
      if (!ready && String(d).includes(String(PORT))) {
        ready = true;
        resolve(child);
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', reject);
    // resolve anyway after a grace period; the fetch probe below is the real gate
    setTimeout(() => (ready ? null : resolve(child)), 4000);
  });
}

async function waitUntilUp() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(BASE);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`preview server never came up at ${BASE}`);
}

/* ------------------------------ browser ------------------------------ */

async function launchBrowser() {
  for (const channel of ['chrome', 'msedge', 'chrome-canary']) {
    try {
      const browser = await chromium.launch({ channel, headless: true });
      log(`browser: ${channel}`);
      return browser;
    } catch {
      /* channel missing — try the next */
    }
  }
  // last resort: bundled chromium (requires `npx playwright install chromium`)
  return chromium.launch({ headless: true });
}

const INIT_STATE = `
  window.localStorage.setItem('cge-lang', 'en');
  window.localStorage.setItem('cge-intro-v2', 'seen');
  window.localStorage.setItem('cge-motion', '1');
  window.localStorage.setItem('cge-theme', 'dark');
  window.localStorage.setItem('cge-layout', 'columns');
`;

async function recordFilm(browser, { url, viewport, file, waitMs, dpr = 1, loopSequence = false }) {
  const ctxStart = Date.now();
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: dpr,
    recordVideo: { dir: TMP, size: viewport },
  });
  await context.addInitScript(INIT_STATE);
  const page = await context.newPage();
  const video = page.video();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__GEOS_CINEMATIC?.ready === true, null, { timeout: 15_000 });

  let trimSec = 0;
  if (loopSequence) {
    /* freeze the loop at t=0 for ~1.6s inside the capture, then restart.
       The GIF cut lands inside the frozen span, so the seam is guaranteed. */
    const readyElapsed = (Date.now() - ctxStart) / 1000;
    await page.evaluate(() => window.__GEOS_CINEMATIC.seek?.(0));
    await page.waitForTimeout(1600);
    await page.evaluate(() => window.__GEOS_CINEMATIC.play?.());
    trimSec = readyElapsed + 0.8; // middle of the frozen t=0 span
  }

  await page.waitForTimeout(waitMs);
  await page.close();
  // the file is only finalized when the context closes
  await context.close();
  const videoPath = await video?.path();
  if (videoPath && (await exists(videoPath))) {
    const dest = path.join(TMP, file);
    await copyFile(videoPath, dest);
    log('recorded →', path.basename(dest));
    return { dest, trimSec };
  }
  throw new Error(`no video artifact for ${file}`);
}

/* ------------------------------ ffmpeg ------------------------------ */

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => (err += String(d)));
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(err.slice(-1200)))));
  });
}

async function toMp4(src, dest) {
  await run(ffmpegPath, [
    '-y', '-i', src,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    '-an', dest,
  ]);
  log('mp4 →', path.basename(dest));
}

async function toGif(src, dest, trimSec = 1.1) {
  const palette = path.join(TMP, 'palette.png');
  // trim starts inside the frozen t=0 span (see loopSequence in recordFilm),
  // so the GIF opens and closes on identical full-reveal frames.
  // HQ: 720px / 14fps / 96 colors / sierra dithering — legible node text,
  // no bayer crosshatch (~25MB). A lighter fallback is written alongside.
  await run(ffmpegPath, [
    '-y', '-ss', String(trimSec), '-i', src, '-t', '14',
    '-vf', 'fps=14,scale=720:-2:flags=lanczos,palettegen=max_colors=96',
    palette,
  ]);
  await run(ffmpegPath, [
    '-y', '-ss', String(trimSec), '-i', src, '-t', '14', '-i', palette,
    '-lavfi', 'fps=14,scale=720:-2:flags=lanczos [x]; [x][1:v] paletteuse=dither=sierra2_4a',
    '-loop', '0', dest,
  ]);
  const sm = dest.replace('.gif', '-sm.gif');
  await run(ffmpegPath, [
    '-y', '-ss', String(trimSec), '-i', src, '-t', '14',
    '-vf', 'fps=12,scale=640:-2:flags=lanczos,palettegen=max_colors=64',
    palette.replace('.png', 'B.png'),
  ]);
  await run(ffmpegPath, [
    '-y', '-ss', String(trimSec), '-i', src, '-t', '14', '-i', palette.replace('.png', 'B.png'),
    '-lavfi', 'fps=12,scale=640:-2:flags=lanczos [x]; [x][1:v] paletteuse=dither=sierra2_4a',
    '-loop', '0', sm,
  ]);
  log(`gif → ${path.basename(dest)} + ${path.basename(sm)} (trim @ ${trimSec.toFixed(2)}s)`);
}

/* ------------------------------ stills ------------------------------ */

async function shoot(browser, { viewport, dpr, seekMs, dest, loop = false }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: dpr });
  await context.addInitScript(INIT_STATE);
  const page = await context.newPage();
  const params = loop ? 'cinematic=export&mode=loop' : 'cinematic=export';
  await page.goto(`${BASE}/?${params}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__GEOS_CINEMATIC?.ready === true, null, { timeout: 15_000 });
  // deterministic seek to the finale reveal, then let the camera settle
  await page.evaluate((ms) => window.__GEOS_CINEMATIC.seek?.(ms), seekMs);
  await page.waitForTimeout(2600);
  await page.screenshot({ path: dest });
  await context.close();
  log('still →', path.basename(dest));
}

/* ------------------------------ main ------------------------------ */

async function main() {
  await mkdir(OUT, { recursive: true });
  await mkdir(TMP, { recursive: true });
  await mkdir(PUBLIC, { recursive: true });

  const distIndex = path.join(ROOT, 'dist', 'index.html');
  if (!(await exists(distIndex))) {
    throw new Error('dist/index.html missing — run `npm run build` in the repo root first.');
  }

  log('serving dist/ on', BASE);
  const server = await serveDist();
  await waitUntilUp();

  const browser = await launchBrowser();
  const skipRecord = process.env.SKIP_RECORD === '1' && (await exists(path.join(TMP, 'loop.webm')));
  const skipFilms = process.env.SKIP_FILMS === '1' && (await exists(path.join(TMP, 'feed.webm'))) && (await exists(path.join(TMP, 'wide.webm')));
  try {
    /* 1 — films (reusable via SKIP_RECORD=1 / SKIP_FILMS=1 when exports/tmp is intact) */
    let feed = path.join(TMP, 'feed.webm');
    let wide = path.join(TMP, 'wide.webm');
    let loop = path.join(TMP, 'loop.webm');
    let loopTrim = 1.1;
    if (!skipRecord && !skipFilms) {
      feed = (await recordFilm(browser, {
        url: `${BASE}/?cinematic=export`,
        viewport: { width: 1080, height: 1350 },
        file: 'feed.webm',
        waitMs: FILM_MS,
      })).dest;
      wide = (await recordFilm(browser, {
        url: `${BASE}/?cinematic=export`,
        viewport: { width: 1920, height: 1080 },
        file: 'wide.webm',
        waitMs: FILM_MS,
      })).dest;
    } else if (skipFilms) {
      log('SKIP_FILMS=1 — reusing feed/wide captures');
    } else {
      log('SKIP_RECORD=1 — reusing existing captures in exports/tmp');
    }
    if (!skipRecord) {
      const loopRun = await recordFilm(browser, {
        url: `${BASE}/?cinematic=export&mode=loop`,
        viewport: { width: 1080, height: 1350 },
        file: 'loop.webm',
        waitMs: LOOP_MS,
        loopSequence: true,
      });
      loop = loopRun.dest;
      loopTrim = loopRun.trimSec;
    }

    /* 2 — compose */
    await toMp4(feed, path.join(OUT, 'gtm-engine-1080x1350.mp4'));
    await toMp4(wide, path.join(OUT, 'gtm-engine-1920x1080.mp4'));
    await toGif(loop, path.join(OUT, 'gtm-engine-loop.gif'), loopTrim);

    /* 3 — stills */
    await shoot(browser, {
      viewport: { width: 1080, height: 1350 }, dpr: 2, seekMs: 46_000,
      dest: path.join(OUT, 'preview-1080x1350@2x.png'),
    });
    await shoot(browser, {
      viewport: { width: 1200, height: 630 }, dpr: 1, seekMs: 46_000,
      dest: path.join(PUBLIC, 'og-cover.png'),
    });

    log('done — deliverables in exports/ and public/og-cover.png');
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch((e) => {
  console.error('[export] failed:', e.message);
  process.exit(1);
});

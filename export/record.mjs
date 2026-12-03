/**
 * GTM Engine — cinematic media export (frame-stepped, deterministic).
 *
 * Instead of screen-recording the film (bounded by Playwright's ~1.2 Mbps
 * VP8 capture, which blurs text), the exporter drives the timeline frame by
 * frame: seek to exact t → the app renders that frame in full fidelity →
 * screenshot → encode with libx264. Output is bitrate-unbounded, exactly
 * 50.000s, and reproducible run to run.
 *
 *   exports/gtm-engine-1080x1350.mp4   4:5   LinkedIn feed
 *   exports/gtm-engine-1920x1080.mp4   16:9  presentation
 *   exports/gtm-engine-loop.gif        seamless 14s loop (1080px HQ)
 *   exports/preview-1080x1350.png      high-res static preview (2× DPR)
 *   public/og-cover.png                Open Graph thumbnail 1200×630
 *
 * Usage (from the repo root):
 *   npm run build                 # production bundle first
 *   cd export && npm install
 *   npm run export                # serves dist/, captures, composes
 */

import { spawn } from 'node:child_process';
import { mkdir, copyFile, writeFile, rm, access } from 'node:fs/promises';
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

const FILM_SEC = 50;
const FILM_FPS = 30;
const LOOP_SEC = 14.7; // includes 0.7s holds at both ends
const LOOP_GIF_FPS = 14;
const LOOP_GIF_START_SEC = 0.7; // cut exactly at the end of the opening hold
const LOOP_GIF_SEC = 14;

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
  return chromium.launch({ headless: true });
}

const INIT_STATE = `
  window.localStorage.setItem('cge-lang', 'en');
  window.localStorage.setItem('cge-intro-v2', 'seen');
  window.localStorage.setItem('cge-motion', '1');
  window.localStorage.setItem('cge-theme', 'dark');
  window.localStorage.setItem('cge-layout', 'columns');
`;

async function openExportPage(browser, { url, viewport, dpr = 1 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: dpr });
  await context.addInitScript(INIT_STATE);
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__GEOS_CINEMATIC?.ready === true, null, { timeout: 15_000 });
  return { context, page };
}

/* ------------------------------ frame-stepped capture ------------------------------ */

async function captureFrames(browser, { url, viewport, name, fps, durationSec }) {
  const { context, page } = await openExportPage(browser, { url, viewport });
  const framesDir = path.join(TMP, `frames-${name}`);
  await mkdir(framesDir, { recursive: true });
  const total = Math.round(durationSec * fps);

  const started = Date.now();
  for (let i = 0; i < total; i++) {
    const t = Math.round((i * 1_000_000) / fps) / 1000; // exact, no drift
    await page.evaluate((ms) => window.__GEOS_CINEMATIC?.seek?.(ms), t);
    await page.waitForTimeout(35); // let React commit + paint
    const shot = await page.screenshot({ type: 'jpeg', quality: 95 });
    await writeFile(path.join(framesDir, `frame_${String(i).padStart(5, '0')}.jpg`), shot);
    if (i % 150 === 0 || i === total - 1) {
      const elapsed = (Date.now() - started) / 1000;
      const eta = Math.round((elapsed / (i + 1)) * (total - i - 1));
      log(`  ${name} ${i + 1}/${total} frames — ETA ${eta}s`);
    }
  }
  await page.close();
  await context.close();
  return { framesDir, count: total, fps };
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

async function encodeMp4FromFrames(framesDir, fps, dest) {
  await run(ffmpegPath, [
    '-y', '-framerate', String(fps),
    '-i', path.join(framesDir, 'frame_%05d.jpg'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    '-an', dest,
  ]);
  log('mp4 →', path.basename(dest));
}

async function encodeGifFromFrames(framesDir, fps, startIndex, count, dest) {
  const palette = path.join(TMP, `pal-${path.basename(dest)}.png`);
  const input = ['-framerate', String(fps), '-start_number', String(startIndex), '-i', path.join(framesDir, 'frame_%05d.jpg')];
  await run(ffmpegPath, [
    '-y', ...input, '-frames:v', String(count),
    '-vf', `fps=${fps},palettegen=max_colors=96`,
    palette,
  ]);
  await run(ffmpegPath, [
    '-y', ...input, '-i', palette,
    '-frames:v', String(count),
    '-lavfi', `fps=${fps} [x]; [x][1:v] paletteuse=dither=sierra2_4a`,
    '-loop', '0', dest,
  ]);
  log('gif →', path.basename(dest));
}

/* ------------------------------ stills ------------------------------ */

async function shoot(browser, { url, viewport, dpr, seekMs, dest }) {
  const { context, page } = await openExportPage(browser, { url, viewport, dpr });
  // deterministic seek to the requested beat, then let the frame settle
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
  const skipCapture =
    process.env.SKIP_CAPTURE === '1' &&
    (await exists(path.join(TMP, 'frames-feed', 'frame_00000.jpg'))) &&
    (await exists(path.join(TMP, 'frames-wide', 'frame_00000.jpg'))) &&
    (await exists(path.join(TMP, 'frames-loop', 'frame_00000.jpg')));
  try {
    /* 1 — frame-stepped captures (SKIP_CAPTURE=1 reuses intact frame dirs) */
    let feed, wide, loop;
    if (skipCapture) {
      log('SKIP_CAPTURE=1 — reusing existing frame dirs in exports/tmp');
      feed = { framesDir: path.join(TMP, 'frames-feed'), count: Math.round(FILM_SEC * FILM_FPS), fps: FILM_FPS };
      wide = { framesDir: path.join(TMP, 'frames-wide'), count: Math.round(FILM_SEC * FILM_FPS), fps: FILM_FPS };
      loop = { framesDir: path.join(TMP, 'frames-loop'), count: Math.round(LOOP_SEC * LOOP_GIF_FPS), fps: LOOP_GIF_FPS };
    } else {
      feed = await captureFrames(browser, {
        url: `${BASE}/?cinematic=export`,
        viewport: { width: 1080, height: 1350 },
        name: 'feed',
        fps: FILM_FPS,
        durationSec: FILM_SEC,
      });
      wide = await captureFrames(browser, {
        url: `${BASE}/?cinematic=export`,
        viewport: { width: 1920, height: 1080 },
        name: 'wide',
        fps: FILM_FPS,
        durationSec: FILM_SEC,
      });
      loop = await captureFrames(browser, {
        url: `${BASE}/?cinematic=export&mode=loop`,
        viewport: { width: 1080, height: 1350 },
        name: 'loop',
        fps: LOOP_GIF_FPS,
        durationSec: LOOP_SEC,
      });
    }

    /* 2 — compose */
    await encodeMp4FromFrames(feed.framesDir, FILM_FPS, path.join(OUT, 'gtm-engine-1080x1350.mp4'));
    await encodeMp4FromFrames(wide.framesDir, FILM_FPS, path.join(OUT, 'gtm-engine-1920x1080.mp4'));
    const gifStart = Math.round(LOOP_GIF_START_SEC * LOOP_GIF_FPS);
    const gifCount = Math.round(LOOP_GIF_SEC * LOOP_GIF_FPS);
    await encodeGifFromFrames(loop.framesDir, LOOP_GIF_FPS, gifStart, gifCount, path.join(OUT, 'gtm-engine-loop.gif'));

    /* frame dirs served their purpose — keep tmp lean */
    await rm(feed.framesDir, { recursive: true, force: true });
    await rm(wide.framesDir, { recursive: true, force: true });
    await rm(loop.framesDir, { recursive: true, force: true });

    /* 3 — stills */
    await shoot(browser, {
      url: `${BASE}/?cinematic=export`,
      viewport: { width: 1080, height: 1350 }, dpr: 2, seekMs: 46_000,
      dest: path.join(OUT, 'preview-1080x1350@2x.png'),
    });
    await shoot(browser, {
      url: `${BASE}/?cinematic=export`,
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

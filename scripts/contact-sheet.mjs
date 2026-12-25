// Turns a screen recording into a contact sheet (8 frames a second, 6 across) without ffmpeg: Microsoft Edge or Chrome,
// already on the machine, decodes the video. Used by motion-capture.sh when ffmpeg is missing (local-emulator.sh).
//
//   node scripts/contact-sheet.mjs <in.mp4> <out.png> [fps=8] [columns=6] [width=206]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [, , input, output, fps = '8', cols = '6', width = '206'] = process.argv;
if (!output) { console.error('usage: node scripts/contact-sheet.mjs <in.mp4> <out.png> [fps] [columns] [width]'); process.exit(2); }
// Playwright is the app's own dev dependency; NODE_MODULES_DIR points at it when the scripts run outside the repo.
const { chromium } = createRequire(join(process.env.NODE_MODULES_DIR ?? process.cwd(), 'x.js'))('@playwright/test');

let browser;
for (const channel of ['msedge', 'chrome']) { try { browser = await chromium.launch({ channel }); break; } catch { /* not installed: try the next one */ } }
if (!browser) { console.error('contact-sheet: no Edge or Chrome to decode the video'); process.exit(1); }
try {
  const page = await browser.newPage();
  const png = await page.evaluate(async ({ b64, fps, cols, width }) => {
    const v = document.createElement('video'); v.muted = true;
    v.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'video/mp4' }));
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('the video could not be decoded')); });
    const n = Math.max(1, Math.floor(v.duration * fps)), h = Math.round(width * v.videoHeight / v.videoWidth), gap = 4;
    const c = document.createElement('canvas'); c.width = cols * (width + gap) - gap; c.height = Math.ceil(n / cols) * (h + gap) - gap;
    const g = c.getContext('2d'); g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < n; i++) {
      v.currentTime = Math.min(v.duration - 0.001, i / fps); await new Promise((ok) => { v.onseeked = ok; });
      g.drawImage(v, (i % cols) * (width + gap), Math.floor(i / cols) * (h + gap), width, h);
    }
    return c.toDataURL('image/png').split(',')[1];
  }, { b64: readFileSync(input).toString('base64'), fps: +fps, cols: +cols, width: +width });
  writeFileSync(output, Buffer.from(png, 'base64'));
} finally { await browser.close(); }

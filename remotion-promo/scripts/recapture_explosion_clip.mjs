import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIST_DIR = path.join(ROOT, 'dist');
const CLIP_DIR = path.join(ROOT, 'remotion-promo', 'public', 'clips');
const FRAME_DIR = path.join(ROOT, 'remotion-promo', 'tmp_frames', 'clip_explosion_black');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};

function startStaticServer(dir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      let filePath = path.join(dir, cleanUrl === '/' ? 'index.html' : cleanUrl);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) filePath = path.join(dir, 'index.html');
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function main() {
  fs.mkdirSync(FRAME_DIR, { recursive: true });
  const { server, port } = await startStaticServer(DIST_DIR);
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  try {
    const context = await browser.newContext({ viewport: { width: 412, height: 892 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('chromafx_state_v1', JSON.stringify({
        version: 1,
        onboardingDone: true,
        theme: 'light',
        quality: 'high',
        sfxEnabled: false,
        hapticsEnabled: false,
        favorites: [412, 381],
        hdCredits: 12,
      }));
    });
    await page.goto(`http://127.0.0.1:${port}/?capture=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.__chromaStudio), { timeout: 15000 });
    await page.waitForTimeout(500);

    await page.evaluate(() => {
      document.querySelector('[data-drawer-close]')?.click();
      document.querySelector('[data-tab="presets"]')?.click();
      document.querySelector('[data-cat="all"]')?.click();
      document.querySelector('[data-preset-id="381"]')?.click();
      document.querySelector('[data-drawer-close]')?.click();
      const stage = window.__chromaStudio.stage;
      stage.setQuality('high');
      stage.setPlaying(false);
      stage.setSecondaryPreset(null);
      stage.applyCameraRig('hero');
      stage.setBackground('black');
      stage.updateParams({ scale: 1.38, intensity: 1.55 });
    });

    const fps = 30;
    const totalFrames = 90; // 3.0s
    // Loop #381 Detonation Shockwave across its blazing peak window (0.22s..1.48s) so EVERY frame pops!
    for (let i = 0; i < totalFrames; i++) {
      const t = 0.22 + ((i / fps) % 1.26);
      const dataUrl = await page.evaluate(({ t }) => {
        const out = window.__chromaStudio.stage.captureSingleFrame(t, 540, 960, { transparent: false, captureBg: 'black' });
        const url = out.toDataURL('image/jpeg', 0.92);
        out.width = out.height = 1;
        return url;
      }, { t });
      const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      fs.writeFileSync(path.join(FRAME_DIR, `f_${String(i).padStart(4, '0')}.jpg`), Buffer.from(b64, 'base64'));
    }

    const outMp4 = path.join(CLIP_DIR, 'clip_explosion_black.mp4');
    execFileSync('ffmpeg', [
      '-y', '-framerate', '30',
      '-i', path.join(FRAME_DIR, 'f_%04d.jpg'),
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '18', '-movflags', '+faststart',
      outMp4,
    ], { stdio: 'ignore' });
    fs.rmSync(path.join(ROOT, 'remotion-promo', 'tmp_frames'), { recursive: true, force: true });
    console.log('Re-captured blazing clip_explosion_black.mp4 (90 frames, #381 Detonation Shockwave)!');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

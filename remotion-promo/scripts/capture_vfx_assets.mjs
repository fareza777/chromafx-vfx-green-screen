/**
 * Deterministic Real WebGL 2 Capture Pipeline for ChromaFX Play Store Assets & Remotion Promo
 * Captures:
 *  - 8 crisp 720x1440 live ChromaFX Studio app screenshots (exact peak VFX frames!)
 *  - 5 smooth 30fps animated WebGL 2 MP4 clips (real moving 3D Fire, Lightning, Explosion, Water, Sci-Fi!)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const DIST_DIR = path.resolve('c:/VFX Green Screen/dist');
const CAP_DIR = path.resolve('c:/VFX Green Screen/remotion-promo/public/captures');
const CLIP_DIR = path.resolve('c:/VFX Green Screen/remotion-promo/public/clips');
const TMP_FRAMES = path.resolve('c:/VFX Green Screen/remotion-promo/tmp_frames');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

fs.mkdirSync(CAP_DIR, { recursive: true });
fs.mkdirSync(CLIP_DIR, { recursive: true });
fs.mkdirSync(TMP_FRAMES, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      let filePath = path.join(DIST_DIR, cleanUrl === '/' ? 'index.html' : cleanUrl);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/?capture=1` });
    });
  });
}

async function main() {
  const { server, url } = await startStaticServer();
  console.log('Serving ChromaFX dist at', url);

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
    ],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 780 },
      deviceScaleFactor: 2, // Produces crisp 780x1560 studio captures!
    });
    const page = await context.newPage();

    await page.addInitScript(() => {
      localStorage.setItem('chromafx_state_v1', JSON.stringify({
        schemaVersion: 1,
        onboardingDone: true,
        theme: 'light',
        quality: 'high',
        sfxEnabled: false,
        hapticsEnabled: false,
        lastPresetId: 412,
        bgMode: 'green',
        aspectMode: '9:16',
        favoriteIds: [412, 4785, 4601, 4545, 2501],
        customPresets: [],
        hdCredits: 12,
        totalExports: 4,
        spriteExports: 1,
        bgModesUsed: ['green', 'blue', 'black'],
        achievements: {},
        dailyReward: { lastClaimDate: null, streak: 2 },
        lastActiveAt: Date.now(),
        removeAdsOwned: false,
      }));
    });

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.__chromaStudio), { timeout: 15000 });
    await page.waitForTimeout(600);

    // Helper: configure exact preset, secondary combo, background, camera, theme, time, and drawer
    async function poseAndCapture(filename, opts) {
      await page.evaluate(async (o) => {
        const studio = window.__chromaStudio;
        const stage = studio.stage;
        const { getPresetById } = await import('/src/catalog/curatedPresets.js').catch(() => ({}));
        // Use DOM interactions + stage API cleanly
        document.documentElement.setAttribute('data-theme', o.theme || 'light');
        // Close any open drawer first
        document.querySelector('[data-drawer-close]')?.click();
      }, opts);

      // Select preset via exposed catalog or DOM click cleanly
      await page.evaluate((o) => {
        const stage = window.__chromaStudio.stage;
        stage.setQuality('high');
        stage.setAspect(o.aspect || '9:16');
        stage.setBackground(o.bg || 'green');
        stage.applyCameraRig(o.rig || 'hero');
        stage.setPlaying(false);
        stage.setSecondaryPreset(null);
      }, opts);

      // Open presets tab briefly to pick exact preset ID through real app flow so top bar updates!
      if (opts.presetId) {
        await page.evaluate((id) => {
          document.querySelector('[data-tab="presets"]')?.click();
          const allBtn = document.querySelector('[data-cat="all"]');
          allBtn?.click();
          const card = document.querySelector(`[data-preset-id="${id}"]`);
          card?.click();
          document.querySelector('[data-drawer-close]')?.click();
        }, opts.presetId);
      }

      // Optional secondary combo layer
      if (opts.comboId) {
        await page.evaluate((cid) => {
          document.querySelector('[data-tab="combo"]')?.click();
          const card = document.querySelector(`[data-combo-id="${cid}"]`);
          card?.click();
          document.querySelector('[data-drawer-close]')?.click();
        }, opts.comboId);
      }

      // Apply custom params & exact peak timestamp
      await page.evaluate((o) => {
        const stage = window.__chromaStudio.stage;
        stage.setAspect(o.aspect || '9:16');
        stage.setBackground(o.bg || 'green');
        // Update background chip UI active class
        document.querySelector(`[data-bg="${o.bg || 'green'}"]`)?.click();
        document.querySelector(`[data-aspect="${o.aspect || '9:16'}"]`)?.click();
        if (o.params) stage.updateParams(o.params);
        if (o.rig) stage.applyCameraRig(o.rig);
        stage.setPlaying(false);
        stage.setTime(o.timeSec ?? 1.8);
        if (o.openTab) {
          document.querySelector(`[data-tab="${o.openTab}"]`)?.click();
          if (o.openTab === 'presets' && o.cat) {
            document.querySelector(`[data-cat="${o.cat}"]`)?.click();
          }
        }
      }, opts);

      // Wait 2 animation frames so WebGL renders the exact updated timestamp
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.waitForTimeout(220);

      const outPath = path.join(CAP_DIR, filename);
      await page.screenshot({ path: outPath });
      console.log('Captured screenshot:', filename);
    }

    // 1. Hero 3D Green Screen — Blazing Fire Tornado (#412)
    await poseAndCapture('cap_01_fire_green.png', {
      presetId: 412, bg: 'green', aspect: '9:16', rig: 'hero', timeSec: 2.1,
      params: { scale: 1.15, intensity: 1.35 },
    });

    // 2. 96 Clean 3D Effects — Summit Thunderstorm (#4785) + Presets Drawer open!
    await poseAndCapture('cap_02_lightning_presets.png', {
      presetId: 4785, bg: 'green', aspect: '9:16', rig: 'hero', timeSec: 1.45,
      params: { scale: 1.1, intensity: 1.35 }, openTab: 'presets', cat: 'lightning',
    });

    // 3A & 3B & 3C. Chroma Modes — Blue Screen Water (#4545) + Black Screen + Live Concrete Scene (#4773)!
    await poseAndCapture('cap_03a_blue_water.png', {
      presetId: 4545, bg: 'blue', aspect: '9:16', rig: 'hero', timeSec: 0.72,
      params: { scale: 1.25, intensity: 1.25 },
    });
    await poseAndCapture('cap_03b_scene_composite.png', {
      presetId: 4773, bg: 'scene', aspect: '9:16', rig: 'hero', timeSec: 4.5,
      params: { scale: 1.15, intensity: 1.25 },
    });

    // 4. Dual-Layer Combo FX — Fire Tornado (#412) + Shower of Sparks (#70) with Combo drawer!
    await poseAndCapture('cap_04_combo_fx.png', {
      presetId: 412, comboId: 70, bg: 'green', aspect: '9:16', rig: 'hero', timeSec: 1.9,
      params: { scale: 1.1, intensity: 1.3 }, openTab: 'combo',
    });

    // 5. Frame-Accurate Timeline Scrubber — Asteroid Crater Impact (#4601) mid-blast!
    await poseAndCapture('cap_05_explosion_scrub.png', {
      presetId: 4601, bg: 'black', aspect: '9:16', rig: 'low', timeSec: 3.15,
      params: { scale: 1.15, intensity: 1.35 }, theme: 'dark',
    });

    // 6. 360° 3D Camera Rigs — Spatial Rift: Andromeda (#2501) on 1:1 / 9:16!
    await poseAndCapture('cap_06_scifi_rigs.png', {
      presetId: 2501, bg: 'green', aspect: '9:16', rig: 'front', timeSec: 2.35,
      params: { scale: 1.15, intensity: 1.35, cameraAngle: 24 },
    });

    // 7. Custom Color Tint & Tactile Faders — Plasma Cyan Fire Whirl (#4780) + Studio Drawer open!
    await poseAndCapture('cap_07_custom_studio.png', {
      presetId: 4780, bg: 'black', aspect: '9:16', rig: 'hero', timeSec: 2.4,
      params: { tintHex: '#00E5FF', tintStrength: 0.85, scale: 1.15, intensity: 1.35 },
      openTab: 'customize', theme: 'dark',
    });

    // 8. 1-Tap 1080p 60fps Export Deck — Cinder Sphere (#4773) on Green Screen + Export Drawer open!
    await poseAndCapture('cap_08_export_deck.png', {
      presetId: 4773, bg: 'green', aspect: '9:16', rig: 'hero', timeSec: 4.8,
      params: { scale: 1.1, intensity: 1.3 }, openTab: 'export',
    });

    // =========================================================================
    // CAPTURE 5 REAL 30FPS ANIMATED WEBGL 2 VFX CLIPS FOR REMOTION PROMO VIDEO!
    // =========================================================================
    async function captureAnimatedClip(clipName, { presetId, comboId = null, bg = 'green', rig = 'hero', startSec = 0, durationSec = 2.6, fps = 30, width = 540, height = 960, params = {} }) {
      const frameDir = path.join(TMP_FRAMES, clipName);
      fs.rmSync(frameDir, { recursive: true, force: true });
      fs.mkdirSync(frameDir, { recursive: true });

      // Setup preset
      await page.evaluate((id) => {
        document.querySelector('[data-drawer-close]')?.click();
        document.querySelector('[data-tab="presets"]')?.click();
        document.querySelector('[data-cat="all"]')?.click();
        document.querySelector(`[data-preset-id="${id}"]`)?.click();
        document.querySelector('[data-drawer-close]')?.click();
      }, presetId);

      await page.evaluate((cid) => {
        window.__chromaStudio.stage.setSecondaryPreset(null);
        if (cid) {
          document.querySelector('[data-tab="combo"]')?.click();
          document.querySelector(`[data-combo-id="${cid}"]`)?.click();
          document.querySelector('[data-drawer-close]')?.click();
        }
      }, comboId);

      const totalFrames = Math.round(durationSec * fps);
      await page.evaluate((cfg) => {
        const stage = window.__chromaStudio.stage;
        stage.setQuality('high');
        stage.setPlaying(false);
        stage.applyCameraRig(cfg.rig);
        stage.setBackground(cfg.bg);
        stage.updateParams(cfg.params);
      }, { rig, bg, params });

      for (let i = 0; i < totalFrames; i++) {
        const t = startSec + i / fps;
        const dataUrl = await page.evaluate(({ t, width, height, bg }) => {
          const stage = window.__chromaStudio.stage;
          const out = stage.captureSingleFrame(t, width, height, { transparent: false, captureBg: bg });
          const url = out.toDataURL('image/jpeg', 0.92);
          out.width = out.height = 1;
          return url;
        }, { t, width, height, bg });
        const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
        fs.writeFileSync(path.join(frameDir, `f_${String(i).padStart(4, '0')}.jpg`), Buffer.from(b64, 'base64'));
      }

      const outMp4 = path.join(CLIP_DIR, `${clipName}.mp4`);
      execFileSync('ffmpeg', [
        '-y',
        '-framerate', String(fps),
        '-i', path.join(frameDir, 'f_%04d.jpg'),
        '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p',
        '-preset', 'medium',
        '-crf', '18',
        '-movflags', '+faststart',
        outMp4,
      ], { stdio: 'ignore' });
      fs.rmSync(frameDir, { recursive: true, force: true });
      console.log(`Encoded 30fps animated WebGL 2 clip: ${clipName}.mp4 (${totalFrames} frames)`);
    }

    await captureAnimatedClip('clip_fire_green', {
      presetId: 412, bg: 'green', rig: 'hero', startSec: 0.4, durationSec: 3.0,
      params: { scale: 1.18, intensity: 1.35 },
    });
    await captureAnimatedClip('clip_lightning_green', {
      presetId: 4785, bg: 'green', rig: 'hero', startSec: 0.8, durationSec: 2.8,
      params: { scale: 1.15, intensity: 1.35 },
    });
    await captureAnimatedClip('clip_cinder_blue', {
      presetId: 4773, bg: 'blue', rig: 'hero', startSec: 2.4, durationSec: 2.8,
      params: { scale: 1.15, intensity: 1.3 },
    });
    await captureAnimatedClip('clip_explosion_black', {
      presetId: 4601, bg: 'black', rig: 'low', startSec: 1.8, durationSec: 2.8,
      params: { scale: 1.15, intensity: 1.35 },
    });
    await captureAnimatedClip('clip_scifi_black', {
      presetId: 2501, bg: 'black', rig: 'front', startSec: 1.0, durationSec: 2.8,
      params: { scale: 1.18, intensity: 1.35 },
    });
    await captureAnimatedClip('clip_combo_green', {
      presetId: 412, comboId: 70, bg: 'green', rig: 'hero', startSec: 0.8, durationSec: 2.8,
      params: { scale: 1.12, intensity: 1.35 },
    });

    fs.rmSync(TMP_FRAMES, { recursive: true, force: true });
    console.log('ALL LIVE 3D CAPTURES & ANIMATED CLIPS COMPLETE!');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

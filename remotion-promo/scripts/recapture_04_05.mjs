import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const DIST_DIR = path.resolve('c:/VFX Green Screen/dist');
const CAP_DIR = path.resolve('c:/VFX Green Screen/remotion-promo/public/captures');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  let fp = path.join(DIST_DIR, cleanUrl === '/' ? 'index.html' : cleanUrl);
  if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) fp = path.join(DIST_DIR, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/?capture=1`;

const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
  args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'],
});

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    localStorage.setItem('chromafx_state_v1', JSON.stringify({
      schemaVersion: 1, onboardingDone: true, theme: 'light', quality: 'high',
      sfxEnabled: false, hapticsEnabled: false, lastPresetId: 412, bgMode: 'green',
      aspectMode: '9:16', favoriteIds: [412, 381], customPresets: [], hdCredits: 12,
      totalExports: 4, spriteExports: 1, bgModesUsed: ['green', 'blue', 'black'],
      achievements: {}, dailyReward: { lastClaimDate: null, streak: 2 }, lastActiveAt: Date.now(), removeAdsOwned: false,
    }));
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__chromaStudio), { timeout: 15000 });
  await page.waitForTimeout(450);

  // Re-capture cap_04_combo_fx.png cleanly WITHOUT toast banner
  await page.evaluate(() => {
    document.querySelector('[data-tab="presets"]')?.click();
    document.querySelector('[data-cat="all"]')?.click();
    document.querySelector('[data-preset-id="412"]')?.click();
    document.querySelector('[data-tab="combo"]')?.click();
    document.querySelector('[data-combo-id="70"]')?.click();
    document.querySelector('.toast-banner')?.remove();
    const st = window.__chromaStudio.stage;
    st.setBackground('green');
    st.updateParams({ scale: 1.12, intensity: 1.35 });
    st.setPlaying(false);
    st.setTime(2.0);
  });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(180);
  await page.screenshot({ path: path.join(CAP_DIR, 'cap_04_combo_fx.png') });

  // Re-capture cap_05_explosion_scrub.png with blazing peak #381 Detonation Shockwave fireball!
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
    window.__chromaStudio.stage.setSecondaryPreset(null);
    document.querySelector('[data-tab="presets"]')?.click();
    document.querySelector('[data-cat="all"]')?.click();
    document.querySelector('[data-preset-id="381"]')?.click();
    document.querySelector('[data-drawer-close]')?.click();
    document.querySelector('[data-bg="black"]')?.click();
    document.querySelector('.toast-banner')?.remove();
    const st = window.__chromaStudio.stage;
    st.applyCameraRig('front');
    st.updateParams({ scale: 1.35, intensity: 1.45 });
    st.setPlaying(false);
    st.setTime(0.68);
  });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(180);
  await page.screenshot({ path: path.join(CAP_DIR, 'cap_05_explosion_scrub.png') });
  console.log('Re-captured clean cap_04_combo_fx.png and peak fireball cap_05_explosion_scrub.png!');
} finally {
  await browser.close();
  server.close();
}

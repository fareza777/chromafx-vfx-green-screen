import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createVFX, windAt } from './eteru/engine/engine.js';
import { createFilm } from './eteru/engine/film.js';
import { makeFloor } from './eteru/engine/soundstage.js';
import { buildEffectConfig } from '../catalog/upstreamAdapter.js';

export const BG_MODES = {
  green: { label: 'Green', hex: '#00FF00', rgb: [0, 1, 0], isChroma: true },
  blue: { label: 'Blue', hex: '#0000FF', rgb: [0, 0, 1], isChroma: true },
  black: { label: 'Black', hex: '#000000', rgb: [0, 0, 0], isChroma: true },
  studio: { label: 'Studio', hex: '#10151C', rgb: null, isChroma: false },
};

export const ASPECT_RATIOS = {
  '9:16': { label: '9:16', ratio: 9 / 16, hdWidth: 1080, hdHeight: 1920, sdWidth: 720, sdHeight: 1280 },
  '16:9': { label: '16:9', ratio: 16 / 9, hdWidth: 1920, hdHeight: 1080, sdWidth: 1280, sdHeight: 720 },
  '1:1': { label: '1:1', ratio: 1, hdWidth: 1080, hdHeight: 1080, sdWidth: 720, sdHeight: 720 },
};

const QUALITY_PROFILES = {
  low: { maxDpr: 0.85, maxPixels: 520_000, lod: 2 },
  medium: { maxDpr: 1.25, maxPixels: 1_100_000, lod: 1 },
  high: { maxDpr: 1.75, maxPixels: 2_100_000, lod: 0 },
};

export function createChromaStage(canvas, initialPreset, initialParams = {}) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = false;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(38, 9 / 16, 0.1, 95);

  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.14;
  controls.minPolarAngle = 0.18;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minDistance = 5.2;
  controls.maxDistance = 26;
  controls.rotateSpeed = 0.85;
  controls.zoomSpeed = 0.9;
  controls.touches = {
    ONE: T.TOUCH.ROTATE,
    TWO: T.TOUCH.DOLLY_ROTATE,
  };

  // Clean studio 3-point lighting rig
  const sun = new T.DirectionalLight(0xffeed8, 1.85);
  sun.position.set(-5, 10, 6);
  const hemi = new T.HemisphereLight(0xf6f9ff, 0x8d97a8, 1.35);
  const glow = new T.PointLight(0xff8c2b, 8, 9, 1.5);
  glow.position.set(0, 1.35, 0.15);
  scene.add(sun, hemi, glow);

  // Dark Studio Grid Floor (visible ONLY in 'studio' background mode)
  const studioGroup = new T.Group();
  const studioFloor = makeFloor(glow);
  const grid = new T.GridHelper(20, 20, 0x2f435a, 0x1b2736);
  grid.position.y = 0.015;
  if (Array.isArray(grid.material)) {
    grid.material.forEach((m) => { m.transparent = true; m.opacity = 0.5; });
  } else {
    grid.material.transparent = true;
    grid.material.opacity = 0.5;
  }
  studioGroup.add(studioFloor, grid);
  scene.add(studioGroup);

  const film = createFilm(renderer);

  let currentPreset = initialPreset;
  let currentParams = {
    tintHex: '',
    tintStrength: 0,
    speed: 1,
    scale: 1,
    intensity: 1,
    cameraAngle: 0,
    ...initialParams,
  };
  let bgMode = 'green';
  let qualityMode = 'medium';
  let aspectMode = '9:16';
  let fx = null;
  let config = null;
  let rebuildKey = '';
  let simTime = 0;
  let playing = true;
  let baking = false;
  let destroyed = false;
  let rafId = 0;
  let lastFrameTs = 0;
  let fpsAvg = 60;
  let onTimeUpdate = null;
  let onFpsUpdate = null;

  function applyBackgroundState() {
    const mode = BG_MODES[bgMode] || BG_MODES.green;
    if (mode.isChroma) {
      scene.background = null;
      scene.fog = null;
      studioGroup.visible = false;
      renderer.setClearColor(0x000000, 0);
    } else {
      scene.background = new T.Color(0x10151c);
      scene.fog = new T.Fog(0x10151c, 14, 52);
      studioGroup.visible = true;
      renderer.setClearColor(0x10151c, 1);
    }
  }

  function resetCamera(azimuthDeg = 0) {
    const rad = (azimuthDeg * Math.PI) / 180;
    const dist = 13.4;
    const elev = 4.6;
    controls.target.set(0, 2.35, 0);
    camera.position.set(Math.sin(rad) * dist, elev, Math.cos(rad) * dist);
    controls.update();
  }

  function setCameraAngle(azimuthDeg) {
    currentParams.cameraAngle = azimuthDeg;
    const offset = camera.position.clone().sub(controls.target);
    const horiz = Math.hypot(offset.x, offset.z) || 12.5;
    const rad = (azimuthDeg * Math.PI) / 180;
    camera.position.set(
      controls.target.x + Math.sin(rad) * horiz,
      camera.position.y,
      controls.target.z + Math.cos(rad) * horiz
    );
    controls.update();
  }

  function loadEffect(preset, params = currentParams, resetClock = true) {
    currentPreset = preset;
    currentParams = { ...currentParams, ...params };
    const nextConfig = buildEffectConfig(currentPreset, currentParams, qualityMode);
    const nextKey = JSON.stringify({
      id: nextConfig.id,
      colors: nextConfig.colors,
      lod: nextConfig.lod,
      quality: nextConfig.quality,
      density: Math.round(nextConfig.density * 10) / 10,
    });

    config = nextConfig;
    if (!fx || nextKey !== rebuildKey) {
      if (fx) fx.dispose();
      fx = createVFX(config);
      scene.add(fx.group);
      rebuildKey = nextKey;
      glow.color.set(config.colors[1] || '#ffffff');
    } else {
      fx.setTransform(config.scale, config.height, config.rate, config.girth, config.stretch);
    }
    if (resetClock) simTime = 0;
  }

  function updateParams(partial) {
    const prevTint = `${currentParams.tintHex}:${currentParams.tintStrength}`;
    const prevIntensity = Math.round((currentParams.intensity ?? 1) * 10);
    currentParams = { ...currentParams, ...partial };

    if (partial.cameraAngle !== undefined) {
      setCameraAngle(Number(partial.cameraAngle));
    }

    const nextTint = `${currentParams.tintHex}:${currentParams.tintStrength}`;
    const nextIntensity = Math.round((currentParams.intensity ?? 1) * 10);
    const needsRebuild = prevTint !== nextTint || prevIntensity !== nextIntensity;

    if (needsRebuild) {
      loadEffect(currentPreset, currentParams, false);
    } else if (config && fx) {
      config = buildEffectConfig(currentPreset, currentParams, qualityMode);
      fx.setTransform(config.scale, config.height, config.rate, config.girth, config.stretch);
    }
  }

  function setBackground(mode) {
    if (!BG_MODES[mode]) return;
    bgMode = mode;
    applyBackgroundState();
  }

  function setQuality(mode) {
    if (!QUALITY_PROFILES[mode]) return;
    qualityMode = mode;
    loadEffect(currentPreset, currentParams, false);
    resize();
  }

  function setAspect(mode) {
    if (!ASPECT_RATIOS[mode]) return;
    aspectMode = mode;
    resize();
  }

  function resize() {
    if (baking || destroyed) return;
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    const profile = QUALITY_PROFILES[qualityMode] || QUALITY_PROFILES.medium;
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      profile.maxDpr,
      Math.sqrt(profile.maxPixels / Math.max(1, w * h))
    );
    camera.aspect = w / h;
    camera.fov = 37 + Math.max(0, 1 - camera.aspect) * 20;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.max(0.6, dpr));
    renderer.setSize(w, h, false);
  }

  function stepAt(t) {
    if (!fx || !config) return;
    const w = windAt(config, t);
    fx.update(t, w);
    const scalePower = (config.size ?? 1) * (config.scale ?? 1);
    glow.position.set(0, 1.2 * scalePower + (config.height ?? 0), 0.14);
    glow.intensity = (config.lightingPower ?? 1) * 8 * (0.9 + 0.08 * Math.sin(t * 5.2));
    if (studioGroup.visible && studioFloor.userData?.update) {
      studioFloor.userData.update('slate', t);
    }
  }

  function renderFrame(t, options = {}) {
    stepAt(t);
    const activeBg = options.bgMode ?? bgMode;
    const transparent = Boolean(options.transparent);
    const mode = BG_MODES[activeBg] || BG_MODES.green;

    if (transparent) {
      scene.background = null;
      scene.fog = null;
      studioGroup.visible = false;
      renderer.setClearColor(0x000000, 0);
      film.draw(scene, camera, t, config, true, 0, 0, null);
    } else if (mode.isChroma) {
      scene.background = null;
      scene.fog = null;
      studioGroup.visible = false;
      renderer.setClearColor(0x000000, 0);
      film.draw(scene, camera, t, config, true, 0, 0, mode.rgb);
    } else {
      scene.background = new T.Color(0x10151c);
      scene.fog = new T.Fog(0x10151c, 14, 52);
      studioGroup.visible = true;
      renderer.setClearColor(0x10151c, 1);
      film.draw(scene, camera, t, config, false, 0, 0, null);
    }
  }

  function beginOfflineCapture(width, height, { transparent = false, captureBg = bgMode } = {}) {
    if (baking) throw new Error('An export capture is already running.');
    baking = true;
    const oldRatio = renderer.getPixelRatio();
    const oldAspect = camera.aspect;
    const oldFov = camera.fov;

    camera.aspect = width / height;
    camera.fov = 37 + Math.max(0, 1 - camera.aspect) * 20;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);

    return {
      drawAt(t) {
        renderFrame(t, { transparent, bgMode: captureBg });
        return canvas;
      },
      close() {
        if (!baking) return;
        baking = false;
        camera.aspect = oldAspect;
        camera.fov = oldFov;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(oldRatio);
        applyBackgroundState();
        resize();
      },
    };
  }

  function captureSingleFrame(t, width, height, { transparent = true, captureBg = bgMode } = {}) {
    const session = beginOfflineCapture(width, height, { transparent, captureBg });
    try {
      const out = document.createElement('canvas');
      out.width = width;
      out.height = height;
      const ctx = out.getContext('2d');
      ctx.drawImage(session.drawAt(t), 0, 0);
      return out;
    } finally {
      session.close();
    }
  }

  function loop(ts) {
    if (destroyed) return;
    rafId = requestAnimationFrame(loop);
    if (baking) return;

    const dt = lastFrameTs ? Math.min(0.06, (ts - lastFrameTs) / 1000) : 0.016;
    lastFrameTs = ts;
    if (dt > 0) {
      fpsAvg = fpsAvg * 0.92 + (1 / dt) * 0.08;
      onFpsUpdate?.(Math.round(fpsAvg));
    }

    controls.update();
    if (playing && config) {
      const span = Math.max(0.5, config.duration / ((config.energy ?? 1) * (config.rate ?? 1)));
      simTime = (simTime + dt) % span;
      onTimeUpdate?.(simTime, span);
    }
    renderFrame(simTime);
  }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  ro?.observe(canvas);
  window.addEventListener('resize', resize);

  resetCamera(0);
  applyBackgroundState();
  loadEffect(initialPreset, currentParams, true);
  resize();
  rafId = requestAnimationFrame(loop);

  return {
    loadEffect,
    updateParams,
    setBackground,
    setQuality,
    setAspect,
    setCameraAngle,
    resetCamera,
    resize,
    beginOfflineCapture,
    captureSingleFrame,
    getCanvas: () => canvas,
    getDuration: () => (config ? config.duration / ((config.energy ?? 1) * (config.rate ?? 1)) : 4),
    getTime: () => simTime,
    setTime(t) { simTime = Math.max(0, t); },
    setPlaying(flag) { playing = Boolean(flag); },
    isPlaying: () => playing,
    getBackground: () => bgMode,
    getAspect: () => aspectMode,
    getQuality: () => qualityMode,
    getParams: () => ({ ...currentParams }),
    getPreset: () => currentPreset,
    onTime(fn) { onTimeUpdate = fn; },
    onFps(fn) { onFpsUpdate = fn; },
    dispose() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      controls.dispose();
      fx?.dispose();
      film.dispose();
      renderer.dispose();
    },
  };
}

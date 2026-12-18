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
  studio: { label: 'Grid', hex: '#10151C', rgb: null, isChroma: false },
  scene: { label: 'Scene', hex: 'transparent', rgb: null, isChroma: false, isSceneComposite: true },
};

export const CAMERA_RIGS = {
  hero: { label: 'Hero', pos: [0, 3.8, 10.2], target: [0, 2.25, 0] },
  front: { label: 'Front', pos: [0, 2.35, 9.4], target: [0, 2.15, 0] },
  low: { label: 'Low', pos: [0, 1.05, 8.9], target: [0, 2.65, 0] },
  top: { label: 'Top', pos: [0, 12.2, 3.4], target: [0, 1.2, 0] },
};

export const ASPECT_RATIOS = {
  '9:16': { label: '9:16', ratio: 9 / 16, hdWidth: 1080, hdHeight: 1920, sdWidth: 720, sdHeight: 1280 },
  '16:9': { label: '16:9', ratio: 16 / 9, hdWidth: 1920, hdHeight: 1080, sdWidth: 1280, sdHeight: 720 },
  '1:1': { label: '1:1', ratio: 1, hdWidth: 1080, hdHeight: 1080, sdWidth: 720, sdHeight: 720 },
};

const QUALITY_PROFILES = {
  low: { maxDpr: 0.72, maxPixels: 210_000, lod: 2 },
  medium: { maxDpr: 1.0, maxPixels: 360_000, lod: 1 },
  high: { maxDpr: 1.5, maxPixels: 1_050_000, lod: 0 },
};

export function createChromaStage(canvas, initialPreset, initialParams = {}) {
  // antialias:false & preserveDrawingBuffer:false unlock 2x GPU throughput on tile-based mobile GPUs
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = false;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, 9 / 16, 0.1, 95);

  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 4.2;
  controls.maxDistance = 24;
  controls.rotateSpeed = 0.9;
  controls.zoomSpeed = 0.95;
  controls.touches = {
    ONE: T.TOUCH.ROTATE,
    TWO: T.TOUCH.DOLLY_ROTATE,
  };

  // Studio 3-point lighting rig
  const sun = new T.DirectionalLight(0xffeed8, 1.85);
  sun.position.set(-5, 10, 6);
  const hemi = new T.HemisphereLight(0xf6f9ff, 0x8d97a8, 1.35);
  const glow = new T.PointLight(0xff8c2b, 8, 9, 1.5);
  glow.position.set(0, 1.35, 0.15);
  scene.add(sun, hemi, glow);

  // Dark Studio Grid Floor (visible ONLY in 'studio' mode)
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

  // Small 3-slot LRU cache for instant zero-hitch switching between recent presets
  const fxCache = new Map();
  function takeCachedFX(key, cfg) {
    if (fxCache.has(key)) {
      const hit = fxCache.get(key);
      fxCache.delete(key);
      return hit;
    }
    return createVFX(cfg);
  }
  function stashFX(key, instance) {
    if (!key || !instance) return;
    instance.group.removeFromParent();
    fxCache.delete(key);
    fxCache.set(key, instance);
    if (fxCache.size > 3) {
      const oldestKey = fxCache.keys().next().value;
      fxCache.get(oldestKey)?.dispose();
      fxCache.delete(oldestKey);
    }
  }

  let currentPreset = initialPreset;
  let currentParams = {
    tintHex: '',
    tintStrength: 0,
    speed: 1,
    scale: 1,
    intensity: 1,
    cameraAngle: 0,
    offsetX: 0,
    offsetY: 0,
    ...initialParams,
  };

  let secondaryPreset = null;
  let secondaryScale = 0.85;
  let fx2 = null;
  let config2 = null;

  let bgMode = 'green';
  let qualityMode = 'medium';
  let aspectMode = '9:16';
  let activeRig = 'hero';
  let autoOrbit = false;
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
  let adaptiveScale = 1.0;
  let govElapsed = 0;
  let govFrames = 0;
  let lastTimeNotify = 0;
  let onTimeUpdate = null;
  let onFpsUpdate = null;

  function applyBackgroundState() {
    const mode = BG_MODES[bgMode] || BG_MODES.green;
    if (mode.isChroma || mode.isSceneComposite) {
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

  function applyCameraRig(rigKey = 'hero') {
    const rig = CAMERA_RIGS[rigKey] || CAMERA_RIGS.hero;
    activeRig = rigKey;
    controls.target.set(...rig.target);
    camera.position.set(...rig.pos);
    currentParams.cameraAngle = 0;
    controls.update();
  }

  function resetCamera(azimuthDeg = 0) {
    applyCameraRig('hero');
    if (azimuthDeg) setCameraAngle(azimuthDeg);
  }

  function setCameraAngle(azimuthDeg) {
    currentParams.cameraAngle = azimuthDeg;
    const offset = camera.position.clone().sub(controls.target);
    const horiz = Math.hypot(offset.x, offset.z) || 10.2;
    const rad = (azimuthDeg * Math.PI) / 180;
    camera.position.set(
      controls.target.x + Math.sin(rad) * horiz,
      camera.position.y,
      controls.target.z + Math.cos(rad) * horiz
    );
    controls.update();
  }

  function setAutoOrbit(flag) {
    autoOrbit = Boolean(flag);
    controls.autoRotate = autoOrbit;
    controls.autoRotateSpeed = 2.4;
  }

  function applyPositionOffsets() {
    const ox = Number(currentParams.offsetX || 0);
    const oy = Number(currentParams.offsetY || 0);
    if (fx) {
      fx.group.position.x = ox;
      fx.group.position.y = oy;
    }
    if (fx2) {
      fx2.group.position.x = ox;
      fx2.group.position.y = oy;
    }
  }

  function rebuildSecondary() {
    if (fx2) {
      fx2.dispose();
      fx2 = null;
    }
    config2 = null;
    if (!secondaryPreset) return;
    config2 = buildEffectConfig(
      secondaryPreset,
      { ...currentParams, scale: (currentParams.scale ?? 1) * secondaryScale },
      'low'
    );
    fx2 = createVFX(config2);
    scene.add(fx2.group);
    applyPositionOffsets();
  }

  function setSecondaryPreset(presetOrNull, scale = secondaryScale) {
    secondaryPreset = presetOrNull || null;
    secondaryScale = Math.max(0.4, Math.min(1.6, Number(scale) || 0.85));
    rebuildSecondary();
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
      if (fx) stashFX(rebuildKey, fx);
      fx = takeCachedFX(nextKey, config);
      scene.add(fx.group);
      rebuildKey = nextKey;
      glow.color.set(config.colors[1] || '#ffffff');
      adaptiveScale = 1.0;
      govElapsed = 0;
      govFrames = 0;
      resize();
    }
    fx.setTransform(config.scale, config.height, config.rate, config.girth, config.stretch);
    applyPositionOffsets();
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
      if (secondaryPreset) rebuildSecondary();
    } else if (config && fx) {
      config = buildEffectConfig(currentPreset, currentParams, qualityMode);
      fx.setTransform(config.scale, config.height, config.rate, config.girth, config.stretch);
      if (fx2 && config2) {
        config2 = buildEffectConfig(
          secondaryPreset,
          { ...currentParams, scale: (currentParams.scale ?? 1) * secondaryScale },
          'low'
        );
        fx2.setTransform(config2.scale, config2.height, config2.rate, config2.girth, config2.stretch);
      }
      applyPositionOffsets();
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
    adaptiveScale = 1.0;
    govElapsed = 0;
    govFrames = 0;
    // Clear cache when quality LOD tier changes
    for (const inst of fxCache.values()) inst.dispose();
    fxCache.clear();
    loadEffect(currentPreset, currentParams, false);
    if (secondaryPreset) rebuildSecondary();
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
    const baseDpr = Math.min(
      window.devicePixelRatio || 1,
      profile.maxDpr,
      Math.sqrt(profile.maxPixels / Math.max(1, w * h))
    );
    const dpr = Math.max(0.55, baseDpr * adaptiveScale);
    camera.aspect = w / h;
    camera.fov = 36 + Math.max(0, 1 - camera.aspect) * 14;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
  }

  function stepAt(t) {
    if (!fx || !config) return;
    const w = windAt(config, t);
    fx.update(t, w);
    if (fx2 && config2) {
      fx2.update(t, w);
    }
    const scalePower = (config.size ?? 1) * (config.scale ?? 1);
    glow.position.set(currentParams.offsetX || 0, 1.2 * scalePower + (config.height ?? 0) + (currentParams.offsetY || 0), 0.14);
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
    const activeCfg = options.forceCinema ? { ...config, quality: 'standard' } : config;

    if (transparent || mode.isSceneComposite) {
      scene.background = null;
      scene.fog = null;
      studioGroup.visible = false;
      renderer.setClearColor(0x000000, 0);
      film.draw(scene, camera, t, activeCfg, true, 0, 0, null);
    } else if (mode.isChroma) {
      scene.background = null;
      scene.fog = null;
      studioGroup.visible = false;
      renderer.setClearColor(0x000000, 0);
      film.draw(scene, camera, t, activeCfg, true, 0, 0, mode.rgb);
    } else {
      scene.background = new T.Color(0x10151c);
      scene.fog = new T.Fog(0x10151c, 14, 52);
      studioGroup.visible = true;
      renderer.setClearColor(0x10151c, 1);
      film.draw(scene, camera, t, activeCfg, false, 0, 0, null);
    }
  }

  function beginOfflineCapture(width, height, { transparent = false, captureBg = bgMode } = {}) {
    if (baking) throw new Error('An export capture is already running.');
    baking = true;
    const oldRatio = renderer.getPixelRatio();
    const oldAspect = camera.aspect;
    const oldFov = camera.fov;
    const resolvedBg = captureBg === 'scene' ? 'green' : captureBg;

    camera.aspect = width / height;
    camera.fov = 36 + Math.max(0, 1 - camera.aspect) * 14;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);

    return {
      drawAt(t) {
        if (autoOrbit) controls.update();
        renderFrame(t, { transparent, bgMode: resolvedBg, forceCinema: true });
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

  function getDuration() {
    return config ? Math.max(0.5, config.duration / ((config.energy ?? 1) * (config.rate ?? 1))) : 4;
  }

  function triggerReplay() {
    simTime = 0;
    playing = true;
    onTimeUpdate?.(0, getDuration());
  }

  function scrubTo(normalized) {
    const span = getDuration();
    simTime = Math.max(0, Math.min(0.999, Number(normalized) || 0)) * span;
    onTimeUpdate?.(simTime, span);
  }

  function loop(ts) {
    if (destroyed) return;
    rafId = requestAnimationFrame(loop);
    if (baking || document.hidden) {
      lastFrameTs = 0;
      return;
    }

    const dt = lastFrameTs ? Math.min(0.055, (ts - lastFrameTs) / 1000) : 0.016;
    lastFrameTs = ts;
    if (dt > 0) {
      fpsAvg = fpsAvg * 0.90 + (1 / dt) * 0.10;
      onFpsUpdate?.(Math.round(fpsAvg));

      // Adaptive dynamic resolution governor: keeps mid-range mobile devices butter-smooth!
      govElapsed += dt;
      govFrames += 1;
      if (govElapsed >= 1.15) {
        const measured = govFrames / govElapsed;
        const prevScale = adaptiveScale;
        if (measured < 38 && adaptiveScale > 0.62) {
          adaptiveScale = Math.max(0.62, adaptiveScale - (measured < 26 ? 0.16 : 0.09));
          if (fx && measured < 28 && fx.lod < 2) fx.setLOD(fx.lod + 1);
        } else if (measured > 55 && adaptiveScale < 1.0) {
          adaptiveScale = Math.min(1.0, adaptiveScale + 0.06);
        }
        if (Math.abs(adaptiveScale - prevScale) > 0.01) resize();
        govElapsed = 0;
        govFrames = 0;
      }
    }

    controls.update();
    if (playing && config) {
      const span = getDuration();
      simTime = (simTime + dt) % span;
      // Throttle DOM timeline updates to ~16 Hz to prevent main-thread layout thrash
      if (ts - lastTimeNotify > 62) {
        lastTimeNotify = ts;
        onTimeUpdate?.(simTime, span);
      }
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
    setSecondaryPreset,
    getSecondaryPreset: () => secondaryPreset,
    getSecondaryScale: () => secondaryScale,
    updateParams,
    setBackground,
    setQuality,
    setAspect,
    applyCameraRig,
    getCameraRig: () => activeRig,
    setAutoOrbit,
    isAutoOrbit: () => autoOrbit,
    setCameraAngle,
    resetCamera,
    triggerReplay,
    scrubTo,
    resize,
    beginOfflineCapture,
    captureSingleFrame,
    getCanvas: () => canvas,
    getDuration,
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
      fx2?.dispose();
      for (const inst of fxCache.values()) inst.dispose();
      fxCache.clear();
      film.dispose();
      renderer.dispose();
    },
  };
}

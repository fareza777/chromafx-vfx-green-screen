import * as T from 'three';

const _c = new T.Color();
const _hsl = { h: 0, s: 0, l: 0 };

/**
 * Shift a palette of hex colors cleanly by hue offset (degrees) and tint blend.
 * tintColorHex = null/empty means original palette; otherwise blends hue/sat toward tint.
 */
export function applyColorTint(baseColors, tintHex = '', tintStrength = 0) {
  if (!tintHex || tintStrength <= 0.01) return [...baseColors];
  const target = new T.Color(tintHex);
  const tHsl = { h: 0, s: 0, l: 0 };
  target.getHSL(tHsl);
  const blend = Math.max(0, Math.min(1, tintStrength));

  return baseColors.map((hex, idx) => {
    _c.set(hex);
    _c.getHSL(_hsl);
    // Keep highlight core bright while shifting primary & mid hues cleanly
    const corePreserve = idx === baseColors.length - 1 ? 0.55 : 1.0;
    const w = blend * corePreserve;
    // Shortest-path circular hue interpolation
    let dh = tHsl.h - _hsl.h;
    if (dh > 0.5) dh -= 1;
    if (dh < -0.5) dh += 1;
    const h = (_hsl.h + dh * w + 1) % 1;
    const s = Math.min(1, _hsl.s * (1 - w * 0.4) + tHsl.s * (w * 0.6));
    const l = _hsl.l;
    _c.setHSL(h, s, l);
    return '#' + _c.getHexString();
  });
}

/**
 * Build a complete Eteru createVFX + film config from a curated preset and user studio params.
 */
export function buildEffectConfig(preset, params = {}, qualityMode = 'medium') {
  const speed = Math.max(0.25, Math.min(2.5, Number(params.speed ?? 1)));
  const scale = Math.max(0.4, Math.min(2.2, Number(params.scale ?? 1)));
  const intensity = Math.max(0.35, Math.min(2.0, Number(params.intensity ?? 1)));
  const tintHex = params.tintHex || '';
  const tintStrength = Number(params.tintStrength ?? 0);

  const colors = applyColorTint(preset.colors, tintHex, tintStrength);
  const qualityTag = qualityMode === 'low' ? 'eco' : qualityMode === 'medium' ? 'mobile' : 'standard';
  const lod = qualityMode === 'low' ? 2 : qualityMode === 'medium' ? 1 : 0;

  return {
    ...preset,
    short: preset.title,
    colors,
    style: 'cinematic',
    quality: qualityTag,
    lod,
    seed: preset.seed ?? preset.id,
    main: true,
    mods: preset.mods || [],
    scale,
    height: preset.height ?? 0,
    rate: speed,
    energy: preset.energy ?? 1,
    repeat: true,
    density: (preset.density ?? 1) * (0.7 + intensity * 0.3),
    turbulence: preset.turbulence ?? 0.65,
    wind: preset.wind ?? 0.35,
    direction: preset.direction ?? 0,
    gusts: preset.gusts ?? 0.25,
    bloom: 0.45 + intensity * 0.45,
    exposure: 0.78 + intensity * 0.32,
    lightingPower: 0.8 + intensity * 0.4,
    heat: 0.45 * intensity,
    saturation: 1.04,
    contrast: 1.02,
    vignette: 0,
    fringe: 0,
    softness: 0,
    facets: 0,
    resolve: 0.94,
    air: 0.35,
    lensBlur: 0.4,
    outline: 0,
    levels: 5,
    girth: preset.girth ?? 1,
    stretch: preset.stretch ?? 1,
  };
}

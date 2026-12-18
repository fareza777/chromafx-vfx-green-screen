import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { PhoneMockup } from './components/PhoneMockup';

// =============================================================================
// 1. GOOGLE PLAY APP ICON (512 × 512 px)
// =============================================================================
export const AppIcon512: React.FC = () => (
  <AbsoluteFill
    style={{
      background: 'radial-gradient(circle at 50% 45%, #0c2a21 0%, #060e12 72%, #04070b 100%)',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    }}
  >
    {/* Subtle emerald studio corner glow */}
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background:
          'radial-gradient(circle at 22% 18%, rgba(0,255,118,0.22), transparent 46%), radial-gradient(circle at 82% 84%, rgba(0,153,255,0.20), transparent 48%)',
      }}
    />
    <Img
      src={staticFile('gui/chromafx_hero_icon.jpg')}
      style={{
        width: 512,
        height: 512,
        objectFit: 'cover',
        transform: 'scale(1.06)',
      }}
    />
    {/* Precision optical glass rim highlight */}
    <div
      style={{
        position: 'absolute',
        inset: 0,
        boxShadow: 'inset 0 0 0 8px rgba(0, 255, 118, 0.22), inset 0 6px 24px rgba(255,255,255,0.12)',
      }}
    />
  </AbsoluteFill>
);

// =============================================================================
// 2. GOOGLE PLAY FEATURE GRAPHIC BANNER (1024 × 500 px)
// =============================================================================
export const FeatureBanner: React.FC = () => {
  const icons = [
    'gui/icon_cat_fire.png',
    'gui/icon_cat_explosions.png',
    'gui/icon_cat_lightning.png',
    'gui/icon_cat_water.png',
    'gui/icon_cat_scifi.png',
  ];

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(125deg, #060b14 0%, #0a1f1b 46%, #07131f 100%)',
        fontFamily: 'Outfit, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Architectural Grid + Radial Glows */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'linear-gradient(rgba(0,255,118,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,118,0.06) 1px, transparent 1px)',
          backgroundSize: '42px 42px',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: -60,
          top: -90,
          width: 620,
          height: 620,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(0,255,106,0.34) 0%, rgba(255,115,29,0.14) 45%, transparent 70%)',
          filter: 'blur(30px)',
        }}
      />

      {/* Left Column: High-Impact ASO Typography & Brand */}
      <div
        style={{
          position: 'absolute',
          left: 54,
          top: 42,
          bottom: 42,
          width: 560,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          zIndex: 4,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Img
            src={staticFile('gui/chromafx_hero_icon.jpg')}
            style={{
              width: 58,
              height: 58,
              borderRadius: 15,
              border: '2px solid #00FF73',
              boxShadow: '0 6px 20px rgba(0,255,115,0.35)',
            }}
          />
          <div>
            <div
              style={{
                fontSize: 28,
                fontWeight: 900,
                letterSpacing: '0.06em',
                color: '#FFFFFF',
                lineHeight: 1,
              }}
            >
              CHROMAFX
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: '#6EFFB0', letterSpacing: '0.14em', marginTop: 4 }}>
              BY F7 DEVELOPER
            </div>
          </div>
        </div>

        <div>
          <div
            style={{
              fontSize: 60,
              fontWeight: 900,
              lineHeight: 0.98,
              letterSpacing: '-0.025em',
              color: '#FFFFFF',
              textTransform: 'uppercase',
            }}
          >
            3D{' '}
            <span
              style={{
                background: 'linear-gradient(105deg, #4DFF9B 0%, #00FF6A 55%, #00E5FF 100%)',
                WebkitBackgroundClip: 'text',
                color: 'transparent',
              }}
            >
              GREEN SCREEN
            </span>
            <br />
            VFX OVERLAYS
          </div>
          <div
            style={{
              marginTop: 14,
              fontFamily: 'Space Grotesk, sans-serif',
              fontSize: 20,
              fontWeight: 600,
              color: '#C7D6EA',
            }}
          >
            96 Real-Time 3D Effects · 1080p 60FPS Export · Alpha PNG
          </div>
        </div>

        {/* Floating Blender-baked 3D Category Emblems + Chroma Badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 14px',
              borderRadius: 999,
              background: 'rgba(10, 19, 32, 0.86)',
              border: '1.5px solid rgba(0, 255, 118, 0.45)',
            }}
          >
            {icons.map((ic) => (
              <Img key={ic} src={staticFile(ic)} style={{ width: 32, height: 32 }} />
            ))}
          </div>
          <div
            style={{
              padding: '10px 18px',
              borderRadius: 999,
              background: '#00D96B',
              color: '#031F10',
              fontSize: 16,
              fontWeight: 900,
              letterSpacing: '0.04em',
            }}
          >
            60 FPS · ZERO LAG
          </div>
        </div>
      </div>

      {/* Right Column: Dual Angled 3D Smartphones with Live ChromaFX Captures */}
      <div style={{ position: 'absolute', right: 170, top: 30, zIndex: 2 }}>
        <PhoneMockup
          imageSrc="captures/cap_05_explosion_scrub.png"
          width={215}
          height={430}
          rotateDeg={-10}
          glowColor="#FF6A00"
        />
      </div>
      <div style={{ position: 'absolute', right: 26, top: 14, zIndex: 3 }}>
        <PhoneMockup
          imageSrc="captures/cap_01_fire_green.png"
          width={235}
          height={470}
          rotateDeg={6}
          glowColor="#00FF6A"
        />
      </div>
    </AbsoluteFill>
  );
};

// =============================================================================
// 3. EIGHT (8) BESPOKE PLAY STORE SCREENSHOTS (1080 × 1920 px — ENGLISH)
// =============================================================================
interface ShotConfig {
  eyebrow: string;
  headlineTop: string;
  headlineAccent: string;
  subline: string;
  accentColor: string;
  bgGradient: string;
  phoneImage: string;
  secondaryPhone?: string;
  rotateDeg?: number;
  badgeRow?: string[];
  showCategoryIcons?: boolean;
  showChromaSwatches?: boolean;
  showComboDiagram?: boolean;
  showTimelineCallout?: boolean;
  showCameraRigs?: boolean;
  showTintSwatches?: boolean;
  showExportBadges?: boolean;
}

const SHOTS: Record<string, ShotConfig> = {
  shot01: {
    eyebrow: 'CHROMAFX · 3D VFX STUDIO',
    headlineTop: 'INSTANT 3D',
    headlineAccent: 'GREEN SCREEN',
    subline: 'Create & export studio-grade 3D overlays for your video edits in seconds.',
    accentColor: '#00FF73',
    bgGradient: 'linear-gradient(165deg, #061210 0%, #0a1f1b 45%, #070d16 100%)',
    phoneImage: 'captures/cap_01_fire_green.png',
    rotateDeg: -2,
    badgeRow: ['96 REAL-TIME 3D VFX', 'PIXEL-PURE #00FF00', '60 FPS'],
  },
  shot02: {
    eyebrow: 'CURATED CLEAN 3D LIBRARY',
    headlineTop: '96 REAL-TIME',
    headlineAccent: '3D EFFECTS',
    subline: 'Fire, Explosions, Lightning, Water, Smoke, Sci-Fi & Kinetic Particles.',
    accentColor: '#38BDF8',
    bgGradient: 'linear-gradient(165deg, #070d1c 0%, #0d1d38 48%, #070b14 100%)',
    phoneImage: 'captures/cap_02_lightning_presets.png',
    rotateDeg: 2,
    showCategoryIcons: true,
  },
  shot03: {
    eyebrow: '1-TAP CHROMA SWITCHER',
    headlineTop: 'GREEN, BLUE',
    headlineAccent: '& BLACK KEY',
    subline: 'Switch instantly between pure chroma backgrounds or live studio scene preview.',
    accentColor: '#00E5FF',
    bgGradient: 'linear-gradient(165deg, #06101b 0%, #0b2135 45%, #060a12 100%)',
    phoneImage: 'captures/cap_03b_scene_composite.png',
    secondaryPhone: 'captures/cap_03a_blue_water.png',
    rotateDeg: 4,
    showChromaSwatches: true,
  },
  shot04: {
    eyebrow: 'PRO COMPOSITING ENGINE',
    headlineTop: 'STACK DUAL',
    headlineAccent: '3D COMBO FX',
    subline: 'Layer Fire + Sparks, Lightning + Smoke, or Explosions + Shockwaves live.',
    accentColor: '#FF8A2B',
    bgGradient: 'linear-gradient(165deg, #160c06 0%, #2b1409 45%, #0b0910 100%)',
    phoneImage: 'captures/cap_04_combo_fx.png',
    rotateDeg: -2,
    showComboDiagram: true,
  },
  shot05: {
    eyebrow: 'FRAME-ACCURATE CONTROL',
    headlineTop: 'SCRUB EVERY',
    headlineAccent: 'PEAK FRAME',
    subline: 'Freeze the exact explosion flash or lightning bolt and export razor-sharp PNGs.',
    accentColor: '#F59E0B',
    bgGradient: 'linear-gradient(165deg, #140d05 0%, #24170a 48%, #080b12 100%)',
    phoneImage: 'captures/cap_05_explosion_scrub.png',
    rotateDeg: 2,
    showTimelineCallout: true,
  },
  shot06: {
    eyebrow: 'CINEMA VIEWPORT',
    headlineTop: '360° 3D',
    headlineAccent: 'CAMERA RIGS',
    subline: '1-finger orbit, Hero / Front / Low / Top camera angles & 360° auto-orbit.',
    accentColor: '#A855F7',
    bgGradient: 'linear-gradient(165deg, #110820 0%, #1f103d 48%, #080b14 100%)',
    phoneImage: 'captures/cap_06_scifi_rigs.png',
    rotateDeg: -2,
    showCameraRigs: true,
  },
  shot07: {
    eyebrow: 'TACTILE 3D HARDWARE UI',
    headlineTop: 'CUSTOM COLOR',
    headlineAccent: '& GLOW TINT',
    subline: 'Fine-tune color tint, speed, scale, glow intensity & position in real time.',
    accentColor: '#00F0FF',
    bgGradient: 'linear-gradient(165deg, #06141b 0%, #0b2636 48%, #070b13 100%)',
    phoneImage: 'captures/cap_07_custom_studio.png',
    rotateDeg: 2,
    showTintSwatches: true,
  },
  shot08: {
    eyebrow: 'READY FOR ANY VIDEO EDITOR',
    headlineTop: '1-TAP GALLERY',
    headlineAccent: '1080P EXPORT',
    subline: 'Export smooth MP4/WebM video clips, transparent Alpha PNGs & 4×4 sprite sheets.',
    accentColor: '#00FF73',
    bgGradient: 'linear-gradient(165deg, #05140e 0%, #0a291c 46%, #070c14 100%)',
    phoneImage: 'captures/cap_08_export_deck.png',
    rotateDeg: 0,
    showExportBadges: true,
  },
};

export const PlayStoreScreenshot: React.FC<{ shotKey: keyof typeof SHOTS }> = ({ shotKey }) => {
  const cfg = SHOTS[shotKey];
  const allCatIcons = [
    { src: 'gui/icon_cat_fire.png', label: 'Fire' },
    { src: 'gui/icon_cat_explosions.png', label: 'Blasts' },
    { src: 'gui/icon_cat_lightning.png', label: 'Bolts' },
    { src: 'gui/icon_cat_water.png', label: 'Water' },
    { src: 'gui/icon_cat_smoke.png', label: 'Smoke' },
    { src: 'gui/icon_cat_scifi.png', label: 'Sci-Fi' },
    { src: 'gui/icon_cat_particles.png', label: 'Sparks' },
  ];

  return (
    <AbsoluteFill
      style={{
        background: cfg.bgGradient,
        fontFamily: 'Outfit, sans-serif',
        color: '#FFFFFF',
        overflow: 'hidden',
      }}
    >
      {/* Subtle Studio Grid Overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `linear-gradient(${cfg.accentColor}12 1px, transparent 1px), linear-gradient(90deg, ${cfg.accentColor}12 1px, transparent 1px)`,
          backgroundSize: '56px 56px',
        }}
      />

      {/* Dramatic Top & Bottom Energy Halos */}
      <div
        style={{
          position: 'absolute',
          top: -220,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 960,
          height: 700,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${cfg.accentColor}30 0%, transparent 68%)`,
          filter: 'blur(40px)',
        }}
      />

      {/* Header Marketing Copy Block — HUGE, BOLD, HIGH CONTRAST */}
      <div
        style={{
          position: 'relative',
          zIndex: 5,
          padding: '74px 62px 0',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 16,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 24px',
            borderRadius: 999,
            background: 'rgba(8, 15, 26, 0.82)',
            border: `2px solid ${cfg.accentColor}88`,
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: '0.14em',
            color: cfg.accentColor,
          }}
        >
          <span style={{ width: 12, height: 12, borderRadius: '50%', background: cfg.accentColor }} />
          {cfg.eyebrow}
        </div>

        <div
          style={{
            fontSize: 94,
            fontWeight: 900,
            lineHeight: 0.96,
            letterSpacing: '-0.03em',
            textTransform: 'uppercase',
            textShadow: '0 10px 28px rgba(0,0,0,0.45)',
          }}
        >
          {cfg.headlineTop}
          <br />
          <span style={{ color: cfg.accentColor }}>{cfg.headlineAccent}</span>
        </div>

        <div
          style={{
            fontFamily: 'Space Grotesk, sans-serif',
            fontSize: 31,
            fontWeight: 600,
            lineHeight: 1.32,
            color: '#D5E1F0',
            maxWidth: 920,
          }}
        >
          {cfg.subline}
        </div>

        {/* Feature-Specific Custom Graphic Accents */}
        {cfg.badgeRow && (
          <div style={{ display: 'flex', gap: 14, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            {cfg.badgeRow.map((b) => (
              <div
                key={b}
                style={{
                  padding: '12px 24px',
                  borderRadius: 999,
                  background: 'rgba(0, 255, 115, 0.16)',
                  border: '2px solid rgba(0, 255, 115, 0.65)',
                  fontSize: 23,
                  fontWeight: 800,
                  color: '#FFFFFF',
                }}
              >
                {b}
              </div>
            ))}
          </div>
        )}

        {cfg.showCategoryIcons && (
          <div style={{ display: 'flex', gap: 12, marginTop: 8, justifyContent: 'center' }}>
            {allCatIcons.map((item) => (
              <div
                key={item.label}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                  padding: '10px 12px',
                  borderRadius: 18,
                  background: 'rgba(10, 18, 32, 0.88)',
                  border: '1.5px solid rgba(56, 189, 248, 0.42)',
                }}
              >
                <Img src={staticFile(item.src)} style={{ width: 64, height: 64 }} />
                <span style={{ fontSize: 18, fontWeight: 800, color: '#E2EEFA' }}>{item.label}</span>
              </div>
            ))}
          </div>
        )}

        {cfg.showChromaSwatches && (
          <div style={{ display: 'flex', gap: 14, marginTop: 8 }}>
            {[
              { name: 'GREEN #00FF00', col: '#00FF00' },
              { name: 'BLUE #0000FF', col: '#0044FF' },
              { name: 'BLACK BLEND', col: '#05080F' },
              { name: 'LIVE SCENE', col: '#475569' },
            ].map((sw) => (
              <div
                key={sw.name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '11px 18px',
                  borderRadius: 999,
                  background: 'rgba(8, 15, 26, 0.90)',
                  border: '2px solid rgba(255,255,255,0.22)',
                  fontSize: 20,
                  fontWeight: 800,
                }}
              >
                <span style={{ width: 22, height: 22, borderRadius: '50%', background: sw.col, border: '2px solid #fff' }} />
                {sw.name}
              </div>
            ))}
          </div>
        )}

        {cfg.showComboDiagram && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              marginTop: 8,
              padding: '14px 28px',
              borderRadius: 24,
              background: 'rgba(16, 12, 10, 0.88)',
              border: '2px solid #FF8A2B',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 900 }}>
              <Img src={staticFile('gui/icon_cat_fire.png')} style={{ width: 46, height: 46 }} />
              LAYER 1: FIRE
            </div>
            <div style={{ fontSize: 34, fontWeight: 900, color: '#FF8A2B' }}>+</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 900 }}>
              <Img src={staticFile('gui/icon_cat_particles.png')} style={{ width: 46, height: 46 }} />
              LAYER 2: SPARKS
            </div>
          </div>
        )}

        {cfg.showTimelineCallout && (
          <div
            style={{
              width: 820,
              marginTop: 10,
              padding: '16px 26px',
              borderRadius: 999,
              background: 'rgba(12, 16, 26, 0.92)',
              border: '2px solid #F59E0B',
              display: 'flex',
              alignItems: 'center',
              gap: 20,
            }}
          >
            <span style={{ fontSize: 24, fontWeight: 900, color: '#F59E0B' }}>PEAK IMPACT</span>
            <div style={{ flex: 1, height: 18, borderRadius: 99, background: '#1e293b', position: 'relative' }}>
              <div style={{ width: '58%', height: '100%', borderRadius: 99, background: 'linear-gradient(90deg,#f59e0b,#ffdf6b)' }} />
              <Img
                src={staticFile('gui/slider_knob.png')}
                style={{ position: 'absolute', left: '54%', top: -18, width: 54, height: 54 }}
              />
            </div>
            <span style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 24, fontWeight: 800 }}>3.15s</span>
          </div>
        )}

        {cfg.showCameraRigs && (
          <div style={{ display: 'flex', gap: 14, marginTop: 8 }}>
            {['9:16 VERTICAL', '16:9 WIDE', '1:1 SQUARE', '360° ORBIT'].map((r, i) => (
              <div
                key={r}
                style={{
                  padding: '12px 22px',
                  borderRadius: 16,
                  background: i === 3 ? '#A855F7' : 'rgba(14, 16, 30, 0.88)',
                  border: '2px solid rgba(168, 85, 247, 0.72)',
                  fontSize: 22,
                  fontWeight: 800,
                }}
              >
                {r}
              </div>
            ))}
          </div>
        )}

        {cfg.showTintSwatches && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 8 }}>
            {['#FF6B1A', '#00E5FF', '#00E676', '#A855F7', '#FF2E54', '#FFD166'].map((hex, i) => (
              <div
                key={hex}
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: '50%',
                  background: hex,
                  border: i === 1 ? '5px solid #FFFFFF' : '3px solid rgba(255,255,255,0.4)',
                  boxShadow: i === 1 ? `0 0 28px ${hex}` : 'none',
                }}
              />
            ))}
          </div>
        )}

        {cfg.showExportBadges && (
          <div style={{ display: 'flex', gap: 16, marginTop: 8 }}>
            {[
              { title: '1080p · 60FPS', sub: 'MP4 / WebM Video', hi: true },
              { title: 'ALPHA PNG', sub: 'True Transparency', hi: false },
              { title: '4×4 SHEET', sub: '16-Frame Atlas', hi: false },
            ].map((b) => (
              <div
                key={b.title}
                style={{
                  padding: '14px 24px',
                  borderRadius: 20,
                  background: b.hi ? 'linear-gradient(135deg,#00c965,#008c47)' : 'rgba(10, 18, 30, 0.90)',
                  border: `2px solid ${b.hi ? '#7affb5' : 'rgba(0,255,118,0.45)'}`,
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 26, fontWeight: 900 }}>{b.title}</div>
                <div style={{ fontSize: 18, fontWeight: 600, opacity: 0.9 }}>{b.sub}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main 3D Phone Mockup Showcase */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: -55,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          zIndex: 4,
        }}
      >
        {cfg.secondaryPhone && (
          <div style={{ marginRight: -135, marginBottom: 40, zIndex: 2 }}>
            <PhoneMockup
              imageSrc={cfg.secondaryPhone}
              width={490}
              height={980}
              rotateDeg={-9}
              glowColor="#0055FF"
            />
          </div>
        )}
        <div style={{ zIndex: 3 }}>
          <PhoneMockup
            imageSrc={cfg.phoneImage}
            width={cfg.secondaryPhone ? 530 : 620}
            height={cfg.secondaryPhone ? 1060 : 1240}
            rotateDeg={cfg.rotateDeg || 0}
            glowColor={cfg.accentColor}
          />
        </div>
      </div>

      {/* Subtle Bottom F7 Brand Watermark Pill */}
      <div
        style={{
          position: 'absolute',
          bottom: 24,
          right: 34,
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 16px',
          borderRadius: 999,
          background: 'rgba(7, 6, 12, 0.85)',
          border: '1.5px solid rgba(255,255,255,0.18)',
        }}
      >
        <Img src={staticFile('brand/f7_mark.svg')} style={{ width: 26, height: 'auto' }} />
        <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: '0.12em', color: '#E2E8F0' }}>CHROMAFX</span>
      </div>
    </AbsoluteFill>
  );
};

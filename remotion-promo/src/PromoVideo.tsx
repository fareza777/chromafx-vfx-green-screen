import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { PhoneMockup } from './components/PhoneMockup';

// =============================================================================
// CHROMAFX — FULL-HOOK REMOTION 4 PROMO TRAILER (22s = 660 frames @ 30fps)
// Responsive layout for BOTH Landscape (1920×1080) & Vertical (1080×1920)
// 100% English, Zero Third-Party Trademarks, Zero Music (Non-Musical Foley SFX)
// =============================================================================

const FlashCut: React.FC<{ start: number; color?: string }> = ({ start, color = '#00FF73' }) => {
  const frame = useCurrentFrame();
  const rel = frame - start;
  if (rel < 0 || rel > 10) return null;
  const opacity = interpolate(rel, [0, 2, 10], [0, 0.65, 0], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle, #ffffff 0%, ${color} 60%, transparent 100%)`,
        opacity,
        pointerEvents: 'none',
        zIndex: 50,
      }}
    />
  );
};

// Scene 1: 0–90f (0.0s–3.0s) — HIGH-RETENTION HOOK!
const HookScene: React.FC<{ vertical: boolean }> = ({ vertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slam1 = spring({ frame, fps, config: { damping: 14, stiffness: 220 } });
  const phase2 = frame >= 44;
  const slam2 = spring({ frame: Math.max(0, frame - 44), fps, config: { damping: 12, stiffness: 240 } });

  return (
    <AbsoluteFill style={{ background: '#050910', fontFamily: 'Outfit, sans-serif', overflow: 'hidden' }}>
      {/* Live Animated 3D Fire Tornado on Green Screen blasting behind the hook */}
      <AbsoluteFill
        style={{
          opacity: phase2 ? 0.92 : 0.25,
          transform: `scale(${interpolate(frame, [0, 90], [1.12, 1.0])})`,
        }}
      >
        <OffthreadVideo
          src={staticFile('clips/clip_fire_green.mp4')}
          muted
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </AbsoluteFill>

      {/* Dark Vignette Readability Overlay */}
      <AbsoluteFill
        style={{
          background: phase2
            ? 'radial-gradient(circle, rgba(4,10,16,0.38) 0%, rgba(4,10,16,0.78) 100%)'
            : 'linear-gradient(180deg, rgba(5,9,16,0.88), rgba(5,9,16,0.80))',
        }}
      />

      {!phase2 ? (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: 64, textAlign: 'center' }}>
          <div
            style={{
              transform: `scale(${interpolate(slam1, [0, 1], [1.35, 1])})`,
              opacity: slam1,
            }}
          >
            <div
              style={{
                fontSize: vertical ? 38 : 34,
                fontWeight: 800,
                letterSpacing: '0.18em',
                color: '#FF5A36',
                marginBottom: 18,
              }}
            >
              TIRED OF BORING EDITS?
            </div>
            <div
              style={{
                fontSize: vertical ? 112 : 118,
                fontWeight: 900,
                lineHeight: 0.95,
                letterSpacing: '-0.03em',
                color: '#FFFFFF',
                textTransform: 'uppercase',
              }}
            >
              STOP USING
              <br />
              <span style={{ color: '#94A3B8', textDecoration: 'line-through', textDecorationColor: '#EF4444' }}>
                FLAT 2D
              </span>{' '}
              OVERLAYS
            </div>
          </div>
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: 64, textAlign: 'center' }}>
          <div
            style={{
              transform: `scale(${interpolate(slam2, [0, 1], [0.68, 1])})`,
              opacity: slam2,
            }}
          >
            <div
              style={{
                display: 'inline-block',
                padding: '10px 28px',
                borderRadius: 999,
                background: '#00FF6A',
                color: '#031F10',
                fontSize: vertical ? 30 : 28,
                fontWeight: 900,
                letterSpacing: '0.12em',
                marginBottom: 22,
              }}
            >
              CHROMAFX · REAL-TIME WEBGL 2
            </div>
            <div
              style={{
                fontSize: vertical ? 128 : 138,
                fontWeight: 900,
                lineHeight: 0.94,
                letterSpacing: '-0.03em',
                color: '#FFFFFF',
                textShadow: '0 14px 40px rgba(0,0,0,0.65)',
              }}
            >
              GO REAL{' '}
              <span style={{ color: '#00FF73' }}>3D.</span>
            </div>
            <div
              style={{
                marginTop: 22,
                fontFamily: 'Space Grotesk, sans-serif',
                fontSize: vertical ? 36 : 34,
                fontWeight: 700,
                color: '#E2F5EC',
              }}
            >
              Instant Green Screen VFX Right On Your Phone
            </div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// Scene 2: 90–204f (3.0s–6.8s) — 1-TAP CHROMA KEY SWITCHER (GREEN / BLUE / BLACK / SCENE)
const ChromaSwitcherScene: React.FC<{ vertical: boolean }> = ({ vertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });

  // Switch live mode every ~28 frames!
  const modeIndex = Math.min(3, Math.floor(frame / 28));
  const modes = [
    { label: 'GREEN SCREEN', pill: 'GREEN', hex: '#00FF00', clip: 'clips/clip_fire_green.mp4', accent: '#00FF6A' },
    { label: 'BLUE SCREEN', pill: 'BLUE', hex: '#0044FF', clip: 'clips/clip_cinder_blue.mp4', accent: '#38BDF8' },
    { label: 'PURE BLACK BLEND', pill: 'BLACK', hex: '#05080F', clip: 'clips/clip_explosion_black.mp4', accent: '#FF8A2B' },
    { label: 'LIVE STUDIO PREVIEW', pill: 'SCENE', hex: '#1E293B', clip: 'clips/clip_scifi_black.mp4', accent: '#A855F7' },
  ];
  const active = modes[modeIndex];

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(135deg, #060b14 0%, #0b1824 55%, #060b12 100%)',
        fontFamily: 'Outfit, sans-serif',
        flexDirection: vertical ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: vertical ? 46 : 86,
        padding: vertical ? '86px 56px' : '48px 90px',
      }}
    >
      {/* Text + Animated Swatch Switcher */}
      <div
        style={{
          flex: vertical ? '0 0 auto' : 1,
          textAlign: vertical ? 'center' : 'left',
          transform: `translateY(${interpolate(enter, [0, 1], [40, 0])}px)`,
          opacity: enter,
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '0.16em', color: active.accent }}>
          1-TAP CHROMA KEY ENGINE
        </div>
        <div
          style={{
            fontSize: vertical ? 92 : 86,
            fontWeight: 900,
            lineHeight: 0.96,
            color: '#FFFFFF',
            marginTop: 12,
          }}
        >
          PIXEL-PURE
          <br />
          <span style={{ color: active.accent }}>{active.label}</span>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 14,
            marginTop: 28,
            flexWrap: 'wrap',
            justifyContent: vertical ? 'center' : 'flex-start',
          }}
        >
          {modes.map((m, idx) => (
            <div
              key={m.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '12px 22px',
                borderRadius: 999,
                background: idx === modeIndex ? `${m.accent}28` : 'rgba(12, 20, 34, 0.85)',
                border: `2.5px solid ${idx === modeIndex ? m.accent : 'rgba(255,255,255,0.18)'}`,
                color: '#FFFFFF',
                fontSize: 22,
                fontWeight: 800,
                transform: idx === modeIndex ? 'scale(1.08)' : 'scale(0.96)',
              }}
            >
              <span style={{ width: 20, height: 20, borderRadius: '50%', background: m.hex, border: '2px solid #fff' }} />
              {m.pill}
            </div>
          ))}
        </div>
      </div>

      {/* Animated Phone Playing Live 3D WebGL 2 Clips */}
      <div style={{ transform: `translateY(${interpolate(enter, [0, 1], [70, 0])}px)` }}>
        <PhoneMockup
          videoSrc={active.clip}
          width={vertical ? 540 : 410}
          height={vertical ? 1040 : 820}
          rotateDeg={vertical ? 0 : 4}
          tiltY={vertical ? 0 : -10}
          glowColor={active.accent}
          overlayCaption={`${active.label} · 60 FPS`}
        />
      </div>
    </AbsoluteFill>
  );
};

// Scene 3: 204–336f (6.8s–11.2s) — 96 CLEAN 3D VFX MONTAGE + BLENDER 3D ICONS
const CatalogMontageScene: React.FC<{ vertical: boolean }> = ({ vertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const count = Math.min(96, Math.round(interpolate(frame, [0, 48], [12, 96], { extrapolateRight: 'clamp' })));

  const icons = [
    { src: 'gui/icon_cat_fire.png', name: 'FIRE' },
    { src: 'gui/icon_cat_explosions.png', name: 'EXPLOSIONS' },
    { src: 'gui/icon_cat_lightning.png', name: 'LIGHTNING' },
    { src: 'gui/icon_cat_water.png', name: 'WATER' },
    { src: 'gui/icon_cat_smoke.png', name: 'SMOKE' },
    { src: 'gui/icon_cat_scifi.png', name: 'SCI-FI' },
    { src: 'gui/icon_cat_particles.png', name: 'PARTICLES' },
  ];

  const clips = [
    { src: 'clips/clip_lightning_green.mp4', title: 'LIGHTNING' },
    { src: 'clips/clip_explosion_black.mp4', title: 'EXPLOSIONS' },
    { src: 'clips/clip_scifi_black.mp4', title: 'SCI-FI RIFTS' },
  ];

  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(circle at 50% 25%, #11233a 0%, #060a12 75%)',
        fontFamily: 'Outfit, sans-serif',
        padding: vertical ? '86px 46px' : '46px 76px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}
    >
      {/* Giant Animated Counter */}
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '0.18em', color: '#38BDF8' }}>
          CURATED REAL-TIME LIBRARY
        </div>
        <div style={{ fontSize: vertical ? 108 : 96, fontWeight: 900, color: '#FFFFFF', lineHeight: 0.96, marginTop: 8 }}>
          <span style={{ color: '#00FF73' }}>{count}</span> CLEAN 3D VFX
        </div>
      </div>

      {/* 3 Live Moving 3D VFX Cards Side by Side */}
      <div
        style={{
          display: 'flex',
          gap: vertical ? 20 : 34,
          width: '100%',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        {clips.map((c, idx) => {
          const pop = spring({ frame: Math.max(0, frame - idx * 8), fps, config: { damping: 14, stiffness: 170 } });
          return (
            <div
              key={c.title}
              style={{
                width: vertical ? 310 : 420,
                height: vertical ? 600 : 480,
                borderRadius: 28,
                overflow: 'hidden',
                border: '3px solid rgba(0, 255, 118, 0.52)',
                boxShadow: '0 24px 50px rgba(0,0,0,0.6)',
                transform: `scale(${pop}) translateY(${interpolate(pop, [0, 1], [60, 0])}px)`,
                position: 'relative',
              }}
            >
              <OffthreadVideo src={staticFile(c.src)} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <div
                style={{
                  position: 'absolute',
                  left: 16,
                  right: 16,
                  bottom: 16,
                  padding: '10px 16px',
                  borderRadius: 14,
                  background: 'rgba(6, 12, 22, 0.86)',
                  fontSize: 22,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  textAlign: 'center',
                }}
              >
                {c.title}
              </div>
            </div>
          );
        })}
      </div>

      {/* 7 Blender-Baked 3D Category Emblems Popping In */}
      <div style={{ display: 'flex', gap: vertical ? 12 : 22, flexWrap: 'wrap', justifyContent: 'center' }}>
        {icons.map((ic, idx) => {
          const pop = spring({ frame: Math.max(0, frame - 18 - idx * 4), fps, config: { damping: 12, stiffness: 200 } });
          return (
            <div
              key={ic.name}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                padding: vertical ? '10px 14px' : '12px 20px',
                borderRadius: 20,
                background: 'rgba(11, 19, 34, 0.90)',
                border: '2px solid rgba(56, 189, 248, 0.35)',
                transform: `scale(${pop})`,
              }}
            >
              <Img src={staticFile(ic.src)} style={{ width: vertical ? 64 : 68, height: vertical ? 64 : 68 }} />
              <span style={{ fontSize: 16, fontWeight: 800, color: '#E2EEF9', letterSpacing: '0.06em' }}>{ic.name}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// Scene 4: 336–444f (11.2s–14.8s) — DUAL-LAYER COMBO + TIMELINE SCRUBBER + CAMERA RIGS
const ProStudioScene: React.FC<{ vertical: boolean }> = ({ vertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const scrubPct = interpolate(frame, [10, 95], [14, 84], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(145deg, #120b07 0%, #1c1221 55%, #070b14 100%)',
        fontFamily: 'Outfit, sans-serif',
        flexDirection: vertical ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: vertical ? 44 : 84,
        padding: vertical ? '82px 54px' : '48px 90px',
      }}
    >
      <div style={{ transform: `scale(${interpolate(enter, [0, 1], [0.88, 1])})`, opacity: enter }}>
        <PhoneMockup
          videoSrc="clips/clip_combo_green.mp4"
          width={vertical ? 540 : 410}
          height={vertical ? 1020 : 820}
          rotateDeg={vertical ? 0 : -4}
          glowColor="#FF8A2B"
          overlayCaption="LAYER 1: FIRE + LAYER 2: SPARKS"
        />
      </div>

      <div style={{ flex: vertical ? '0 0 auto' : 1, textAlign: vertical ? 'center' : 'left' }}>
        <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '0.16em', color: '#FF9E2C' }}>
          PRO MOBILE CONSOLE
        </div>
        <div style={{ fontSize: vertical ? 88 : 82, fontWeight: 900, lineHeight: 0.96, color: '#FFFFFF', marginTop: 10 }}>
          DUAL COMBOS
          <br />
          <span style={{ color: '#00FF73' }}>&amp; 360° RIGS</span>
        </div>

        {/* Feature Pill Stack */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 28 }}>
          {[
            'Stack 2 Live 3D Layers (Fire + Sparks, Bolts + Smoke)',
            'Hero · Front · Low · Top Camera Rigs + 360° Auto-Orbit',
            'Frame-Exact Timeline Scrubber & Tactile Color Tint',
          ].map((line, i) => {
            const sp = spring({ frame: Math.max(0, frame - 10 - i * 8), fps, config: { damping: 14, stiffness: 180 } });
            return (
              <div
                key={line}
                style={{
                  padding: '15px 22px',
                  borderRadius: 18,
                  background: 'rgba(10, 17, 29, 0.88)',
                  border: '2px solid rgba(255, 158, 44, 0.45)',
                  fontFamily: 'Space Grotesk, sans-serif',
                  fontSize: vertical ? 26 : 24,
                  fontWeight: 700,
                  color: '#F1F5F9',
                  transform: `translateX(${interpolate(sp, [0, 1], [48, 0])}px)`,
                  opacity: sp,
                }}
              >
                ✦ {line}
              </div>
            );
          })}
        </div>

        {/* Live Animated Blender-Baked Hardware Fader Scrubber */}
        <div
          style={{
            marginTop: 28,
            padding: '16px 24px',
            borderRadius: 999,
            background: 'rgba(9, 15, 26, 0.94)',
            border: '2px solid #00FF73',
            display: 'flex',
            alignItems: 'center',
            gap: 18,
          }}
        >
          <span style={{ fontSize: 22, fontWeight: 900, color: '#00FF73' }}>SCRUB</span>
          <div style={{ flex: 1, height: 18, borderRadius: 99, background: '#1e293b', position: 'relative' }}>
            <div style={{ width: `${scrubPct}%`, height: '100%', borderRadius: 99, background: 'linear-gradient(90deg,#00c965,#00ff7b)' }} />
            <Img
              src={staticFile('gui/slider_knob.png')}
              style={{ position: 'absolute', left: `calc(${scrubPct}% - 26px)`, top: -18, width: 52, height: 52 }}
            />
          </div>
          <span style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 22, fontWeight: 800, color: '#FFFFFF' }}>
            {(scrubPct * 0.05).toFixed(2)}s
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Scene 5: 444–540f (14.8s–18.0s) — 1-TAP 1080p 60FPS EXPORT PAYOFF
const ExportPayoffScene: React.FC<{ vertical: boolean }> = ({ vertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pct = Math.min(100, Math.round(interpolate(frame, [6, 54], [0, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
  const donePop = spring({ frame: Math.max(0, frame - 54), fps, config: { damping: 12, stiffness: 220 } });

  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(circle at 50% 45%, #0c2b1e 0%, #050a10 72%)',
        fontFamily: 'Outfit, sans-serif',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 64,
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: '0.18em', color: '#6EFFB0' }}>
        READY FOR ANY VIDEO EDITOR
      </div>
      <div style={{ fontSize: vertical ? 104 : 112, fontWeight: 900, lineHeight: 0.95, color: '#FFFFFF', marginTop: 14 }}>
        1-TAP <span style={{ color: '#00FF73' }}>1080P 60FPS</span>
        <br />
        GALLERY EXPORT
      </div>

      {/* Animated Export Progress Card */}
      <div
        style={{
          width: vertical ? 880 : 960,
          marginTop: 48,
          padding: '34px 40px',
          borderRadius: 32,
          background: 'rgba(8, 16, 26, 0.92)',
          border: '3px solid #00FF73',
          boxShadow: '0 24px 64px rgba(0, 255, 115, 0.22)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 30, fontWeight: 800, color: '#FFFFFF' }}>
          <span>{pct < 100 ? 'Rendering 1080×1920 · 60 FPS…' : '✓ SAVED DIRECTLY TO GALLERY!'}</span>
          <span style={{ color: '#00FF73' }}>{pct}%</span>
        </div>
        <div style={{ height: 26, borderRadius: 99, background: '#1e293b', overflow: 'hidden', marginTop: 22 }}>
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              borderRadius: 99,
              background: 'linear-gradient(90deg, #00b85c, #00ff7b)',
            }}
          />
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 20,
            marginTop: 32,
            transform: `scale(${interpolate(donePop, [0, 1], [0.85, 1])})`,
            opacity: interpolate(frame, [40, 60], [0.45, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
          }}
        >
          {['MP4 / WEBM VIDEO', 'TRANSPARENT ALPHA PNG', '4×4 SPRITE SHEET'].map((tag) => (
            <div
              key={tag}
              style={{
                padding: '14px 24px',
                borderRadius: 16,
                background: 'rgba(0, 255, 115, 0.16)',
                border: '2px solid rgba(0, 255, 115, 0.65)',
                fontSize: vertical ? 21 : 23,
                fontWeight: 900,
                color: '#FFFFFF',
              }}
            >
              {tag}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Scene 6: 540–660f (18.0s–22.0s) — CTA + OFFICIAL F7 DEVELOPER SILENT CLOSER
const ClosingCtaScene: React.FC<{ vertical: boolean }> = ({ vertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 14, stiffness: 180 } });
  const showF7 = frame >= 60; // Last 2.0s crisp F7 Developer official brand lockup!

  if (showF7) {
    return (
      <AbsoluteFill style={{ background: '#07060C', alignItems: 'center', justifyContent: 'center' }}>
        <OffthreadVideo
          src={staticFile(vertical ? 'brand/f7_splash_portrait_silent.mp4' : 'brand/f7_splash_landscape_silent.mp4')}
          startFrom={48}
          muted
          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
        />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(circle at 50% 45%, #0c261c 0%, #07060C 72%)',
        fontFamily: 'Outfit, sans-serif',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 64,
        textAlign: 'center',
      }}
    >
      <div style={{ transform: `scale(${pop})`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
        <Img
          src={staticFile('gui/chromafx_hero_icon.jpg')}
          style={{
            width: vertical ? 220 : 190,
            height: vertical ? 220 : 190,
            borderRadius: 48,
            border: '4px solid #00FF73',
            boxShadow: '0 24px 64px rgba(0,255,115,0.38)',
          }}
        />
        <div style={{ fontSize: vertical ? 94 : 98, fontWeight: 900, letterSpacing: '0.03em', color: '#FFFFFF', lineHeight: 1 }}>
          CHROMAFX
        </div>
        <div style={{ fontSize: vertical ? 36 : 34, fontWeight: 700, color: '#8AFFC2', letterSpacing: '0.08em' }}>
          VFX GREEN SCREEN: 3D OVERLAY
        </div>
        <div
          style={{
            marginTop: 12,
            padding: '20px 54px',
            borderRadius: 999,
            background: 'linear-gradient(135deg, #00e676, #00a859)',
            color: '#031F10',
            fontSize: vertical ? 36 : 34,
            fontWeight: 900,
            letterSpacing: '0.06em',
            boxShadow: '0 14px 36px rgba(0, 230, 118, 0.36)',
          }}
        >
          GET IT ON GOOGLE PLAY
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const ChromaFXPromoVideo: React.FC<{ vertical?: boolean }> = ({ vertical = false }) => {
  return (
    <AbsoluteFill style={{ background: '#07060C' }}>
      {/* 100% Non-Musical Cinematic Foley & Filtered-Noise SFX (Zero Music / Zero Instruments) */}
      <Audio src={staticFile('sfx/promo_sfx.wav')} volume={0.85} />

      <Sequence from={0} durationInFrames={90}>
        <HookScene vertical={vertical} />
      </Sequence>
      <Sequence from={90} durationInFrames={114}>
        <ChromaSwitcherScene vertical={vertical} />
      </Sequence>
      <Sequence from={204} durationInFrames={132}>
        <CatalogMontageScene vertical={vertical} />
      </Sequence>
      <Sequence from={336} durationInFrames={108}>
        <ProStudioScene vertical={vertical} />
      </Sequence>
      <Sequence from={444} durationInFrames={96}>
        <ExportPayoffScene vertical={vertical} />
      </Sequence>
      <Sequence from={540} durationInFrames={120}>
        <ClosingCtaScene vertical={vertical} />
      </Sequence>

      {/* Kinetic Cut Flashes */}
      <FlashCut start={44} color="#00FF73" />
      <FlashCut start={90} color="#00FF73" />
      <FlashCut start={204} color="#38BDF8" />
      <FlashCut start={336} color="#FF9E2C" />
      <FlashCut start={444} color="#00FF73" />
      <FlashCut start={540} color="#FFFFFF" />
    </AbsoluteFill>
  );
};

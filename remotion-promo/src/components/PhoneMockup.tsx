import React from 'react';
import { Img, OffthreadVideo, staticFile } from 'remotion';

interface PhoneMockupProps {
  imageSrc?: string;
  videoSrc?: string;
  width?: number;
  height?: number;
  rotateDeg?: number;
  tiltY?: number;
  glowColor?: string;
  scale?: number;
  videoStartFrom?: number;
  overlayCaption?: string;
}

export const PhoneMockup: React.FC<PhoneMockupProps> = ({
  imageSrc,
  videoSrc,
  width = 560,
  height = 1120,
  rotateDeg = 0,
  tiltY = 0,
  glowColor = '#00FF6A',
  scale = 1,
  videoStartFrom = 0,
  overlayCaption,
}) => {
  const bezel = Math.round(width * 0.032);
  const radius = Math.round(width * 0.115);

  return (
    <div
      style={{
        position: 'relative',
        width,
        height,
        transform: `perspective(1600px) rotateY(${tiltY}deg) rotate(${rotateDeg}deg) scale(${scale})`,
        transformStyle: 'preserve-3d',
        flexShrink: 0,
      }}
    >
      {/* Ambient colored studio aura behind phone */}
      <div
        style={{
          position: 'absolute',
          inset: -width * 0.12,
          borderRadius: radius * 1.4,
          background: `radial-gradient(circle, ${glowColor}55 0%, ${glowColor}14 52%, transparent 72%)`,
          filter: 'blur(32px)',
          pointerEvents: 'none',
        }}
      />

      {/* Machined Anodized Titanium Frame */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          borderRadius: radius,
          padding: bezel,
          background: 'linear-gradient(145deg, #526176 0%, #1d2534 38%, #0d131d 70%, #3a485d 100%)',
          boxShadow: `0 38px 80px rgba(0,0,0,0.68), 0 0 0 2px rgba(255,255,255,0.18), inset 0 2px 3px rgba(255,255,255,0.28)`,
          boxSizing: 'border-box',
        }}
      >
        {/* Inner Black Display Glass */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: radius - bezel * 0.72,
            overflow: 'hidden',
            background: '#05080f',
            boxShadow: 'inset 0 0 0 2px rgba(0,0,0,0.9)',
          }}
        >
          {videoSrc ? (
            <OffthreadVideo
              src={staticFile(videoSrc)}
              startFrom={videoStartFrom}
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : imageSrc ? (
            <Img
              src={staticFile(imageSrc)}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : null}

          {overlayCaption && (
            <div
              style={{
                position: 'absolute',
                left: 20,
                right: 20,
                bottom: 24,
                padding: '12px 18px',
                borderRadius: 999,
                background: 'rgba(8, 14, 24, 0.86)',
                border: `2px solid ${glowColor}`,
                color: '#FFFFFF',
                fontFamily: 'Outfit, sans-serif',
                fontSize: Math.round(width * 0.044),
                fontWeight: 800,
                textAlign: 'center',
                letterSpacing: '0.04em',
              }}
            >
              {overlayCaption}
            </div>
          )}

          {/* Subtle Diagonal Glass Specular Reflection */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(122deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 26%, transparent 44%)',
              pointerEvents: 'none',
            }}
          />

          {/* Top Camera Punch-Hole */}
          <div
            style={{
              position: 'absolute',
              top: Math.round(height * 0.013),
              left: '50%',
              transform: 'translateX(-50%)',
              width: Math.round(width * 0.046),
              height: Math.round(width * 0.046),
              borderRadius: '50%',
              background: '#06080d',
              border: '1.5px solid rgba(255,255,255,0.14)',
            }}
          />
        </div>
      </div>
    </div>
  );
};

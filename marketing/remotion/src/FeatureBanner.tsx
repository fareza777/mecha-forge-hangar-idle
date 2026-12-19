import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';

const FONT_STYLE = `
@import url('https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@700;800&family=Russo+One&display=swap');
`;

export const FeatureBanner: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#070D1A',
        overflow: 'hidden',
        fontFamily: "'Russo One', 'Arial Black', sans-serif",
      }}
    >
      <style>{FONT_STYLE}</style>

      {/* Full-bleed Nano Banana Key Art shifted slightly right so Mecha dominates right half */}
      <Img
        src={staticFile('assets/banner_key_art.jpg')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: '68% 36%',
          transform: 'scale(1.04)',
        }}
      />

      {/* Left-half cinematic contrast vignette so title lockup pops at 100% readability */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(90deg, rgba(7, 13, 26, 0.92) 0%, rgba(11, 22, 44, 0.72) 44%, rgba(7, 13, 26, 0.08) 72%, rgba(7, 13, 26, 0) 100%)',
        }}
      />

      {/* Diagonal energy streaks */}
      <div
        style={{
          position: 'absolute',
          top: -60,
          left: 420,
          width: 120,
          height: 660,
          background: 'linear-gradient(180deg, rgba(56,189,248,0), rgba(56,189,248,0.22), rgba(249,115,22,0))',
          transform: 'rotate(20deg)',
          filter: 'blur(8px)',
        }}
      />

      {/* Left-side Premium Brand & Hook Lockup */}
      <div
        style={{
          position: 'absolute',
          left: 42,
          top: 38,
          width: 530,
          bottom: 42,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        {/* Top Tag Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Img
            src={staticFile('assets/app_icon_512x512.png')}
            style={{
              width: 68,
              height: 68,
              borderRadius: 16,
              border: '3px solid #FACC15',
              boxShadow: '0 6px 20px rgba(0,0,0,0.65)',
            }}
          />
          <div
            style={{
              background: 'linear-gradient(90deg, #EA580C 0%, #F59E0B 100%)',
              border: '2.5px solid #FEF08A',
              borderRadius: 999,
              padding: '7px 18px',
              color: '#FFFFFF',
              fontFamily: "'Chakra Petch', sans-serif",
              fontWeight: 800,
              fontSize: 17,
              whiteSpace: 'nowrap',
              letterSpacing: '0.07em',
              textShadow: '0 2px 0 rgba(0,0,0,0.55)',
              boxShadow: '0 4px 14px rgba(234,88,12,0.55)',
            }}
          >
            IDLE MECHA BUILDER &amp; BOSS RAIDS
          </div>
        </div>

        {/* Massive 3D Metallic Game Title */}
        <Img
          src={staticFile('assets/title_logo_3d.png')}
          style={{
            width: 500,
            height: 'auto',
            filter: 'drop-shadow(0 10px 22px rgba(0,0,0,0.85))',
            marginTop: -6,
          }}
        />

        {/* Big Bold 3-Verb Hook Strip */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {[
            { txt: 'FORGE TITANS', bg: '#0284C7', bd: '#7DD3FC' },
            { txt: 'EQUIP WEAPONS', bg: '#EA580C', bd: '#FDE047' },
            { txt: 'CRUSH BOSSES', bg: '#DC2626', bd: '#FCA5A5' },
          ].map((pill) => (
            <div
              key={pill.txt}
              style={{
                background: pill.bg,
                border: `2.5px solid ${pill.bd}`,
                borderRadius: 12,
                padding: '9px 15px',
                color: '#FFFFFF',
                fontSize: 18,
                letterSpacing: '0.04em',
                textShadow: '0 2px 0 rgba(0,0,0,0.65)',
                boxShadow: '0 5px 0 #0F172A',
              }}
            >
              {pill.txt}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Industrial Hazard Caution Trim */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 12,
          background:
            'repeating-linear-gradient(-45deg, #F59E0B, #F59E0B 16px, #0F172A 16px, #0F172A 32px)',
          borderTop: '2.5px solid #0F172A',
        }}
      />
    </AbsoluteFill>
  );
};

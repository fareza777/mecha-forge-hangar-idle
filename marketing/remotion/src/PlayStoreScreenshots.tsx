import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';

const FONT_STYLE = `
@import url('https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@700;800&family=Russo+One&display=swap');
`;

export interface PlayStoreShotConfig {
  id: string;
  fileName: string;
  eyebrow: string;
  headlineTop: string;
  headlineHighlight: string;
  subBadge: string;
  bgGradient: string;
  accentHex: string;
  highlightHex: string;
  captureFile: string;
  phoneTiltDeg: number;
  phoneShiftX: number;
  callouts: Array<{ label: string; value: string; x: number; y: number; bg: string }>;
  popouts: Array<{
    src: string;
    x: number;
    y: number;
    w: number;
    rot?: number;
    glow?: string;
    behind?: boolean;
  }>;
  backdropArt?: string;
}

export const PLAYSTORE_SHOTS: PlayStoreShotConfig[] = [
  {
    id: 'PlayStoreShot01',
    fileName: '01_forge_giant_mechas.png',
    eyebrow: 'ANIMATED HANGAR BAY 07',
    headlineTop: 'FORGE GIANT',
    headlineHighlight: 'MECHAS!',
    subBadge: 'BUILD FROM 0% TO 100% WITH LIVE DRONES & WELDERS',
    bgGradient: 'linear-gradient(160deg, #0B1933 0%, #1E3A8A 48%, #EA580C 100%)',
    accentHex: '#F97316',
    highlightHex: '#FACC15',
    captureFile: 'captures/cap_01.png',
    phoneTiltDeg: -4.5,
    phoneShiftX: -75,
    backdropArt: 'assets/hangar_interior.png',
    callouts: [
      { label: 'OVERCLOCK', value: '5x WELD!', x: 690, y: 540, bg: '#EA580C' },
      { label: 'LAUNCH PAYOUT', value: '+13.3K', x: 700, y: 1510, bg: '#0284C7' },
    ],
    popouts: [
      { src: 'assets/class_2_vanguard.png', x: 540, y: 740, w: 580, rot: 4, glow: 'rgba(250,204,21,0.55)' },
      { src: 'assets/icon_alloy.png', x: 78, y: 520, w: 128, rot: -14, glow: 'rgba(56,189,248,0.55)' },
    ],
  },
  {
    id: 'PlayStoreShot02',
    fileName: '02_crush_colossal_bosses.png',
    eyebrow: 'REAL-TIME BOSS RAIDS',
    headlineTop: 'CRUSH COLOSSAL',
    headlineHighlight: 'BOSSES!',
    subBadge: 'PARRY LASERS · SHATTER ARMOR · FIRE PLASMA BEAMS',
    bgGradient: 'linear-gradient(160deg, #1E0718 0%, #7F1D1D 48%, #EA580C 100%)',
    accentHex: '#EF4444',
    highlightHex: '#FEF08A',
    captureFile: 'captures/cap_02.png',
    phoneTiltDeg: 4,
    phoneShiftX: 70,
    backdropArt: 'assets/arena_1_sunset.png',
    callouts: [
      { label: 'WEAK POINT', value: '2.5x BREAK!', x: 58, y: 550, bg: '#DC2626' },
      { label: 'ULTIMATE SKILL', value: 'PLASMA BEAM', x: 48, y: 1480, bg: '#0284C7' },
    ],
    popouts: [
      { src: 'assets/boss_titan.png', x: -75, y: 740, w: 580, rot: -6, glow: 'rgba(239,68,68,0.65)' },
      { src: 'assets/icon_skill_beam.png', x: 865, y: 525, w: 140, rot: 12, glow: 'rgba(56,189,248,0.7)' },
    ],
  },
  {
    id: 'PlayStoreShot03',
    fileName: '03_deploy_3_mecha_squad.png',
    eyebrow: 'ACTIVE COMBAT FORMATION',
    headlineTop: 'COMMAND A',
    headlineHighlight: '3-MECHA SQUAD!',
    subBadge: 'DEPLOY YOUR FORGED TITANS TOGETHER IN BATTLE',
    bgGradient: 'linear-gradient(160deg, #07192E 0%, #0E7490 52%, #0284C7 100%)',
    accentHex: '#38BDF8',
    highlightHex: '#FDE047',
    captureFile: 'captures/cap_03.png',
    phoneTiltDeg: -3.5,
    phoneShiftX: -50,
    backdropArt: 'assets/arena_0_wasteland.png',
    callouts: [
      { label: 'SQUAD POWER', value: '3/3 ACTIVE', x: 695, y: 545, bg: '#059669' },
      { label: 'VOLLEY SKILL', value: '6x MISSILES', x: 665, y: 1540, bg: '#EA580C' },
    ],
    popouts: [
      { src: 'assets/class_1_strider.png', x: 565, y: 720, w: 540, rot: 6, glow: 'rgba(56,189,248,0.65)' },
      { src: 'assets/class_0_scout.png', x: -70, y: 1220, w: 410, rot: -8, glow: 'rgba(249,115,22,0.5)' },
    ],
  },
  {
    id: 'PlayStoreShot04',
    fileName: '04_equip_deadly_weapons.png',
    eyebrow: 'ZERO GACHA · 100% CRAFTABLE',
    headlineTop: 'EQUIP DEADLY',
    headlineHighlight: 'WEAPONS!',
    subBadge: 'RAILGUN · ROTARY GATLING · PLASMA EDGE · AEGIS',
    bgGradient: 'linear-gradient(160deg, #0F172A 0%, #1E293B 50%, #0369A1 100%)',
    accentHex: '#0EA5E9',
    highlightHex: '#38BDF8',
    captureFile: 'captures/cap_04.png',
    phoneTiltDeg: 3.5,
    phoneShiftX: 65,
    backdropArt: 'assets/arena_2_orbital.png',
    callouts: [
      { label: 'HYPER RAILGUN', value: '+45% BOSS', x: 52, y: 630, bg: '#0284C7' },
      { label: 'PLASMA EDGE', value: '48% CRIT!', x: 52, y: 1120, bg: '#EA580C' },
      { label: 'HOMING POD', value: 'AUTO SALVO', x: 52, y: 1520, bg: '#059669' },
    ],
    popouts: [
      { src: 'assets/wpn_railgun.png', x: 55, y: 740, w: 300, rot: -12, glow: 'rgba(56,189,248,0.85)' },
      { src: 'assets/wpn_blade.png', x: 60, y: 1225, w: 280, rot: 14, glow: 'rgba(249,115,22,0.8)' },
      { src: 'assets/wpn_gatling.png', x: 770, y: 505, w: 245, rot: 10, glow: 'rgba(250,204,21,0.65)' },
    ],
  },
  {
    id: 'PlayStoreShot05',
    fileName: '05_ignite_epic_launches.png',
    eyebrow: 'BLAST DOORS & THRUSTER LIFTOFF',
    headlineTop: 'IGNITE EPIC',
    headlineHighlight: 'LAUNCHES!',
    subBadge: 'SLIDING ROOF DOORS · +25% PERFECT IGNITION BONUS',
    bgGradient: 'linear-gradient(160deg, #271003 0%, #9A3412 46%, #F59E0B 100%)',
    accentHex: '#F59E0B',
    highlightHex: '#FEF08A',
    captureFile: 'captures/cap_01.png',
    phoneTiltDeg: -4,
    phoneShiftX: -65,
    backdropArt: 'assets/banner_key_art.jpg',
    callouts: [
      { label: 'PERFECT TAP', value: '+25% BONUS', x: 670, y: 550, bg: '#DC2626' },
      { label: 'GOLD ORDER', value: '3x PAYOUT!', x: 675, y: 1510, bg: '#D97706' },
    ],
    popouts: [
      { src: 'assets/class_5_dreadnought.png', x: 470, y: 690, w: 640, rot: 5, glow: 'rgba(250,204,21,0.75)' },
      { src: 'assets/icon_rocket.png', x: 64, y: 540, w: 140, rot: -16, glow: 'rgba(239,68,68,0.7)' },
    ],
  },
  {
    id: 'PlayStoreShot06',
    fileName: '06_collect_6_titan_classes.png',
    eyebrow: 'MECHA CODEX COLLECTION',
    headlineTop: 'UNLOCK ALL 6',
    headlineHighlight: 'TITAN MECHAS!',
    subBadge: 'FROM SCOUT MK-I TO SOLAR DREADNOUGHT',
    bgGradient: 'linear-gradient(160deg, #09132E 0%, #1D4ED8 52%, #F59E0B 100%)',
    accentHex: '#3B82F6',
    highlightHex: '#FDE047',
    captureFile: 'captures/cap_05.png',
    phoneTiltDeg: 0,
    phoneShiftX: 0,
    backdropArt: 'assets/hangar_sky.png',
    callouts: [
      { label: 'PERMANENT BUFF', value: '+50% ALL!', x: 700, y: 525, bg: '#1D4ED8' },
    ],
    popouts: [
      { src: 'assets/class_0_scout.png', x: -30, y: 1370, w: 310, rot: -6, glow: 'rgba(249,115,22,0.5)' },
      { src: 'assets/class_3_siege.png', x: 785, y: 1365, w: 320, rot: 6, glow: 'rgba(16,185,129,0.5)' },
      { src: 'assets/class_4_titan.png', x: 325, y: 1330, w: 430, rot: 0, glow: 'rgba(56,189,248,0.65)' },
    ],
  },
  {
    id: 'PlayStoreShot07',
    fileName: '07_automate_and_prestige.png',
    eyebrow: 'ORBITAL TECH & ENGINEER BOTS',
    headlineTop: 'AUTOMATE &',
    headlineHighlight: 'PRESTIGE!',
    subBadge: '3 SPECIALIST BOTS · BRANCHING BLUEPRINT TREE',
    bgGradient: 'linear-gradient(160deg, #0A0F2C 0%, #1E1B4B 48%, #0284C7 100%)',
    accentHex: '#6366F1',
    highlightHex: '#38BDF8',
    captureFile: 'captures/cap_06.png',
    phoneTiltDeg: 3.5,
    phoneShiftX: 60,
    backdropArt: 'assets/arena_2_orbital.png',
    callouts: [
      { label: 'TURBO CRANE', value: '4x SPEED', x: 48, y: 630, bg: '#EA580C' },
      { label: 'AUTO-BUYERS', value: 'SMART AI', x: 52, y: 1470, bg: '#1D4ED8' },
    ],
    popouts: [
      { src: 'assets/bot_sparky.png', x: 65, y: 760, w: 230, rot: -10, glow: 'rgba(250,204,21,0.7)' },
      { src: 'assets/bot_magneto.png', x: 75, y: 1020, w: 225, rot: 8, glow: 'rgba(20,184,166,0.7)' },
      { src: 'assets/bot_vulcan.png', x: 65, y: 1260, w: 225, rot: -8, glow: 'rgba(239,68,68,0.7)' },
      { src: 'assets/icon_blueprint.png', x: 840, y: 520, w: 155, rot: 14, glow: 'rgba(56,189,248,0.75)' },
    ],
  },
  {
    id: 'PlayStoreShot08',
    fileName: '08_forge_offline_anywhere.png',
    eyebrow: 'PLAY FREE · ZERO PAYWALLS',
    headlineTop: 'FORGE OFFLINE',
    headlineHighlight: '24/7 REWARDS!',
    subBadge: '7-DAY SUPPLY DROPS · LIGHT & DARK MODE · 60 FPS',
    bgGradient: 'linear-gradient(160deg, #052E16 0%, #047857 48%, #0284C7 100%)',
    accentHex: '#10B981',
    highlightHex: '#FEF08A',
    captureFile: 'captures/cap_08.png',
    phoneTiltDeg: -3,
    phoneShiftX: -55,
    backdropArt: 'assets/banner_key_art.jpg',
    callouts: [
      { label: 'IDLE EARNINGS', value: 'UP TO 12H', x: 685, y: 550, bg: '#059669' },
      { label: 'GOOGLE PLAY', value: 'PLAY FREE!', x: 675, y: 1540, bg: '#EA580C' },
    ],
    popouts: [
      { src: 'assets/class_5_dreadnought.png', x: 520, y: 740, w: 580, rot: 5, glow: 'rgba(250,204,21,0.65)' },
      { src: 'assets/app_icon_512x512.png', x: 70, y: 1530, w: 175, rot: -8, glow: 'rgba(56,189,248,0.7)' },
    ],
  },
];

export const PlayStoreScreenshot: React.FC<{ shotId: string }> = ({ shotId }) => {
  const cfg = PLAYSTORE_SHOTS.find((s) => s.id === shotId) ?? PLAYSTORE_SHOTS[0];

  return (
    <AbsoluteFill
      style={{
        background: cfg.bgGradient,
        overflow: 'hidden',
        fontFamily: "'Russo One', 'Arial Black', sans-serif",
      }}
    >
      <style>{FONT_STYLE}</style>

      {/* Subtle atmospheric game artwork behind gradient */}
      {cfg.backdropArt && (
        <Img
          src={staticFile(cfg.backdropArt)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.22,
            mixBlendMode: 'luminosity',
          }}
        />
      )}

      {/* Radial comic action speed-lines bursting from behind phone */}
      <div
        style={{
          position: 'absolute',
          inset: -200,
          background:
            'repeating-conic-gradient(from 0deg at 50% 56%, rgba(255,255,255,0.06) 0deg 6deg, transparent 6deg 18deg)',
        }}
      />

      {/* Glowing core spotlight behind phone mockup */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '56%',
          width: 960,
          height: 960,
          transform: 'translate(-50%, -50%)',
          borderRadius: '50%',
          background: `radial-gradient(circle, ${cfg.accentHex}55 0%, transparent 68%)`,
        }}
      />

      {/* Top Diagonal Industrial Hazard Trim */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 18,
          background:
            'repeating-linear-gradient(-45deg, #F59E0B, #F59E0B 24px, #0F172A 24px, #0F172A 48px)',
          borderBottom: '3px solid #0F172A',
        }}
      />

      {/* MASSIVE BOLD FULL-HOOK TOP HEADLINE BLOCK */}
      <div
        style={{
          position: 'absolute',
          top: 66,
          left: 44,
          right: 44,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          zIndex: 30,
        }}
      >
        <div
          style={{
            display: 'inline-block',
            background: 'rgba(15, 23, 42, 0.92)',
            border: `3px solid ${cfg.highlightHex}`,
            borderRadius: 999,
            padding: '10px 30px',
            color: cfg.highlightHex,
            fontFamily: "'Chakra Petch', sans-serif",
            fontWeight: 800,
            fontSize: 28,
            letterSpacing: '0.12em',
            marginBottom: 18,
            boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
          }}
        >
          {cfg.eyebrow}
        </div>

        <div
          style={{
            fontSize: 94,
            lineHeight: 0.98,
            color: '#FFFFFF',
            letterSpacing: '0.02em',
            textShadow: '0 8px 0 #0F172A, 0 14px 28px rgba(0,0,0,0.65)',
            WebkitTextStroke: '3px #0F172A',
          }}
        >
          {cfg.headlineTop}
        </div>

        <div
          style={{
            fontSize: 98,
            lineHeight: 1.0,
            color: cfg.highlightHex,
            letterSpacing: '0.02em',
            whiteSpace: 'nowrap',
            textShadow: '0 9px 0 #0F172A, 0 18px 34px rgba(0,0,0,0.75)',
            WebkitTextStroke: '3.5px #0F172A',
            marginTop: 4,
          }}
        >
          {cfg.headlineHighlight}
        </div>

        <div
          style={{
            marginTop: 22,
            background: `linear-gradient(90deg, #0F172A 0%, ${cfg.accentHex} 50%, #0F172A 100%)`,
            border: '3px solid rgba(255,255,255,0.85)',
            borderRadius: 16,
            padding: '12px 28px',
            color: '#FFFFFF',
            fontFamily: "'Chakra Petch', sans-serif",
            fontWeight: 800,
            fontSize: 27,
            letterSpacing: '0.05em',
            textShadow: '0 2px 4px rgba(0,0,0,0.85)',
            boxShadow: '0 8px 22px rgba(0,0,0,0.5)',
          }}
        >
          {cfg.subBadge}
        </div>
      </div>

      {/* 3D-TILTED PREMIUM TITANIUM PHONE MOCKUP SHOWCASING REAL LIVE GAMEPLAY */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 505,
          width: 632,
          height: 1326,
          transform: `translateX(calc(-50% + ${cfg.phoneShiftX}px)) rotate(${cfg.phoneTiltDeg}deg)`,
          borderRadius: 62,
          padding: 18,
          background: 'linear-gradient(145deg, #475569 0%, #0F172A 45%, #334155 100%)',
          border: '5px solid #94A3B8',
          boxShadow:
            '0 34px 70px rgba(0,0,0,0.72), 0 0 0 6px #0F172A, inset 0 4px 10px rgba(255,255,255,0.35)',
          zIndex: 15,
        }}
      >
        {/* Inner screen bezel */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: 46,
            overflow: 'hidden',
            backgroundColor: '#0F172A',
            border: '3px solid #020617',
          }}
        >
          <Img
            src={staticFile(cfg.captureFile)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'top center',
            }}
          />
          {/* Subtle diagonal glass sheen */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(125deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0) 34%, rgba(255,255,255,0) 100%)',
              pointerEvents: 'none',
            }}
          />
        </div>
      </div>

      {/* GIANT 3D POP-OUT CHARACTERS, BOSSES & WEAPONS BREAKING OUT OF PHONE FRAME! */}
      {cfg.popouts.map((pop, idx) => (
        <Img
          key={idx}
          src={staticFile(pop.src)}
          style={{
            position: 'absolute',
            left: pop.x,
            top: pop.y,
            width: pop.w,
            height: 'auto',
            transform: `rotate(${pop.rot ?? 0}deg)`,
            filter: `drop-shadow(0 18px 26px rgba(0,0,0,0.72)) drop-shadow(0 0 28px ${pop.glow ?? 'rgba(255,255,255,0.35)'})`,
            borderRadius: pop.src.includes('app_icon') ? 36 : 0,
            border: pop.src.includes('app_icon') ? '5px solid #FACC15' : 'none',
            zIndex: pop.behind ? 12 : 25,
          }}
        />
      ))}

      {/* BOLD ARCADE STAT CALLOUT BADGES */}
      {cfg.callouts.map((c, idx) => (
        <div
          key={idx}
          style={{
            position: 'absolute',
            left: c.x,
            top: c.y,
            background: c.bg,
            border: '4px solid #FFFFFF',
            borderRadius: 22,
            padding: '14px 26px',
            boxShadow: '0 10px 0 #0F172A, 0 18px 34px rgba(0,0,0,0.6)',
            zIndex: 35,
            transform: `rotate(${idx % 2 === 0 ? -4 : 4}deg)`,
          }}
        >
          <div
            style={{
              fontFamily: "'Chakra Petch', sans-serif",
              fontWeight: 800,
              fontSize: 22,
              color: '#FEF08A',
              letterSpacing: '0.08em',
            }}
          >
            {c.label}
          </div>
          <div
            style={{
              fontSize: 40,
              color: '#FFFFFF',
              lineHeight: 1.05,
              textShadow: '0 3px 0 #0F172A',
            }}
          >
            {c.value}
          </div>
        </div>
      ))}

      {/* Bottom Brand Footer Bar */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 22,
          background:
            'repeating-linear-gradient(-45deg, #F59E0B, #F59E0B 24px, #0F172A 24px, #0F172A 48px)',
          borderTop: '4px solid #0F172A',
          zIndex: 40,
        }}
      />
    </AbsoluteFill>
  );
};

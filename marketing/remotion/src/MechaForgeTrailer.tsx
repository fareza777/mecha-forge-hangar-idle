import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

const FONT_STYLE = `
@import url('https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@700;800&family=Russo+One&display=swap');
`;

interface TrailerProps {
  orientation: 'portrait' | 'landscape';
}

const SlamTitle: React.FC<{
  top: string;
  bottom: string;
  accent?: string;
  frame: number;
  fps: number;
  landscape: boolean;
}> = ({ top, bottom, accent = '#FACC15', frame, fps, landscape }) => {
  const s = spring({ frame, fps, config: { damping: 12, stiffness: 210, mass: 0.7 } });
  const scale = interpolate(s, [0, 1], [1.75, 1]);
  const opacity = interpolate(frame, [0, 5], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        transform: `scale(${scale})`,
        opacity,
      }}
    >
      <div
        style={{
          fontSize: landscape ? 66 : 86,
          lineHeight: 0.96,
          color: '#FFFFFF',
          textShadow: '0 8px 0 #0F172A, 0 14px 28px rgba(0,0,0,0.8)',
          WebkitTextStroke: '3px #0F172A',
        }}
      >
        {top}
      </div>
      <div
        style={{
          fontSize: landscape ? 82 : 104,
          lineHeight: 0.98,
          color: accent,
          textShadow: '0 9px 0 #0F172A, 0 18px 34px rgba(0,0,0,0.85)',
          WebkitTextStroke: '3.5px #0F172A',
          marginTop: 4,
        }}
      >
        {bottom}
      </div>
    </div>
  );
};

/* ============================================================================
   SCENE 1 (0 - 90f / 0.0s - 3.0s): SCROLL-STOPPING 3-SECOND HOOK!
   ============================================================================ */
const Scene1Hook: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const shakeX = frame < 14 ? Math.sin(frame * 2.7) * (14 - frame) * 1.4 : 0;
  const shakeY = frame < 14 ? Math.cos(frame * 3.1) * (14 - frame) * 1.1 : 0;
  const bgScale = interpolate(frame, [0, 90], [1.18, 1.04]);

  // Kinetic 3-word hook beats: BUILD (0-30), UPGRADE (30-60), DOMINATE (60-90)
  const wordIdx = frame < 28 ? 0 : frame < 56 ? 1 : 2;
  const localF = frame < 28 ? frame : frame < 56 ? frame - 28 : frame - 56;
  const words = [
    { top: 'CAN YOU BUILD', bot: 'THE ULTIMATE MECHA?', col: '#FACC15' },
    { top: 'FORGE FROM SCRAP', bot: 'INTO A TITAN!', col: '#38BDF8' },
    { top: 'DEPLOY &', bot: 'CRUSH BOSSES!', col: '#FB923C' },
  ];

  // Giant Solar Dreadnought blasts dramatically across!
  const flyY = interpolate(frame, [0, 90], [landscape ? 240 : 420, landscape ? -60 : -110]);
  const flyScale = interpolate(frame, [0, 90], [0.85, 1.18]);
  const flamePulse = 0.85 + 0.25 * Math.sin(frame * 1.6);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#070D1A',
        transform: `translate(${shakeX}px, ${shakeY}px)`,
      }}
    >
      <Img
        src={staticFile('assets/banner_key_art.jpg')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${bgScale})`,
          filter: 'brightness(0.62) contrast(1.12)',
        }}
      />

      {/* Spinning anime speed-lines */}
      <div
        style={{
          position: 'absolute',
          inset: -300,
          background:
            'repeating-conic-gradient(from 0deg at 50% 50%, rgba(250,204,21,0.12) 0deg 4deg, transparent 4deg 14deg)',
          transform: `rotate(${frame * 1.4}deg)`,
        }}
      />

      {/* Rising Colossal Solar Dreadnought + Glowing Thruster Aura */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: landscape ? '52%' : '58%',
          transform: `translate(-50%, -50%) translateY(${flyY}px) scale(${flyScale})`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '55%',
            width: 640,
            height: 640,
            transform: `translate(-50%, -50%) scale(${flamePulse})`,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(250,204,21,0.55) 0%, rgba(234,88,12,0.22) 48%, transparent 72%)',
          }}
        />
        <Img
          src={staticFile('assets/class_5_dreadnought.png')}
          style={{
            width: landscape ? 660 : 880,
            height: 'auto',
            filter: 'drop-shadow(0 24px 40px rgba(0,0,0,0.8))',
          }}
        />
      </div>

      {/* Explosive Hook Headline */}
      <div
        style={{
          position: 'absolute',
          top: landscape ? 64 : 150,
          left: 48,
          right: 48,
          zIndex: 20,
        }}
      >
        <SlamTitle
          top={words[wordIdx].top}
          bottom={words[wordIdx].bot}
          accent={words[wordIdx].col}
          frame={localF}
          fps={fps}
          landscape={landscape}
        />
      </div>

      {/* White flash slam on frame 0, 28, 56 */}
      {(localF < 5) && (
        <AbsoluteFill style={{ backgroundColor: '#FFFFFF', opacity: (5 - localF) * 0.14 }} />
      )}
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 2 (90 - 255f / 3.0s - 8.5s): LIVE HANGAR FORGING (0% -> 100%)
   ============================================================================ */
const Scene2Forge: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame(); // 0..165
  const { fps } = useVideoConfig();

  const pct = Math.min(100, Math.round(interpolate(frame, [0, 145], [5, 100], { extrapolateRight: 'clamp' })));
  const stageSrc =
    pct < 32
      ? 'assets/stage_0.png'
      : pct < 60
      ? 'assets/stage_2.png'
      : pct < 85
      ? 'assets/stage_4.png'
      : 'assets/class_2_vanguard.png';

  // Stage transition pop scale
  const pop = 1 + Math.abs(Math.sin(frame * 0.35)) * 0.04;
  const sparkGlow = 0.4 + 0.6 * Math.abs(Math.sin(frame * 0.8));

  return (
    <AbsoluteFill style={{ backgroundColor: '#0F172A' }}>
      {/* Sunlit Hangar Sky + Interior */}
      <Img
        src={staticFile('assets/hangar_sky.png')}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
      />
      <Img
        src={staticFile('assets/hangar_interior.png')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${interpolate(frame, [0, 165], [1.02, 1.1])})`,
        }}
      />

      {/* Top Contrast Scrim + Big English Headline */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: landscape ? 240 : 420,
          background: 'linear-gradient(180deg, rgba(15,23,42,0.92) 0%, rgba(15,23,42,0) 100%)',
        }}
      />
      <div style={{ position: 'absolute', top: landscape ? 36 : 95, left: 44, right: 44, zIndex: 20 }}>
        <SlamTitle top="FORGE FROM 0% TO 100%" bottom="WATCH IT COME ALIVE!" accent="#FACC15" frame={frame} fps={fps} landscape={landscape} />
      </div>

      {/* Progressive Assembling Mecha in Center Bay */}
      <div
        style={{
          position: 'absolute',
          left: landscape ? '34%' : '50%',
          top: landscape ? '58%' : '56%',
          transform: `translate(-50%, -50%) scale(${pop})`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 560,
            height: 560,
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            background: `radial-gradient(circle, rgba(56,189,248,${0.4 * sparkGlow}) 0%, rgba(249,115,22,${0.25 * sparkGlow}) 50%, transparent 72%)`,
          }}
        />
        <Img
          src={staticFile(stageSrc)}
          style={{
            width: landscape ? 520 : 760,
            height: 'auto',
            filter: 'drop-shadow(0 20px 30px rgba(0,0,0,0.65))',
          }}
        />
      </div>

      {/* Live Assembly Progress Bar HUD */}
      <div
        style={{
          position: 'absolute',
          left: landscape ? 80 : 90,
          right: landscape ? 720 : 90,
          bottom: landscape ? 56 : 140,
          background: 'rgba(15, 23, 42, 0.94)',
          border: '5px solid #FACC15',
          borderRadius: 26,
          padding: '18px 26px',
          boxShadow: '0 14px 36px rgba(0,0,0,0.7)',
          zIndex: 25,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ color: '#FFFFFF', fontSize: 34 }}>HEAVY VANGUARD</span>
          <span style={{ color: '#FACC15', fontSize: 36 }}>{pct}%</span>
        </div>
        <div
          style={{
            width: '100%',
            height: 30,
            borderRadius: 15,
            background: '#1E293B',
            overflow: 'hidden',
            border: '2px solid #475569',
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              background: 'linear-gradient(90deg, #0EA5E9, #F97316, #FACC15)',
            }}
          />
        </div>
      </div>

      {/* Landscape right-side real phone preview */}
      {landscape && (
        <div
          style={{
            position: 'absolute',
            right: 95,
            top: 230,
            width: 365,
            height: 760,
            borderRadius: 42,
            padding: 12,
            background: '#0F172A',
            border: '4px solid #94A3B8',
            boxShadow: '0 24px 55px rgba(0,0,0,0.75)',
            transform: 'rotate(3deg)',
          }}
        >
          <Img
            src={staticFile('captures/cap_01.png')}
            style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 32 }}
          />
        </div>
      )}
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 3 (255 - 390f / 8.5s - 13.0s): BLAST DOORS OPEN & IGNITE LAUNCH!
   ============================================================================ */
const Scene3Launch: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame(); // 0..135
  const { fps } = useVideoConfig();

  const doorOpen = interpolate(frame, [0, 38], [0, 1], { extrapolateRight: 'clamp' });
  const ignitePhase = frame >= 42;
  const liftoffY = interpolate(frame, [48, 128], [0, landscape ? -1150 : -1650], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const shake = ignitePhase && frame < 110 ? Math.sin(frame * 3.8) * 14 : 0;
  const beaconPulse = 0.35 + 0.65 * Math.abs(Math.sin(frame * 0.45));

  return (
    <AbsoluteFill style={{ backgroundColor: '#0F172A', transform: `translate(${shake}px, ${shake * 0.6}px)` }}>
      <Img
        src={staticFile('assets/hangar_sky.png')}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
      />

      {/* Sliding Left & Right Blast Roof Doors */}
      <Img
        src={staticFile('assets/roof_door_left.png')}
        style={{
          position: 'absolute',
          left: -doorOpen * 540,
          top: 0,
          width: '54%',
          height: '44%',
          objectFit: 'cover',
        }}
      />
      <Img
        src={staticFile('assets/roof_door_right.png')}
        style={{
          position: 'absolute',
          right: -doorOpen * 540,
          top: 0,
          width: '54%',
          height: '44%',
          objectFit: 'cover',
        }}
      />

      <Img
        src={staticFile('assets/hangar_interior.png')}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
      />

      {/* Flashing Red/Amber Launch Beacons */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(circle at 18% 22%, rgba(239,68,68,${0.48 * beaconPulse}), transparent 38%), radial-gradient(circle at 82% 22%, rgba(245,158,11,${0.48 * beaconPulse}), transparent 38%)`,
        }}
      />

      {/* Launching Heavy Vanguard + Blazing Plasma Exhaust! */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: landscape ? '62%' : '60%',
          transform: `translate(-50%, -50%) translateY(${liftoffY}px)`,
        }}
      >
        {ignitePhase && (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '78%',
              width: 360,
              height: 620,
              transform: 'translateX(-50%)',
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(250,204,21,0.9) 28%, rgba(234,88,12,0.75) 65%, transparent 100%)',
              filter: 'blur(10px)',
              borderRadius: '50%',
            }}
          />
        )}
        <Img
          src={staticFile('assets/class_2_vanguard.png')}
          style={{
            width: landscape ? 520 : 740,
            height: 'auto',
            filter: 'drop-shadow(0 24px 36px rgba(0,0,0,0.75))',
          }}
        />
      </div>

      {/* Huge IGNITE LAUNCH! +25% Button Slam */}
      {frame >= 18 && frame < 76 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: landscape ? 70 : 185,
            transform: `translateX(-50%) scale(${spring({ frame: frame - 18, fps, config: { damping: 10, stiffness: 220 } })})`,
            background: 'linear-gradient(180deg, #EF4444 0%, #B91C1C 100%)',
            border: '6px solid #FEF08A',
            borderRadius: 32,
            padding: landscape ? '22px 52px' : '20px 40px',
            color: '#FFFFFF',
            fontSize: landscape ? 48 : 44,
            whiteSpace: 'nowrap',
            textAlign: 'center',
            boxShadow: '0 14px 0 #450A0A, 0 0 50px rgba(239,68,68,0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 18,
            zIndex: 30,
          }}
        >
          <Img src={staticFile('assets/icon_rocket.png')} style={{ width: 58, height: 58, flexShrink: 0 }} />
          <span>IGNITE LAUNCH! +25%</span>
        </div>
      )}

      <div style={{ position: 'absolute', top: landscape ? 36 : 100, left: 40, right: 40, zIndex: 25 }}>
        <SlamTitle top="BLAST DOORS OPEN!" bottom="EPIC PAYOUT LIFTOFF!" accent="#FEF08A" frame={frame} fps={fps} landscape={landscape} />
      </div>
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 4 (390 - 615f / 13.0s - 20.5s): LIVE BATTLE & COLOSSAL BOSS RAID!
   ============================================================================ */
const Scene4BossBattle: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame(); // 0..225
  const { fps } = useVideoConfig();

  const bossEntry = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 12, stiffness: 120 } });
  const bossY = interpolate(bossEntry, [0, 1], [-420, 0]);
  const parryOn = frame >= 102 && frame < 138;
  const beamOn = frame >= 132 && frame < 182;
  const boomOn = frame >= 174;
  const boomP = interpolate(frame, [174, 218], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const shake =
    beamOn || (boomOn && frame < 204) ? Math.sin(frame * 4.5) * 16 : frame < 20 ? Math.sin(frame * 3) * 8 : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: '#1E0718', transform: `translate(${shake}px, ${shake * 0.7}px)` }}>
      {/* Golden Hour Sunset Bridge Arena */}
      <Img
        src={staticFile('assets/arena_1_sunset.png')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${beamOn ? 1.09 : 1.03})`,
        }}
      />

      {/* Boss Warning Crimson Flash (0..36f) */}
      {frame < 36 && (
        <AbsoluteFill
          style={{
            backgroundColor: '#DC2626',
            opacity: 0.28 * Math.abs(Math.sin(frame * 0.5)),
          }}
        />
      )}

      {/* COLOSSAL SHADOW TITAN BOSS DESCENDING AT TOP CENTER */}
      {!boomOn || boomP < 0.45 ? (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: landscape ? '34%' : '40%',
            transform: `translate(-50%, -50%) translateY(${bossY + Math.sin(frame * 0.16) * 10}px)`,
            opacity: boomOn ? 1 - boomP * 2.2 : 1,
          }}
        >
          <Img
            src={staticFile('assets/boss_titan.png')}
            style={{
              width: landscape ? 520 : 760,
              height: 'auto',
              filter: beamOn
                ? 'brightness(1.8) drop-shadow(0 0 40px #38BDF8)'
                : 'drop-shadow(0 24px 36px rgba(0,0,0,0.75))',
            }}
          />
        </div>
      ) : null}

      {/* VERTICAL GUNDAM ELECTRIC PLASMA BEAM BLASTING STRAIGHT UP! */}
      {beamOn && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 0,
            bottom: landscape ? 180 : 320,
            width: 170 + Math.sin(frame * 2.4) * 35,
            transform: 'translateX(-50%)',
            background:
              'linear-gradient(90deg, rgba(14,165,233,0) 0%, rgba(56,189,248,0.92) 32%, #FFFFFF 50%, rgba(56,189,248,0.92) 68%, rgba(14,165,233,0) 100%)',
            boxShadow: '0 0 80px #38BDF8',
            zIndex: 18,
          }}
        />
      )}

      {/* MASSIVE ADDITIVE BOSS EXPLOSION! */}
      {boomOn && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: landscape ? '34%' : '40%',
            width: 240 + boomP * 920,
            height: 240 + boomP * 920,
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            background: `radial-gradient(circle, rgba(255,255,255,${1 - boomP}) 0%, rgba(250,204,21,${(1 - boomP) * 0.95}) 35%, rgba(234,88,12,${(1 - boomP) * 0.8}) 65%, transparent 100%)`,
            border: `${Math.max(2, (1 - boomP) * 24)}px solid rgba(254,240,138,${1 - boomP})`,
            zIndex: 24,
          }}
        />
      )}

      {/* ACTIVE 3-MECHA V-FORMATION SQUAD ALONG FOREGROUND DECK */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: landscape ? 24 : 155,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'flex-end',
          gap: landscape ? 90 : 12,
          zIndex: 20,
        }}
      >
        <Img
          src={staticFile('assets/class_1_strider.png')}
          style={{
            width: landscape ? 240 : 320,
            transform: `translateY(${Math.sin(frame * 0.25) * 8}px)`,
            filter: 'drop-shadow(0 16px 24px rgba(0,0,0,0.7))',
          }}
        />
        <Img
          src={staticFile('assets/class_0_scout.png')}
          style={{
            width: landscape ? 280 : 380,
            transform: `translateY(${beamOn ? 18 : Math.cos(frame * 0.25) * 6}px)`,
            filter: 'drop-shadow(0 20px 28px rgba(0,0,0,0.75))',
          }}
        />
        <Img
          src={staticFile('assets/class_2_vanguard.png')}
          style={{
            width: landscape ? 255 : 335,
            transform: `translateY(${Math.sin(frame * 0.25 + 1.4) * 8}px)`,
            filter: 'drop-shadow(0 16px 24px rgba(0,0,0,0.7))',
          }}
        />
      </div>

      {/* GLOWING AEGIS PARRY SHIELD ARC */}
      {parryOn && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: landscape ? 260 : 510,
            width: landscape ? 980 : 880,
            height: 220,
            transform: 'translateX(-50%)',
            borderRadius: '50% 50% 0 0',
            borderTop: '14px solid #38BDF8',
            background: 'linear-gradient(180deg, rgba(56,189,248,0.45) 0%, transparent 100%)',
            boxShadow: '0 -12px 45px #38BDF8',
            zIndex: 22,
          }}
        />
      )}

      {/* Dynamic Combat Callout Headline */}
      <div style={{ position: 'absolute', top: landscape ? 32 : 95, left: 40, right: 40, zIndex: 30 }}>
        {boomOn ? (
          <SlamTitle top="BOSS OBLITERATED!" bottom="+5 BLUEPRINTS!" accent="#4ADE80" frame={frame - 174} fps={fps} landscape={landscape} />
        ) : beamOn ? (
          <SlamTitle top="UNLEASH ULTIMATE" bottom="PLASMA BEAM!" accent="#38BDF8" frame={frame - 132} fps={fps} landscape={landscape} />
        ) : parryOn ? (
          <SlamTitle top="PERFECT SHIELD" bottom="AEGIS PARRY! 3x" accent="#FEF08A" frame={frame - 102} fps={fps} landscape={landscape} />
        ) : (
          <SlamTitle top="COLOSSAL BOSS RAID!" bottom="SHADOW TITAN" accent="#FCA5A5" frame={frame} fps={fps} landscape={landscape} />
        )}
      </div>
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 5 (615 - 765f / 20.5s - 25.5s): 6 TITAN CLASSES, WEAPONS & BOTS
   ============================================================================ */
const Scene5Showcase: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame(); // 0..150
  const { fps } = useVideoConfig();

  const mechas = [
    { src: 'assets/class_0_scout.png', name: 'SCOUT MK-I' },
    { src: 'assets/class_1_strider.png', name: 'RECON STRIDER' },
    { src: 'assets/class_2_vanguard.png', name: 'HEAVY VANGUARD' },
    { src: 'assets/class_3_siege.png', name: 'SIEGE WALKER' },
    { src: 'assets/class_4_titan.png', name: 'ORBITAL TITAN' },
    { src: 'assets/class_5_dreadnought.png', name: 'SOLAR DREADNOUGHT' },
  ];

  const scrollX = interpolate(frame, [0, 150], [180, landscape ? -980 : -1550]);

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(155deg, #070F24 0%, #1E3A8A 50%, #0E7490 100%)',
      }}
    >
      <Img
        src={staticFile('assets/arena_2_orbital.png')}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.3 }}
      />

      <div style={{ position: 'absolute', top: landscape ? 36 : 110, left: 40, right: 40, zIndex: 20 }}>
        <SlamTitle top="6 TITAN CLASSES &" bottom="MODULAR WEAPONS!" accent="#FACC15" frame={frame} fps={fps} landscape={landscape} />
      </div>

      {/* Sweeping 6-Mecha Collector Parade */}
      <div
        style={{
          position: 'absolute',
          top: landscape ? 290 : 540,
          left: 0,
          display: 'flex',
          gap: 34,
          transform: `translateX(${scrollX}px)`,
        }}
      >
        {mechas.map((m) => (
          <div
            key={m.name}
            style={{
              width: landscape ? 380 : 420,
              background: 'rgba(15, 23, 42, 0.88)',
              border: '4px solid #38BDF8',
              borderRadius: 28,
              padding: '22px 18px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              boxShadow: '0 18px 40px rgba(0,0,0,0.65)',
            }}
          >
            <Img src={staticFile(m.src)} style={{ width: landscape ? 300 : 340, height: landscape ? 300 : 340, objectFit: 'contain' }} />
            <div style={{ marginTop: 12, fontSize: 30, color: '#FEF08A' }}>{m.name}</div>
          </div>
        ))}
      </div>

      {/* Bottom Modular Weapons + Specialist Bots Strip */}
      <div
        style={{
          position: 'absolute',
          left: 40,
          right: 40,
          bottom: landscape ? 44 : 185,
          display: 'flex',
          justifyContent: 'center',
          gap: 24,
        }}
      >
        {[
          { src: 'assets/wpn_railgun.png', lbl: 'RAILGUN' },
          { src: 'assets/wpn_gatling.png', lbl: 'GATLING' },
          { src: 'assets/wpn_blade.png', lbl: 'PLASMA EDGE' },
          { src: 'assets/bot_sparky.png', lbl: 'BOTS 4x' },
        ].map((item, idx) => {
          const pop = spring({ frame: Math.max(0, frame - 18 - idx * 8), fps, config: { damping: 12 } });
          return (
            <div
              key={item.lbl}
              style={{
                transform: `scale(${pop})`,
                background: 'rgba(15, 23, 42, 0.92)',
                border: '3.5px solid #F59E0B',
                borderRadius: 22,
                padding: '14px 20px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                minWidth: landscape ? 210 : 215,
                boxShadow: '0 10px 24px rgba(0,0,0,0.55)',
              }}
            >
              <Img src={staticFile(item.src)} style={{ width: 105, height: 105, objectFit: 'contain' }} />
              <div style={{ marginTop: 8, fontSize: 22, color: '#FFFFFF' }}>{item.lbl}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 6 (765 - 900f / 25.5s - 30.0s): PREMIUM GOOGLE PLAY CTA FINALE!
   ============================================================================ */
const Scene6Finale: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame(); // 0..135
  const { fps } = useVideoConfig();

  const logoPop = spring({ frame, fps, config: { damping: 11, stiffness: 170 } });
  const ctaPop = spring({ frame: Math.max(0, frame - 24), fps, config: { damping: 12, stiffness: 190 } });
  const pulse = 1 + Math.sin(frame * 0.25) * 0.035;

  return (
    <AbsoluteFill style={{ backgroundColor: '#070D1A' }}>
      <Img
        src={staticFile('assets/banner_key_art.jpg')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${interpolate(frame, [0, 135], [1.08, 1.0])})`,
          filter: 'brightness(0.45)',
        }}
      />

      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(circle at 50% 45%, rgba(249,115,22,0.28) 0%, rgba(7,13,26,0.92) 72%)',
        }}
      />

      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: landscape ? 24 : 36,
          padding: 48,
        }}
      >
        {/* App Icon + 3D Title Slam */}
        <div
          style={{
            display: 'flex',
            flexDirection: landscape ? 'row' : 'column',
            alignItems: 'center',
            gap: 28,
            transform: `scale(${logoPop})`,
          }}
        >
          <Img
            src={staticFile('assets/app_icon_512x512.png')}
            style={{
              width: landscape ? 210 : 270,
              height: landscape ? 210 : 270,
              borderRadius: 54,
              border: '6px solid #FACC15',
              boxShadow: '0 22px 50px rgba(0,0,0,0.8), 0 0 40px rgba(56,189,248,0.55)',
            }}
          />
          <Img
            src={staticFile('assets/title_logo_3d.png')}
            style={{
              width: landscape ? 720 : 860,
              height: 'auto',
              filter: 'drop-shadow(0 16px 32px rgba(0,0,0,0.85))',
            }}
          />
        </div>

        <div
          style={{
            fontSize: landscape ? 44 : 46,
            color: '#FEF08A',
            letterSpacing: '0.08em',
            textAlign: 'center',
            whiteSpace: 'nowrap',
            textShadow: '0 4px 0 #0F172A',
          }}
        >
          FORGE · UPGRADE · BATTLE!
        </div>

        {/* High-Conversion Google Play CTA Button */}
        <div
          style={{
            transform: `scale(${ctaPop * pulse})`,
            background: 'linear-gradient(180deg, #22C55E 0%, #15803D 100%)',
            border: '6px solid #FFFFFF',
            borderRadius: 34,
            padding: landscape ? '24px 66px' : '26px 56px',
            color: '#FFFFFF',
            fontSize: landscape ? 48 : 46,
            lineHeight: 1.18,
            textAlign: 'center',
            letterSpacing: '0.04em',
            textShadow: '0 4px 0 rgba(0,0,0,0.5)',
            boxShadow: '0 14px 0 #14532D, 0 0 55px rgba(34,197,94,0.65)',
          }}
        >
          {landscape ? (
            'DOWNLOAD FREE ON GOOGLE PLAY'
          ) : (
            <>
              DOWNLOAD FREE ON
              <br />
              GOOGLE PLAY
            </>
          )}
        </div>

        {/* Official F7 Developer Signature */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            marginTop: 12,
            opacity: interpolate(frame, [30, 55], [0, 0.92], { extrapolateRight: 'clamp' }),
          }}
        >
          <Img src={staticFile('assets/f7_mark.svg')} style={{ width: 40, height: 40, flexShrink: 0 }} />
          <span
            style={{
              fontFamily: "'Chakra Petch', sans-serif",
              fontWeight: 800,
              fontSize: landscape ? 28 : 24,
              color: '#CBD5E1',
              letterSpacing: '0.1em',
              textAlign: 'center',
              whiteSpace: 'nowrap',
            }}
          >
            CRAFTED BY F7 DEVELOPER · 100% OFFLINE READY
          </span>
        </div>
      </div>

      {frame < 7 && <AbsoluteFill style={{ backgroundColor: '#FFFFFF', opacity: (7 - frame) * 0.14 }} />}
    </AbsoluteFill>
  );
};

export const MechaForgeTrailer: React.FC<TrailerProps> = ({ orientation }) => {
  const landscape = orientation === 'landscape';
  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#070D1A',
        fontFamily: "'Russo One', 'Arial Black', sans-serif",
        overflow: 'hidden',
      }}
    >
      <style>{FONT_STYLE}</style>

      {/* Pure Mechanical & Sci-Fi Combat SFX Track (Zero Instrumental Music!) */}
      <Audio src={staticFile('audio/trailer_sfx.wav')} />

      <Sequence from={0} durationInFrames={90}>
        <Scene1Hook landscape={landscape} />
      </Sequence>
      <Sequence from={90} durationInFrames={165}>
        <Scene2Forge landscape={landscape} />
      </Sequence>
      <Sequence from={255} durationInFrames={135}>
        <Scene3Launch landscape={landscape} />
      </Sequence>
      <Sequence from={390} durationInFrames={225}>
        <Scene4BossBattle landscape={landscape} />
      </Sequence>
      <Sequence from={615} durationInFrames={150}>
        <Scene5Showcase landscape={landscape} />
      </Sequence>
      <Sequence from={765} durationInFrames={135}>
        <Scene6Finale landscape={landscape} />
      </Sequence>
    </AbsoluteFill>
  );
};

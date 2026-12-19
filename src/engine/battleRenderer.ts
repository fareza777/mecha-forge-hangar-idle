import type { LoadedAssets, MechaRigParts } from './assets';
import type { BattleEngine } from './battleEngine';
import { formatNumber } from './format';

interface RigPose {
  facing: 1 | -1; // 1 = Player (right), -1 = Enemy/Boss (left)
  hovering: boolean;
  recoil: number; // 0..1 firing recoil kick
  hitFlash: number; // 0..1 hit stagger
  dash: number; // 0..1 forward dash lunge
  phase: number; // continuous animation clock
  isBoss?: boolean;
}

export class BattleArenaRenderer {
  private time = 0;

  constructor(
    private readonly battle: BattleEngine,
    private readonly assets: LoadedAssets
  ) {}

  public render(ctx: CanvasRenderingContext2D, width: number, height: number, dtRaw: number): void {
    const dt = Math.min(0.06, Math.max(0, dtRaw));
    this.time += dt;

    ctx.save();

    // Dynamic Anime Camera Zoom Punch on Beam / Parry / Boss Kill!
    if (this.battle.cameraPunch > 0.01) {
      const z = 1 + this.battle.cameraPunch * 0.055;
      ctx.translate(width * 0.5, height * 0.5);
      ctx.scale(z, z);
      ctx.translate(-width * 0.5, -height * 0.5);
    }

    // Screen Shake on heavy impacts & boss explosions
    if (this.battle.shakeIntensity > 0.2) {
      const s = this.battle.shakeIntensity;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }

    // 1. High-Craft Nano Banana Illustrated Anime Battle Arena with Dual-Layer Scrolling Parallax!
    this.drawIllustratedParallaxArena(ctx, width, height);

    // 2. 60 FPS Articulated 6-Bone Nano Banana Mecha Squad (Zero overlap, silky fluid motion!)
    this.drawArticulatedPlayerSquad(ctx, width, height);

    // 3. 60 FPS Articulated Crimson Rogue Mechs, 4-Frame Nano Banana Drones & Colossal Bosses!
    this.drawArticulatedEnemies(ctx, width, height);

    // 4. Gundam-Grade Colossal Plasma Beam Skill VFX
    if (this.battle.beamActiveTimer > 0) {
      this.drawPlasmaBeam(ctx, width, height);
    }

    // 5. Projectiles (Kinetic tracers, Cyan Rail Beams, Plasma Slash Waves, Itano Circus Missiles!)
    this.drawProjectiles(ctx, width, height);

    // 6. High-Craft Additive Anime Explosions & Energy Impact Shockwaves!
    this.drawAnimeVfx(ctx, width, height);

    // 7. Glowing Metal Shards, Sparks & Smoke Motes
    this.drawDebris(ctx, width, height);

    // 8. Dramatic Anime Action Speed-Lines during Skills / Perfect Parry / Boss Kills!
    if (this.battle.speedLinesTimer > 0) {
      this.drawAnimeSpeedLines(ctx, width, height);
    }

    // 9. Boss HP Banner & Wave Toast Overlay
    this.drawBossHudAndBanner(ctx, width, height);

    // 10. Floating Combat Damage Numbers
    this.drawFloatTexts(ctx, width, height);

    // 11. Hit-Stop White Impact Flash Frame
    if (this.battle.hitStopTimer > 0.02) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
  }

  /**
   * 60 FPS Spine-Style 2D Articulated 3/4 Side-Combat Rig Renderer!
   * All rig parts are cylindrically 3/4-turned to face RIGHT (+X); for enemies/bosses
   * we cleanly mirror scale(-1, 1) so BOTH sides genuinely face EACH OTHER in heroic
   * 3/4 anime combat stance — never staring awkwardly forward at the camera!
   */
  private drawArticulatedMecha(
    ctx: CanvasRenderingContext2D,
    rig: MechaRigParts,
    cx: number,
    footY: number,
    drawH: number,
    pose: RigPose,
    weaponImg?: HTMLImageElement
  ): void {
    const scale = drawH / 210;
    const drawW = 220 * scale;
    const f = pose.facing; // +1 = Player facing RIGHT, -1 = Enemy/Boss facing LEFT

    const breathe = Math.sin(pose.phase * 3.8) * 2.2;
    const stride = Math.sin(pose.phase * 5.2);
    const hoverBob = pose.hovering ? Math.sin(pose.phase * 4.5) * 6 : Math.abs(stride) * -3.0;
    const stagger = pose.hitFlash;

    // Unified local space (+X = forward toward opponent!)
    const bodyLean = 0.10 + pose.dash * 0.16 - pose.recoil * 0.08 - stagger * 0.20;

    const drawBone = (
      img: HTMLImageElement,
      px: number,
      py: number,
      angleRad: number,
      ox = 0,
      oy = 0,
      sx = 1.0
    ) => {
      ctx.save();
      ctx.translate((px - 110 + ox) * scale, (py - 203 + oy) * scale);
      ctx.rotate(angleRad);
      if (sx !== 1.0) ctx.scale(sx, 1);
      ctx.drawImage(img, -px * scale, -py * scale, drawW, drawH);
      ctx.restore();
    };

    ctx.save();
    ctx.translate(cx, footY + hoverBob);
    ctx.scale(f, 1); // Mirror cleanly so Enemies/Bosses face LEFT toward our Squad!
    if (stagger > 0.15) {
      ctx.filter = `brightness(${1 + stagger * 0.9})`;
    }
    ctx.rotate(bodyLean);

    // 3/4 Side-Combat Stance Leg Angles (rear leg stepped back, lead leg planted forward!)
    const rearLegAng = pose.hovering
      ? 0.24 + Math.sin(pose.phase * 3.5) * 0.06
      : 0.16 + stride * 0.10 + pose.dash * 0.18;
    const leadLegAng = pose.hovering
      ? 0.04 + Math.cos(pose.phase * 3.5) * 0.06
      : -0.15 - stride * 0.10 - pose.dash * 0.08;

    const torsoY = breathe + pose.recoil * 2.5;
    const rearArmAng = 0.24 + Math.sin(pose.phase * 3.8) * 0.07 + stagger * 0.25;
    const leadArmAng = -0.96 - pose.recoil * 0.22 + stagger * 0.35;
    const headAng = -0.04 + pose.recoil * 0.06 - stagger * 0.18;

    // Mechanical dark gunmetal socket backing behind joints so ZERO air-gap can ever appear!
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.ellipse((-11) * scale, (66 - 203 + torsoY) * scale, 11 * scale, 11 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse((15) * scale, (66 - 203 + torsoY) * scale, 11 * scale, 11 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse((-6) * scale, (109 - 203) * scale, 12 * scale, 12 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse((10) * scale, (109 - 203) * scale, 12 * scale, 12 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. Far-Side Rear Arm (pulled INWARD +16px into the 3/4-turned left shoulder socket!)
    drawBone(rig.arm_l, 81, 62, rearArmAng, 16, torsoY + 3, 0.88);

    // 2. Far-Side Rear Leg (pulled INWARD +10px into the 3/4-turned left hip socket!)
    drawBone(rig.leg_l, 92, 107, rearLegAng, 10, -2, 0.90);

    // 3. Near-Side Lead Leg (anchored cleanly inside right hip socket!)
    drawBone(rig.leg_r, 128, 107, leadLegAng, -4, 0, 0.96);

    // 4. 3/4-Turned Armored Torso & Wings (sleek 0.88 horizontal foreshortening!)
    drawBone(rig.torso, 110, 102, -pose.recoil * 0.05, 0, torsoY, 0.88);

    // 5. 3/4-Turned Head (shifted +4px forward so glowing visor stares dead-on at opponent!)
    drawBone(rig.head, 110, 51, headAng, 4, torsoY, 0.92);

    // 6. Near-Side Lead Firing Arm (pulled INWARD -12px into right shoulder socket — ZERO gap!)
    drawBone(rig.arm_r, 139, 62, leadArmAng, -12 - pose.recoil * 4, torsoY + 3, 0.94);

    // 7. Equipped Weapon Held Cleanly in Lead Hand (bolted straight onto raised forearm!)
    if (weaponImg) {
      ctx.save();
      ctx.translate((139 - 110 - 12 - pose.recoil * 4) * scale, (62 - 203 + torsoY + 3) * scale);
      ctx.rotate(-pose.recoil * 0.14);
      const wSize = drawH * 0.34;
      ctx.drawImage(weaponImg, 14 * scale, -10 * scale, wSize, wSize);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawIllustratedParallaxArena(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const arenaIdx = this.battle.getArenaIndex();
    const bg = this.assets.battleArenas[arenaIdx] ?? this.assets.battleArenas[0];
    if (!bg || !bg.width) return;

    const srcW = bg.width;
    const srcH = bg.height;
    const horizonFrac = 0.725;
    const srcHorizonY = Math.round(srcH * horizonFrac);
    const dstHorizonY = Math.round(h * 0.66);

    const skyScale = dstHorizonY / srcHorizonY;
    const skyTileW = Math.max(w * 1.15, srcW * skyScale);

    const drawMirroredStrip = (
      sy: number,
      sh: number,
      dy: number,
      dh: number,
      tileW: number,
      scrollPx: number
    ) => {
      const period = tileW * 2;
      const offset = ((scrollPx % period) + period) % period;
      let startX = -offset;
      let tileIndex = 0;
      while (startX < w + tileW) {
        const flipped = tileIndex % 2 === 1;
        ctx.save();
        if (flipped) {
          ctx.translate(startX + tileW, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(bg, 0, sy, srcW, sh, 0, dy, tileW + 1, dh);
        } else {
          ctx.drawImage(bg, 0, sy, srcW, sh, startX, dy, tileW + 1, dh);
        }
        ctx.restore();
        startX += tileW;
        tileIndex++;
      }
    };

    // Upper Illustrated Sky + Suspension Bridge + Mech Fortress (slow parallax)
    drawMirroredStrip(0, srcHorizonY, 0, dstHorizonY + 2, skyTileW, this.time * 16);

    // Lower Bolted Armored Steel Battle Highway (brisk rolling highway scroll)
    const dstRoadH = h - dstHorizonY;
    const srcRoadH = srcH - srcHorizonY;
    const roadTileW = Math.max(w * 1.2, srcW * (dstRoadH / srcRoadH));
    drawMirroredStrip(srcHorizonY, srcRoadH, dstHorizonY, dstRoadH + 2, roadTileW, this.time * 92);

    // Subtle atmospheric wind streaks
    ctx.save();
    ctx.strokeStyle = arenaIdx === 1 ? 'rgba(254, 215, 170, 0.22)' : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) {
      const sx = w - (((this.time * (180 + i * 28) + i * 117) % (w + 120)) - 60);
      const sy = h * (0.16 + ((i * 37) % 50) / 100);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 26 + (i % 3) * 14, sy);
      ctx.stroke();
    }
    ctx.restore();

    if (this.battle.bossWarningTimer > 0) {
      const a = 0.24 * (0.5 + 0.5 * Math.sin(this.time * 18));
      ctx.fillStyle = `rgba(220, 38, 38, ${a})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawArticulatedPlayerSquad(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const squad = this.battle.getActiveSquad();
    const s = this.battle.game.state;
    const tfInfo = this.assets.manifest.thrusterFlame;

    for (let i = squad.length - 1; i >= 0; i--) {
      const cid = squad[i];
      const pos = this.battle.getSquadSlotPos(i, squad.length);
      const recoil = this.battle.squadRecoil[i];
      const dash = this.battle.squadDash[i];

      const cx = pos.x * w - recoil * 7 + dash * 48;
      const footY = pos.y * h;
      const drawH = Math.min(h * 0.42, w * 0.40) * pos.scale;
      const rig = this.assets.heroRigs[cid] ?? this.assets.heroRigs[0];

      // Ground Contact Shadow on highway road
      const shadowY = pos.hovering ? h * 0.80 : footY - 2;
      const shadowAlpha = pos.hovering ? 0.28 : 0.54;
      ctx.fillStyle = `rgba(15, 23, 42, ${shadowAlpha})`;
      ctx.beginPath();
      ctx.ellipse(cx, shadowY, drawH * (pos.hovering ? 0.22 : 0.34), pos.hovering ? 5 : 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Masterwork Golden Energy Halo on Lead Mecha
      if (i === 0 && (s.masterworkCurrent || s.masterworkStacks > 0)) {
        const g = ctx.createRadialGradient(cx, footY - drawH * 0.5, 8, cx, footY - drawH * 0.5, drawH * 0.56);
        g.addColorStop(0, 'rgba(250, 204, 21, 0.30)');
        g.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, footY - drawH * 0.5, drawH * 0.56, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live Nano Banana Thruster Flames underneath hovering squad boots OR behind dashing mecha!
      if (pos.hovering || dash > 0.1 || this.battle.beamActiveTimer > 0) {
        const fIdx = Math.floor(this.time * 18 + i) % tfInfo.frames;
        const fW = drawH * 0.18;
        const fH = fW * (tfInfo.frameH / tfInfo.frameW);
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(cx + side * drawH * 0.14, footY - 4);
          ctx.rotate(pos.hovering ? 0.16 : 0.48);
          ctx.drawImage(
            this.assets.thrusterFlame,
            fIdx * tfInfo.frameW,
            0,
            tfInfo.frameW,
            tfInfo.frameH,
            -fW * 0.5,
            0,
            fW,
            fH
          );
          ctx.restore();
        }
      }

      // Cyan Anime Motion-Blur Afterimage Ghost Trail during Dash!
      if (dash > 0.18) {
        ctx.save();
        ctx.globalAlpha = dash * 0.32;
        this.drawArticulatedMecha(ctx, rig, cx - 26, footY, drawH, {
          facing: 1,
          hovering: pos.hovering,
          recoil,
          hitFlash: 0,
          dash,
          phase: this.time + i * 1.9,
        });
        ctx.restore();
      }

      // Draw 60 FPS Articulated 3/4 Side-Facing Nano Banana Mecha holding Equipped Weapon!
      const primaryWpn = this.assets.weapons[s.equippedPrimary];
      this.drawArticulatedMecha(
        ctx,
        rig,
        cx,
        footY,
        drawH,
        {
          facing: 1,
          hovering: pos.hovering,
          recoil,
          hitFlash: 0,
          dash,
          phase: this.time + i * 1.9,
        },
        primaryWpn
      );

      // Additive Anime Muzzle Flare at Raised Firing Hand!
      if (recoil > 0.42) {
        const mx = cx + drawH * 0.42;
        const my = footY - drawH * 0.58;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const mCol = s.equippedPrimary === 'railgun' ? '#38BDF8' : s.equippedPrimary === 'blade' ? '#FB923C' : '#FACC15';
        const rad = ctx.createRadialGradient(mx, my, 2, mx, my, 26 * recoil);
        rad.addColorStop(0, '#FFFFFF');
        rad.addColorStop(0.45, mCol);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(mx, my, 26 * recoil, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Active AEGIS PARRY HEXAGONAL ENERGY SHIELD DOME!
    if (this.battle.shieldTimer > 0 || this.battle.parryGlowTimer > 0) {
      const lead = this.battle.getSquadSlotPos(0, squad.length);
      const sx = lead.x * w + 24;
      const sy = lead.y * h - h * 0.19;
      const rad = Math.min(w, h) * 0.25;
      const isFlash = this.battle.parryGlowTimer > 0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = isFlash ? '#FEF08A' : '#38BDF8';
      ctx.lineWidth = isFlash ? 6 : 4;
      ctx.fillStyle = isFlash ? 'rgba(250, 204, 21, 0.26)' : 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.arc(sx, sy, rad, -Math.PI * 0.48, Math.PI * 0.48);
      ctx.stroke();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, rad * 0.88, -Math.PI * 0.36, Math.PI * 0.36);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawArticulatedEnemies(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const droneInfo = this.assets.manifest.cargoDrone;
    const tfInfo = this.assets.manifest.thrusterFlame;

    for (const e of this.battle.enemies) {
      const hitJitter = e.hitFlash > 0.2 ? (Math.random() - 0.5) * 7 : 0;
      const ex = e.xNorm * w + hitJitter;

      // 1. Rogue Hunter-Killer Drone (4-Frame Nano Banana Illustrated Sprite Sheet!)
      if (e.kind === 'drone' || e.kind === 'gunship') {
        const hoverY = e.yNorm * h + Math.sin(e.bobPhase * 1.4) * 7;
        const size = e.kind === 'gunship' ? Math.min(w * 0.25, h * 0.27) : Math.min(w * 0.19, h * 0.21);
        const fIdx = Math.floor(this.time * 14 + e.id) % droneInfo.frames;

        // Ground shadow on highway below
        ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
        ctx.beginPath();
        ctx.ellipse(ex, h * 0.80, size * 0.34, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(ex, hoverY);
        ctx.rotate(-0.10 + Math.sin(e.bobPhase) * 0.06 + e.hitFlash * 0.22);
        if (e.hitFlash > 0.2) ctx.filter = 'brightness(1.9)';
        const aspect = droneInfo.frameW / droneInfo.frameH;
        const dw = size * aspect;
        ctx.drawImage(
          this.assets.rogueDroneSheet,
          fIdx * droneInfo.frameW,
          0,
          droneInfo.frameW,
          droneInfo.frameH,
          -dw * 0.5,
          -size * 0.5,
          dw,
          size
        );
        ctx.restore();

        // Crisp Enemy HP Bar
        this.drawMiniEnemyHpBar(ctx, ex, hoverY - size * 0.56, e.hp, e.maxHp);
        continue;
      }

      // 2. Articulated 6-Bone Nano Banana Crimson Rogue Mechs & Colossal Bosses!
      const isHoverBoss = e.kind === 'boss_leviathan' || e.kind === 'boss_aegis';
      const footY = e.isBoss ? (isHoverBoss ? h * 0.76 : h * 0.83) : h * 0.81;
      const drawH = e.isBoss ? Math.min(w * 0.54, h * 0.58) : Math.min(w * 0.34, h * 0.38);

      const rigKey =
        e.kind === 'boss_krab'
          ? 'boss_vanguard'
          : e.kind === 'boss_aegis'
          ? 'boss_titan'
          : e.kind === 'boss_leviathan'
          ? 'boss_dreadnought'
          : e.id % 2 === 0
          ? 'enemy_siege'
          : 'enemy_scout';
      const rig = this.assets.enemyRigs[rigKey] ?? this.assets.enemyRigs.enemy_scout;

      // Ground Contact Shadow on steel highway deck
      ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
      ctx.beginPath();
      ctx.ellipse(ex, h * 0.82, drawH * 0.34, e.isBoss ? 12 : 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Boss Menacing Crimson Aura / Armor-Broken Cyan Vulnerability Ring
      if (e.isBoss) {
        const g = ctx.createRadialGradient(ex, footY - drawH * 0.48, 12, ex, footY - drawH * 0.48, drawH * 0.62);
        if (e.armorBrokenTimer > 0) {
          g.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
          g.addColorStop(1, 'rgba(56, 189, 248, 0)');
        } else {
          g.addColorStop(0, 'rgba(239, 68, 68, 0.32)');
          g.addColorStop(1, 'rgba(239, 68, 68, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ex, footY - drawH * 0.48, drawH * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hover Boss Thruster Flames anchored directly to boot soles (synced with hoverBob!)
      if (isHoverBoss) {
        const hoverBob = Math.sin(e.bobPhase * 4.5) * 6;
        const fIdx = Math.floor(this.time * 18) % tfInfo.frames;
        const fW = drawH * 0.15;
        const fH = fW * (tfInfo.frameH / tfInfo.frameW);
        for (const side of [-1, 1]) {
          ctx.drawImage(
            this.assets.thrusterFlame,
            fIdx * tfInfo.frameW,
            0,
            tfInfo.frameW,
            tfInfo.frameH,
            ex + side * drawH * 0.16 - fW * 0.5,
            footY + hoverBob - 18,
            fW,
            fH
          );
        }
      }

      const firingRecoil = e.attackTimer > e.attackInterval - 0.25 ? 0.85 : 0;
      this.drawArticulatedMecha(ctx, rig, ex, footY, drawH, {
        facing: -1,
        hovering: isHoverBoss,
        recoil: firingRecoil,
        hitFlash: e.hitFlash,
        dash: 0,
        phase: e.bobPhase,
        isBoss: e.isBoss,
      });

      const bodyCenterY = footY - drawH * 0.52;

      if (e.stunnedTimer > 0) {
        ctx.font = '800 12px "Russo One", sans-serif';
        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3.5;
        ctx.textAlign = 'center';
        ctx.strokeText('STUNNED!', ex, footY - drawH - 4);
        ctx.fillText('STUNNED!', ex, footY - drawH - 4);
      }

      // BOSS TELEGRAPH RED LASER SIGHT (Tells player: TAP AEGIS PARRY NOW!)
      if (e.isBoss && e.telegraphTimer > 0) {
        const pct = 1 - e.telegraphTimer / e.telegraphMax;
        const pulse = 0.55 + 0.45 * Math.sin(this.time * 28);
        const muzzleX = ex - drawH * 0.34;
        const muzzleY = bodyCenterY;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 + 0.5 * pulse})`;
        ctx.lineWidth = 3 + pct * 11;
        ctx.setLineDash([14, 6]);
        ctx.beginPath();
        ctx.moveTo(muzzleX, muzzleY);
        ctx.lineTo(w * 0.24, h * 0.62);
        ctx.stroke();
        ctx.setLineDash([]);

        const orb = ctx.createRadialGradient(muzzleX, muzzleY, 2, muzzleX, muzzleY, 16 + pct * 26);
        orb.addColorStop(0, '#FFFFFF');
        orb.addColorStop(0.45, '#EF4444');
        orb.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = orb;
        ctx.beginPath();
        ctx.arc(muzzleX, muzzleY, 16 + pct * 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // CLICKABLE BOSS WEAK-POINT RETICLE
      if (e.isBoss && e.weakPointActive) {
        const wx = (e.xNorm + e.weakPointXOff) * w;
        const wy = bodyCenterY + e.weakPointYOff * h * 0.5;
        const r = 20 + 4 * Math.sin(this.time * 10);
        ctx.save();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(wx, wy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.42)';
        ctx.beginPath();
        ctx.arc(wx, wy, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(wx, wy, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '800 10.5px "Russo One", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3.5;
        ctx.strokeText('TAP BREAK!', wx, wy - r - 6);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('TAP BREAK!', wx, wy - r - 6);
        ctx.restore();
      }

      if (!e.isBoss) {
        this.drawMiniEnemyHpBar(ctx, ex, footY - drawH - 8, e.hp, e.maxHp);
      }
    }
  }

  private drawMiniEnemyHpBar(ctx: CanvasRenderingContext2D, cx: number, by: number, hp: number, maxHp: number): void {
    const bw = 48;
    const bh = 6;
    const bx = cx - bw * 0.5;
    const r = Math.max(0, hp / Math.max(1, maxHp));
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(bx - 1.5, by - 1.5, bw + 3, bh + 3, 3);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(bx, by, bw * r, bh);
  }

  /** High-Craft Additive Multi-Layer Anime Explosions & Plasma Shockwaves (Zero Polygonal Blobs!) */
  private drawAnimeVfx(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const v of this.battle.spriteVfx) {
      if (v.t < 0) continue;
      const p = Math.min(1, v.t / v.dur);
      const x = v.x * w;
      const y = v.y * h;

      if (v.kind === 'explosion') {
        const maxR = 54 * v.scale;
        ctx.save();
        // 1. Expanding fiery shockwave ring
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(254, 240, 138, ${(1 - p) * 0.9})`;
        ctx.lineWidth = Math.max(1, (1 - p) * 7 * v.scale);
        ctx.beginPath();
        ctx.arc(x, y, maxR * (0.3 + p * 1.15), 0, Math.PI * 2);
        ctx.stroke();

        // 2. Blinding white-orange plasma fireball core
        if (p < 0.72) {
          const coreA = 1 - p / 0.72;
          const cr = maxR * (0.35 + Math.sin(p * Math.PI * 0.8) * 0.75);
          const g = ctx.createRadialGradient(x, y, 2, x, y, cr);
          g.addColorStop(0, `rgba(255, 255, 255, ${coreA})`);
          g.addColorStop(0.35, `rgba(250, 204, 21, ${coreA * 0.92})`);
          g.addColorStop(0.7, `rgba(234, 88, 12, ${coreA * 0.7})`);
          g.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, cr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 3. Billowing stylized dark-rimmed anime smoke puffs
        if (p > 0.22) {
          const sp = (p - 0.22) / 0.78;
          ctx.save();
          ctx.globalAlpha = (1 - sp) * 0.55;
          ctx.fillStyle = '#334155';
          for (let k = 0; k < 5; k++) {
            const ang = k * 1.25 + x;
            const d = maxR * (0.25 + sp * 0.65);
            ctx.beginPath();
            ctx.arc(x + Math.cos(ang) * d, y + Math.sin(ang) * d - sp * 18, maxR * (0.24 + sp * 0.14), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      } else {
        // Sharp Anime Energy Impact Starburst!
        const maxR = 28 * v.scale;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const a = 1 - p;
        const g = ctx.createRadialGradient(x, y, 1, x, y, maxR * (0.5 + p * 0.8));
        g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
        g.addColorStop(0.45, `rgba(56, 189, 248, ${a * 0.85})`);
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, maxR * (0.5 + p * 0.8), 0, Math.PI * 2);
        ctx.fill();

        // 4-point sharp anime cross-flare
        ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
        ctx.lineWidth = 2.5 * a;
        const flareLen = maxR * (0.7 + p * 0.9);
        ctx.beginPath();
        ctx.moveTo(x - flareLen, y);
        ctx.lineTo(x + flareLen, y);
        ctx.moveTo(x, y - flareLen * 0.75);
        ctx.lineTo(x, y + flareLen * 0.75);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /** Gundam-Grade Colossal Electric Plasma Beam with Crackling Lightning Arcs! */
  private drawPlasmaBeam(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const t = Math.min(1, this.battle.beamActiveTimer / 0.88);
    const beamH = (36 + 18 * Math.sin(this.time * 48)) * Math.sin(t * Math.PI * 0.85 + 0.15);
    const sx = w * 0.30;
    const sy = h * 0.58;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Outer cyan bloom
    const bloom = ctx.createLinearGradient(0, sy - beamH * 1.4, 0, sy + beamH * 1.4);
    bloom.addColorStop(0, 'rgba(14, 165, 233, 0)');
    bloom.addColorStop(0.5, 'rgba(56, 189, 248, 0.78)');
    bloom.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(sx, sy - beamH * 1.4, w - sx + 10, beamH * 2.8);

    // Hot white core
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(sx, sy - beamH * 0.28, w - sx + 10, beamH * 0.56);

    // Crackling electric arcs spiralling along the beam!
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = sx; x < w; x += 18) {
      const waveY = sy + Math.sin(x * 0.06 - this.time * 38) * beamH * 0.65;
      if (x === sx) ctx.moveTo(x, waveY);
      else ctx.lineTo(x, waveY);
    }
    ctx.stroke();

    // Blinding Origin Muzzle Blast Sphere
    const orb = ctx.createRadialGradient(sx, sy, 4, sx, sy, beamH * 1.35);
    orb.addColorStop(0, '#FFFFFF');
    orb.addColorStop(0.45, '#38BDF8');
    orb.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(sx, sy, beamH * 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const p of this.battle.projectiles) {
      const px = p.x * w;
      const py = p.y * h;

      if (p.trail.length > 1) {
        ctx.save();
        if (p.style !== 'missile') ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = p.style === 'missile' ? 'rgba(248, 250, 252, 0.85)' : p.color;
        ctx.lineWidth = p.style === 'railgun' || p.style === 'boss_laser' ? 7 : p.style === 'missile' ? 5.5 : 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x * w, p.trail[0].y * h);
        for (let i = 1; i < p.trail.length; i++) {
          ctx.lineTo(p.trail[i].x * w, p.trail[i].y * h);
        }
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.restore();
      }

      if (p.style === 'blade') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(px - 10, py, 24, -Math.PI * 0.44, Math.PI * 0.44);
        ctx.stroke();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      } else if (p.style === 'missile') {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-7, -3, 12, 6);
        ctx.strokeRect(-7, -3, 12, 6);
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.moveTo(5, -3);
        ctx.lineTo(10, 0);
        ctx.lineTo(5, 3);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px, py, p.style === 'boss_laser' ? 9 : 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawDebris(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const d of this.battle.debris) {
      const alpha = Math.max(0, d.life / d.maxLife);
      ctx.save();
      ctx.globalAlpha = d.kind === 'smoke' ? alpha * 0.42 : alpha;
      ctx.translate(d.x * w, d.y * h);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.color;
      if (d.kind === 'smoke') {
        ctx.beginPath();
        ctx.arc(0, 0, d.size * (1.3 - alpha * 0.4), 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'shard') {
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-d.size * 0.5, -d.size * 0.35, d.size, d.size * 0.7);
        ctx.strokeRect(-d.size * 0.5, -d.size * 0.35, d.size, d.size * 0.7);
      } else {
        ctx.fillRect(-d.size * 0.5, -d.size * 0.5, d.size, d.size);
      }
      ctx.restore();
    }
  }

  private drawAnimeSpeedLines(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const a = Math.min(0.42, this.battle.speedLinesTimer * 0.85);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
    ctx.lineWidth = 2;
    const cx = w * 0.5;
    const cy = h * 0.5;
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2 + this.time * 4;
      const r1 = Math.min(w, h) * (0.38 + ((i * 7) % 10) * 0.015);
      const r2 = Math.max(w, h) * 0.85;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBossHudAndBanner(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const boss = this.battle.enemies.find((e) => e.isBoss);
    if (boss) {
      const bw = Math.min(240, w - 40);
      const bx = (w - bw) * 0.5;
      const by = 52;
      const r = Math.max(0, boss.hp / Math.max(1, boss.maxHp));

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = boss.armorBrokenTimer > 0 ? '#38BDF8' : '#EF4444';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx - 6, by - 4, bw + 12, 34, 9);
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 10.5px "Russo One", sans-serif';
      ctx.fillStyle = '#FEF08A';
      ctx.textAlign = 'left';
      ctx.fillText(boss.name, bx, by + 10);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`${formatNumber(boss.hp)} HP`, bx + bw, by + 10);

      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(bx, by + 15, bw, 10, 4);
      ctx.fill();
      ctx.fillStyle = boss.armorBrokenTimer > 0 ? '#38BDF8' : '#EF4444';
      ctx.beginPath();
      ctx.roundRect(bx, by + 15, bw * r, 10, 4);
      ctx.fill();
      ctx.restore();
    }

    if (this.battle.waveBannerTimer > 0 && this.battle.waveBannerText) {
      const a = Math.min(1, this.battle.waveBannerTimer * 1.4);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = this.battle.isBossWave() ? '#EF4444' : '#F59E0B';
      ctx.lineWidth = 2.5;
      const bw = Math.min(265, w - 28);
      ctx.beginPath();
      ctx.roundRect((w - bw) * 0.5, h * 0.22, bw, 32, 10);
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 12px "Russo One", sans-serif';
      ctx.fillStyle = this.battle.isBossWave() ? '#FCA5A5' : '#FEF08A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.battle.waveBannerText, w * 0.5, h * 0.22 + 16);
      ctx.restore();
    }
  }

  private drawFloatTexts(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const f of this.battle.floats) {
      const a = Math.max(0, f.life / f.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `800 ${Math.round(13 * f.scale)}px "Russo One", "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#0F172A';
      ctx.strokeText(f.text, f.x * w, f.y * h);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x * w, f.y * h);
      ctx.restore();
    }
  }
}

import type { LoadedAssets } from './assets';
import type { BattleEngine } from './battleEngine';
import { formatNumber } from './format';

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

    // 1. High-Craft Nano Banana Illustrated Anime Battle Arena (Dynamic Parallax Bridge!)
    this.drawIllustratedArena(ctx, width, height);

    // 2. TOP FORMATION: 100% Intact Nano Banana Crimson Rogue Enemies, 4-Frame Drones & Colossal Front-Facing Boss!
    this.drawEnemiesAndBoss(ctx, width, height);

    // 3. Gundam-Grade Vertical Mega Plasma Beam blasting straight UP into Boss/Enemies!
    if (this.battle.beamActiveTimer > 0) {
      this.drawVerticalPlasmaBeam(ctx, width, height);
    }

    // 4. FOREGROUND V-FORMATION: 100% Intact Nano Banana Active Mecha Squad (Smooth 60 FPS Whole-Body Motion!)
    this.drawPlayerSquad(ctx, width, height);

    // 5. Projectiles (Kinetic bursts, Cyan Rail Beams, Sweeping Itano Circus Missiles!)
    this.drawProjectiles(ctx, width, height);

    // 6. High-Craft Additive Anime Explosions & Energy Impact Shockwaves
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

  private drawIllustratedArena(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const arenaIdx = this.battle.getArenaIndex();
    const bg = this.assets.battleArenas[arenaIdx] ?? this.assets.battleArenas[0];
    if (!bg || !bg.width) return;

    // Cover-fit our crisp Nano Banana bridge battleground cleanly with gentle cinematic camera sway
    const bgAspect = bg.width / bg.height;
    const canvasAspect = w / h;
    let drawW: number;
    let drawH: number;
    if (canvasAspect > bgAspect) {
      drawW = w * 1.12;
      drawH = drawW / bgAspect;
    } else {
      drawH = h * 1.06;
      drawW = drawH * bgAspect;
    }
    const swayX = Math.sin(this.time * 0.45) * ((drawW - w) * 0.28);
    const drawX = (w - drawW) * 0.5 + swayX;
    const drawY = h - drawH;

    ctx.drawImage(bg, drawX, drawY, drawW, drawH);

    // Subtle atmospheric horizon depth glow separating Boss sky from Foreground deck
    const hGlow = ctx.createLinearGradient(0, h * 0.45, 0, h * 0.85);
    hGlow.addColorStop(0, 'rgba(15, 23, 42, 0)');
    hGlow.addColorStop(1, 'rgba(15, 23, 42, 0.26)');
    ctx.fillStyle = hGlow;
    ctx.fillRect(0, h * 0.45, w, h * 0.4);

    // Boss Raid Dramatic Crimson Alert Pulse
    if (this.battle.bossWarningTimer > 0) {
      const a = 0.24 * (0.5 + 0.5 * Math.sin(this.time * 18));
      ctx.fillStyle = `rgba(220, 38, 38, ${a})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawEnemiesAndBoss(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const droneInfo = this.assets.manifest.cargoDrone;
    const tfInfo = this.assets.manifest.thrusterFlame;

    for (const e of this.battle.enemies) {
      const hitJitter = e.hitFlash > 0.2 ? (Math.random() - 0.5) * 8 : 0;
      const ex = e.xNorm * w + hitJitter;
      const hoverBob = Math.sin(e.bobPhase * 1.5) * (e.isBoss ? 7 : 6);
      const ey = e.yNorm * h + hoverBob;

      // 1. 4-Frame Intact Nano Banana Crimson Rogue Hunter-Killer Drone!
      if (e.kind === 'drone' || e.kind === 'gunship') {
        const size = e.kind === 'gunship' ? Math.min(w * 0.26, h * 0.24) : Math.min(w * 0.20, h * 0.19);
        const fIdx = Math.floor(this.time * 14 + e.id) % droneInfo.frames;
        const bank = Math.cos(e.bobPhase * 0.55) * 0.11;

        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(bank + e.hitFlash * 0.18);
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

        this.drawMiniEnemyHpBar(ctx, ex, ey - size * 0.56, e.hp, e.maxHp);
        continue;
      }

      // 2. 100% INTACT Nano Banana Front-Facing Crimson Rogue Mechs & Colossal Bosses!
      const sprKey =
        e.kind === 'boss_krab'
          ? 'boss_vanguard'
          : e.kind === 'boss_aegis'
          ? 'boss_titan'
          : e.kind === 'boss_leviathan'
          ? 'boss_dreadnought'
          : e.id % 2 === 0
          ? 'rogue_siege'
          : 'rogue_scout';
      const spr = this.assets.enemySprites[sprKey] ?? this.assets.enemySprites.rogue_scout;
      const drawH = e.isBoss ? Math.min(w * 0.54, h * 0.46) : Math.min(w * 0.30, h * 0.27);
      const drawW = drawH * (spr.width / spr.height);

      // Menacing Boss Glow Aura / Armor-Broken Electric Cyan Vulnerability Halo
      if (e.isBoss) {
        const rad = ctx.createRadialGradient(ex, ey, 14, ex, ey, drawH * 0.65);
        if (e.armorBrokenTimer > 0) {
          rad.addColorStop(0, 'rgba(56, 189, 248, 0.48)');
          rad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        } else {
          rad.addColorStop(0, 'rgba(239, 68, 68, 0.36)');
          rad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        }
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(ex, ey, drawH * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live Nano Banana Thruster Flames roaring cleanly under hovering Enemy/Boss boots!
      const fIdx = Math.floor(this.time * 18 + e.id) % tfInfo.frames;
      const fW = drawH * 0.16;
      const fH = fW * (tfInfo.frameH / tfInfo.frameW);
      for (const side of [-1, 1]) {
        ctx.drawImage(
          this.assets.thrusterFlame,
          fIdx * tfInfo.frameW,
          0,
          tfInfo.frameW,
          tfInfo.frameH,
          ex + side * drawW * 0.15 - fW * 0.5,
          ey + drawH * 0.44,
          fW,
          fH
        );
      }

      // Smooth Whole-Body Elastic Breathing, Banking & Hit Recoil (ZERO Torn Limbs!)
      const breatheScale = 1 + Math.sin(e.bobPhase * 2.0) * 0.025;
      const sx = breatheScale + e.hitFlash * 0.08;
      const sy = (2 - breatheScale) - e.hitFlash * 0.06;
      const bank = Math.cos(e.bobPhase * 0.55) * 0.06 + (e.hitFlash > 0.2 ? (e.id % 2 ? 0.1 : -0.1) : 0);

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(bank);
      ctx.scale(sx, sy);
      if (e.hitFlash > 0.2) ctx.filter = 'brightness(1.9)';
      ctx.drawImage(spr, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
      ctx.restore();

      if (e.stunnedTimer > 0) {
        ctx.font = '800 12px "Russo One", sans-serif';
        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3.5;
        ctx.textAlign = 'center';
        ctx.strokeText('STUNNED!', ex, ey - drawH * 0.52);
        ctx.fillText('STUNNED!', ex, ey - drawH * 0.52);
      }

      // BOSS TELEGRAPH TWIN RED LASER SIGHTS LOCKING DOWNWARD ONTO YOUR SQUAD!
      if (e.isBoss && e.telegraphTimer > 0) {
        const pct = 1 - e.telegraphTimer / e.telegraphMax;
        const pulse = 0.55 + 0.45 * Math.sin(this.time * 28);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const side of [-1, 1]) {
          const mx = ex + side * drawW * 0.20;
          const my = ey + drawH * 0.06;
          ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 + 0.5 * pulse})`;
          ctx.lineWidth = 3 + pct * 8;
          ctx.setLineDash([12, 6]);
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(w * 0.50 + side * 42, h * 0.74);
          ctx.stroke();
          ctx.setLineDash([]);

          const orb = ctx.createRadialGradient(mx, my, 2, mx, my, 12 + pct * 20);
          orb.addColorStop(0, '#FFFFFF');
          orb.addColorStop(0.45, '#EF4444');
          orb.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = orb;
          ctx.beginPath();
          ctx.arc(mx, my, 12 + pct * 20, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // CLICKABLE BOSS WEAK-POINT RETICLE (Tap to shatter armor!)
      if (e.isBoss && e.weakPointActive) {
        const wx = ex + e.weakPointXOff * w;
        const wy = ey + e.weakPointYOff * h;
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
        ctx.strokeText('TAP BREAK!', wx, wy + r + 14);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('TAP BREAK!', wx, wy + r + 14);
        ctx.restore();
      }

      if (!e.isBoss) {
        this.drawMiniEnemyHpBar(ctx, ex, ey - drawH * 0.52, e.hp, e.maxHp);
      }
    }
  }

  private drawPlayerSquad(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const squad = this.battle.getActiveSquad();
    const s = this.battle.game.state;
    const tfInfo = this.assets.manifest.thrusterFlame;

    // Draw wingmen first, then center Lead Mecha crisp in front!
    for (let i = squad.length - 1; i >= 0; i--) {
      const cid = squad[i];
      const pos = this.battle.getSquadSlotPos(i, squad.length);
      const recoil = this.battle.squadRecoil[i];
      const dash = this.battle.squadDash[i];

      // Smooth lateral combat strafe & hover bob
      const strafeX = Math.sin(this.time * 2.2 + i * 2.1) * 9;
      const hoverBob = Math.sin(this.time * 5.2 + i * 1.4) * 3.5;
      const cx = pos.x * w + strafeX;
      const footY = pos.y * h + recoil * 9 - dash * 26 + hoverBob;
      const drawH = Math.min(h * 0.34, w * 0.34) * pos.scale;
      const img = this.assets.mechaStages[cid]?.[5] ?? this.assets.mechaStages[0][5];
      const drawW = drawH * (img.width / img.height);

      // Ground Contact Shadow on armored highway deck
      ctx.fillStyle = 'rgba(15, 23, 42, 0.50)';
      ctx.beginPath();
      ctx.ellipse(cx, pos.y * h - 2, drawW * 0.28, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Masterwork Golden Energy Aura on Lead Mecha
      if (i === 0 && (s.masterworkCurrent || s.masterworkStacks > 0)) {
        const g = ctx.createRadialGradient(cx, footY - drawH * 0.5, 8, cx, footY - drawH * 0.5, drawH * 0.58);
        g.addColorStop(0, 'rgba(250, 204, 21, 0.32)');
        g.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, footY - drawH * 0.5, drawH * 0.58, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live Nano Banana Twin Boot Thruster Flames!
      const fIdx = Math.floor(this.time * 20 + i) % tfInfo.frames;
      const fW = drawW * 0.18;
      const fH = fW * (tfInfo.frameH / tfInfo.frameW);
      for (const side of [-1, 1]) {
        ctx.drawImage(
          this.assets.thrusterFlame,
          fIdx * tfInfo.frameW,
          0,
          tfInfo.frameW,
          tfInfo.frameH,
          cx + side * drawW * 0.16 - fW * 0.5,
          footY - 8,
          fW,
          fH
        );
      }

      // Smooth Whole-Body Banking Tilt + Elastic Recoil Squash/Stretch (100% Intact Nano Banana Art!)
      const bank = Math.cos(this.time * 2.2 + i * 2.1) * 0.06;
      const sx = 1 + recoil * 0.07 - dash * 0.05;
      const sy = 1 - recoil * 0.06 + dash * 0.08;

      // Dash Afterimage Ghost Trail during skills
      if (dash > 0.15) {
        ctx.save();
        ctx.globalAlpha = dash * 0.32;
        ctx.translate(cx, footY + 16);
        ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(cx, footY);
      ctx.rotate(bank);
      ctx.scale(sx, sy);
      ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();

      // Twin Shoulder/Arm Additive Muzzle Flashes Firing UPWARD!
      if (recoil > 0.45) {
        const mCol = s.equippedPrimary === 'railgun' ? '#38BDF8' : s.equippedPrimary === 'blade' ? '#FB923C' : '#FACC15';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const side of [-1, 1]) {
          const mx = cx + side * drawW * 0.25;
          const my = footY - drawH * 0.78;
          const rad = ctx.createRadialGradient(mx, my, 2, mx, my, 22 * recoil);
          rad.addColorStop(0, '#FFFFFF');
          rad.addColorStop(0.45, mCol);
          rad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rad;
          ctx.beginPath();
          ctx.arc(mx, my, 22 * recoil, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Active AEGIS PARRY CURVED HORIZONTAL ENERGY SHIELD DOME ABOVE SQUAD!
    if (this.battle.shieldTimer > 0 || this.battle.parryGlowTimer > 0) {
      const isFlash = this.battle.parryGlowTimer > 0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = isFlash ? '#FEF08A' : '#38BDF8';
      ctx.lineWidth = isFlash ? 7 : 4.5;
      ctx.fillStyle = isFlash ? 'rgba(250, 204, 21, 0.25)' : 'rgba(56, 189, 248, 0.20)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.72, w * 0.42, h * 0.14, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.72, w * 0.39, h * 0.125, 0, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.restore();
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

  /** Gundam-Grade Colossal Vertical Electric Plasma Beam blasting straight UP into Boss/Enemies! */
  private drawVerticalPlasmaBeam(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const t = Math.min(1, this.battle.beamActiveTimer / 0.88);
    const beamW = (44 + 20 * Math.sin(this.time * 48)) * Math.sin(t * Math.PI * 0.85 + 0.15);
    const cx = w * 0.5;
    const startY = h * 0.66;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const bloom = ctx.createLinearGradient(cx - beamW * 1.4, 0, cx + beamW * 1.4, 0);
    bloom.addColorStop(0, 'rgba(14, 165, 233, 0)');
    bloom.addColorStop(0.5, 'rgba(56, 189, 248, 0.82)');
    bloom.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(cx - beamW * 1.4, 0, beamW * 2.8, startY);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - beamW * 0.28, 0, beamW * 0.56, startY);

    // Crackling lightning arcs spiralling UP the vertical beam!
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let y = startY; y >= 0; y -= 16) {
      const waveX = cx + Math.sin(y * 0.07 + this.time * 42) * beamW * 0.65;
      if (y === startY) ctx.moveTo(waveX, y);
      else ctx.lineTo(waveX, y);
    }
    ctx.stroke();

    const orb = ctx.createRadialGradient(cx, startY, 4, cx, startY, beamW * 1.2);
    orb.addColorStop(0, '#FFFFFF');
    orb.addColorStop(0.45, '#38BDF8');
    orb.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(cx, startY, beamW * 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawAnimeVfx(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const v of this.battle.spriteVfx) {
      if (v.t < 0) continue;
      const p = Math.min(1, v.t / v.dur);
      const x = v.x * w;
      const y = v.y * h;

      if (v.kind === 'explosion') {
        const maxR = 56 * v.scale;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(254, 240, 138, ${(1 - p) * 0.9})`;
        ctx.lineWidth = Math.max(1, (1 - p) * 7 * v.scale);
        ctx.beginPath();
        ctx.arc(x, y, maxR * (0.3 + p * 1.15), 0, Math.PI * 2);
        ctx.stroke();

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

        if (p > 0.22) {
          const sp = (p - 0.22) / 0.78;
          ctx.save();
          ctx.globalAlpha = (1 - sp) * 0.55;
          ctx.fillStyle = '#334155';
          for (let k = 0; k < 5; k++) {
            const ang = k * 1.25 + x;
            const d = maxR * (0.25 + sp * 0.65);
            ctx.beginPath();
            ctx.arc(x + Math.cos(ang) * d, y + Math.sin(ang) * d - sp * 16, maxR * (0.24 + sp * 0.14), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      } else {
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

  private drawProjectiles(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const p of this.battle.projectiles) {
      const px = p.x * w;
      const py = p.y * h;

      if (p.trail.length > 1) {
        ctx.save();
        if (p.style !== 'missile') ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = p.style === 'missile' ? 'rgba(248, 250, 252, 0.88)' : p.color;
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
        ctx.arc(px, py + 10, 26, Math.PI * 1.15, Math.PI * 1.85);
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
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = this.battle.isBossWave() ? '#EF4444' : '#F59E0B';
      ctx.lineWidth = 2.5;
      const bw = Math.min(265, w - 28);
      ctx.beginPath();
      ctx.roundRect((w - bw) * 0.5, h * 0.52, bw, 32, 10);
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 12px "Russo One", sans-serif';
      ctx.fillStyle = this.battle.isBossWave() ? '#FCA5A5' : '#FEF08A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.battle.waveBannerText, w * 0.5, h * 0.52 + 16);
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

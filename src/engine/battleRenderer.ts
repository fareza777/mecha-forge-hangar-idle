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
    // Screen Shake on heavy impacts / boss explosions
    if (this.battle.shakeIntensity > 0.2) {
      const s = this.battle.shakeIntensity;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }

    // 1. Dynamic 3-Tier Parallax Arena Backdrop
    this.drawArenaBackdrop(ctx, width, height);

    // 2. Active Mecha Squad (1 to 3 Mechas with visibly mounted weapons!)
    this.drawPlayerSquad(ctx, width, height);

    // 3. Enemies & Colossal Bosses (with Weak-Point reticles & Red Telegraph beams!)
    this.drawEnemies(ctx, width, height);

    // 4. Colossal Plasma Beam Skill VFX
    if (this.battle.beamActiveTimer > 0) {
      this.drawPlasmaBeam(ctx, width, height);
    }

    // 5. Projectiles (Gatling tracers, Railgun rails, Plasma Blades, Homing Missiles w/ smoke!)
    this.drawProjectiles(ctx, width, height);

    // 6. Debris, Metal Shards & Smoke Clouds
    this.drawDebris(ctx, width, height);

    // 7. Boss HP Banner & Wave Toast Overlay (Clean, never crowds arena!)
    this.drawBossHudAndBanner(ctx, width, height);

    // 8. Floating Combat Numbers (CRIT, ARMOR BREAK, PARRY!)
    this.drawFloatTexts(ctx, width, height);

    // 9. Hit-Stop White Flash Frame
    if (this.battle.hitStopTimer > 0.02) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
  }

  private drawArenaBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const arena = this.battle.getArenaIndex();
    const isBoss = this.battle.isBossWave();

    // Sky Gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    if (arena === 0) {
      // Industrial Wasteland Daylight
      sky.addColorStop(0, isBoss ? '#334155' : '#38BDF8');
      sky.addColorStop(0.65, isBoss ? '#7F1D1D' : '#BAE6FD');
      sky.addColorStop(1, isBoss ? '#DC2626' : '#E2E8F0');
    } else if (arena === 1) {
      // Golden Hour Skyway
      sky.addColorStop(0, '#1E3A8A');
      sky.addColorStop(0.55, '#EA580C');
      sky.addColorStop(1, '#FDE047');
    } else {
      // Orbital Space Platform
      sky.addColorStop(0, '#020617');
      sky.addColorStop(0.6, '#0F172A');
      sky.addColorStop(1, '#1D4ED8');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Orbital stars or Distant clouds
    if (arena === 2) {
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 28; i++) {
        const sx = ((i * 97 + this.time * (6 + (i % 3) * 4)) % (w + 20)) - 10;
        const sy = ((i * 53) % (h * 0.52)) + 16;
        const r = i % 4 === 0 ? 2 : 1.2;
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.time * 3 + i);
        ctx.fillRect(w - sx, sy, r, r);
      }
      ctx.globalAlpha = 1;
      // Glowing Earth Horizon Curve
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.76, w * 0.9, h * 0.2, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    } else {
      // Distant Industrial Silhouette Skyline scrolling slowly
      const scrollFar = (this.time * 22) % 140;
      ctx.fillStyle = arena === 1 ? 'rgba(30, 41, 59, 0.58)' : 'rgba(51, 65, 85, 0.42)';
      for (let x = -scrollFar; x < w + 140; x += 70) {
        const bh = 42 + ((Math.round(x + scrollFar) * 19) % 58);
        ctx.fillRect(x, h * 0.68 - bh, 52, bh);
        ctx.fillRect(x + 12, h * 0.68 - bh - 14, 14, 14);
      }
    }

    // Midground Support Girders scrolling
    const scrollMid = (this.time * 68) % 120;
    ctx.strokeStyle = arena === 2 ? 'rgba(56, 189, 248, 0.25)' : 'rgba(15, 23, 42, 0.26)';
    ctx.lineWidth = 4;
    for (let x = -scrollMid; x < w + 120; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, h * 0.68);
      ctx.lineTo(x + 28, h * 0.22);
      ctx.stroke();
    }

    // Combat Deck / Armored Runway Ground (bottom 32%)
    const groundY = h * 0.68;
    const gGrad = ctx.createLinearGradient(0, groundY, 0, h);
    gGrad.addColorStop(0, arena === 2 ? '#1E293B' : '#475569');
    gGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = gGrad;
    ctx.fillRect(0, groundY, w, h - groundY);

    // Hazard Yellow/Orange Top Trim Strip
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, groundY - 4, w, 6);
    const stripeOff = (this.time * 130) % 44;
    ctx.fillStyle = isBoss ? '#EF4444' : '#F59E0B';
    for (let x = -stripeOff; x < w + 44; x += 44) {
      ctx.fillRect(x, groundY - 2, 22, 3);
    }

    // Perspective Scrolling Deck Lines
    const deckOff = (this.time * 155) % 64;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 2;
    for (let x = -deckOff; x < w + 64; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, groundY + 4);
      ctx.lineTo(x - 36, h);
      ctx.stroke();
    }

    // Boss Red Alert Pulse Tint
    if (this.battle.bossWarningTimer > 0) {
      const a = 0.22 * (0.5 + 0.5 * Math.sin(this.time * 18));
      ctx.fillStyle = `rgba(239, 68, 68, ${a})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawPlayerSquad(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const squad = this.battle.getActiveSquad();
    const s = this.battle.game.state;
    const primaryImg = this.assets.weapons[s.equippedPrimary];
    const supportImg = this.assets.weapons[s.equippedSupport];

    // Draw back slots first so lead slot (idx 0) stands crisp in foreground
    for (let i = squad.length - 1; i >= 0; i--) {
      const cid = squad[i];
      const pos = this.battle.getSquadSlotPos(i, squad.length);
      const bob = Math.sin(this.time * 4.5 + i * 1.4) * 3;
      const recoilX = -this.battle.squadRecoil[i] * 7;

      const cx = pos.x * w + recoilX;
      const footY = pos.y * h + bob;
      const drawH = Math.min(h * 0.42, w * 0.4) * pos.scale;
      const img = this.assets.mechaStages[cid]?.[5] ?? this.assets.mechaStages[0][5];
      const drawW = drawH * (img.width / img.height);

      // Ground Contact Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, footY + 3, drawW * 0.34, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Masterwork Golden Aura on Lead Mecha!
      if (i === 0 && (s.masterworkCurrent || s.masterworkStacks > 0)) {
        const g = ctx.createRadialGradient(cx, footY - drawH * 0.5, 8, cx, footY - drawH * 0.5, drawH * 0.58);
        g.addColorStop(0, 'rgba(250, 204, 21, 0.34)');
        g.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, footY - drawH * 0.5, drawH * 0.58, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Mecha Sprite
      ctx.drawImage(img, cx - drawW * 0.5, footY - drawH, drawW, drawH);

      // Draw Visibly Mounted Modular Weapons on Lead & Squad Mechas!
      if (supportImg && i === 0) {
        const sw = drawH * 0.34;
        ctx.drawImage(supportImg, cx - drawW * 0.36, footY - drawH * 0.96, sw, sw);
      }
      if (primaryImg) {
        const pw = drawH * 0.44;
        ctx.drawImage(primaryImg, cx + drawW * 0.04, footY - drawH * 0.62, pw, pw);
      }

      // Muzzle Flash on firing recoil
      if (this.battle.squadRecoil[i] > 0.55) {
        ctx.fillStyle = s.equippedPrimary === 'railgun' ? '#22D3EE' : '#FEF08A';
        ctx.beginPath();
        ctx.arc(cx + drawW * 0.46, footY - drawH * 0.42, 11 * this.battle.squadRecoil[i], 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Active AEGIS PARRY SHIELD DOME!
    if (this.battle.shieldTimer > 0 || this.battle.parryGlowTimer > 0) {
      const lead = this.battle.getSquadSlotPos(0, squad.length);
      const sx = lead.x * w + 16;
      const sy = lead.y * h - h * 0.17;
      const rad = Math.min(w, h) * 0.22;
      const isFlash = this.battle.parryGlowTimer > 0;
      ctx.save();
      ctx.strokeStyle = isFlash ? '#FEF08A' : '#38BDF8';
      ctx.lineWidth = isFlash ? 5 : 3.5;
      ctx.fillStyle = isFlash ? 'rgba(250, 204, 21, 0.25)' : 'rgba(56, 189, 248, 0.2)';
      ctx.beginPath();
      ctx.arc(sx, sy, rad, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawEnemies(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const e of this.battle.enemies) {
      const bob = Math.sin(e.bobPhase) * (e.isBoss ? 5 : 4);
      const ex = e.xNorm * w;
      const ey = e.yNorm * h + bob;
      const spr = this.assets.battleSprites[e.kind];
      const size = e.isBoss ? Math.min(w * 0.42, h * 0.48) : Math.min(w * 0.2, h * 0.23);

      // Ground shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.beginPath();
      ctx.ellipse(ex, ey + size * 0.42, size * 0.36, e.isBoss ? 11 : 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Armor Broken Cyan Vulnerability Aura
      if (e.armorBrokenTimer > 0) {
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ex, ey, size * 0.48, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (spr) {
        ctx.save();
        if (e.hitFlash > 0.2) {
          ctx.filter = 'brightness(1.85)';
        }
        ctx.drawImage(spr, ex - size * 0.5, ey - size * 0.5, size, size);
        ctx.restore();
      }

      // Stunned Indicator
      if (e.stunnedTimer > 0) {
        ctx.font = '800 12px "Russo One", sans-serif';
        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        ctx.textAlign = 'center';
        ctx.strokeText('STUNNED!', ex, ey - size * 0.52);
        ctx.fillText('STUNNED!', ex, ey - size * 0.52);
      }

      // BOSS TELEGRAPH RED LASER SIGHT (Tells player: TAP AEGIS PARRY NOW!)
      if (e.isBoss && e.telegraphTimer > 0) {
        const pct = 1 - e.telegraphTimer / e.telegraphMax;
        const pulse = 0.55 + 0.45 * Math.sin(this.time * 28);
        ctx.save();
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.4 + 0.6 * pulse})`;
        ctx.lineWidth = 3 + pct * 9;
        ctx.setLineDash([12, 6]);
        ctx.beginPath();
        ctx.moveTo(ex - size * 0.36, ey);
        ctx.lineTo(w * 0.2, h * 0.56);
        ctx.stroke();
        ctx.setLineDash([]);

        // Charging plasma orb at boss muzzle
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(ex - size * 0.36, ey, 8 + pct * 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(ex - size * 0.36, ey, 4 + pct * 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // CLICKABLE BOSS WEAK-POINT RETICLE (Tap to shatter boss armor!)
      if (e.isBoss && e.weakPointActive) {
        const wx = (e.xNorm + e.weakPointXOff) * w;
        const wy = (e.yNorm + e.weakPointYOff) * h + bob;
        const r = 20 + 4 * Math.sin(this.time * 10);
        ctx.save();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(wx, wy, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
        ctx.beginPath();
        ctx.arc(wx, wy, r * 0.55, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(wx, wy, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '800 10px "Russo One", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        ctx.strokeText('TAP BREAK!', wx, wy - r - 5);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('TAP BREAK!', wx, wy - r - 5);
        ctx.restore();
      }

      // Regular Enemy Mini HP Bar
      if (!e.isBoss) {
        const bw = 48;
        const bh = 6;
        const bx = ex - bw * 0.5;
        const by = ey - size * 0.52;
        const r = Math.max(0, e.hp / Math.max(1, e.maxHp));
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(bx, by, bw * r, bh);
      }
    }
  }

  private drawPlasmaBeam(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const t = this.battle.beamActiveTimer / 0.65;
    const beamH = (26 + 22 * Math.sin(this.time * 40)) * t;
    const sy = h * 0.54;
    ctx.save();
    ctx.fillStyle = 'rgba(14, 165, 233, 0.45)';
    ctx.fillRect(w * 0.24, sy - beamH * 0.85, w * 0.78, beamH * 1.7);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(w * 0.24, sy - beamH * 0.5, w * 0.78, beamH);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(w * 0.24, sy - beamH * 0.2, w * 0.78, beamH * 0.4);
    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const p of this.battle.projectiles) {
      const px = p.x * w;
      const py = p.y * h;

      // Smoke or Energy Trail
      if (p.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = p.style === 'missile' ? 'rgba(241, 245, 249, 0.7)' : p.color;
        ctx.lineWidth = p.style === 'railgun' || p.style === 'boss_laser' ? 6 : p.style === 'missile' ? 5 : 3;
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
        // Sweeping Orange Plasma Crescent Wave
        ctx.save();
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(px - 10, py, 18, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px, py, p.style === 'boss_laser' ? 8 : p.style === 'missile' ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawDebris(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const d of this.battle.debris) {
      const alpha = Math.max(0, d.life / d.maxLife);
      ctx.save();
      ctx.globalAlpha = d.kind === 'smoke' ? alpha * 0.45 : alpha;
      ctx.translate(d.x * w, d.y * h);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.color;
      if (d.kind === 'smoke') {
        ctx.beginPath();
        ctx.arc(0, 0, d.size * (1.4 - alpha * 0.5), 0, Math.PI * 2);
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

  private drawBossHudAndBanner(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const boss = this.battle.enemies.find((e) => e.isBoss);
    if (boss) {
      const bw = Math.min(240, w - 40);
      const bx = (w - bw) * 0.5;
      const by = 54;
      const r = Math.max(0, boss.hp / Math.max(1, boss.maxHp));

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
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
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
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

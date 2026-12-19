import { ENGINEER_BOTS, MECHA_CLASSES } from '../data/gameData';
import type { GameVisualEvent, ViewMode } from '../types';
import type { LoadedAssets } from './assets';
import type { BattleEngine } from './battleEngine';
import { BattleArenaRenderer } from './battleRenderer';
import type { MechaForgeEngine } from './gameEngine';

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'steam' | 'ring';
}

interface FlyingBolt {
  x: number;
  y: number;
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  t: number;
  dur: number;
}

interface FloatingLabel {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export class HangarDioramaRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private assets: LoadedAssets;
  private engine: MechaForgeEngine;
  private battle: BattleEngine;
  private battleRenderer: BattleArenaRenderer;
  private viewMode: ViewMode = 'hangar';

  private width = 360;
  private height = 520;
  private dpr = 1;
  private time = 0;

  // Procedural juice state
  private doorOpenRatio = 0; // 0 = closed, 1 = wide open
  private mechaSquash = 0;   // spring squash & stretch
  private mechaFlash = 0;
  private mechaYOffset = 0;
  private craneDropTimer = 0; // Gantry crane drop on stage_up!
  private laserScanTimer = 0; // Laser seam weld scan across mecha!
  private shakeIntensity = 0;
  private conveyorOffset = 0;
  private welderSparkTimer = 0;

  private particles: SparkParticle[] = [];
  private bolts: FlyingBolt[] = [];
  private labels: FloatingLabel[] = [];

  // Computed geometry anchors for click hit-testing
  private mechaCenterX = 180;
  private mechaFootY = 420;
  private mechaDrawH = 260;
  private airdropScreenRect = { x: 0, y: 0, w: 0, h: 0 };
  private hotspotScreenPos = { x: 0, y: 0, r: 28 };

  constructor(
    canvas: HTMLCanvasElement,
    assets: LoadedAssets,
    engine: MechaForgeEngine,
    battle: BattleEngine
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not initialize 2D canvas context');
    this.ctx = ctx;
    this.assets = assets;
    this.engine = engine;
    this.battle = battle;
    this.battleRenderer = new BattleArenaRenderer(battle, assets);

    this.resize();
    this.engine.onVisualEvent((ev) => this.handleVisualEvent(ev));
  }

  public setViewMode(mode: ViewMode): void {
    this.viewMode = mode;
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(240, Math.round(rect.width));
    this.height = Math.max(240, Math.round(rect.height));
    const maxDpr = this.engine.state.settings.batterySaver ? 1.5 : 2.25;
    this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  }

  /** Handle pointer tap on canvas: routes to Battle Arena OR Hangar (Airdrop -> Hotspot -> Weld) */
  public handlePointerDown(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    if (this.viewMode === 'battle') {
      this.battle.handleBattleTap(x / Math.max(1, this.width), y / Math.max(1, this.height));
      return;
    }

    // 1. Check Supply Air-Drop Drone hit
    if (this.engine.airdrop.active) {
      const r = this.airdropScreenRect;
      const pad = 16;
      if (x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad) {
        this.spawnSparks(r.x + r.w * 0.5, r.y + r.h * 0.5, 18, '#F59E0B');
        this.engine.tapAirdropDrone();
        return;
      }
    }

    // 2. Check Glowing Hotspot Repair hit
    if (this.engine.hotspot.active && this.engine.state.launchPhase === 'assembling') {
      const dx = x - this.hotspotScreenPos.x;
      const dy = y - this.hotspotScreenPos.y;
      if (dx * dx + dy * dy <= (this.hotspotScreenPos.r + 16) * (this.hotspotScreenPos.r + 16)) {
        this.engine.claimHotspot(this.hotspotScreenPos.x, this.hotspotScreenPos.y);
        return;
      }
    }

    // 3. Normal manual Arc-Weld Tap
    this.engine.handleTapWeld(x, y);
  }

  private handleVisualEvent(ev: GameVisualEvent): void {
    if (ev.type === 'tap') {
      const x = ev.x ?? this.mechaCenterX;
      const y = ev.y ?? this.mechaFootY - this.mechaDrawH * 0.5;
      this.mechaSquash = 0.14;
      const combo = this.engine.getComboMultiplier();
      this.spawnSparks(x, y, combo >= 3 ? 14 : 9, combo >= 4 ? '#F59E0B' : '#38BDF8');
      // Crisp expanding touch ripple ring so every single tap feels unmistakably registered!
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        life: 0.28,
        maxLife: 0.28,
        size: 10,
        color: combo >= 4 ? '#FACC15' : '#38BDF8',
        kind: 'ring',
      });
      if (ev.text) {
        this.labels.push({
          x: x + (Math.random() - 0.5) * 24,
          y: y - 10,
          vy: -54,
          text: ev.text,
          color: ev.color ?? '#FFFFFF',
          life: 0.72,
          maxLife: 0.72,
          scale: combo >= 3 ? 1.18 : 1.0,
        });
      }
      if (Math.random() < 0.45) {
        this.spawnFlyingBolts(x, y, 1);
      }
    } else if (ev.type === 'stage_up') {
      this.mechaSquash = 0.26;
      this.mechaFlash = 1.0;
      this.craneDropTimer = 0.85;
      this.laserScanTimer = 0.72;
      this.shakeIntensity = 6;
      this.spawnSparks(this.mechaCenterX, this.mechaFootY - this.mechaDrawH * 0.52, 26, '#38BDF8');
      this.spawnSteam(this.mechaCenterX, this.mechaFootY - 12, 10);
      this.labels.push({
        x: this.mechaCenterX,
        y: this.mechaFootY - this.mechaDrawH * 0.62,
        vy: -38,
        text: `STAGE ${ev.stage}/5!`,
        color: '#22D3EE',
        life: 1.05,
        maxLife: 1.05,
        scale: 1.05,
      });
    } else if (ev.type === 'hotspot_hit') {
      const x = ev.x ?? this.mechaCenterX;
      const y = ev.y ?? this.mechaFootY - this.mechaDrawH * 0.5;
      this.mechaSquash = 0.18;
      this.mechaFlash = 0.85;
      this.shakeIntensity = 4;
      this.spawnSparks(x, y, 26, '#F59E0B');
      this.spawnFlyingBolts(x, y, 5);
      this.labels.push({
        x,
        y: y - 16,
        vy: -56,
        text: ev.text ?? 'HOTSPOT +10%!',
        color: '#FBBF24',
        life: 1.1,
        maxLife: 1.1,
        scale: 1.3,
      });
    } else if (ev.type === 'launch_start') {
      this.shakeIntensity = 4;
      this.labels.push({
        x: this.mechaCenterX,
        y: this.height * 0.28,
        vy: -22,
        text: ev.isGold ? 'GOLD PROTOTYPE LAUNCH!' : 'LAUNCH SEQUENCE!',
        color: ev.isGold ? '#F59E0B' : '#F97316',
        life: 1.35,
        maxLife: 1.35,
        scale: 1.3,
      });
    } else if (ev.type === 'launch_liftoff') {
      this.shakeIntensity = 12;
      this.spawnSteam(this.mechaCenterX, this.mechaFootY, 24);
      this.spawnSparks(this.mechaCenterX, this.mechaFootY - 10, 28, '#FB923C');
    } else if (ev.type === 'launch_payout') {
      this.spawnFlyingBolts(this.mechaCenterX, this.height * 0.36, ev.isGold ? 16 : 10);
      this.labels.push({
        x: this.mechaCenterX,
        y: this.height * 0.34,
        vy: -36,
        text: ev.text ?? 'LAUNCH PAYOUT!',
        color: ev.isGold ? '#F59E0B' : '#10B981',
        life: 1.7,
        maxLife: 1.7,
        scale: 1.38,
      });
    } else if (ev.type === 'upgrade_bought') {
      this.spawnSparks(this.mechaCenterX, this.mechaFootY - this.mechaDrawH * 0.35, 10, '#38BDF8');
    } else if (ev.type === 'bot_skill' || ev.type === 'airdrop_claimed') {
      this.shakeIntensity = 5;
      this.spawnSparks(this.mechaCenterX, this.height * 0.42, 22, ev.color ?? '#F59E0B');
      if (ev.amount) this.spawnFlyingBolts(this.mechaCenterX, this.height * 0.42, 8);
      if (ev.text) {
        this.labels.push({
          x: this.mechaCenterX,
          y: this.height * 0.38,
          vy: -38,
          text: ev.text,
          color: ev.color ?? '#F59E0B',
          life: 1.4,
          maxLife: 1.4,
          scale: 1.25,
        });
      }
    }
  }

  private spawnSparks(x: number, y: number, count: number, primaryColor: string): void {
    const cap = this.engine.state.settings.batterySaver ? 55 : 140;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= cap) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: 0.25 + Math.random() * 0.32,
        maxLife: 0.55,
        size: 2.2 + Math.random() * 3.2,
        color: i % 3 === 0 ? '#FEF08A' : primaryColor,
        kind: 'spark',
      });
    }
  }

  private spawnSteam(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 90,
        y: y + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 95,
        vy: -25 - Math.random() * 55,
        life: 0.65 + Math.random() * 0.45,
        maxLife: 1.1,
        size: 14 + Math.random() * 20,
        color: '#F1F5F9',
        kind: 'steam',
      });
    }
  }

  private spawnFlyingBolts(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const spreadX = (Math.random() - 0.5) * 120;
      const spreadY = (Math.random() - 0.5) * 70;
      this.bolts.push({
        x,
        y,
        sx: x + (Math.random() - 0.5) * 24,
        sy: y + (Math.random() - 0.5) * 24,
        cx: x + spreadX,
        cy: y + spreadY - 40,
        tx: 64,
        ty: 24,
        t: -i * 0.04,
        dur: 0.55 + Math.random() * 0.2,
      });
    }
  }

  public render(dtRaw: number): void {
    const dt = Math.min(0.08, Math.max(0, dtRaw));
    this.time += dt;

    // Update procedural animations
    const phase = this.engine.state.launchPhase;
    const targetDoor =
      phase === 'doors_opening' || phase === 'igniting' || phase === 'liftoff' ? 1 : 0;
    this.doorOpenRatio += (targetDoor - this.doorOpenRatio) * Math.min(1, dt * 5.2);

    this.mechaSquash *= Math.pow(0.001, dt);
    this.mechaFlash = Math.max(0, this.mechaFlash - dt * 2.8);
    this.craneDropTimer = Math.max(0, this.craneDropTimer - dt);
    this.laserScanTimer = Math.max(0, this.laserScanTimer - dt);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 18);

    // If viewing LIVE BATTLE ARENA, render Battle directly on the 60 FPS canvas!
    if (this.viewMode === 'battle') {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      this.battleRenderer.render(ctx, this.width, this.height, dt);
      ctx.restore();
      return;
    }

    // Launch liftoff & drop-in vertical motion
    if (phase === 'igniting') {
      this.shakeIntensity = Math.max(this.shakeIntensity, 4.5);
      this.mechaYOffset = (Math.random() - 0.5) * 3;
      if (Math.random() < 0.65) {
        this.spawnSteam(this.mechaCenterX, this.mechaFootY, 2);
      }
    } else if (phase === 'liftoff') {
      const speedUp = 1 - this.engine.getTechLevel('quick_drop') * 0.15;
      const dur = 1.1 * speedUp;
      const p = 1 - Math.max(0, this.engine.state.launchPhaseTimer / dur);
      // Cubic ease-in rocket acceleration straight through the open roof!
      this.mechaYOffset = -Math.pow(p, 2.6) * (this.height * 1.18);
      this.shakeIntensity = Math.max(this.shakeIntensity, 7 * (1 - p * 0.5));
      if (Math.random() < 0.85) {
        this.spawnSteam(this.mechaCenterX, this.mechaFootY + this.mechaYOffset + 10, 2);
      }
    } else if (phase === 'dropping_next') {
      const speedUp = 1 - this.engine.getTechLevel('quick_drop') * 0.15;
      const dur = 0.62 * speedUp;
      const p = 1 - Math.max(0, this.engine.state.launchPhaseTimer / dur);
      // Smooth bouncy drop from upper bay onto launch pad
      const easeOut = 1 - Math.pow(1 - p, 3);
      this.mechaYOffset = -(1 - easeOut) * (this.height * 0.62);
    } else {
      this.mechaYOffset = 0;
    }

    // Conveyor speed scales visibly with Conveyor upgrade + active buffs!
    const conveyorSpeed =
      (42 + this.engine.state.upgrades.conveyor * 7.5) *
      (this.engine.state.frenzyTimer > 0 ? 2.1 : 1) *
      (this.engine.state.botActiveTimers.sparky > 0 ? 1.8 : 1);
    this.conveyorOffset = (this.conveyorOffset + conveyorSpeed * dt) % 10000;

    // Overheat steam vents visibly when torch overheats
    if (this.engine.isOverheated() && Math.random() < 0.45) {
      this.spawnSteam(this.mechaCenterX + (Math.random() - 0.5) * 90, this.mechaFootY - this.mechaDrawH * 0.45, 1);
    }

    // Pre-ignition steam buildup while waiting for manual IGNITE LAUNCH!
    if (phase === 'ready_ignite' && Math.random() < 0.35) {
      this.spawnSteam(this.mechaCenterX, this.mechaFootY - 6, 1);
    }

    // Periodic ambient sparks from automated welding arms
    this.welderSparkTimer -= dt;
    if (this.welderSparkTimer <= 0 && phase === 'assembling') {
      const armCount = this.engine.getVisibleWelderCount();
      this.welderSparkTimer = Math.max(0.14, 0.52 - armCount * 0.08);
      const sx = this.mechaCenterX + (Math.random() - 0.5) * (this.mechaDrawH * 0.45);
      const sy = this.mechaFootY - this.mechaDrawH * (0.25 + Math.random() * 0.48);
      this.spawnSparks(sx, sy, 4, '#38BDF8');
    }

    this.updateParticles(dt);

    // Begin frame render
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Camera screen shake
    if (this.shakeIntensity > 0.2) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    // Compute background aspect-cover mapping (720x1280 source -> portrait diorama canvas)
    const bgAspect = 720 / 1280;
    const canvasAspect = this.width / this.height;
    let drawW: number, drawH: number, drawX: number, drawY: number;
    if (canvasAspect > bgAspect) {
      drawW = this.width;
      drawH = this.width / bgAspect;
      drawX = 0;
      // Anchor slightly toward bottom so launch pad + skylight both stay comfortably in view!
      drawY = (this.height - drawH) * 0.52;
    } else {
      drawH = this.height;
      drawW = this.height * bgAspect;
      drawX = (this.width - drawW) * 0.5;
      drawY = 0;
    }

    // 1. Sunlit Sky Layer (visible through skylight opening)
    const skyParallax = Math.sin(this.time * 0.22) * 8;
    ctx.drawImage(this.assets.sky, drawX + skyParallax - 10, drawY - 10, drawW + 20, drawH + 20);

    // 2. Sliding Armored Blast Doors positioned cleanly inside skylight frame
    const sk = this.assets.manifest.skylight;
    const skX = drawX + sk.x * drawW;
    const skY = drawY + sk.y * drawH;
    const skW = sk.w * drawW;
    const skH = sk.h * drawH;

    ctx.save();
    ctx.beginPath();
    ctx.rect(skX - 4, skY - 4, skW + 8, skH + 8);
    ctx.clip();
    const slidePx = this.doorOpenRatio * (skW * 0.54);
    const halfW = skW * 0.52;
    ctx.drawImage(this.assets.doorLeft, skX - slidePx, skY - 6, halfW, skH + 12);
    ctx.drawImage(this.assets.doorRight, skX + skW * 0.48 + slidePx, skY - 6, halfW, skH + 12);
    ctx.restore();

    // 3. Hangar Bay Interior (transparent skylight cutout lets sky + doors shine through!)
    ctx.drawImage(this.assets.interior, drawX, drawY, drawW, drawH);

    // 3b. Evolving Hangar Atmosphere based on Mecha Tier + Boss Red Alert!
    const tierId = this.engine.state.currentClassId;
    if (tierId >= 4) {
      // Orbital Space Dock deep indigo + cyan deck atmosphere
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.fillRect(0, 0, this.width, this.height);
      const orbGlow = ctx.createLinearGradient(0, 0, 0, this.height * 0.4);
      orbGlow.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
      orbGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = orbGlow;
      ctx.fillRect(0, 0, this.width, this.height * 0.4);
    } else if (tierId >= 2) {
      // Golden Hour Warm Sunset atmosphere
      const sunGrad = ctx.createLinearGradient(0, 0, this.width, this.height * 0.65);
      sunGrad.addColorStop(0, 'rgba(251, 146, 60, 0.16)');
      sunGrad.addColorStop(1, 'rgba(250, 204, 21, 0.04)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // Subtle Red Alert pulse when a Colossal Boss Wave is waiting in Battle!
    if (this.battle.isBossWave()) {
      const redPulse = 0.06 + 0.06 * Math.sin(this.time * 7);
      ctx.fillStyle = `rgba(239, 68, 68, ${redPulse})`;
      ctx.fillRect(0, 0, this.width, this.height * 0.22);
    }

    // Dark Mode subtle industrial evening tint when Dark Theme is selected
    if (this.engine.state.settings.theme === 'dark') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 4. Reactor Conduit Energy Pulse Glow (intensifies with Fusion Reactor upgrade)
    const reactorLv = this.engine.state.upgrades.reactor;
    if (reactorLv > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * (3 + Math.min(8, reactorLv * 0.25)));
      const alpha = Math.min(0.45, (0.1 + reactorLv * 0.015) * pulse);
      const gradL = ctx.createLinearGradient(0, 0, this.width * 0.18, 0);
      gradL.addColorStop(0, `rgba(34, 211, 238, ${alpha})`);
      gradL.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = gradL;
      ctx.fillRect(0, this.height * 0.2, this.width * 0.18, this.height * 0.62);

      const gradR = ctx.createLinearGradient(this.width, 0, this.width * 0.82, 0);
      gradR.addColorStop(0, `rgba(34, 211, 238, ${alpha})`);
      gradR.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = gradR;
      ctx.fillRect(this.width * 0.82, this.height * 0.2, this.width * 0.18, this.height * 0.62);
    }

    // 5. Overclock / Frenzy Ambient Overheat Glow
    const heat = this.engine.state.comboHeat;
    const isFrenzy = this.engine.state.frenzyTimer > 0 || this.engine.state.botActiveTimers.sparky > 0;
    if (heat > 35 || isFrenzy) {
      const glowAlpha = isFrenzy ? 0.22 + 0.08 * Math.sin(this.time * 10) : ((heat - 35) / 65) * 0.2;
      const rad = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.55,
        20,
        this.width * 0.5,
        this.height * 0.55,
        this.width * 0.62
      );
      rad.addColorStop(0, `rgba(249, 115, 22, ${glowAlpha})`);
      rad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 6. Warning Beacons flashing during Launch Sequence
    if (phase !== 'assembling') {
      const blink = 0.5 + 0.5 * Math.sin(this.time * 18);
      for (const bx of [this.width * 0.16, this.width * 0.84]) {
        const by = this.height * 0.22;
        const g = ctx.createRadialGradient(bx, by, 2, bx, by, 44);
        g.addColorStop(0, `rgba(245, 158, 11, ${0.85 * blink})`);
        g.addColorStop(0.5, `rgba(239, 68, 68, ${0.42 * blink})`);
        g.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, 44, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Anchor center mecha right on top of the hangar floor launch pad pedestal!
    this.mechaCenterX = this.width * 0.5;
    this.mechaFootY = Math.min(this.height - 54, drawY + drawH * 0.855);
    this.mechaDrawH = Math.min(this.height * 0.58, this.width * 0.78);

    // 7. Hovering Cargo Drones (1-4 based on Cargo Drone upgrade level)
    this.drawCargoDrones(ctx);

    // 8. Center Bay Mecha (with Gold Prototype Aura, Launch Thruster Flame & Squash/Stretch)
    this.drawCenterMecha(ctx);

    // 9. Robotic Welding Arms (1-4 based on Welding Arms upgrade level)
    this.drawWeldingArms(ctx);

    // 10. Unlocked Specialist Engineer Bots hovering in bay
    this.drawEngineerBots(ctx);

    // 11. Moving Bottom Industrial Conveyor Belt + Cel-Shaded Parts
    this.drawConveyorBelt(ctx);

    // 12. Interactive Supply Air-Drop Drone
    if (this.engine.airdrop.active) {
      this.drawAirdropDrone(ctx);
    }

    // 13. Interactive Glowing Hotspot Repair Reticle
    if (this.engine.hotspot.active && phase === 'assembling') {
      this.drawHotspotTarget(ctx);
    }

    // 13b. Clean pulsing TAP target near mecha feet until player lands 5 taps (never covers mecha face/torso!)
    if (this.engine.state.totalTaps < 5 && phase === 'assembling' && !this.engine.hotspot.active) {
      const pulse = 1 + 0.12 * Math.sin(this.time * 7);
      const px = this.mechaCenterX;
      const py = this.mechaFootY - 34;
      ctx.save();
      ctx.translate(px, py);
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -44, 24 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#EA580C';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-64, -14, 128, 28, 14);
      ctx.fill();
      ctx.stroke();
      ctx.font = '800 13px "Russo One", "Chakra Petch", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TAP MECHA!', 0, 1);
      ctx.restore();
    }

    // 14. Juice: Particles, Flying Alloy Bolts & Floating Numbers
    this.drawParticlesAndLabels(ctx);

    ctx.restore();
  }

  private drawCenterMecha(ctx: CanvasRenderingContext2D): void {
    const state = this.engine.state;
    const classId = state.currentClassId;
    const stageIdx = state.launchPhase === 'assembling'
      ? this.engine.getCurrentStageIndex()
      : state.launchPhase === 'dropping_next'
      ? 0
      : 5;

    const img = this.assets.mechaStages[classId]?.[stageIdx] ?? this.assets.mechaStages[0][0];
    const aspect = img.width / img.height;
    const drawH = this.mechaDrawH;
    const drawW = drawH * aspect;

    // Squash & stretch deformation
    const sx = 1 + this.mechaSquash * 0.55;
    const sy = 1 - this.mechaSquash * 0.45;
    const footY = this.mechaFootY + this.mechaYOffset;

    // Ground shadow on launch pad
    if (this.mechaYOffset > -180) {
      const shadowScale = Math.max(0.25, 1 + this.mechaYOffset / 240);
      ctx.fillStyle = `rgba(15, 23, 42, ${0.28 * shadowScale})`;
      ctx.beginPath();
      ctx.ellipse(this.mechaCenterX, this.mechaFootY - 4, drawW * 0.28 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gold Prototype OR Masterwork Radiant Aura!
    if ((state.isPrototypeOrder || state.masterworkCurrent) && state.launchPhase !== 'dropping_next') {
      const pulse = 0.75 + 0.25 * Math.sin(this.time * 6);
      const rad = ctx.createRadialGradient(
        this.mechaCenterX,
        footY - drawH * 0.48,
        15,
        this.mechaCenterX,
        footY - drawH * 0.48,
        drawH * 0.56
      );
      rad.addColorStop(0, `rgba(250, 204, 21, ${0.42 * pulse})`);
      rad.addColorStop(0.65, `rgba(245, 158, 11, ${0.18 * pulse})`);
      rad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(this.mechaCenterX, footY - drawH * 0.48, drawH * 0.56, 0, Math.PI * 2);
      ctx.fill();
    }

    // Roaring Launch Thruster Plasma Flames (behind mecha boots during ignition & liftoff!)
    if (state.launchPhase === 'igniting' || state.launchPhase === 'liftoff') {
      const tfInfo = this.assets.manifest.thrusterFlame;
      const frameIdx = Math.floor(this.time * 18) % tfInfo.frames;
      const fw = tfInfo.frameW;
      const fh = tfInfo.frameH;
      const flameScale = state.launchPhase === 'liftoff' ? 1.25 : 0.9;
      const fDrawW = drawW * 0.24 * flameScale;
      const fDrawH = fDrawW * (fh / fw);

      // Left & Right boot thrusters!
      for (const side of [-1, 1]) {
        const fx = this.mechaCenterX + side * drawW * 0.16 - fDrawW * 0.5;
        const fy = footY - 12;
        ctx.drawImage(
          this.assets.thrusterFlame,
          frameIdx * fw,
          0,
          fw,
          fh,
          fx,
          fy,
          fDrawW,
          fDrawH
        );
      }
    }

    // Physical Gantry Crane Drop Offset & Overhead Hoist Cables on stage_up!
    const craneOffsetY = this.craneDropTimer > 0 ? -Math.pow(this.craneDropTimer / 0.85, 2) * 34 : 0;

    // Draw Mecha Sprite anchored to footY
    ctx.save();
    ctx.translate(this.mechaCenterX, footY + craneOffsetY);
    ctx.scale(sx, sy);
    ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);

    // Visibly Mounted Equipped Weapons on Stage 3+ Mechas in Hangar!
    if (stageIdx >= 3 && state.launchPhase !== 'dropping_next') {
      const primaryWpn = this.assets.weapons[state.equippedPrimary];
      const supportWpn = this.assets.weapons[state.equippedSupport];
      if (supportWpn) {
        const sw = drawH * 0.28;
        ctx.drawImage(supportWpn, -drawW * 0.34, -drawH * 0.92, sw, sw);
      }
      if (primaryWpn) {
        const pw = drawH * 0.36;
        ctx.drawImage(primaryWpn, drawW * 0.08, -drawH * 0.56, pw, pw);
      }
    }

    // Stage-up bright holographic weld flash
    if (this.mechaFlash > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = this.mechaFlash * 0.45;
      ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
    }
    ctx.restore();

    // Overhead Steel Gantry Crane Cables + Hoist Clamp during Stage-Up Drop!
    if (this.craneDropTimer > 0.02) {
      const clampY = footY + craneOffsetY - drawH * 0.86;
      const alpha = Math.min(1, this.craneDropTimer * 3);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.mechaCenterX - 30, 0);
      ctx.lineTo(this.mechaCenterX - 30, clampY);
      ctx.moveTo(this.mechaCenterX + 30, 0);
      ctx.lineTo(this.mechaCenterX + 30, clampY);
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(this.mechaCenterX - 42, clampY - 10, 84, 14, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Glowing Cyan Laser Seam Weld Scan Sweeping Across Chassis on Stage-Up!
    if (this.laserScanTimer > 0.02) {
      const scanT = 1 - this.laserScanTimer / 0.72;
      const scanY = footY - drawH + scanT * drawH;
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(this.mechaCenterX - drawW * 0.4, scanY);
      ctx.lineTo(this.mechaCenterX + drawW * 0.4, scanY);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle Gold Prototype Crown Badge above mecha
    if (state.isPrototypeOrder && state.launchPhase === 'assembling') {
      const by = footY - drawH - 6 + Math.sin(this.time * 4) * 3;
      ctx.save();
      ctx.font = '800 11px "Rajdhani", system-ui, sans-serif';
      const label = '★ GOLD PROTOTYPE 3x ★';
      const tw = ctx.measureText(label).width + 16;
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(this.mechaCenterX - tw * 0.5, by - 12, tw, 20, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, this.mechaCenterX, by - 2);
      ctx.restore();
    }
  }

  private drawWeldingArms(ctx: CanvasRenderingContext2D): void {
    const count = this.engine.getVisibleWelderCount();
    const info = this.assets.manifest.weldingArm;
    const speed =
      (this.engine.state.frenzyTimer > 0 ? 14 : 7.5) +
      Math.min(6, this.engine.getComboMultiplier());
    const armScale = Math.min(this.width * 0.29, 128) / info.frameW;
    const w = info.frameW * armScale;
    const h = info.frameH * armScale;

    const slots = [
      { side: -1, yFrac: 0.72, phase: 0 },
      { side: 1, yFrac: 0.72, phase: 1.7 },
      { side: -1, yFrac: 0.48, phase: 0.8 },
      { side: 1, yFrac: 0.48, phase: 2.5 },
    ];

    for (let i = 0; i < count; i++) {
      const slot = slots[i];
      const frameIdx =
        this.engine.state.launchPhase === 'assembling'
          ? Math.floor(this.time * speed + slot.phase) % info.frames
          : 0; // retracted safely during launch!

      const retract = this.engine.state.launchPhase === 'assembling' ? 0 : 28;
      const baseY = this.height * slot.yFrac;

      ctx.save();
      if (slot.side === -1) {
        const x = 6 - retract;
        ctx.drawImage(
          this.assets.weldingArm,
          frameIdx * info.frameW,
          0,
          info.frameW,
          info.frameH,
          x,
          baseY - h,
          w,
          h
        );
      } else {
        ctx.translate(this.width - 6 + retract, baseY - h);
        ctx.scale(-1, 1);
        ctx.drawImage(
          this.assets.weldingArm,
          frameIdx * info.frameW,
          0,
          info.frameW,
          info.frameH,
          0,
          0,
          w,
          h
        );
      }
      ctx.restore();
    }
  }

  private drawCargoDrones(ctx: CanvasRenderingContext2D): void {
    const count = this.engine.getVisibleDroneCount();
    if (count <= 0) return;
    const info = this.assets.manifest.cargoDrone;
    const scale = Math.min(this.width * 0.21, 86) / info.frameW;
    const w = info.frameW * scale;
    const h = info.frameH * scale;
    const speedBoost = this.engine.state.frenzyTimer > 0 ? 1.8 : 1.0;

    for (let i = 0; i < count; i++) {
      const orbitT = this.time * (0.55 + i * 0.12) * speedBoost + i * 1.9;
      const cx = this.width * (0.5 + Math.sin(orbitT) * (0.34 - (i % 2) * 0.05));
      const cy = this.height * (0.27 + (i % 2) * 0.14) + Math.cos(orbitT * 2) * 10;
      const facingLeft = Math.cos(orbitT) < 0;
      const frameIdx = Math.floor(this.time * 12 + i) % info.frames;

      ctx.save();
      ctx.translate(cx, cy);
      if (facingLeft) ctx.scale(-1, 1);
      ctx.drawImage(
        this.assets.cargoDrone,
        frameIdx * info.frameW,
        0,
        info.frameW,
        info.frameH,
        -w * 0.5,
        -h * 0.5,
        w,
        h
      );
      ctx.restore();
    }
  }

  private drawEngineerBots(ctx: CanvasRenderingContext2D): void {
    const unlocked = ENGINEER_BOTS.filter((b) => this.engine.isBotUnlocked(b.id));
    if (unlocked.length === 0) return;
    const size = Math.min(44, this.width * 0.11);

    unlocked.forEach((bot, idx) => {
      const img = this.assets.engineerBots[bot.id];
      if (!img) return;
      const isLeft = idx % 2 === 0;
      const bx = isLeft ? this.width * 0.14 : this.width * 0.86;
      const by = this.height * (0.34 + Math.floor(idx / 2) * 0.16) + Math.sin(this.time * 3.4 + idx * 2) * 5;
      const isActive = this.engine.state.botActiveTimers[bot.id] > 0 || (bot.id === 'vulcan' && this.engine.state.doubleLaunchArmed);

      if (isActive) {
        const g = ctx.createRadialGradient(bx, by, 4, bx, by, size * 0.85);
        g.addColorStop(0, `${bot.accentColor}99`);
        g.addColorStop(1, `${bot.accentColor}00`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.drawImage(img, bx - size * 0.5, by - size * 0.5, size, size);
    });
  }

  private drawConveyorBelt(ctx: CanvasRenderingContext2D): void {
    const beltH = 38;
    const beltY = this.height - beltH;

    // Metallic conveyor frame & animated rollers
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, beltY, this.width, beltH);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, beltY, this.width, 4);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, beltY + 4, this.width, 3);

    // Moving belt tread notches
    const step = 28;
    const offset = this.conveyorOffset % step;
    ctx.fillStyle = '#475569';
    for (let x = -step + offset; x < this.width + step; x += step) {
      ctx.fillRect(x, beltY + 10, 12, 6);
    }

    // Rotating bottom roller gears
    ctx.fillStyle = '#94A3B8';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    for (let rx = 20; rx < this.width; rx += 46) {
      ctx.beginPath();
      ctx.arc(rx, beltY + 26, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Streaming cel-shaded 3D mechanical parts riding cleanly ON TOP of the conveyor belt!
    const cpInfo = this.assets.manifest.conveyorParts;
    const partSpacing = Math.max(66, 98 - Math.min(32, this.engine.state.upgrades.conveyor * 1.2));
    const partSize = 32;
    const totalSlots = Math.ceil(this.width / partSpacing) + 2;
    const shift = this.conveyorOffset % partSpacing;
    const baseIdx = Math.floor(this.conveyorOffset / partSpacing);

    for (let i = -1; i < totalSlots; i++) {
      const px = i * partSpacing + shift - partSize * 0.5;
      const frame = Math.abs(baseIdx - i) % cpInfo.frames;
      ctx.drawImage(
        this.assets.conveyorParts,
        frame * cpInfo.frameW,
        0,
        cpInfo.frameW,
        cpInfo.frameH,
        px,
        beltY - partSize + 4,
        partSize,
        partSize
      );
    }
  }

  private drawAirdropDrone(ctx: CanvasRenderingContext2D): void {
    const ad = this.engine.airdrop;
    const info = this.assets.manifest.airdropDrone;
    const scale = Math.min(this.width * 0.25, 102) / info.frameW;
    const w = info.frameW * scale;
    const h = info.frameH * scale;
    const cx = ad.xNorm * this.width;
    const cy = ad.yNorm * this.height + Math.sin(this.time * 4.5) * 6;
    const frameIdx = Math.floor(this.time * 11) % info.frames;

    this.airdropScreenRect = { x: cx - w * 0.5, y: cy - h * 0.5, w, h };

    ctx.save();
    ctx.translate(cx, cy);
    if (ad.dir === -1) ctx.scale(-1, 1);
    ctx.drawImage(
      this.assets.airdropDrone,
      frameIdx * info.frameW,
      0,
      info.frameW,
      info.frameH,
      -w * 0.5,
      -h * 0.5,
      w,
      h
    );
    ctx.restore();

    // Pulsing "TAP SUPPLY!" pill badge
    const pulse = 1 + 0.08 * Math.sin(this.time * 9);
    ctx.save();
    ctx.translate(cx, cy - h * 0.52);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#F97316';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-42, -11, 84, 20, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 10px "Rajdhani", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TAP SUPPLY!', 0, -1);
    ctx.restore();
  }

  private drawHotspotTarget(ctx: CanvasRenderingContext2D): void {
    const hs = this.engine.hotspot;
    const hx = this.mechaCenterX + hs.xNorm * this.mechaDrawH;
    const hy = this.mechaFootY - hs.yNorm * this.mechaDrawH;
    const r = 24;
    this.hotspotScreenPos = { x: hx, y: hy, r };

    const pulse = 1 + 0.14 * Math.sin(this.time * 12);
    const ratio = Math.max(0, hs.timeLeft / hs.maxTime);

    ctx.save();
    ctx.translate(hx, hy);

    // Outer glow
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 1.6);
    g.addColorStop(0, 'rgba(251, 191, 36, 0.72)');
    g.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Timer ring
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * pulse, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ratio);
    ctx.stroke();

    // Center crosshair spark
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 6 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '800 10px "Rajdhani", system-ui, sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    ctx.textAlign = 'center';
    ctx.strokeText('+10% WELD', 0, -r - 8);
    ctx.fillText('+10% WELD', 0, -r - 8);
    ctx.restore();
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') {
        p.vy += 420 * dt; // crisp gravity arc
      } else if (p.kind === 'ring') {
        p.size += 125 * dt;
      } else {
        p.size += 20 * dt;
      }
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.t += dt / b.dur;
      if (b.t >= 1) {
        this.bolts.splice(i, 1);
        continue;
      }
      if (b.t > 0) {
        const u = 1 - b.t;
        b.x = u * u * b.sx + 2 * u * b.t * b.cx + b.t * b.t * b.tx;
        b.y = u * u * b.sy + 2 * u * b.t * b.cy + b.t * b.t * b.ty;
      }
    }

    for (let i = this.labels.length - 1; i >= 0; i--) {
      const l = this.labels[i];
      l.life -= dt;
      if (l.life <= 0) {
        this.labels.splice(i, 1);
        continue;
      }
      l.y += l.vy * dt;
      l.vy *= Math.pow(0.25, dt);
    }
  }

  private drawParticlesAndLabels(ctx: CanvasRenderingContext2D): void {
    // Steam, Sparks & Tap Shockwave Rings
    for (const p of this.particles) {
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      if (p.kind === 'ring') {
        ctx.globalAlpha = a * 0.9;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.globalAlpha = p.kind === 'steam' ? a * 0.55 : a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Arcing physical golden Alloy Bolts flying to HUD counter
    const boltImg = this.assets.alloyIcon;
    for (const b of this.bolts) {
      if (b.t < 0) continue;
      ctx.drawImage(boltImg, b.x - 10, b.y - 10, 20, 20);
    }

    // Floating crispy cel-outlined numbers & banners
    for (const l of this.labels) {
      const a = Math.max(0, Math.min(1, l.life / (l.maxLife * 0.35)));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `800 ${Math.round(18 * l.scale)}px "Chakra Petch", "Russo One", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#0F172A';
      ctx.strokeText(l.text, l.x, l.y);
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, l.x, l.y);
      ctx.restore();
    }
  }
}

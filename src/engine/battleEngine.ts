import {
  BOSS_DEFS,
  MECHA_CLASSES,
  WEAPONS,
  getWeaponLevelMultiplier,
} from '../data/gameData';
import type { BattleSkillId, EnemyKind, WeaponDef } from '../types';
import { audioEngine } from './audio';
import { formatNumber } from './format';
import type { MechaForgeEngine } from './gameEngine';

export interface ActiveEnemy {
  id: number;
  kind: EnemyKind;
  isBoss: boolean;
  name: string;
  xNorm: number; // 0..1 across arena width
  yNorm: number; // 0..1 across arena height
  targetXNorm: number;
  hp: number;
  maxHp: number;
  atk: number;
  attackTimer: number;
  attackInterval: number;
  telegraphTimer: number; // >0 while charging heavy boss shot (PARRY WINDOW!)
  telegraphMax: number;
  stunnedTimer: number;
  armorBrokenTimer: number;
  hitFlash: number;
  bobPhase: number;
  weakPointActive: boolean;
  weakPointXOff: number; // -0.06..0.06
  weakPointYOff: number; // -0.08..0.08
  weakPointTimer: number;
}

export interface BattleProjectile {
  fromPlayer: boolean;
  style: 'gatling' | 'railgun' | 'blade' | 'missile' | 'beam' | 'enemy_bolt' | 'boss_laser';
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  vx: number;
  vy: number;
  targetId?: number;
  dmg: number;
  isCrit: boolean;
  color: string;
  life: number;
  maxLife: number;
  trail: Array<{ x: number; y: number }>;
}

export interface BattleFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface BattleDebris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'spark' | 'smoke' | 'shard';
}

export interface BattleSpriteVfx {
  kind: 'explosion' | 'impact';
  x: number;
  y: number;
  scale: number;
  t: number;
  dur: number;
}

export class BattleEngine {
  public enemies: ActiveEnemy[] = [];
  public projectiles: BattleProjectile[] = [];
  public floats: BattleFloatText[] = [];
  public debris: BattleDebris[] = [];
  public spriteVfx: BattleSpriteVfx[] = [];

  public squadHp = 100;
  public squadMaxHp = 100;
  public shieldTimer = 0; // active Aegis Parry shield window!
  public parryGlowTimer = 0;
  public beamActiveTimer = 0;
  public cameraPunch = 0; // zoom punch on big hits/beam/boss kill!
  public speedLinesTimer = 0; // anime action speed-lines on skills/parry!
  public waveEnemiesRemaining = 4;
  public waveBannerText = '';
  public waveBannerTimer = 0;
  public bossWarningTimer = 0;
  public hitStopTimer = 0;
  public shakeIntensity = 0;
  public squadRecoil: number[] = [0, 0, 0];
  public squadDash: number[] = [0, 0, 0];

  private nextEnemyId = 1;
  private primaryFireTimers: number[] = [0, 0, 0];
  private supportFireTimer = 0;
  private spawnDelay = 0.4;
  private repairCooldown = 0;

  constructor(public readonly game: MechaForgeEngine) {
    this.recomputeSquadMaxHp(true);
    this.startWave(this.game.state.battleWave);
  }

  public isBossWave(wave = this.game.state.battleWave): boolean {
    return wave > 0 && wave % 5 === 0;
  }

  public getArenaIndex(): number {
    // 0: Industrial Wasteland (W1-5), 1: Sunset Skyway (W6-10), 2: Orbital Space Platform (W11+)
    return Math.floor((this.game.state.battleWave - 1) / 5) % 3;
  }

  public getArenaName(): string {
    const idx = this.getArenaIndex();
    return idx === 0 ? 'INDUSTRIAL WASTELAND' : idx === 1 ? 'SUNSET SKYWAY' : 'ORBITAL DEFENSE DOCK';
  }

  public getPrimaryWeapon(): WeaponDef {
    return WEAPONS.find((w) => w.id === this.game.state.equippedPrimary) ?? WEAPONS[0];
  }

  public getSupportWeapon(): WeaponDef {
    return WEAPONS.find((w) => w.id === this.game.state.equippedSupport) ?? WEAPONS[3];
  }

  /** Total Squad Combat Power (scales directly from Hangar Mechas, Launches, Masterworks, & Weapons!) */
  public getSquadAttackPower(): number {
    const s = this.game.state;
    const squad = this.getActiveSquad();
    let basePower = 0;
    for (const cid of squad) {
      const mc = MECHA_CLASSES[cid] ?? MECHA_CLASSES[0];
      const launches = Math.max(1, s.classLaunches[cid] ?? 0);
      basePower += (16 + mc.id * mc.id * 22 + mc.id * 18) * (1 + Math.min(25, launches) * 0.08);
    }
    const wpn = this.getPrimaryWeapon();
    const wLv = Math.max(1, s.weaponLevels[wpn.id] ?? 1);
    const wMult = wpn.atkMultiplier * getWeaponLevelMultiplier(wLv);
    const hangarMult = 1 + (s.upgrades.welder + s.upgrades.reactor * 2 + s.upgrades.foundry * 2) * 0.04;
    const masterworkMult = 1 + s.masterworkStacks * 0.05 + (s.masterworkCurrent ? 0.4 : 0);
    const techMult = 1 + (s.tech['turbo_servos'] ?? 0) * 0.15 + (s.tech['vip_contracts'] ?? 0) * 0.2;
    return Math.max(12, Math.round(basePower * wMult * hangarMult * masterworkMult * techMult));
  }

  public getActiveSquad(): number[] {
    const highest = this.game.getHighestUnlockedClassId();
    const clean = this.game.state.activeSquad.filter((id) => id >= 0 && id <= highest);
    if (clean.length === 0) return [0];
    return clean.slice(0, 3);
  }

  public recomputeSquadMaxHp(fullHeal = false): void {
    const s = this.game.state;
    const squad = this.getActiveSquad();
    let hp = 120;
    for (const cid of squad) {
      hp += 70 + cid * 95 + (s.classLaunches[cid] ?? 0) * 8;
    }
    const shieldLv = s.weaponLevels.shield ?? 0;
    if (s.equippedSupport === 'shield' && shieldLv > 0) {
      hp *= 1 + 0.28 + shieldLv * 0.08;
    }
    this.squadMaxHp = Math.round(hp);
    if (fullHeal || this.squadHp > this.squadMaxHp || this.squadHp <= 0) {
      this.squadHp = this.squadMaxHp;
    }
  }

  public startWave(wave: number): void {
    this.game.state.battleWave = Math.max(1, wave);
    this.enemies = [];
    this.projectiles = [];
    this.recomputeSquadMaxHp(true);

    if (this.isBossWave(wave)) {
      this.waveEnemiesRemaining = 1;
      this.bossWarningTimer = 2.0;
      const bossIdx = Math.floor((wave / 5 - 1) % BOSS_DEFS.length);
      const bDef = BOSS_DEFS[bossIdx];
      this.waveBannerText = `BOSS RAID: ${bDef.name}`;
      this.waveBannerTimer = 2.6;
      this.spawnDelay = 0.65;
      audioEngine.playBossWarning();
    } else {
      this.waveEnemiesRemaining = Math.min(7, 3 + Math.floor(wave * 0.6));
      this.waveBannerText = `WAVE ${wave} · ${this.getArenaName()}`;
      this.waveBannerTimer = 1.9;
      this.spawnDelay = 0.25;
    }
  }

  private spawnNextEnemy(isBattleVisible: boolean): void {
    const wave = this.game.state.battleWave;
    if (this.isBossWave(wave)) {
      const bossIdx = Math.floor((wave / 5 - 1) % BOSS_DEFS.length);
      const bDef = BOSS_DEFS[bossIdx];
      const hp = Math.round(480 * Math.pow(1.62, wave - 1));
      const atk = Math.round(28 * Math.pow(1.28, wave - 1));
      this.enemies.push({
        id: this.nextEnemyId++,
        kind: bDef.kind,
        isBoss: true,
        name: bDef.name,
        xNorm: 0.50,
        yNorm: -0.14,
        targetXNorm: 0.50, // Front-center menacing boss position!
        hp,
        maxHp: hp,
        atk,
        attackTimer: 2.2,
        attackInterval: 3.4,
        telegraphTimer: 0,
        telegraphMax: 1.35,
        stunnedTimer: 0,
        armorBrokenTimer: 0,
        hitFlash: 0,
        bobPhase: 0,
        weakPointActive: true,
        weakPointXOff: 0,
        weakPointYOff: 0.02,
        weakPointTimer: 0,
      });
      this.waveEnemiesRemaining = 0;
      if (isBattleVisible) {
        this.shakeIntensity = 7;
      }
      return;
    }

    // Standard Wave Enemy (mix of Drone, Walker, Gunship)
    const roll = Math.random();
    let kind: EnemyKind = 'drone';
    if (wave >= 3 && roll > 0.68) kind = 'gunship';
    else if (wave >= 2 && roll > 0.36) kind = 'walker';

    const kindHpMult = kind === 'walker' ? 1.45 : kind === 'gunship' ? 1.25 : 0.85;
    const hp = Math.round(92 * Math.pow(1.44, wave - 1) * kindHpMult);
    const atk = Math.round(10 * Math.pow(1.22, wave - 1));

    // Spread up to 3 enemies cleanly across top formation lanes (Left 0.22, Center 0.50, Right 0.78)!
    const lanes = [0.23, 0.50, 0.77];
    const used = this.enemies.map((en) => en.targetXNorm);
    const chosenX = lanes.find((lx) => !used.some((ux) => Math.abs(ux - lx) < 0.14)) ?? lanes[this.enemies.length % 3];
    const targetY = kind === 'drone' ? 0.31 : 0.37;

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      isBoss: false,
      name: kind === 'walker' ? 'Rogue Assault' : kind === 'gunship' ? 'Hunter Drone' : 'Scout Drone',
      xNorm: chosenX,
      yNorm: -0.10,
      targetXNorm: chosenX,
      hp,
      maxHp: hp,
      atk,
      attackTimer: 1.5 + Math.random() * 1.1,
      attackInterval: kind === 'gunship' ? 2.2 : 2.6,
      telegraphTimer: 0,
      telegraphMax: 0.9,
      stunnedTimer: 0,
      armorBrokenTimer: 0,
      hitFlash: 0,
      bobPhase: Math.random() * Math.PI * 2,
      weakPointActive: false,
      weakPointXOff: 0,
      weakPointYOff: 0,
      weakPointTimer: 0,
    });
    this.waveEnemiesRemaining--;
  }

  public update(dtRaw: number, isBattleVisible: boolean): void {
    const dt = Math.min(0.06, Math.max(0, dtRaw));
    const s = this.game.state;

    // Cooldowns tick regardless of view mode
    for (const sk of ['missile', 'beam', 'parry'] as BattleSkillId[]) {
      if (s.battleSkillCooldowns[sk] > 0) {
        s.battleSkillCooldowns[sk] = Math.max(0, s.battleSkillCooldowns[sk] - dt);
      }
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 16);
      return;
    }

    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 22);
    this.cameraPunch = Math.max(0, this.cameraPunch - dt * 3.8);
    this.speedLinesTimer = Math.max(0, this.speedLinesTimer - dt);
    if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    if (this.parryGlowTimer > 0) this.parryGlowTimer = Math.max(0, this.parryGlowTimer - dt);
    if (this.beamActiveTimer > 0) this.beamActiveTimer = Math.max(0, this.beamActiveTimer - dt);
    if (this.waveBannerTimer > 0) this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    if (this.bossWarningTimer > 0) this.bossWarningTimer = Math.max(0, this.bossWarningTimer - dt);

    for (let i = 0; i < 3; i++) {
      this.squadRecoil[i] *= Math.pow(0.001, dt);
      this.squadDash[i] *= Math.pow(0.0005, dt);
    }

    for (let i = this.spriteVfx.length - 1; i >= 0; i--) {
      this.spriteVfx[i].t += dt;
      if (this.spriteVfx[i].t >= this.spriteVfx[i].dur) {
        this.spriteVfx.splice(i, 1);
      }
    }

    // Repair recovery pause after defeat
    if (this.repairCooldown > 0) {
      this.repairCooldown -= dt;
      if (this.repairCooldown <= 0) {
        this.startWave(Math.max(1, s.battleWave - 1));
      }
      return;
    }

    // Spawn enemies up to 3 concurrent (or 1 Colossal Boss)
    if (this.waveEnemiesRemaining > 0 && this.enemies.length < 3) {
      this.spawnDelay -= dt;
      if (this.spawnDelay <= 0) {
        this.spawnNextEnemy(isBattleVisible);
        this.spawnDelay = 0.75;
      }
    }

    // Wave Cleared Check!
    if (this.waveEnemiesRemaining <= 0 && this.enemies.length === 0) {
      const clearedWave = s.battleWave;
      const nextWave = clearedWave + 1;
      s.battleWave = nextWave;
      if (nextWave > s.highestWave) s.highestWave = nextWave;
      this.game.onBattleWaveCleared(clearedWave, this.isBossWave(clearedWave));
      this.startWave(nextWave);
      return;
    }

    // Squad Auto-Fire (Primary Weapon for every deployed squad member!)
    const squad = this.getActiveSquad();
    const wpn = this.getPrimaryWeapon();
    const baseAtk = this.getSquadAttackPower();

    if (this.enemies.length > 0) {
      for (let idx = 0; idx < squad.length; idx++) {
        this.primaryFireTimers[idx] -= dt;
        if (this.primaryFireTimers[idx] <= 0) {
          this.primaryFireTimers[idx] = wpn.fireIntervalSec * (idx === 0 ? 1 : 1.18);
          this.firePrimaryFromSlot(idx, squad.length, wpn, baseAtk / Math.sqrt(squad.length), isBattleVisible);
        }
      }

      // Support Weapon Auto-Trigger
      const sup = this.getSupportWeapon();
      this.supportFireTimer -= dt;
      if (this.supportFireTimer <= 0) {
        this.supportFireTimer = sup.fireIntervalSec;
        this.fireSupportWeapon(sup, baseAtk, isBattleVisible);
      }
    }

    // Update Enemies (movement, boss weak-point cycle, boss telegraph & attacks)
    for (const e of this.enemies) {
      e.bobPhase += dt * (e.isBoss ? 2.4 : 4.2);
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      if (e.armorBrokenTimer > 0) e.armorBrokenTimer = Math.max(0, e.armorBrokenTimer - dt);

      // Descend smoothly from upper horizon into combat formation!
      const destY = e.isBoss ? 0.40 : e.kind === 'drone' ? 0.31 : 0.38;
      if (e.yNorm < destY) {
        e.yNorm = Math.min(destY, e.yNorm + dt * (e.isBoss ? 0.55 : 0.85));
      }
      // Subtle menacing lateral hover patrol
      e.xNorm = e.targetXNorm + Math.sin(e.bobPhase * 0.55) * (e.isBoss ? 0.05 : 0.035);

      if (e.stunnedTimer > 0) {
        e.stunnedTimer = Math.max(0, e.stunnedTimer - dt);
        e.telegraphTimer = 0;
        continue;
      }

      // Boss Weak-Point respawn every 4.5s if broken
      if (e.isBoss && !e.weakPointActive && e.armorBrokenTimer <= 0) {
        e.weakPointTimer += dt;
        if (e.weakPointTimer >= 3.2) {
          e.weakPointActive = true;
          e.weakPointTimer = 0;
          e.weakPointXOff = (Math.random() - 0.5) * 0.1;
          e.weakPointYOff = (Math.random() - 0.5) * 0.14;
        }
      }

      // Enemy Attack / Boss Telegraph Charge
      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        if (e.telegraphTimer <= 0) {
          this.fireEnemyAttack(e, isBattleVisible);
        }
      } else {
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          e.attackTimer = e.attackInterval;
          if (e.isBoss) {
            // Start red telegraph beam so player can time AEGIS PARRY!
            e.telegraphTimer = e.telegraphMax;
            if (isBattleVisible) {
              this.floats.push({
                x: e.xNorm,
                y: e.yNorm - 0.16,
                vy: -0.05,
                text: 'PARRY NOW!',
                color: '#FEF08A',
                life: 1.2,
                maxLife: 1.2,
                scale: 1.25,
              });
            }
          } else {
            this.fireEnemyAttack(e, isBattleVisible);
          }
        }
      }
    }

    // Update Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > (p.style === 'missile' ? 10 : 5)) p.trail.shift();

      // Homing guidance for player missiles
      if (p.fromPlayer && p.style === 'missile' && this.enemies.length > 0) {
        const target = this.enemies.find((en) => en.id === p.targetId) ?? this.enemies[0];
        if (target) {
          const dx = target.xNorm - p.x;
          const dy = target.yNorm - p.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const speed = 1.15;
          p.vx += ((dx / dist) * speed - p.vx) * Math.min(1, dt * 8);
          p.vy += ((dy / dist) * speed - p.vy) * Math.min(1, dt * 8);
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.fromPlayer) {
        // Check hit on enemy
        const hit = this.enemies.find(
          (e) => Math.abs(e.xNorm - p.x) < (e.isBoss ? 0.16 : 0.09) && Math.abs(e.yNorm - p.y) < (e.isBoss ? 0.16 : 0.11)
        );
        if (hit) {
          this.damageEnemy(hit, p.dmg, p.isCrit, p.style === 'missile' || p.style === 'railgun', isBattleVisible);
          if (p.style === 'blade') {
            const second = this.enemies.find((e) => e.id !== hit.id);
            if (second) this.damageEnemy(second, p.dmg * 0.65, false, false, isBattleVisible);
          }
          if (p.style !== 'railgun') {
            this.projectiles.splice(i, 1);
            continue;
          }
        }
      } else {
        // Enemy bolt/laser descending onto Squad along foreground deck (y >= 0.68)
        if (p.y >= 0.68) {
          this.handleIncomingSquadHit(p, isBattleVisible);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (p.life <= 0 || p.x < -0.15 || p.x > 1.15 || p.y < -0.2 || p.y > 1.15) {
        this.projectiles.splice(i, 1);
      }
    }

    // Update Floating Numbers & Debris
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.y += f.vy * dt;
      f.life -= dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.kind === 'shard') d.vy += 0.95 * dt;
      d.rot += d.vrot * dt;
      d.life -= dt;
      if (d.life <= 0) this.debris.splice(i, 1);
    }
  }

  /** Clean Symmetrical Front-On V-Formation along the Armored Highway Deck (Zero Overlap!) */
  public getSquadSlotPos(idx: number, total: number): { x: number; y: number; scale: number; hovering: boolean } {
    if (total === 1) return { x: 0.50, y: 0.84, scale: 1.0, hovering: false };
    if (total === 2) {
      return idx === 0
        ? { x: 0.34, y: 0.84, scale: 0.92, hovering: false }
        : { x: 0.66, y: 0.84, scale: 0.92, hovering: false };
    }
    if (idx === 0) return { x: 0.50, y: 0.86, scale: 0.95, hovering: false };
    if (idx === 1) return { x: 0.20, y: 0.82, scale: 0.80, hovering: true };
    return { x: 0.80, y: 0.82, scale: 0.80, hovering: true };
  }

  private firePrimaryFromSlot(
    slotIdx: number,
    totalSlots: number,
    wpn: WeaponDef,
    dmgBase: number,
    isBattleVisible: boolean
  ): void {
    const target = this.enemies[slotIdx % this.enemies.length] ?? this.enemies[0];
    if (!target) return;
    const pos = this.getSquadSlotPos(slotIdx, totalSlots);
    const sx = pos.x;
    const sy = pos.y - 0.16 * pos.scale;

    const isCrit = Math.random() < wpn.critChance;
    let dmg = dmgBase * (isCrit ? 2.1 : 1.0);
    if (wpn.id === 'railgun' && target.isBoss) dmg *= 1.45;

    const dx = target.xNorm - sx;
    const dy = target.yNorm - sy;
    const dist = Math.hypot(dx, dy) || 0.001;
    const speed = wpn.id === 'railgun' ? 2.3 : wpn.id === 'blade' ? 1.55 : 1.75;

    this.squadRecoil[slotIdx] = 1.0;
    if (wpn.id === 'blade') this.squadDash[slotIdx] = 1.0;
    this.projectiles.push({
      fromPlayer: true,
      style: wpn.id as 'gatling' | 'railgun' | 'blade',
      x: sx,
      y: sy,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      targetId: target.id,
      dmg,
      isCrit,
      color: wpn.id === 'railgun' ? '#22D3EE' : wpn.id === 'blade' ? '#FB923C' : '#FACC15',
      life: 0.9,
      maxLife: 0.9,
      trail: [{ x: sx, y: sy }],
    });

    if (isBattleVisible && slotIdx === 0) {
      if (wpn.id === 'railgun') audioEngine.playRailgunShot();
      else if (wpn.id === 'blade') audioEngine.playBladeSlash();
      else audioEngine.playGatlingShot();
    }
  }

  private fireSupportWeapon(sup: WeaponDef, baseAtk: number, isBattleVisible: boolean): void {
    const lv = Math.max(1, this.game.state.weaponLevels[sup.id] ?? 1);
    const mult = getWeaponLevelMultiplier(lv);

    if (sup.id === 'repair') {
      const heal = Math.round(this.squadMaxHp * (0.14 + lv * 0.015));
      this.squadHp = Math.min(this.squadMaxHp, this.squadHp + heal);
      if (isBattleVisible) {
        this.floats.push({
          x: 0.21,
          y: 0.45,
          vy: -0.08,
          text: `+${formatNumber(heal)} HP`,
          color: '#34D399',
          life: 0.95,
          maxLife: 0.95,
          scale: 1.0,
        });
      }
      return;
    }

    // Homing Pod launches sweeping Itano Circus missiles outward left & right then curves up to targets!
    const count = sup.id === 'missiles' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const target = this.enemies[i % this.enemies.length];
      if (!target) break;
      const side = i % 2 === 0 ? -1 : 1;
      this.projectiles.push({
        fromPlayer: true,
        style: 'missile',
        x: 0.50 + side * 0.12,
        y: 0.72,
        vx: side * 0.72,
        vy: -0.35,
        targetId: target.id,
        dmg: baseAtk * sup.atkMultiplier * mult,
        isCrit: Math.random() < sup.critChance,
        color: '#F97316',
        life: 1.9,
        maxLife: 1.9,
        trail: [],
      });
    }
    if (isBattleVisible) audioEngine.playMissileLaunch();
  }

  private fireEnemyAttack(e: ActiveEnemy, isBattleVisible: boolean): void {
    const sx = e.xNorm;
    const sy = e.yNorm + (e.isBoss ? 0.08 : 0.04);
    const tx = 0.50 + (Math.random() - 0.5) * 0.26;
    const ty = 0.74;
    const dx = tx - sx;
    const dy = ty - sy;
    const dist = Math.hypot(dx, dy) || 0.001;
    const spd = e.isBoss ? 1.35 : 0.92;
    this.projectiles.push({
      fromPlayer: false,
      style: e.isBoss ? 'boss_laser' : 'enemy_bolt',
      x: sx,
      y: sy,
      vx: (dx / dist) * spd,
      vy: (dy / dist) * spd,
      dmg: e.atk * (e.isBoss ? 1.8 : 1.0),
      isCrit: e.isBoss,
      color: e.isBoss ? '#EF4444' : '#F43F5E',
      life: 1.3,
      maxLife: 1.3,
      trail: [{ x: sx, y: sy }],
    });
    if (isBattleVisible && e.isBoss) {
      this.shakeIntensity = 6;
      audioEngine.playBeamBlast();
    }
  }

  private handleIncomingSquadHit(p: BattleProjectile, isBattleVisible: boolean): void {
    const s = this.game.state;
    // CHECK PERFECT AEGIS PARRY!!
    if (this.shieldTimer > 0) {
      const isBossShot = p.style === 'boss_laser';
      this.parryGlowTimer = 0.45;
      this.hitStopTimer = isBossShot ? 0.055 : 0.025;
      this.shakeIntensity = isBossShot ? 10 : 5;
      this.cameraPunch = isBossShot ? 1.0 : 0.45;
      this.speedLinesTimer = isBossShot ? 0.55 : 0.25;
      this.spriteVfx.push({ kind: 'impact', x: 0.28, y: 0.58, scale: isBossShot ? 1.65 : 1.0, t: 0, dur: 0.34 });

      const bossOrLead = this.enemies.find((e) => e.isBoss) ?? this.enemies[0];
      if (bossOrLead) {
        const parryMult = s.equippedSupport === 'shield' ? 4.2 : 3.0;
        const reflectDmg = this.getSquadAttackPower() * parryMult * (isBossShot ? 2.4 : 1.3);
        bossOrLead.stunnedTimer = isBossShot ? 2.6 : 1.2;
        bossOrLead.armorBrokenTimer = Math.max(bossOrLead.armorBrokenTimer, 3.0);
        this.damageEnemy(bossOrLead, reflectDmg, true, true, isBattleVisible);
      }

      if (isBossShot) s.perfectParries++;
      if (isBattleVisible) {
        audioEngine.playShieldParry(true);
        this.spawnExplosionDebris(0.26, 0.56, 14, '#38BDF8', false);
        this.floats.push({
          x: 0.28,
          y: 0.44,
          vy: -0.1,
          text: isBossShot ? 'PERFECT PARRY! STUNNED!' : 'BLOCKED!',
          color: '#38BDF8',
          life: 1.35,
          maxLife: 1.35,
          scale: isBossShot ? 1.4 : 1.15,
        });
      }
      return;
    }

    // Normal damage reduced by Aegis Barrier passive
    let dmg = p.dmg;
    if (s.equippedSupport === 'shield' && (s.weaponLevels.shield ?? 0) > 0) {
      dmg *= 0.65;
    }
    this.squadHp = Math.max(0, this.squadHp - Math.round(dmg));
    if (isBattleVisible) {
      this.shakeIntensity = Math.max(this.shakeIntensity, p.style === 'boss_laser' ? 8 : 3);
      if (this.floats.length < 12) {
        this.floats.push({
          x: 0.5 + (Math.random() - 0.5) * 0.24,
          y: 0.72,
          vy: -0.07,
          text: `-${formatNumber(dmg)}`,
          color: '#F87171',
          life: 0.72,
          maxLife: 0.72,
          scale: 0.95,
        });
      }
    }

    if (this.squadHp <= 0) {
      this.repairCooldown = 2.0;
      this.waveBannerText = 'SQUAD DAMAGED · REGROUPING!';
      this.waveBannerTimer = 2.0;
      if (isBattleVisible) {
        audioEngine.playExplosion(true);
        this.spawnExplosionDebris(0.5, 0.78, 20, '#F97316', true);
      }
    }
  }

  private damageEnemy(
    e: ActiveEnemy,
    rawDmg: number,
    isCrit: boolean,
    heavy: boolean,
    isBattleVisible: boolean
  ): void {
    const vulnMult = e.armorBrokenTimer > 0 ? 2.5 : 1.0;
    const dmg = Math.max(1, Math.round(rawDmg * vulnMult));
    e.hp -= dmg;
    e.hitFlash = 1.0;

    if (isBattleVisible) {
      if (isCrit && heavy) this.hitStopTimer = 0.032;
      if (heavy) this.shakeIntensity = Math.max(this.shakeIntensity, isCrit ? 6 : 3);
      if (this.spriteVfx.length < 18) {
        this.spriteVfx.push({
          kind: 'impact',
          x: e.xNorm + (Math.random() - 0.5) * 0.05,
          y: e.yNorm + (Math.random() - 0.5) * 0.05,
          scale: isCrit ? 1.15 : 0.72,
          t: 0,
          dur: 0.26,
        });
      }
      this.spawnExplosionDebris(e.xNorm, e.yNorm, heavy ? 8 : 4, isCrit ? '#FEF08A' : '#FB923C', false);
      if (this.floats.length < 11) {
        // Flank damage numbers to left/right of Boss so center TAP BREAK! stays 100% readable!
        const sideSign = Math.random() < 0.5 ? -1 : 1;
        const flankX = e.isBoss ? sideSign * (0.14 + Math.random() * 0.08) : (Math.random() - 0.5) * 0.09;
        this.floats.push({
          x: Math.max(0.12, Math.min(0.88, e.xNorm + flankX)),
          y: e.yNorm - 0.10 + (Math.random() - 0.5) * 0.05,
          vy: -0.12,
          text: isCrit ? `CRIT ${formatNumber(dmg)}!` : formatNumber(dmg),
          color: e.armorBrokenTimer > 0 ? '#38BDF8' : isCrit ? '#FACC15' : '#FFFFFF',
          life: 0.68,
          maxLife: 0.68,
          scale: isCrit ? 1.2 : 0.92,
        });
      }
    }

    if (e.hp <= 0) {
      const idx = this.enemies.findIndex((en) => en.id === e.id);
      if (idx >= 0) this.enemies.splice(idx, 1);

      const s = this.game.state;
      s.enemiesDefeated++;
      if (e.isBoss) s.bossesDefeated++;

      const wave = s.battleWave;
      const basePayout = Math.max(18, Math.round(this.game.getCurrentMechaPayout() * (e.isBoss ? 0.9 : 0.11)));
      const alloyDrop = Math.round(basePayout * (1 + wave * 0.08));
      const bpDrop = e.isBoss ? Math.max(2, Math.floor(1 + wave / 5)) : 0;

      this.game.grantBattleLoot(alloyDrop, bpDrop);

      if (isBattleVisible) {
        this.hitStopTimer = e.isBoss ? 0.075 : 0.025;
        this.shakeIntensity = e.isBoss ? 14 : 6;
        this.cameraPunch = e.isBoss ? 1.0 : 0.35;
        this.speedLinesTimer = e.isBoss ? 0.65 : 0.18;
        audioEngine.playExplosion(e.isBoss);
        this.spriteVfx.push({
          kind: 'explosion',
          x: e.xNorm,
          y: e.yNorm,
          scale: e.isBoss ? 1.95 : 1.05,
          t: 0,
          dur: e.isBoss ? 0.62 : 0.44,
        });
        if (e.isBoss) {
          for (let k = 0; k < 3; k++) {
            this.spriteVfx.push({
              kind: 'explosion',
              x: e.xNorm + (Math.random() - 0.5) * 0.16,
              y: e.yNorm + (Math.random() - 0.5) * 0.16,
              scale: 1.25,
              t: -0.08 * (k + 1),
              dur: 0.5,
            });
          }
        }
        this.spawnExplosionDebris(e.xNorm, e.yNorm, e.isBoss ? 38 : 16, e.isBoss ? '#FACC15' : '#F97316', true);
        this.floats.push({
          x: e.xNorm,
          y: e.yNorm - 0.05,
          vy: -0.1,
          text: bpDrop > 0 ? `+${formatNumber(alloyDrop)}  +${bpDrop} BP!` : `+${formatNumber(alloyDrop)}`,
          color: '#4ADE80',
          life: 1.35,
          maxLife: 1.35,
          scale: e.isBoss ? 1.45 : 1.1,
        });
      }
    }
  }

  /** Direct tap on Battle Arena: Breaks Boss Weak-Points OR fires manual precision rail shot! */
  public handleBattleTap(xNorm: number, yNorm: number): void {
    // 1. Check Boss Weak-Point Tap (HUGE REWARD!)
    for (const e of this.enemies) {
      if (e.isBoss && e.weakPointActive) {
        const wx = e.xNorm + e.weakPointXOff;
        const wy = e.yNorm + e.weakPointYOff;
        if (Math.hypot(xNorm - wx, yNorm - wy) < 0.14) {
          e.weakPointActive = false;
          e.armorBrokenTimer = 4.5;
          e.stunnedTimer = Math.max(e.stunnedTimer, 1.3);
          this.hitStopTimer = 0.055;
          this.shakeIntensity = 11;
          audioEngine.playArmorBreak();
          this.spawnExplosionDebris(wx, wy, 24, '#38BDF8', true);
          this.damageEnemy(e, this.getSquadAttackPower() * 4.5, true, true, true);
          this.floats.push({
            x: wx,
            y: wy - 0.1,
            vy: -0.09,
            text: 'ARMOR BREAK! 2.5x DMG!',
            color: '#38BDF8',
            life: 1.45,
            maxLife: 1.45,
            scale: 1.38,
          });
          return;
        }
      }
    }

    // 2. Manual Tap Strike on clicked or nearest enemy!
    const target =
      this.enemies.find((e) => Math.hypot(xNorm - e.xNorm, yNorm - e.yNorm) < 0.16) ?? this.enemies[0];
    if (!target) return;

    const dmg = this.getSquadAttackPower() * 0.72;
    this.squadRecoil[0] = 0.85;
    this.projectiles.push({
      fromPlayer: true,
      style: 'railgun',
      x: 0.50,
      y: 0.70,
      vx: (target.xNorm - 0.50) * 4.2,
      vy: (target.yNorm - 0.70) * 4.2,
      targetId: target.id,
      dmg,
      isCrit: Math.random() < 0.25,
      color: '#38BDF8',
      life: 0.45,
      maxLife: 0.45,
      trail: [{ x: 0.50, y: 0.70 }],
    });
    audioEngine.playGatlingShot();
  }

  /** Activate one of the 3 Tactical Combat Skills! */
  public triggerSkill(skill: BattleSkillId): boolean {
    const s = this.game.state;
    if (s.battleSkillCooldowns[skill] > 0) return false;
    const baseAtk = this.getSquadAttackPower();

    if (skill === 'missile') {
      s.battleSkillCooldowns.missile = 9;
      this.speedLinesTimer = 0.48;
      this.squadDash[0] = 0.9;
      const targets = this.enemies.length > 0 ? this.enemies : [];
      for (let i = 0; i < 6; i++) {
        const tgt = targets.length > 0 ? targets[i % targets.length] : undefined;
        const side = i % 2 === 0 ? -1 : 1;
        this.projectiles.push({
          fromPlayer: true,
          style: 'missile',
          x: 0.50 + side * (0.08 + (i % 3) * 0.04),
          y: 0.72,
          vx: side * (0.55 + (i % 3) * 0.28),
          vy: -0.32 - (i % 2) * 0.18,
          targetId: tgt?.id,
          dmg: baseAtk * 2.1,
          isCrit: i % 2 === 0,
          color: '#F97316',
          life: 1.9,
          maxLife: 1.9,
          trail: [],
        });
      }
      this.shakeIntensity = 6;
      audioEngine.playMissileLaunch();
      return true;
    }

    if (skill === 'beam') {
      s.battleSkillCooldowns.beam = 14;
      this.beamActiveTimer = 0.88;
      this.hitStopTimer = 0.04;
      this.shakeIntensity = 12;
      this.cameraPunch = 1.0;
      this.speedLinesTimer = 0.82;
      this.squadRecoil[0] = 1.0;
      audioEngine.playBeamBlast();
      const snapshot = [...this.enemies];
      for (const e of snapshot) {
        this.damageEnemy(e, baseAtk * 6.5, true, true, true);
      }
      return true;
    }

    if (skill === 'parry') {
      s.battleSkillCooldowns.parry = 7;
      this.shieldTimer = 1.65;
      audioEngine.playShieldParry(false);
      // Instant bonus: if a Boss is ALREADY telegraphing right now, trigger instant parry flash!
      const boss = this.enemies.find((e) => e.isBoss && e.telegraphTimer > 0);
      if (boss) {
        this.floats.push({
          x: 0.24,
          y: 0.42,
          vy: -0.05,
          text: 'AEGIS GUARD READY!',
          color: '#38BDF8',
          life: 0.9,
          maxLife: 0.9,
          scale: 1.1,
        });
      }
      return true;
    }

    return false;
  }

  private spawnExplosionDebris(x: number, y: number, count: number, color: string, withShards: boolean): void {
    const cap = this.game.state.settings.batterySaver ? 45 : 110;
    for (let i = 0; i < count; i++) {
      if (this.debris.length >= cap) break;
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.14 + Math.random() * 0.48;
      const kind = withShards && i % 3 === 0 ? 'shard' : i % 4 === 0 ? 'smoke' : 'spark';
      this.debris.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (kind === 'shard' ? 0.22 : 0.05),
        size: kind === 'smoke' ? 14 + Math.random() * 14 : kind === 'shard' ? 6 + Math.random() * 6 : 3 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        color: kind === 'smoke' ? '#CBD5E1' : kind === 'shard' ? '#475569' : i % 2 === 0 ? '#FEF08A' : color,
        life: kind === 'smoke' ? 0.65 : 0.42 + Math.random() * 0.25,
        maxLife: 0.68,
        kind,
      });
    }
  }
}

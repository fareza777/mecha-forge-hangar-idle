import {
  ACHIEVEMENTS,
  CODEX_MILESTONES,
  CONTRACTS,
  DAILY_REWARDS,
  ENGINEER_BOTS,
  MECHA_CLASSES,
  TECH_NODES,
  UPGRADES,
  WEAPONS,
  getTechNodeCost,
  getUpgradeCost,
  getUpgradeMilestoneMultiplier,
  getWeaponUpgradeCost,
} from '../data/gameData';
import type {
  AirdropState,
  BotId,
  ContractDef,
  GameState,
  GameVisualEvent,
  HotspotState,
  MechaClassDef,
  OfflineEarningsReport,
  PendingAirdropPopup,
  PrecisionLockState,
  UpgradeId,
  WeaponId,
} from '../types';
import { audioEngine } from './audio';
import { formatNumber, getLocalDateKey } from './format';
import { createInitialGameState, loadGameState, saveGameState } from './save';

type VisualListener = (ev: GameVisualEvent) => void;
type StateListener = () => void;

export class MechaForgeEngine {
  public state: GameState;
  public hotspot: HotspotState = { active: false, xNorm: 0, yNorm: 0.45, timeLeft: 0, maxTime: 6.5 };
  public airdrop: AirdropState = { active: false, xNorm: -0.2, yNorm: 0.21, dir: 1, rewardType: 'frenzy' };
  public pendingAirdropPopup: PendingAirdropPopup | null = null;
  public offlineReport: OfflineEarningsReport | null = null;
  public precisionLock: PrecisionLockState = {
    active: false,
    cursor: 0,
    dir: 1,
    sweetMin: 0.38,
    sweetMax: 0.62,
    timeLeft: 0,
  };

  private hotspotCooldown = 11;
  private hotspotAutoTimer = 0;
  private airdropCooldown = 48;
  private airdropCycleIndex = 0;
  private autoWeldAcc = 0;
  private autoBuyAcc = 0;
  private saveAcc = 0;
  private prevStageIndex = 0;

  private visualListeners: VisualListener[] = [];
  private stateListeners: StateListener[] = [];
  private onInterstitialBreak?: () => void;
  private onHaptic?: (kind: 'light' | 'medium' | 'heavy') => void;

  constructor() {
    const { state, isNewSave } = loadGameState();
    this.state = state;
    this.prevStageIndex = this.getCurrentStageIndex();
    audioEngine.configure(
      this.state.settings.sfxVolume,
      this.state.settings.ambienceVolume,
      this.state.settings.muted
    );

    if (!isNewSave) {
      this.computeOfflineEarnings();
    }
    this.refillActiveContracts();
  }

  public setNativeCallbacks(
    onInterstitialBreak: () => void,
    onHaptic: (kind: 'light' | 'medium' | 'heavy') => void
  ): void {
    this.onInterstitialBreak = onInterstitialBreak;
    this.onHaptic = onHaptic;
  }

  public onVisualEvent(fn: VisualListener): () => void {
    this.visualListeners.push(fn);
    return () => {
      this.visualListeners = this.visualListeners.filter((l) => l !== fn);
    };
  }

  public onStateChange(fn: StateListener): () => void {
    this.stateListeners.push(fn);
    return () => {
      this.stateListeners = this.stateListeners.filter((l) => l !== fn);
    };
  }

  private emitVisual(ev: GameVisualEvent): void {
    for (const fn of this.visualListeners) fn(ev);
  }

  public notifyUI(): void {
    for (const fn of this.stateListeners) fn();
  }

  public getTechLevel(id: string): number {
    return this.state.tech[id] ?? 0;
  }

  public getCurrentMechaDef(): MechaClassDef {
    return MECHA_CLASSES[this.state.currentClassId] ?? MECHA_CLASSES[0];
  }

  public getHighestUnlockedClassId(): number {
    let best = 0;
    for (const mc of MECHA_CLASSES) {
      if (this.state.totalLaunches >= mc.unlockLaunches) best = mc.id;
    }
    return best;
  }

  public getCurrentWorkRequired(): number {
    const base = this.getCurrentMechaDef().workRequired;
    return this.state.isPrototypeOrder ? Math.round(base * 1.25) : base;
  }

  public getProgressRatio(): number {
    if (this.state.launchPhase !== 'assembling') return 1;
    const req = this.getCurrentWorkRequired();
    return Math.max(0, Math.min(1, this.state.currentWork / req));
  }

  public getCurrentStageIndex(): number {
    const p = this.getProgressRatio();
    if (p >= 0.95) return 5;
    if (p >= 0.75) return 4;
    if (p >= 0.55) return 3;
    if (p >= 0.35) return 2;
    if (p >= 0.15) return 1;
    return 0;
  }

  public getMaxComboMultiplier(): number {
    return 5 + this.getTechLevel('hyper_capacitor');
  }

  public isInSweetSpot(): boolean {
    return this.state.overheatTimer <= 0 && this.state.comboHeat >= 65 && this.state.comboHeat <= 94;
  }

  public isOverheated(): boolean {
    return this.state.overheatTimer > 0;
  }

  public getComboMultiplier(): number {
    if (this.state.overheatTimer > 0) return 1;
    const heat = this.state.comboHeat;
    const maxM = this.getMaxComboMultiplier();
    if (heat >= 65 && heat <= 94) return maxM; // GOLDEN SWEET SPOT!
    if (heat > 94) return Math.min(maxM, 4);
    if (heat >= 44) return 3;
    if (heat >= 24) return 2;
    if (heat >= 10) return 1.5;
    return 1;
  }

  public getRushPayoutMultiplier(): number {
    if (this.state.rushTimer <= 0) return 1;
    // Beating the Rush Window grants 2.5x + 0.5x per streak (up to 5x!)
    return Math.min(5.0, 2.5 + this.state.rushStreak * 0.5);
  }

  public getCurrentLiveObjective(): { text: string; urgent: boolean } {
    const s = this.state;
    if (s.launchPhase === 'ready_ignite') {
      return { text: '100% READY! TAP RED "IGNITE LAUNCH!" BUTTON!', urgent: true };
    }
    if (s.overheatTimer > 0) {
      return { text: 'OVERHEATED! WAIT 2s — NEXT TIME TAP "VENT!"', urgent: true };
    }
    if (this.airdrop.active) {
      return { text: 'TAP THE FLYING GOLDEN DRONE FOR BONUS!', urgent: true };
    }
    if (this.hotspot.active && s.launchPhase === 'assembling') {
      return { text: 'TAP THE GLOWING CIRCLE ON MECHA (+10%)!', urgent: true };
    }
    if (s.rushTimer > 0) {
      return {
        text: `TAP FAST! ${s.rushTimer.toFixed(1)}s LEFT FOR ${this.getRushPayoutMultiplier().toFixed(1)}x COINS!`,
        urgent: true,
      };
    }
    if (s.totalTaps < 5) {
      return { text: `TAP THE MECHA TO BUILD IT! (${s.totalTaps}/5 TAPS)`, urgent: true };
    }
    if (this.isInSweetSpot()) {
      return { text: `5x SWEET SPOT! KEEP TAPPING · HIT "VENT!" BEFORE 100%`, urgent: true };
    }
    for (const def of UPGRADES) {
      const lv = s.upgrades[def.id];
      const cost = getUpgradeCost(def, lv);
      if (s.alloy >= cost) {
        return { text: `TAP "BUY" ON ${def.name.toUpperCase()} BELOW TO AUTO-BUILD!`, urgent: true };
      }
    }
    return { text: 'TAP MECHA TO BUILD FASTER -> LAUNCH AT 100% FOR COINS!', urgent: false };
  }

  public getCodexGlobalMultiplier(): number {
    let bonusPct = 0;
    for (const mc of MECHA_CLASSES) {
      const count = this.state.classLaunches[mc.id] ?? 0;
      for (const m of CODEX_MILESTONES) {
        if (count >= m.launches) bonusPct += m.bonusPct;
      }
    }
    return 1 + bonusPct / 100;
  }

  public isBotUnlocked(id: BotId): boolean {
    const bot = ENGINEER_BOTS.find((b) => b.id === id);
    return bot ? this.state.totalLaunches >= bot.unlockLaunches : false;
  }

  private getGlobalUpgradeMilestone(level: number): number {
    let m = 1;
    if (level >= 10) m *= 1.5;
    if (level >= 25) m *= 1.5;
    if (level >= 50) m *= 2.0;
    if (level >= 100) m *= 2.0;
    return m;
  }

  public getGlobalSpeedMultiplier(): number {
    const reactorLv = this.state.upgrades.reactor;
    const reactorMult =
      (1 + reactorLv * 0.08) * this.getGlobalUpgradeMilestone(reactorLv);
    const turboMult = 1 + this.getTechLevel('turbo_servos') * 0.25;
    const orbitalMult = 1 + this.getTechLevel('orbital_prestige') * 0.5;
    const sparkyPassive = this.isBotUnlocked('sparky') ? 1.15 : 1;
    const sparkyActive = this.state.botActiveTimers.sparky > 0 ? 4.0 : 1;
    const adBoost = this.state.adBoostTimer > 0 ? 2.0 : 1;
    const frenzy = this.state.frenzyTimer > 0 ? 3.0 : 1;
    const codexMult = this.getCodexGlobalMultiplier();
    return (
      reactorMult *
      turboMult *
      orbitalMult *
      sparkyPassive *
      sparkyActive *
      adBoost *
      frenzy *
      codexMult
    );
  }

  public getGlobalPayoutMultiplier(): number {
    const foundryLv = this.state.upgrades.foundry;
    const foundryMult =
      (1 + foundryLv * 0.14) * this.getGlobalUpgradeMilestone(foundryLv);
    const marginMult = 1 + this.getTechLevel('high_margin') * 0.35;
    const orbitalMult = 1 + this.getTechLevel('orbital_prestige') * 0.5;
    const magnetoPassive = this.isBotUnlocked('magneto') ? 1.2 : 1;
    const codexMult = this.getCodexGlobalMultiplier();
    return foundryMult * marginMult * orbitalMult * magnetoPassive * codexMult;
  }

  public getPassiveWorkPerSec(): number {
    let base = 0.5; // baseline conveyor trickle
    for (const def of UPGRADES) {
      const lv = this.state.upgrades[def.id];
      if (lv > 0 && def.baseWorkPerSec > 0) {
        const mult = def.id === 'reactor' ? this.getGlobalUpgradeMilestone(lv) : getUpgradeMilestoneMultiplier(lv);
        base += lv * def.baseWorkPerSec * mult;
      }
    }
    return base * this.getGlobalSpeedMultiplier();
  }

  public getTapWorkPower(): number {
    let baseTap = 4.2;
    for (const def of UPGRADES) {
      const lv = this.state.upgrades[def.id];
      if (lv > 0 && def.baseTapPower > 0) {
        baseTap += lv * def.baseTapPower * getUpgradeMilestoneMultiplier(lv);
      }
    }
    const vulcanPassive = this.isBotUnlocked('vulcan') ? 1.25 : 1;
    return baseTap * this.getGlobalSpeedMultiplier() * this.getComboMultiplier() * vulcanPassive;
  }

  public getCurrentMechaPayout(): number {
    const base = this.getCurrentMechaDef().basePayout;
    const proto = this.state.isPrototypeOrder ? 3.0 : 1.0;
    const rush = this.state.rushTimer > 0 ? this.getRushPayoutMultiplier() : 1.0;
    const doubleSkill = this.state.doubleLaunchArmed ? 2.0 : 1.0;
    const perfect = this.state.perfectLaunchBonus ? 1.25 : 1.0;
    return Math.round(base * this.getGlobalPayoutMultiplier() * proto * rush * doubleSkill * perfect);
  }

  public getPrestigeBlueprintsReady(): number {
    if (this.state.totalLaunches < 8 && this.state.lifetimeAlloyInRun < 8000) return 0;
    const raw = Math.floor(Math.sqrt(this.state.lifetimeAlloyInRun / 7500));
    const refinery = 1 + this.getTechLevel('bp_refinery') * 0.25;
    return Math.max(0, Math.floor(raw * refinery));
  }

  public getVisibleWelderCount(): number {
    const lv = this.state.upgrades.welder;
    if (lv >= 50) return 4;
    if (lv >= 25) return 3;
    if (lv >= 10) return 2;
    return 1;
  }

  public getVisibleDroneCount(): number {
    const lv = this.state.upgrades.drone;
    if (lv >= 50) return 4;
    if (lv >= 25) return 3;
    if (lv >= 10) return 2;
    if (lv >= 1) return 1;
    return 0;
  }

  /** Main simulation tick called at 60 FPS */
  public tick(dtRaw: number): void {
    const dt = Math.min(0.25, Math.max(0, dtRaw));

    // Decrement timers
    if (this.state.adBoostTimer > 0) this.state.adBoostTimer = Math.max(0, this.state.adBoostTimer - dt);
    if (this.state.frenzyTimer > 0) this.state.frenzyTimer = Math.max(0, this.state.frenzyTimer - dt);
    if (this.state.overheatTimer > 0) {
      this.state.overheatTimer = Math.max(0, this.state.overheatTimer - dt);
      this.state.comboHeat = Math.max(0, this.state.comboHeat - 45 * dt);
    }

    // Rush Order countdown (only ticks during active assembly!)
    if (this.state.launchPhase === 'assembling' && this.state.rushTimer > 0) {
      this.state.rushTimer = Math.max(0, this.state.rushTimer - dt);
      if (this.state.rushTimer <= 0) {
        this.state.rushStreak = 0;
        this.emitVisual({ type: 'toast', text: 'Rush Window Missed — Standard Payout Active' });
        this.notifyUI();
      }
    }

    for (const id of ['sparky', 'magneto', 'vulcan'] as BotId[]) {
      if (this.state.botCooldowns[id] > 0) {
        this.state.botCooldowns[id] = Math.max(0, this.state.botCooldowns[id] - dt);
      }
      if (this.state.botActiveTimers[id] > 0) {
        this.state.botActiveTimers[id] = Math.max(0, this.state.botActiveTimers[id] - dt);
      }
    }

    // Combo decay
    if (this.state.comboDecayDelay > 0) {
      this.state.comboDecayDelay = Math.max(0, this.state.comboDecayDelay - dt);
    } else if (this.state.comboHeat > 0) {
      this.state.comboHeat = Math.max(0, this.state.comboHeat - 24 * dt);
    }

    // Launch Sequence state machine vs active assembly
    if (this.state.launchPhase === 'assembling') {
      const passive = this.getPassiveWorkPerSec();
      this.addWork(passive * dt);

      // Update optional Masterwork Precision Lock-In bar
      if (this.precisionLock.active) {
        this.precisionLock.timeLeft -= dt;
        this.precisionLock.cursor += this.precisionLock.dir * dt * 1.45;
        if (this.precisionLock.cursor >= 1) {
          this.precisionLock.cursor = 1;
          this.precisionLock.dir = -1;
        } else if (this.precisionLock.cursor <= 0) {
          this.precisionLock.cursor = 0;
          this.precisionLock.dir = 1;
        }
        if (this.precisionLock.timeLeft <= 0) {
          this.precisionLock.active = false;
        }
      }

      // Auto-Weld Drone tech
      const autoWeldLv = this.getTechLevel('auto_weld');
      if (autoWeldLv > 0) {
        this.autoWeldAcc += dt * (autoWeldLv * 2);
        while (this.autoWeldAcc >= 1) {
          this.autoWeldAcc -= 1;
          this.performAutoWeld();
        }
      }

      // Hotspot Repair spawner
      this.updateHotspot(dt);
    } else {
      this.updateLaunchSequence(dt);
    }

    // Supply Air-Drop Drone spawner & flight
    this.updateAirdrop(dt);

    // Smart Auto-Buyers (Automation Tech Tree)
    if (this.state.autoBuyersEnabled) {
      this.autoBuyAcc += dt;
      if (this.autoBuyAcc >= 0.65) {
        this.autoBuyAcc = 0;
        this.runAutoBuyers();
      }
    }

    // Periodic auto-save every 10 seconds
    this.saveAcc += dt;
    if (this.saveAcc >= 10) {
      this.saveAcc = 0;
      saveGameState(this.state);
    }
  }

  private addWork(amount: number): void {
    if (this.state.launchPhase !== 'assembling' || amount <= 0) return;
    const req = this.getCurrentWorkRequired();
    this.state.currentWork = Math.min(req, this.state.currentWork + amount);

    const newStage = this.getCurrentStageIndex();
    if (newStage > this.prevStageIndex) {
      this.prevStageIndex = newStage;
      audioEngine.playCraneLock();
      this.emitVisual({ type: 'stage_up', stage: newStage });
      // Offer optional Precision Lock-In at Stage 3 (Torso/Core install) if not yet Masterwork
      if ((newStage === 2 || newStage === 4) && !this.state.masterworkCurrent && !this.precisionLock.active) {
        this.precisionLock = {
          active: true,
          cursor: 0.08,
          dir: 1,
          sweetMin: 0.36,
          sweetMax: 0.64,
          timeLeft: 4.0,
        };
      }
      this.notifyUI();
    }

    if (this.state.currentWork >= req) {
      this.enterReadyIgnitePhase();
    }
  }

  private enterReadyIgnitePhase(): void {
    this.state.launchPhase = 'ready_ignite';
    this.state.launchPhaseTimer = 3.5; // Auto-launches cleanly after 3.5s if idle, or player taps IGNITE for +25%!
    this.state.perfectLaunchBonus = false;
    this.hotspot.active = false;
    audioEngine.playHydraulicClank();
    this.onHaptic?.('medium');
    this.emitVisual({ type: 'toast', text: '100% ASSEMBLED! TAP IGNITE FOR +25% BONUS!' });
    this.notifyUI();
  }

  /** Player taps the big physical red-gold IGNITE LAUNCH! cockpit button for +25% bonus! */
  public triggerManualIgnite(): boolean {
    if (this.state.launchPhase !== 'ready_ignite') return false;
    this.state.perfectLaunchBonus = true;
    this.beginLaunchSequence();
    this.emitVisual({ type: 'toast', text: 'PERFECT IGNITION! +25% LAUNCH BONUS!' });
    return true;
  }

  private beginLaunchSequence(): void {
    this.state.launchPhase = 'doors_opening';
    const speedUp = 1 - this.getTechLevel('quick_drop') * 0.15;
    this.state.launchPhaseTimer = 0.85 * speedUp;
    this.hotspot.active = false;

    const beatRush = this.state.rushTimer > 0;
    this.state.pendingPayout = this.getCurrentMechaPayout();

    let bpBase = this.state.isPrototypeOrder ? 2 + Math.floor(this.state.currentClassId * 0.8) : 0;
    if (beatRush) {
      this.state.rushStreak = Math.min(5, this.state.rushStreak + 1);
      bpBase += 1 + Math.floor(this.state.rushStreak / 2);
      this.state.rushTimer = 0;
    }
    const bpMult = 1 + this.getTechLevel('bp_refinery') * 0.25;
    this.state.pendingBlueprints = Math.round(bpBase * bpMult);

    audioEngine.playBlastDoorsOpen();
    this.emitVisual({
      type: 'launch_start',
      isGold: this.state.isPrototypeOrder || beatRush,
    });
    this.notifyUI();
  }

  private updateLaunchSequence(dt: number): void {
    const speedUp = 1 - this.getTechLevel('quick_drop') * 0.15;
    this.state.launchPhaseTimer -= dt;
    if (this.state.launchPhaseTimer > 0) return;

    if (this.state.launchPhase === 'ready_ignite') {
      // Idle auto-launch fallback so AFK players never stall!
      this.state.perfectLaunchBonus = false;
      this.beginLaunchSequence();
    } else if (this.state.launchPhase === 'doors_opening') {
      this.state.launchPhase = 'igniting';
      this.state.launchPhaseTimer = 0.72 * speedUp;
      audioEngine.playThrusterLaunch();
      this.onHaptic?.('medium');
      this.emitVisual({ type: 'launch_liftoff' });
      this.notifyUI();
    } else if (this.state.launchPhase === 'igniting') {
      this.state.launchPhase = 'liftoff';
      this.state.launchPhaseTimer = 1.1 * speedUp;
      this.onHaptic?.('heavy');
      this.completeLaunchPayout();
      this.notifyUI();
    } else if (this.state.launchPhase === 'liftoff') {
      this.state.launchPhase = 'dropping_next';
      this.state.launchPhaseTimer = 0.62 * speedUp;
      this.prepareNextMechaOrder();
      this.notifyUI();
    } else if (this.state.launchPhase === 'dropping_next') {
      this.state.launchPhase = 'assembling';
      this.state.launchPhaseTimer = 0;
      this.prevStageIndex = 0;
      audioEngine.playHydraulicClank();
      this.notifyUI();
    }
  }

  private completeLaunchPayout(): void {
    const payout = this.state.pendingPayout;
    const bp = this.state.pendingBlueprints;
    const launchCountInc = this.state.doubleLaunchArmed ? 2 : 1;

    this.state.alloy += payout;
    this.state.lifetimeAlloyInRun += payout;
    this.state.lifetimeAlloyTotal += payout;
    if (bp > 0) {
      this.state.blueprints += bp;
      this.state.totalBlueprintsEarned += bp;
    }

    this.state.pendingPayout = 0;
    this.state.pendingBlueprints = 0;
    this.state.doubleLaunchArmed = false;

    const prevUnlocked = this.getHighestUnlockedClassId();
    this.state.totalLaunches += launchCountInc;
    this.state.runLaunches += launchCountInc;
    this.state.launchesSinceAd += 1;
    this.state.classLaunches[this.state.currentClassId] =
      (this.state.classLaunches[this.state.currentClassId] ?? 0) + launchCountInc;

    const newUnlocked = this.getHighestUnlockedClassId();
    if (newUnlocked > prevUnlocked) {
      this.state.selectedClassId = newUnlocked;
      // Auto-deploy newly unlocked Mecha into Active Battle Squad if space (<3)!
      if (this.state.activeSquad.length < 3 && !this.state.activeSquad.includes(newUnlocked)) {
        this.state.activeSquad.push(newUnlocked);
      }
      const mc = MECHA_CLASSES[newUnlocked];
      this.emitVisual({
        type: 'toast',
        text: `NEW MECHA UNLOCKED: ${mc.name.toUpperCase()}! DEPLOYED TO SQUAD!`,
        color: mc.accentColor,
      });
    }

    audioEngine.playPayoutClink();
    this.emitVisual({
      type: 'launch_payout',
      amount: payout,
      text: bp > 0 ? `+${formatNumber(payout)} Alloy & +${bp} BP!` : `+${formatNumber(payout)} Alloy!`,
      isGold: this.state.isPrototypeOrder,
    });

    // Trigger natural-break interstitial only every 4 launches & never during an active combo
    if (
      !this.state.removeAdsOwned &&
      this.state.launchesSinceAd >= 4 &&
      this.state.comboHeat < 25 &&
      this.state.totalLaunches >= 4
    ) {
      this.state.launchesSinceAd = 0;
      this.onInterstitialBreak?.();
    }

    saveGameState(this.state);
  }

  private prepareNextMechaOrder(): void {
    this.state.currentWork = 0;
    this.state.perfectLaunchBonus = false;
    this.state.masterworkCurrent = false;
    this.precisionLock.active = false;
    this.state.currentClassId = Math.min(this.getHighestUnlockedClassId(), this.state.selectedClassId);
    const protoEvery = Math.max(3, 5 - this.getTechLevel('proto_priority'));
    this.state.isPrototypeOrder = (this.state.totalLaunches + 1) % protoEvery === 0;
    // Automatically start a thrilling Rush Challenge on every Gold Prototype Order (after launch #2)
    if (this.state.isPrototypeOrder && this.state.totalLaunches >= 2) {
      this.state.rushMaxTime = 42;
      this.state.rushTimer = 42;
    } else {
      this.state.rushTimer = 0;
    }
  }

  /** Player can voluntarily accept a high-stakes Timed Rush Challenge on any early frame (<30%)! */
  public startManualRushChallenge(): boolean {
    if (this.state.launchPhase !== 'assembling') return false;
    if (this.state.rushTimer > 0) return false;
    if (this.getProgressRatio() > 0.35) {
      this.emitVisual({ type: 'toast', text: 'Rush Challenge can only be started before 35%!' });
      return false;
    }
    this.state.rushMaxTime = 38;
    this.state.rushTimer = 38;
    audioEngine.playBlastDoorsOpen();
    this.onHaptic?.('medium');
    this.emitVisual({
      type: 'toast',
      text: `RUSH ACCEPTED! FINISH IN 38s FOR ${this.getRushPayoutMultiplier().toFixed(1)}x PAYOUT!`,
    });
    this.notifyUI();
    return true;
  }

  /** Skill Coolant Vent: tap when heat >= 70% to avoid Overheat, lock into Sweet Spot, and deal +6% burst! */
  public triggerCoolantVent(): boolean {
    if (this.state.launchPhase !== 'assembling') return false;
    if (this.state.overheatTimer > 0 || this.state.comboHeat < 68) return false;

    this.state.comboHeat = 72; // Locks directly into peak Golden Sweet Spot!
    this.state.comboDecayDelay = 2.4;
    const burst = this.getCurrentWorkRequired() * 0.06;
    this.addWork(burst);
    audioEngine.playHotspotBurst();
    this.onHaptic?.('medium');
    this.emitVisual({
      type: 'hotspot_hit',
      text: 'COOLANT VENT! +6% BURST!',
      color: '#22D3EE',
    });
    this.notifyUI();
    return true;
  }

  public selectMechaClass(classId: number): void {
    if (classId < 0 || classId >= MECHA_CLASSES.length) return;
    if (classId > this.getHighestUnlockedClassId()) return;
    this.state.selectedClassId = classId;
    // If current bay is below 12% and assembling, switch immediately for responsive feel
    if (this.state.launchPhase === 'assembling' && this.getProgressRatio() < 0.12) {
      this.state.currentClassId = classId;
      this.state.currentWork = 0;
      this.prevStageIndex = 0;
    }
    audioEngine.playUiClick();
    this.emitVisual({
      type: 'toast',
      text: `Next bay order: ${MECHA_CLASSES[classId].name}`,
    });
    this.notifyUI();
  }

  /** Player manual tap on hangar bay (with Thermal Sweet-Spot & Overheat Risk-Reward!) */
  public handleTapWeld(canvasX: number, canvasY: number): void {
    audioEngine.unlock();
    if (this.state.launchPhase === 'ready_ignite') {
      this.triggerManualIgnite();
      return;
    }
    if (this.state.launchPhase !== 'assembling') return;
    if (this.state.overheatTimer > 0) {
      this.emitVisual({
        type: 'tap',
        x: canvasX,
        y: canvasY,
        text: 'OVERHEATED!',
        color: '#EF4444',
      });
      return;
    }

    this.state.totalTaps += 1;
    this.state.comboHeat = Math.min(100, this.state.comboHeat + 8.5);
    this.state.comboDecayDelay = 1.75 + this.getTechLevel('thermal_venting') * 0.6;

    // Pushing past 100% triggers a brief 2.4s steam vent overheat (skill check: tap VENT before 100%!)
    if (this.state.comboHeat >= 100) {
      this.state.overheatTimer = 2.4;
      audioEngine.playHydraulicClank();
      this.onHaptic?.('heavy');
      this.emitVisual({
        type: 'toast',
        text: 'TORCH OVERHEAT! Tap VENT before 100% next time!',
      });
      this.notifyUI();
      return;
    }

    const combo = this.getComboMultiplier();
    const inSweet = this.isInSweetSpot();
    if (combo > this.state.maxComboReached) {
      this.state.maxComboReached = combo;
    }

    const workGain = this.getTapWorkPower() * (inSweet ? 1.25 : 1);
    const req = this.getCurrentWorkRequired();
    const pctGain = (workGain / req) * 100;
    const pctStr = pctGain >= 1 ? `+${Math.round(pctGain)}%` : `+${pctGain.toFixed(1)}%`;
    this.addWork(workGain);

    // Immediate alloy scrap bonus on tap (2x inside Sweet Spot!)
    const scrapAlloy = Math.max(1, Math.round(this.getCurrentMechaPayout() * (inSweet ? 0.008 : 0.004)));
    this.state.alloy += scrapAlloy;
    this.state.lifetimeAlloyInRun += scrapAlloy;
    this.state.lifetimeAlloyTotal += scrapAlloy;

    audioEngine.playWeldTap(combo);
    this.onHaptic?.('light');
    this.emitVisual({
      type: 'tap',
      x: canvasX,
      y: canvasY,
      amount: scrapAlloy,
      text: inSweet
        ? `CRIT ${pctStr} (${combo}x)`
        : combo >= 2
        ? `${pctStr} (${combo}x)`
        : pctStr,
      color: inSweet ? '#FACC15' : combo >= 2 ? '#38BDF8' : '#FFFFFF',
    });
    this.notifyUI();
  }

  private performAutoWeld(): void {
    if (this.state.launchPhase !== 'assembling') return;
    this.state.comboHeat = Math.min(85, this.state.comboHeat + 4);
    this.state.comboDecayDelay = Math.max(this.state.comboDecayDelay, 0.8);
    this.addWork(this.getTapWorkPower() * 0.65);
  }

  private updateHotspot(dt: number): void {
    if (this.hotspot.active) {
      this.hotspot.timeLeft -= dt;
      if (this.getTechLevel('auto_hotspot') > 0) {
        this.hotspotAutoTimer += dt;
        if (this.hotspotAutoTimer >= 2.0) {
          this.claimHotspot();
          return;
        }
      }
      if (this.hotspot.timeLeft <= 0) {
        this.hotspot.active = false;
        this.hotspotCooldown = 14 + Math.random() * 8;
      }
    } else {
      this.hotspotCooldown -= dt;
      if (this.hotspotCooldown <= 0 && this.getProgressRatio() < 0.92) {
        this.hotspot = {
          active: true,
          xNorm: (Math.random() - 0.5) * 0.34,
          yNorm: 0.24 + Math.random() * 0.48,
          timeLeft: 6.5,
          maxTime: 6.5,
        };
        this.hotspotAutoTimer = 0;
      }
    }
  }

  public claimHotspot(screenX?: number, screenY?: number): boolean {
    if (!this.hotspot.active || this.state.launchPhase !== 'assembling') return false;
    this.hotspot.active = false;
    this.hotspotCooldown = 15 + Math.random() * 8;
    this.state.totalHotspots += 1;

    const pct = 0.1 + this.getTechLevel('plasma_arcs') * 0.02;
    const burstWork = this.getCurrentWorkRequired() * pct;
    const bonusAlloy = Math.max(5, Math.round(this.getCurrentMechaPayout() * 0.06));
    this.state.alloy += bonusAlloy;
    this.state.lifetimeAlloyInRun += bonusAlloy;
    this.state.lifetimeAlloyTotal += bonusAlloy;

    this.addWork(burstWork);
    audioEngine.playHotspotBurst();
    this.onHaptic?.('medium');
    this.emitVisual({
      type: 'hotspot_hit',
      x: screenX,
      y: screenY,
      amount: bonusAlloy,
      text: `HOTSPOT +${Math.round(pct * 100)}%!`,
      color: '#F59E0B',
    });
    this.notifyUI();
    return true;
  }

  private updateAirdrop(dt: number): void {
    if (this.airdrop.active) {
      this.airdrop.xNorm += this.airdrop.dir * 0.145 * dt;
      if ((this.airdrop.dir === 1 && this.airdrop.xNorm > 1.18) || (this.airdrop.dir === -1 && this.airdrop.xNorm < -0.18)) {
        this.airdrop.active = false;
        this.airdropCooldown = 55 + Math.random() * 22;
      }
    } else {
      this.airdropCooldown -= dt;
      if (this.airdropCooldown <= 0) {
        const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        const cycle: Array<'frenzy' | 'alloy_surge' | 'progress_boost'> = [
          'frenzy',
          'alloy_surge',
          'progress_boost',
        ];
        const rewardType = cycle[this.airdropCycleIndex % cycle.length];
        this.airdropCycleIndex += 1;
        this.airdrop = {
          active: true,
          xNorm: dir === 1 ? -0.14 : 1.14,
          yNorm: 0.18 + Math.random() * 0.07,
          dir,
          rewardType,
        };
      }
    }
  }

  public tapAirdropDrone(): PendingAirdropPopup | null {
    if (!this.airdrop.active) return null;
    this.airdrop.active = false;
    this.airdropCooldown = 58 + Math.random() * 20;
    this.state.totalAirdrops += 1;
    audioEngine.playHotspotBurst();
    this.onHaptic?.('medium');

    const alloyAmount = Math.max(40, Math.round(this.getCurrentMechaPayout() * 0.35));
    const type = this.airdrop.rewardType;
    let popup: PendingAirdropPopup;
    if (type === 'frenzy') {
      popup = {
        rewardType: type,
        title: 'Hyper-Weld Frenzy Crate',
        description: 'High-voltage capacitors supercharge every welding arm and cargo drone in the bay.',
        baseValueLabel: '30s of 3x Assembly Speed',
        alloyAmount,
      };
    } else if (type === 'alloy_surge') {
      popup = {
        rewardType: type,
        title: 'Alloy Surge Delivery',
        description: 'Priority cargo shipment of refined titanium alloy credits delivered straight to your vault.',
        baseValueLabel: `+${formatNumber(alloyAmount)} Alloy Credits`,
        alloyAmount,
      };
    } else {
      popup = {
        rewardType: type,
        title: 'Turbo Assembly Kit',
        description: 'Pre-welded aerospace modular sub-assemblies accelerate the active mecha bay immediately.',
        baseValueLabel: '+25% Instant Mecha Assembly',
        alloyAmount,
      };
    }
    this.pendingAirdropPopup = popup;
    this.notifyUI();
    return popup;
  }

  public claimAirdropReward(doubled: boolean): void {
    const popup = this.pendingAirdropPopup;
    if (!popup) return;
    this.pendingAirdropPopup = null;
    const mult = doubled ? 2 : 1;

    if (popup.rewardType === 'frenzy') {
      this.state.frenzyTimer += 30 * mult;
      this.emitVisual({ type: 'airdrop_claimed', text: `${30 * mult}s 3x FRENZY!` });
    } else if (popup.rewardType === 'alloy_surge') {
      const gain = popup.alloyAmount * mult;
      this.state.alloy += gain;
      this.state.lifetimeAlloyInRun += gain;
      this.state.lifetimeAlloyTotal += gain;
      this.emitVisual({ type: 'airdrop_claimed', amount: gain, text: `+${formatNumber(gain)} ALLOY!` });
    } else {
      const boost = this.getCurrentWorkRequired() * (0.25 * mult);
      this.addWork(boost);
      this.emitVisual({ type: 'airdrop_claimed', text: `+${25 * mult}% ASSEMBLY!` });
    }
    audioEngine.playPayoutClink();
    saveGameState(this.state);
    this.notifyUI();
  }

  /** Upgrades */
  public buyUpgrade(id: UpgradeId, count = 1): boolean {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def) return false;

    let bought = 0;
    for (let i = 0; i < count; i++) {
      const cost = getUpgradeCost(def, this.state.upgrades[id]);
      if (this.state.alloy < cost) break;
      this.state.alloy -= cost;
      this.state.upgrades[id] += 1;
      this.state.totalUpgradesBought += 1;
      bought++;
    }
    if (bought === 0) return false;

    audioEngine.playHydraulicClank();
    this.onHaptic?.('light');
    this.emitVisual({ type: 'upgrade_bought', text: `${def.name} Lv.${this.state.upgrades[id]}` });
    saveGameState(this.state);
    this.notifyUI();
    return true;
  }

  private runAutoBuyers(): void {
    const basic = this.getTechLevel('auto_buy_basic') > 0;
    const adv = this.getTechLevel('auto_buy_adv') > 0;
    if (!basic && !adv) return;

    const candidates: UpgradeId[] = [];
    if (basic) candidates.push('welder', 'drone');
    if (adv) candidates.push('conveyor', 'reactor', 'foundry');

    // Buy cheapest affordable upgrade once per cycle
    let cheapest: { id: UpgradeId; cost: number } | null = null;
    for (const id of candidates) {
      const def = UPGRADES.find((u) => u.id === id)!;
      const cost = getUpgradeCost(def, this.state.upgrades[id]);
      if (this.state.alloy >= cost && (!cheapest || cost < cheapest.cost)) {
        cheapest = { id, cost };
      }
    }
    if (cheapest) {
      this.state.alloy -= cheapest.cost;
      this.state.upgrades[cheapest.id] += 1;
      this.state.totalUpgradesBought += 1;
      this.notifyUI();
    }
  }

  /** Specialist Engineer Bot Active Skill */
  public activateBotSkill(id: BotId): boolean {
    if (!this.isBotUnlocked(id)) return false;
    if (this.state.botCooldowns[id] > 0) return false;
    const def = ENGINEER_BOTS.find((b) => b.id === id);
    if (!def) return false;

    this.state.botCooldowns[id] = def.cooldownSec;
    this.state.botActiveTimers[id] = def.durationSec;

    if (id === 'sparky') {
      this.emitVisual({ type: 'bot_skill', text: 'SPARKY: 4x TURBO CRANE!', color: def.accentColor });
    } else if (id === 'magneto') {
      const gain = Math.max(50, Math.round(this.getCurrentMechaPayout() * 0.45));
      this.state.alloy += gain;
      this.state.lifetimeAlloyInRun += gain;
      this.state.lifetimeAlloyTotal += gain;
      this.emitVisual({
        type: 'bot_skill',
        amount: gain,
        text: `MAGNETO: +${formatNumber(gain)} ALLOY!`,
        color: def.accentColor,
      });
    } else if (id === 'vulcan') {
      this.state.doubleLaunchArmed = true;
      this.emitVisual({ type: 'bot_skill', text: 'VULCAN: 2x LAUNCH ARMED!', color: def.accentColor });
    }

    audioEngine.playHotspotBurst();
    this.onHaptic?.('medium');
    saveGameState(this.state);
    this.notifyUI();
    return true;
  }

  /** Prestige & Branching Tech Tree */
  public buyTechNode(id: string): boolean {
    const def = TECH_NODES.find((t) => t.id === id);
    if (!def) return false;
    const lv = this.getTechLevel(id);
    if (lv >= def.maxLevel) return false;
    const cost = getTechNodeCost(def, lv);
    if (this.state.blueprints < cost) return false;

    this.state.blueprints -= cost;
    this.state.tech[id] = lv + 1;
    audioEngine.playHydraulicClank();
    this.onHaptic?.('medium');
    this.emitVisual({ type: 'toast', text: `Researched ${def.name} Lv.${lv + 1}!`, color: '#2563EB' });
    saveGameState(this.state);
    this.notifyUI();
    return true;
  }

  public performPrestige(): boolean {
    const bpGain = this.getPrestigeBlueprintsReady();
    if (bpGain <= 0) return false;

    this.state.blueprints += bpGain;
    this.state.totalBlueprintsEarned += bpGain;
    this.state.totalPrestiges += 1;

    const starterAlloy = this.getTechLevel('salvage_dividend') * 400;
    this.state.alloy = starterAlloy;
    this.state.lifetimeAlloyInRun = starterAlloy;
    this.state.runLaunches = 0;
    this.state.currentWork = 0;
    this.state.launchPhase = 'assembling';
    this.state.launchPhaseTimer = 0;
    this.state.currentClassId = 0;
    this.state.selectedClassId = 0;
    this.state.isPrototypeOrder = false;
    this.state.upgrades = { welder: 1, drone: 0, conveyor: 0, reactor: 0, foundry: 0 };
    this.prevStageIndex = 0;

    audioEngine.playThrusterLaunch();
    this.onHaptic?.('heavy');
    this.emitVisual({
      type: 'toast',
      text: `ORBITAL PRESTIGE! +${bpGain} BLUEPRINTS`,
      color: '#2563EB',
    });
    saveGameState(this.state);
    this.notifyUI();
    return true;
  }

  /** Contracts Queue */
  public getContractProgress(def: ContractDef): number {
    switch (def.type) {
      case 'launches':
        return this.state.totalLaunches;
      case 'taps':
        return this.state.totalTaps;
      case 'hotspots':
        return this.state.totalHotspots;
      case 'upgrades':
        return this.state.totalUpgradesBought;
      case 'airdrops':
        return this.state.totalAirdrops;
      case 'class_launch':
        return this.state.classLaunches[def.targetClassId ?? 0] ?? 0;
      case 'alloy_earned':
        return this.state.lifetimeAlloyTotal;
      case 'battle_wave':
        return Math.max(0, this.state.highestWave - 1);
      case 'bosses':
        return this.state.bossesDefeated;
    }
  }

  /** Optional Masterwork Precision Lock-In tap during Hangar assembly! */
  public triggerPrecisionLock(): boolean {
    if (!this.precisionLock.active) return false;
    const hit =
      this.precisionLock.cursor >= this.precisionLock.sweetMin &&
      this.precisionLock.cursor <= this.precisionLock.sweetMax;
    this.precisionLock.active = false;

    if (hit) {
      this.state.masterworkCurrent = true;
      this.state.masterworkStacks += 1;
      const burst = this.getCurrentWorkRequired() * 0.14;
      this.addWork(burst);
      audioEngine.playHotspotBurst();
      this.onHaptic?.('heavy');
      this.emitVisual({
        type: 'hotspot_hit',
        text: 'MASTERWORK LOCK! +40% BATTLE ATK!',
        color: '#FACC15',
      });
    } else {
      audioEngine.playHydraulicClank();
      this.emitVisual({
        type: 'tap',
        text: 'LOCK MISSED',
        color: '#94A3B8',
      });
    }
    this.notifyUI();
    return hit;
  }

  /** Battle loot rewards directly feed the Hangar economy! */
  public grantBattleLoot(alloy: number, blueprints: number): void {
    this.state.alloy += alloy;
    this.state.lifetimeAlloyInRun += alloy;
    this.state.lifetimeAlloyTotal += alloy;
    if (blueprints > 0) {
      this.state.blueprints += blueprints;
      this.state.totalBlueprintsEarned += blueprints;
    }
    this.notifyUI();
  }

  public onBattleWaveCleared(wave: number, wasBoss: boolean): void {
    if (wasBoss) {
      this.emitVisual({
        type: 'toast',
        text: `BOSS DEFEATED! WAVE ${wave} CLEARED!`,
        color: '#FACC15',
      });
      saveGameState(this.state);
    }
    this.notifyUI();
  }

  /** Modular Weapon Craft, Upgrade & Equip (100% deterministic, zero gacha) */
  public buyOrUpgradeWeapon(id: WeaponId): boolean {
    const def = WEAPONS.find((w) => w.id === id);
    if (!def) return false;
    if (this.state.highestWave < def.unlockWave) return false;
    const lv = this.state.weaponLevels[id] ?? 0;
    const cost = getWeaponUpgradeCost(def, lv);
    if (this.state.alloy < cost) return false;

    this.state.alloy -= cost;
    this.state.weaponLevels[id] = lv + 1;
    // Auto-equip newly crafted weapon!
    if (lv === 0) {
      if (def.slot === 'primary') this.state.equippedPrimary = id;
      else this.state.equippedSupport = id;
    }
    audioEngine.playCraneLock();
    this.onHaptic?.('medium');
    this.emitVisual({
      type: 'toast',
      text: lv === 0 ? `CRAFTED & EQUIPPED: ${def.name.toUpperCase()}!` : `${def.name} Lv.${lv + 1}!`,
      color: '#38BDF8',
    });
    saveGameState(this.state);
    this.notifyUI();
    return true;
  }

  public equipWeapon(id: WeaponId): boolean {
    const def = WEAPONS.find((w) => w.id === id);
    if (!def || (this.state.weaponLevels[id] ?? 0) <= 0) return false;
    if (def.slot === 'primary') this.state.equippedPrimary = id;
    else this.state.equippedSupport = id;
    audioEngine.playUiClick();
    saveGameState(this.state);
    this.notifyUI();
    return true;
  }

  /** Deploy / Remove unlocked Mecha class in 3-slot Active Battle Squad */
  public toggleSquadMember(classId: number): boolean {
    const highest = this.getHighestUnlockedClassId();
    if (classId < 0 || classId > highest) return false;
    const exists = this.state.activeSquad.includes(classId);
    if (exists) {
      if (this.state.activeSquad.length <= 1) return false; // Always keep at least 1 Mecha deployed!
      this.state.activeSquad = this.state.activeSquad.filter((id) => id !== classId);
    } else {
      if (this.state.activeSquad.length >= 3) {
        // Replace oldest non-primary slot cleanly
        this.state.activeSquad = [...this.state.activeSquad.slice(1), classId];
      } else {
        this.state.activeSquad = [...this.state.activeSquad, classId];
      }
    }
    audioEngine.playCraneLock();
    saveGameState(this.state);
    this.notifyUI();
    return true;
  }

  public refillActiveContracts(): void {
    this.state.activeContractIds = this.state.activeContractIds.filter(
      (id) => !this.state.completedContracts.includes(id)
    );
    for (const c of CONTRACTS) {
      if (this.state.activeContractIds.length >= 3) break;
      if (!this.state.completedContracts.includes(c.id) && !this.state.activeContractIds.includes(c.id)) {
        this.state.activeContractIds.push(c.id);
      }
    }
  }

  public claimContract(id: string): boolean {
    const def = CONTRACTS.find((c) => c.id === id);
    if (!def || this.state.completedContracts.includes(id)) return false;
    if (this.getContractProgress(def) < def.target) return false;

    this.state.completedContracts.push(id);
    this.state.alloy += def.rewardAlloy;
    this.state.lifetimeAlloyInRun += def.rewardAlloy;
    this.state.lifetimeAlloyTotal += def.rewardAlloy;
    if (def.rewardBlueprints > 0) {
      this.state.blueprints += def.rewardBlueprints;
      this.state.totalBlueprintsEarned += def.rewardBlueprints;
    }
    this.refillActiveContracts();
    audioEngine.playPayoutClink();
    this.onHaptic?.('medium');
    this.emitVisual({
      type: 'toast',
      text: `Contract Complete! +${formatNumber(def.rewardAlloy)} Alloy${def.rewardBlueprints ? ` & +${def.rewardBlueprints} BP` : ''}`,
      color: '#10B981',
    });
    saveGameState(this.state);
    this.notifyUI();
    return true;
  }

  /** Achievements */
  public getAchievementProgress(metric: (typeof ACHIEVEMENTS)[number]['metric']): number {
    switch (metric) {
      case 'totalLaunches': return this.state.totalLaunches;
      case 'totalTaps': return this.state.totalTaps;
      case 'totalHotspots': return this.state.totalHotspots;
      case 'totalPrestiges': return this.state.totalPrestiges;
      case 'highestClass': return this.getHighestUnlockedClassId();
      case 'totalUpgrades': return this.state.totalUpgradesBought;
      case 'totalAirdrops': return this.state.totalAirdrops;
      case 'maxCombo': return this.state.maxComboReached;
    }
  }

  public claimAchievement(id: string): boolean {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def || this.state.claimedAchievements.includes(id)) return false;
    if (this.getAchievementProgress(def.metric) < def.target) return false;

    this.state.claimedAchievements.push(id);
    this.state.blueprints += def.rewardBlueprints;
    this.state.totalBlueprintsEarned += def.rewardBlueprints;
    audioEngine.playPayoutClink();
    this.emitVisual({ type: 'toast', text: `Achievement Claimed: +${def.rewardBlueprints} BP!`, color: '#F59E0B' });
    saveGameState(this.state);
    this.notifyUI();
    return true;
  }

  public getClaimableBadgeCount(): number {
    let count = 0;
    for (const id of this.state.activeContractIds) {
      const c = CONTRACTS.find((x) => x.id === id);
      if (c && this.getContractProgress(c) >= c.target) count++;
    }
    return count;
  }

  public getClaimableAchievementCount(): number {
    return ACHIEVEMENTS.filter(
      (a) => !this.state.claimedAchievements.includes(a.id) && this.getAchievementProgress(a.metric) >= a.target
    ).length;
  }

  /** 7-Day Daily Rewards */
  public canClaimDailyReward(): boolean {
    return this.state.lastDailyClaimDate !== getLocalDateKey();
  }

  public claimDailyReward(): boolean {
    if (!this.canClaimDailyReward()) return false;
    const dayIndex = this.state.dailyStreak % DAILY_REWARDS.length;
    const reward = DAILY_REWARDS[dayIndex];

    this.state.lastDailyClaimDate = getLocalDateKey();
    this.state.dailyStreak = (this.state.dailyStreak + 1) % DAILY_REWARDS.length;

    const unitAlloy = Math.max(150, this.getCurrentMechaPayout());
    if (reward.type === 'alloy_mult') {
      const gain = unitAlloy * reward.amount;
      this.state.alloy += gain;
      this.state.lifetimeAlloyInRun += gain;
      this.state.lifetimeAlloyTotal += gain;
    } else if (reward.type === 'blueprints') {
      this.state.blueprints += reward.amount;
      this.state.totalBlueprintsEarned += reward.amount;
    } else if (reward.type === 'frenzy') {
      this.state.frenzyTimer += reward.amount;
    } else {
      const gain = unitAlloy * 5;
      this.state.alloy += gain;
      this.state.lifetimeAlloyInRun += gain;
      this.state.lifetimeAlloyTotal += gain;
      this.state.blueprints += reward.amount;
      this.state.totalBlueprintsEarned += reward.amount;
    }

    audioEngine.playPayoutClink();
    this.emitVisual({ type: 'toast', text: `Daily Reward Claimed: ${reward.label}!`, color: '#10B981' });
    saveGameState(this.state);
    this.notifyUI();
    return true;
  }

  /** Rewarded Ad Grants */
  public grantAdWeldBoost(): void {
    this.state.adBoostTimer = Math.max(this.state.adBoostTimer, 0) + 600; // 10 minutes of 2x
    audioEngine.playHotspotBurst();
    this.emitVisual({ type: 'toast', text: '2x WELDING BOOST ACTIVE (10m)!', color: '#0EA5E9' });
    saveGameState(this.state);
    this.notifyUI();
  }

  public grantAdInstantLaunch(): void {
    if (this.state.launchPhase !== 'assembling') return;
    this.state.currentWork = this.getCurrentWorkRequired();
    this.beginLaunchSequence();
    this.emitVisual({ type: 'toast', text: 'INSTANT LAUNCH TRIGGERED!', color: '#F97316' });
  }

  /** Offline Progression (8h -> 12h cap) */
  private computeOfflineEarnings(): void {
    const now = Date.now();
    const elapsedSec = Math.floor((now - this.state.lastSavedAt) / 1000);
    if (elapsedSec < 60) return;

    const capHours = 8 + this.getTechLevel('offline_shift');
    const cappedSec = Math.min(elapsedSec, capHours * 3600);
    const passiveWps = this.getPassiveWorkPerSec();
    const req = this.getCurrentWorkRequired();
    // 70% offline efficiency for balanced active vs idle pacing
    const totalOfflineWork = passiveWps * cappedSec * 0.7;
    const mechsLaunched = Math.floor(totalOfflineWork / (req + passiveWps * 3.2));
    const partialWork = totalOfflineWork % req;

    const unitPayout = this.getCurrentMechaDef().basePayout * this.getGlobalPayoutMultiplier();
    const alloyEarned = Math.max(
      Math.round((partialWork / req) * unitPayout * 0.6),
      Math.round(mechsLaunched * unitPayout + (partialWork / req) * unitPayout * 0.5)
    );

    if (alloyEarned <= 0) return;
    this.offlineReport = {
      elapsedSec,
      cappedSec,
      alloyEarned,
      mechsLaunched,
    };
  }

  public claimOfflineEarnings(doubled: boolean): void {
    if (!this.offlineReport) return;
    const mult = doubled ? 2 : 1;
    const gain = this.offlineReport.alloyEarned * mult;
    this.state.alloy += gain;
    this.state.lifetimeAlloyInRun += gain;
    this.state.lifetimeAlloyTotal += gain;
    if (this.offlineReport.mechsLaunched > 0) {
      this.state.totalLaunches += this.offlineReport.mechsLaunched;
      this.state.runLaunches += this.offlineReport.mechsLaunched;
      this.state.classLaunches[this.state.currentClassId] =
        (this.state.classLaunches[this.state.currentClassId] ?? 0) + this.offlineReport.mechsLaunched;
    }
    this.offlineReport = null;
    audioEngine.playPayoutClink();
    this.emitVisual({ type: 'toast', text: `Collected +${formatNumber(gain)} Offline Alloy!`, color: '#10B981' });
    saveGameState(this.state);
    this.notifyUI();
  }

  public resetFullProgress(): void {
    const keepRemoveAds = this.state.removeAdsOwned;
    const keepSettings = { ...this.state.settings };
    this.state = createInitialGameState();
    this.state.removeAdsOwned = keepRemoveAds;
    this.state.settings = keepSettings;
    this.state.onboardingDone = true;
    this.prevStageIndex = 0;
    saveGameState(this.state);
    this.notifyUI();
  }

  public saveNow(): void {
    saveGameState(this.state);
  }
}

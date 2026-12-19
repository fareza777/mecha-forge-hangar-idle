import {
  ACHIEVEMENTS,
  CODEX_MILESTONES,
  CONTRACTS,
  DAILY_REWARDS,
  ENGINEER_BOTS,
  MECHA_CLASSES,
  STAGE_NAMES,
  TECH_NODES,
  UPGRADES,
  WEAPONS,
  getNextMilestone,
  getTechNodeCost,
  getUpgradeCost,
  getUpgradeMilestoneMultiplier,
  getWeaponUpgradeCost,
} from '../data/gameData';
import { audioEngine } from '../engine/audio';
import type { BattleEngine } from '../engine/battleEngine';
import type { HangarDioramaRenderer } from '../engine/dioramaRenderer';
import { formatDuration, formatNumber, formatRate } from '../engine/format';
import type { MechaForgeEngine } from '../engine/gameEngine';
import { f7Bridge } from '../native/f7Bridge';
import type { ArmorySubTab, BattleSkillId, DockTab, TechBranch, UpgradeId, ViewMode, WeaponId } from '../types';

export class AppController {
  private engine: MechaForgeEngine;
  private battle: BattleEngine;
  private renderer: HangarDioramaRenderer;
  public viewMode: ViewMode = 'hangar';
  private activeTab: DockTab = 'upgrades';
  private activeArmorySub: ArmorySubTab = 'weapons';
  private activeTechBranch: TechBranch = 'speed';
  private buyAmount: 1 | 10 = 1;
  private onboardingStep = 0;
  private modalOpen = false;
  private dockRenderDirty = true;

  // Cached DOM references
  private elAlloy = document.getElementById('hud-alloy')!;
  private elWps = document.getElementById('hud-wps')!;
  private elBp = document.getElementById('hud-bp')!;
  private elClassName = document.getElementById('bay-class-name')!;
  private elStageLabel = document.getElementById('bay-stage-label')!;
  private elPayoutTag = document.getElementById('bay-payout-tag')!;
  private elProgressFill = document.getElementById('bay-progress-fill')!;
  private elProgressPct = document.getElementById('bay-progress-pct')!;
  private elComboMult = document.getElementById('combo-mult')!;
  private elComboFill = document.getElementById('combo-fill')!;
  private elComboPill = document.getElementById('combo-pill')!;
  private elComboZoneHint = document.getElementById('combo-zone-hint')!;
  private elLiveObjective = document.getElementById('live-objective-bar')!;
  private elBtnVent = document.getElementById('btn-coolant-vent')!;
  private elRushBadge = document.getElementById('rush-badge')!;
  private elRushMultTxt = document.getElementById('rush-mult-txt')!;
  private elRushTimerTxt = document.getElementById('rush-timer-txt')!;
  private elBtnStartRush = document.getElementById('btn-start-rush')!;
  private elBtnIgnite = document.getElementById('btn-ignite-launch')!;
  private elBtnAdBoost = document.getElementById('btn-ad-boost')!;
  private elBtnAdLaunch = document.getElementById('btn-ad-launch')!;
  private elBpPill = document.getElementById('hud-bp-pill')!;
  private elActiveBuffs = document.getElementById('active-buffs')!;
  private elBotSkills = document.getElementById('bot-skills-rail')!;
  private elDockBody = document.getElementById('dock-body')!;
  private elModalBackdrop = document.getElementById('modal-backdrop')!;
  private elModalCard = document.getElementById('modal-card')!;
  private elOnboarding = document.getElementById('onboarding-overlay')!;
  private elToastHost = document.getElementById('toast-host')!;
  private elBadgeDaily = document.getElementById('badge-daily')!;
  private elBadgeAch = document.getElementById('badge-ach')!;
  private elBadgeContracts = document.getElementById('badge-contracts')!;
  private elBadgePrestige = document.getElementById('badge-prestige')!;
  private elModeHangar = document.getElementById('mode-hangar')!;
  private elModeBattle = document.getElementById('mode-battle')!;
  private elModeBattleLbl = document.getElementById('mode-battle-lbl')!;
  private elBadgeBossReady = document.getElementById('badge-boss-ready')!;
  private elBattleSkillsBar = document.getElementById('battle-skills-bar')!;
  private elPrecisionLockBar = document.getElementById('precision-lock-bar')!;
  private elPlCursor = document.getElementById('pl-cursor')!;
  private elCdMissile = document.getElementById('cd-missile')!;
  private elCdBeam = document.getElementById('cd-beam')!;
  private elCdParry = document.getElementById('cd-parry')!;
  private elBtnMissile = document.getElementById('btn-skill-missile') as HTMLButtonElement;
  private elBtnBeam = document.getElementById('btn-skill-beam') as HTMLButtonElement;
  private elBtnParry = document.getElementById('btn-skill-parry') as HTMLButtonElement;

  constructor(engine: MechaForgeEngine, battle: BattleEngine, renderer: HangarDioramaRenderer) {
    this.engine = engine;
    this.battle = battle;
    this.renderer = renderer;
    this.bindStaticButtons();
    this.engine.onStateChange(() => {
      this.dockRenderDirty = true;
      this.updateHud();
    });
    this.engine.onVisualEvent((ev) => {
      if (ev.type === 'toast' && ev.text) {
        this.showToast(ev.text);
      }
    });
    this.updateHud();
    this.renderDock();

    (window as unknown as { __openScreen?: (name: string) => void }).__openScreen = (name: string) => {
      this.closeModal();
      this.elOnboarding.classList.add('hidden');
      if (name === 'battle' || name === 'boss') {
        if (name === 'boss' && !this.battle.isBossWave()) {
          this.battle.startWave(5);
        }
        this.setViewMode('battle');
        this.activeTab = 'armory';
        this.activeArmorySub = 'weapons';
        this.syncTabHighlight();
        this.renderDock();
      } else if (name === 'armory' || name === 'weapons' || name === 'squad' || name === 'codex') {
        this.setViewMode(name === 'squad' ? 'battle' : 'hangar');
        this.activeTab = 'armory';
        this.activeArmorySub = name === 'squad' ? 'squad' : name === 'codex' ? 'codex' : 'weapons';
        this.syncTabHighlight();
        this.renderDock();
      } else if (name === 'upgrades' || name === 'tech' || name === 'contracts') {
        this.setViewMode('hangar');
        this.activeTab = name;
        this.syncTabHighlight();
        this.renderDock();
      } else if (name === 'daily') this.openDailyModal();
      else if (name === 'achievements') this.openAchievementsModal();
      else if (name === 'shop') this.openShopModal();
      else if (name === 'settings') this.openSettingsModal();
      else if (name === 'onboarding') {
        this.onboardingStep = 0;
        this.renderOnboarding();
      }
    };
  }

  private syncTabHighlight(): void {
    document.querySelectorAll<HTMLButtonElement>('.dock-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === this.activeTab);
    });
  }

  public setViewMode(mode: ViewMode): void {
    this.viewMode = mode;
    this.renderer.setViewMode(mode);
    this.elModeHangar.classList.toggle('active', mode === 'hangar');
    this.elModeBattle.classList.toggle('active', mode === 'battle');
    this.updateHud();
  }

  private bindStaticButtons(): void {
    // Mode Switcher (FORGE HANGAR <-> LIVE BATTLE ARENA)
    this.elModeHangar.addEventListener('click', () => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      this.setViewMode('hangar');
    });
    this.elModeBattle.addEventListener('click', () => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      this.setViewMode('battle');
    });

    // Precision Lock-In Bar tap (Masterwork +40% ATK)
    this.elPrecisionLockBar.addEventListener('click', () => {
      audioEngine.unlock();
      this.engine.triggerPrecisionLock();
    });

    // Live Battle 3-Skill Tactical Bar
    this.elBattleSkillsBar.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-bskill]');
      if (!btn || !btn.dataset.bskill) return;
      audioEngine.unlock();
      this.battle.triggerSkill(btn.dataset.bskill as BattleSkillId);
      this.updateHud();
    });

    // Dock tabs
    document.querySelectorAll<HTMLButtonElement>('.dock-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        audioEngine.unlock();
        audioEngine.playUiClick();
        const tab = btn.dataset.tab as DockTab;
        if (!tab) return;
        this.activeTab = tab;
        document.querySelectorAll('.dock-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.renderDock();
      });
    });

    // Header buttons
    document.getElementById('btn-daily')!.addEventListener('click', () => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      this.openDailyModal();
    });
    document.getElementById('btn-achievements')!.addEventListener('click', () => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      this.openAchievementsModal();
    });
    document.getElementById('btn-shop')!.addEventListener('click', () => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      this.openShopModal();
    });
    document.getElementById('btn-settings')!.addEventListener('click', () => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      this.openSettingsModal();
    });

    // Quick Rewarded Ad Boost buttons
    document.getElementById('btn-ad-boost')!.addEventListener('click', async () => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      const res = await f7Bridge.showRewarded('weld_boost_2x');
      if (res.rewarded) {
        this.engine.grantAdWeldBoost();
      } else {
        this.showToast('Rewarded Ad unavailable right now.');
      }
    });

    document.getElementById('btn-ad-launch')!.addEventListener('click', async () => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      if (this.engine.state.launchPhase !== 'assembling') return;
      const res = await f7Bridge.showRewarded('instant_launch');
      if (res.rewarded) {
        this.engine.grantAdInstantLaunch();
      } else {
        this.showToast('Rewarded Ad unavailable right now.');
      }
    });

    // Interactive Skill & Challenge Controls: Coolant Vent, Rush Accept, Manual Ignite!
    this.elBtnVent.addEventListener('click', () => {
      audioEngine.unlock();
      this.engine.triggerCoolantVent();
    });
    this.elBtnStartRush.addEventListener('click', () => {
      audioEngine.unlock();
      this.engine.startManualRushChallenge();
    });
    this.elBtnIgnite.addEventListener('click', () => {
      audioEngine.unlock();
      this.engine.triggerManualIgnite();
    });

    // Backdrop click closes modal
    this.elModalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.elModalBackdrop) this.closeModal();
    });

    // Delegate dock clicks so dock re-renders smoothly without losing listeners
    this.elDockBody.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const btn = target.closest('button');
      if (!btn) return;
      audioEngine.unlock();

      if (btn.dataset.buyAmt) {
        this.buyAmount = btn.dataset.buyAmt === '10' ? 10 : 1;
        audioEngine.playUiClick();
        this.renderDock();
      } else if (btn.dataset.upgrade) {
        this.engine.buyUpgrade(btn.dataset.upgrade as UpgradeId, this.buyAmount);
        this.renderDock();
      } else if (btn.dataset.branch) {
        this.activeTechBranch = btn.dataset.branch as TechBranch;
        audioEngine.playUiClick();
        this.renderDock();
      } else if (btn.dataset.tech) {
        this.engine.buyTechNode(btn.dataset.tech);
        this.renderDock();
      } else if (btn.id === 'btn-prestige-now') {
        this.openPrestigeConfirmModal();
      } else if (btn.id === 'btn-toggle-autobuy') {
        this.engine.state.autoBuyersEnabled = !this.engine.state.autoBuyersEnabled;
        audioEngine.playUiClick();
        this.engine.saveNow();
        this.renderDock();
      } else if (btn.dataset.contract) {
        this.engine.claimContract(btn.dataset.contract);
        this.renderDock();
      } else if (btn.dataset.selectClass) {
        this.engine.selectMechaClass(Number(btn.dataset.selectClass));
        this.renderDock();
      } else if (btn.dataset.inspectClass) {
        this.openMechaShowcaseModal(Number(btn.dataset.inspectClass));
      } else if (btn.dataset.armorySub) {
        this.activeArmorySub = btn.dataset.armorySub as ArmorySubTab;
        audioEngine.playUiClick();
        this.renderDock();
      } else if (btn.dataset.buyWeapon) {
        this.engine.buyOrUpgradeWeapon(btn.dataset.buyWeapon as WeaponId);
        this.battle.recomputeSquadMaxHp(false);
        this.renderDock();
      } else if (btn.dataset.equipWeapon) {
        this.engine.equipWeapon(btn.dataset.equipWeapon as WeaponId);
        this.battle.recomputeSquadMaxHp(false);
        this.renderDock();
      } else if (btn.dataset.toggleSquad) {
        this.engine.toggleSquadMember(Number(btn.dataset.toggleSquad));
        this.battle.recomputeSquadMaxHp(true);
        this.renderDock();
      }
    });

    // Bot skill clicks
    this.elBotSkills.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-bot]');
      if (!btn || !btn.dataset.bot) return;
      audioEngine.unlock();
      this.engine.activateBotSkill(btn.dataset.bot as 'sparky' | 'magneto' | 'vulcan');
    });
  }

  public startPostSplashFlows(): void {
    if (!this.engine.state.onboardingDone) {
      this.onboardingStep = 0;
      this.renderOnboarding();
      return;
    }
    if (this.engine.offlineReport) {
      this.openOfflineModal();
    } else if (this.engine.canClaimDailyReward()) {
      this.openDailyModal();
    }
  }

  /** Called at ~10 Hz from main loop to keep HUD & timers butter-smooth */
  public updateHud(): void {
    const s = this.engine.state;
    const mc = this.engine.getCurrentMechaDef();
    const pct = Math.round(this.engine.getProgressRatio() * 100);
    const stageIdx = this.engine.getCurrentStageIndex();

    const reqNow = this.engine.getCurrentWorkRequired();
    const autoPctPerSec = ((this.engine.getPassiveWorkPerSec() / reqNow) * 100).toFixed(1);
    this.elAlloy.textContent = formatNumber(s.alloy);
    this.elWps.textContent = `+${autoPctPerSec}%/s`;
    this.elBp.textContent = formatNumber(s.blueprints);

    const isBattle = this.viewMode === 'battle';
    const isBoss = this.battle.isBossWave();

    // Update Mode Switcher Bar Wave & Boss Pill
    this.elModeBattleLbl.textContent = isBoss ? `BOSS · W${s.battleWave}` : `BATTLE · W${s.battleWave}`;
    this.elBadgeBossReady.classList.toggle('hidden', !isBoss);

    // Top Center Pill seamlessly adapts between HANGAR & BATTLE!
    if (isBattle) {
      this.elClassName.textContent = isBoss ? `BOSS WAVE ${s.battleWave}` : `WAVE ${s.battleWave} · SQUAD`;
      this.elPayoutTag.textContent = `ATK ${formatNumber(this.battle.getSquadAttackPower())}`;
      const hpPct = Math.round((this.battle.squadHp / Math.max(1, this.battle.squadMaxHp)) * 100);
      this.elProgressFill.style.width = `${hpPct}%`;
      this.elProgressPct.textContent = `HP ${hpPct}%`;
    } else {
      this.elClassName.textContent = s.isPrototypeOrder
        ? `★ ${mc.name}`
        : s.masterworkCurrent
        ? `⚡ ${mc.name}`
        : mc.name;
      this.elPayoutTag.textContent = `+${formatNumber(this.engine.getCurrentMechaPayout())}`;
      this.elProgressFill.style.width = `${pct}%`;
      this.elProgressPct.textContent = `${pct}%`;
    }

    // Live Battle 3-Skill Bar (visible ONLY in Battle mode!)
    this.elBattleSkillsBar.classList.toggle('hidden', !isBattle);
    if (isBattle) {
      const mCd = s.battleSkillCooldowns.missile;
      const bCd = s.battleSkillCooldowns.beam;
      const pCd = s.battleSkillCooldowns.parry;
      this.elCdMissile.textContent = mCd <= 0 ? 'READY' : `${Math.ceil(mCd)}s`;
      this.elCdBeam.textContent = bCd <= 0 ? 'READY' : `${Math.ceil(bCd)}s`;
      this.elCdParry.textContent = pCd <= 0 ? 'READY' : `${Math.ceil(pCd)}s`;
      this.elBtnMissile.disabled = mCd > 0;
      this.elBtnBeam.disabled = bCd > 0;
      this.elBtnParry.disabled = pCd > 0;
      const bossTelegraphing = this.battle.enemies.some((e) => e.isBoss && e.telegraphTimer > 0);
      this.elBtnParry.classList.toggle('urgent-parry', bossTelegraphing && pCd <= 0);
    }

    // Hangar Precision Masterwork Lock-In Bar (visible ONLY briefly on Stage-Up in Hangar!)
    const showPl = !isBattle && this.engine.precisionLock.active;
    this.elPrecisionLockBar.classList.toggle('hidden', !showPl);
    if (showPl) {
      this.elPlCursor.style.left = `${Math.round(this.engine.precisionLock.cursor * 100)}%`;
    }

    // Live Objective Banner
    const obj = this.engine.getCurrentLiveObjective();
    this.elLiveObjective.textContent = obj.text;
    this.elLiveObjective.classList.toggle('urgent', obj.urgent);

    // Thermal Overclock Floating Pill: ONLY visible while actively tapping in HANGAR!
    const inSweet = this.engine.isInSweetSpot();
    const overheated = this.engine.isOverheated();
    const showCombo = !isBattle && (s.comboHeat > 6 || overheated);
    this.elComboPill.classList.toggle('hidden', !showCombo);
    this.elComboMult.textContent = overheated ? 'HOT!' : `${this.engine.getComboMultiplier()}x`;
    this.elComboFill.style.width = `${Math.round(s.comboHeat)}%`;
    this.elComboPill.classList.toggle('sweet-spot', inSweet);
    this.elComboPill.classList.toggle('overheated', overheated);
    this.elComboZoneHint.textContent = overheated
      ? `${s.overheatTimer.toFixed(1)}s`
      : inSweet
      ? 'CRIT!'
      : `${Math.round(s.comboHeat)}%`;

    const showVent = !isBattle && s.launchPhase === 'assembling' && !overheated && s.comboHeat >= 68;
    this.elBtnVent.classList.toggle('hidden', !showVent);

    // Rush Order Challenge Badge vs Accept Button (Hangar only)
    const rushActive = !isBattle && s.rushTimer > 0;
    this.elRushBadge.classList.toggle('hidden', !rushActive);
    if (rushActive) {
      this.elRushMultTxt.textContent = `${this.engine.getRushPayoutMultiplier().toFixed(1)}x`;
      this.elRushTimerTxt.textContent = `${s.rushTimer.toFixed(1)}s`;
    }
    const canAcceptRush =
      !isBattle &&
      s.launchPhase === 'assembling' &&
      !rushActive &&
      this.engine.getProgressRatio() <= 0.35 &&
      s.totalLaunches >= 2;
    this.elBtnStartRush.classList.toggle('hidden', !canAcceptRush);
    if (canAcceptRush) {
      const nextMult = Math.min(5.0, 2.5 + s.rushStreak * 0.5).toFixed(1);
      this.elBtnStartRush.textContent = `RUSH ${nextMult}x`;
    }

    // Progressive HUD Reveal
    const showAdvancedHud = s.totalLaunches >= 1 || s.blueprints > 0;
    this.elBpPill.classList.toggle('hidden', !showAdvancedHud);
    this.elBtnAdBoost.classList.toggle('hidden', s.totalLaunches < 1);
    this.elBtnAdLaunch.classList.toggle('hidden', s.totalLaunches < 1);

    // Auto-advance Live Interactive Onboarding based on real player actions!
    if (!s.onboardingDone && !this.elOnboarding.classList.contains('hidden')) {
      if (this.onboardingStep === 0 && s.totalTaps >= 5) {
        this.onboardingStep = 1;
        this.renderOnboarding();
      } else if (this.onboardingStep === 1 && s.totalLaunches >= 1) {
        this.onboardingStep = 2;
        this.renderOnboarding();
      } else if (this.onboardingStep === 2 && s.totalUpgradesBought >= 1) {
        s.onboardingDone = true;
        this.engine.saveNow();
        this.elOnboarding.classList.add('hidden');
        this.showToast('TUTORIAL COMPLETE! TRY BATTLE ARENA!');
      }
    }

    // Manual IGNITE LAUNCH! (+25% Perfect Bonus) Button (Hangar only)
    this.elBtnIgnite.classList.toggle('hidden', isBattle || s.launchPhase !== 'ready_ignite');

    // Active Timed Buffs
    const buffs: string[] = [];
    if (!isBattle) {
      if (s.frenzyTimer > 0) buffs.push(`<div class="buff-chip frenzy">3x FRENZY ${formatDuration(s.frenzyTimer)}</div>`);
      if (s.adBoostTimer > 0) buffs.push(`<div class="buff-chip">2x BOOST ${formatDuration(s.adBoostTimer)}</div>`);
      if (s.botActiveTimers.sparky > 0) buffs.push(`<div class="buff-chip frenzy">4x CRANE ${formatDuration(s.botActiveTimers.sparky)}</div>`);
      if (s.doubleLaunchArmed) buffs.push(`<div class="buff-chip frenzy">2x LAUNCH ARMED</div>`);
    }
    this.elActiveBuffs.innerHTML = buffs.join('');

    // Compact Horizontal Bot Skill Icon Badges (Hangar only!)
    this.elBotSkills.classList.toggle('hidden', isBattle);
    if (!isBattle) {
      const unlockedBots = ENGINEER_BOTS.filter((b) => this.engine.isBotUnlocked(b.id));
      this.elBotSkills.innerHTML = unlockedBots
        .map((bot) => {
          const cd = s.botCooldowns[bot.id];
          const ready = cd <= 0;
          return `
            <button class="bot-skill-btn ${ready ? 'ready' : 'cooldown'}" data-bot="${bot.id}" title="${bot.name}" ${ready ? '' : 'disabled'}>
              <img src="./assets/sprites/bot_${bot.id}.png" alt="${bot.name}" />
              <span class="bot-skill-cd">${ready ? 'GO!' : formatDuration(cd)}</span>
            </button>`;
        })
        .join('');
    }

    // Notification Badges
    this.elBadgeDaily.classList.toggle('hidden', !this.engine.canClaimDailyReward());
    const achCount = this.engine.getClaimableAchievementCount();
    this.elBadgeAch.classList.toggle('hidden', achCount === 0);
    this.elBadgeAch.textContent = String(achCount);

    const contractCount = this.engine.getClaimableBadgeCount();
    this.elBadgeContracts.classList.toggle('hidden', contractCount === 0);
    this.elBadgeContracts.textContent = String(contractCount);

    const bpReady = this.engine.getPrestigeBlueprintsReady();
    this.elBadgePrestige.classList.toggle('hidden', bpReady <= 0);
    this.elBadgePrestige.textContent = `+${bpReady}`;

    // Open Supply Crate popup if tapped
    if (this.engine.pendingAirdropPopup && !this.modalOpen) {
      this.openAirdropModal();
    }

    if (this.dockRenderDirty) {
      this.dockRenderDirty = false;
      this.renderDock();
    }
  }

  public renderDock(): void {
    if (this.activeTab === 'upgrades') this.renderUpgradesTab();
    else if (this.activeTab === 'armory') this.renderArmoryTab();
    else if (this.activeTab === 'tech') this.renderTechTab();
    else this.renderContractsTab();
  }

  private renderArmoryTab(): void {
    const s = this.engine.state;
    const squad = this.battle.getActiveSquad();
    const subBar = `
      <div class="dock-toolbar">
        <div class="seg-btns">
          <button class="seg-btn ${this.activeArmorySub === 'weapons' ? 'active' : ''}" data-armory-sub="weapons">WEAPONS</button>
          <button class="seg-btn ${this.activeArmorySub === 'squad' ? 'active' : ''}" data-armory-sub="squad">SQUAD ${squad.length}/3</button>
          <button class="seg-btn ${this.activeArmorySub === 'codex' ? 'active' : ''}" data-armory-sub="codex">CODEX</button>
        </div>
        <span class="dock-summary">ATK ${formatNumber(this.battle.getSquadAttackPower())}</span>
      </div>`;

    if (this.activeArmorySub === 'codex') {
      this.renderCodexTab(subBar);
      return;
    }

    if (this.activeArmorySub === 'squad') {
      const highest = this.engine.getHighestUnlockedClassId();
      const tiles = MECHA_CLASSES.map((mc) => {
        const unlocked = mc.id <= highest;
        const inSquad = squad.includes(mc.id);
        const colorCls = !unlocked ? 'locked' : inSquad ? 'green' : '';
        return `
          <div class="collector-tile ${colorCls}">
            <div class="tile-ribbon">${unlocked ? mc.name : `TIER ${mc.id + 1}`}</div>
            <div class="tile-body">
              <div class="tile-art-wrap">
                <img class="tile-art-lg" src="./assets/mechas/portrait_${mc.id}_${mc.key}.png" alt="${mc.name}" />
                ${unlocked ? '' : '<img class="tile-lock-badge" src="./assets/ui/icon_lock.png" alt="Locked" />'}
              </div>
              <div class="tile-stat-chip">${unlocked ? (inSquad ? 'IN SQUAD' : 'STANDBY') : `LAUNCH ${mc.unlockLaunches}`}</div>
              <button class="buy-btn ${inSquad ? 'green' : 'blue'} tile-buy-btn" data-toggle-squad="${mc.id}" ${unlocked ? '' : 'disabled'}>
                <span>${!unlocked ? 'LOCKED' : inSquad ? 'DEPLOYED ✓' : 'DEPLOY'}</span>
              </button>
            </div>
          </div>`;
      }).join('');

      this.elDockBody.innerHTML = `${subBar}<div class="grid-2">${tiles}</div>`;
      return;
    }

    // WEAPONS LOADOUT (Primary + Support, 100% craftable — zero gacha!)
    const cards = WEAPONS.map((w) => {
      const lv = s.weaponLevels[w.id] ?? 0;
      const unlocked = s.highestWave >= w.unlockWave || lv > 0;
      const equipped = s.equippedPrimary === w.id || s.equippedSupport === w.id;
      const cost = getWeaponUpgradeCost(w, lv);
      const canAfford = unlocked && s.alloy >= cost;
      const slotTag = w.slot === 'primary' ? 'MAIN' : 'POD';

      return `
        <div class="upgrade-row ${equipped ? 'affordable' : ''}">
          <div class="upg-icon-box">
            <img src="${w.icon}" alt="${w.name}" style="${unlocked ? '' : 'filter:brightness(0.25);'}" />
          </div>
          <div class="upg-info">
            <div class="upg-head">
              <div class="upg-title-wrap">
                <span class="upg-name">${w.name}</span>
                <span class="upg-lv-pill">${lv > 0 ? `Lv.${lv}` : slotTag}</span>
              </div>
              <span class="upg-stat">${equipped ? 'EQUIPPED' : w.roleTag}</span>
            </div>
            <div class="milestone-row">
              <span class="tile-mini-meta">${unlocked ? w.specialLabel : `Clear Wave ${w.unlockWave - 1} to unlock`}</span>
            </div>
          </div>
          <div class="wpn-actions">
            ${
              lv > 0 && !equipped
                ? `<button class="buy-btn blue wpn-mini-btn" data-equip-weapon="${w.id}"><span>EQUIP</span></button>`
                : ''
            }
            <button class="buy-btn ${lv === 0 ? 'green' : ''} ${lv > 0 && !equipped ? 'wpn-mini-btn' : ''}" data-buy-weapon="${w.id}" ${canAfford ? '' : 'disabled'}>
              <span>${!unlocked ? `W${w.unlockWave}` : formatNumber(cost)}</span>
              <span class="buy-sub">${lv === 0 ? 'CRAFT' : 'UPG'}</span>
            </button>
          </div>
        </div>`;
    }).join('');

    this.elDockBody.innerHTML = `${subBar}${cards}`;
  }

  private renderUpgradesTab(): void {
    const s = this.engine.state;
    const wps = formatRate(this.engine.getPassiveWorkPerSec());
    const tap = formatRate(this.engine.getTapWorkPower());

    const rows = UPGRADES.map((def) => {
      const lv = s.upgrades[def.id];
      const milestone = getNextMilestone(lv);
      const span = Math.max(1, milestone.next - milestone.prev);
      const mPct = Math.min(100, Math.round(((lv - milestone.prev) / span) * 100));

      let totalCost = 0;
      for (let i = 0; i < this.buyAmount; i++) {
        totalCost += getUpgradeCost(def, lv + i);
      }
      const canAfford = s.alloy >= totalCost;
      const mult = getUpgradeMilestoneMultiplier(lv);
      const statStr =
        def.baseWorkPerSec > 0
          ? `+${formatRate(def.baseWorkPerSec * Math.max(1, lv) * mult)}/s`
          : def.globalPayoutPctPerLv > 0
          ? `+${Math.round(lv * def.globalPayoutPctPerLv * mult)}% Pay`
          : `+${Math.round(lv * def.globalSpeedPctPerLv * mult)}% Spd`;

      return `
        <div class="upgrade-row ${canAfford ? 'affordable' : ''}">
          <div class="upg-icon-box">
            <img src="${def.icon}" alt="${def.name}" />
          </div>
          <div class="upg-info">
            <div class="upg-head">
              <span class="upg-name">${def.name}</span>
              <span class="upg-lv-pill">Lv.${lv}</span>
            </div>
            <div class="milestone-row">
              <div class="milestone-bar"><div class="milestone-fill" style="width:${mPct}%"></div></div>
              <span class="upg-stat">${statStr}</span>
              <span class="milestone-lbl">${milestone.multLabel}</span>
            </div>
          </div>
          <button class="buy-btn" data-upgrade="${def.id}" ${canAfford ? '' : 'disabled'}>
            <span>${formatNumber(totalCost)}</span>
            <span class="buy-sub">BUY x${this.buyAmount}</span>
          </button>
        </div>`;
    }).join('');

    // Clean airy Upgrades list — compact 1-line buy toggle, 3 full cards visible above AdMob banner!
    this.elDockBody.innerHTML = `
      ${rows}
      <div class="dock-toolbar" style="justify-content:center;padding-top:2px;">
        <div class="seg-btns">
          <button class="seg-btn ${this.buyAmount === 1 ? 'active' : ''}" data-buy-amt="1">BUY x1</button>
          <button class="seg-btn ${this.buyAmount === 10 ? 'active' : ''}" data-buy-amt="10">BUY x10</button>
        </div>
      </div>`;
  }

  private getTechIcon(branch: TechBranch, id: string): string {
    if (id === 'hyper_capacitor' || id === 'thermal_venting') return './assets/ui/icon_fire.png';
    if (id === 'quick_drop') return './assets/ui/icon_rocket.png';
    if (id === 'bp_refinery') return './assets/ui/icon_blueprint.png';
    if (id === 'salvage_dividend') return './assets/ui/icon_alloy.png';
    if (branch === 'speed') return './assets/ui/icon_speed.png';
    if (branch === 'automation') return './assets/ui/icon_auto.png';
    return './assets/ui/icon_value.png';
  }

  private renderTechTab(): void {
    const s = this.engine.state;
    const bpReady = this.engine.getPrestigeBlueprintsReady();
    const hasAutoBuyer =
      this.engine.getTechLevel('auto_buy_basic') > 0 || this.engine.getTechLevel('auto_buy_adv') > 0;

    const nodes = TECH_NODES.filter((t) => t.branch === this.activeTechBranch)
      .map((node) => {
        const lv = this.engine.getTechLevel(node.id);
        const maxed = lv >= node.maxLevel;
        const cost = getTechNodeCost(node, lv);
        const canAfford = !maxed && s.blueprints >= cost;
        const tileClass = maxed ? 'green' : canAfford ? 'orange' : '';
        return `
          <div class="collector-tile ${tileClass}">
            <div class="tile-ribbon">${node.name}</div>
            <div class="tile-body">
              <img class="tile-icon-md" src="${this.getTechIcon(node.branch, node.id)}" alt="${node.name}" />
              <div class="tile-stat-chip">${node.effectLabel(lv || 1)}</div>
              <div class="tile-mini-meta">Lv.${lv} / ${node.maxLevel}</div>
              <button class="buy-btn blue tile-buy-btn" data-tech="${node.id}" ${canAfford ? '' : 'disabled'}>
                <span>${maxed ? 'MAXED' : `${cost} BP`}</span>
              </button>
            </div>
          </div>`;
      })
      .join('');

    this.elDockBody.innerHTML = `
      <div class="prestige-banner">
        <div style="display:flex;align-items:center;gap:8px;">
          <img src="./assets/ui/icon_blueprint.png" alt="BP" style="width:36px;height:36px;object-fit:contain;" />
          <div>
            <div class="upg-name">PRESTIGE · RUN #${s.totalPrestiges + 1}</div>
            <div class="dock-summary">${bpReady > 0 ? `READY: +${bpReady} BLUEPRINTS!` : `Need 8 Launches (${s.totalLaunches}/8)`}</div>
          </div>
        </div>
        <button id="btn-prestige-now" class="buy-btn blue" ${bpReady > 0 ? '' : 'disabled'}>
          <span>+${bpReady} BP</span>
          <span class="buy-sub">REBOOT</span>
        </button>
      </div>
      <div class="dock-toolbar">
        <div class="seg-btns">
          <button class="seg-btn branch-pill ${this.activeTechBranch === 'speed' ? 'active' : ''}" data-branch="speed"><img src="./assets/ui/icon_speed.png" alt="" />SPEED</button>
          <button class="seg-btn branch-pill ${this.activeTechBranch === 'automation' ? 'active' : ''}" data-branch="automation"><img src="./assets/ui/icon_auto.png" alt="" />AUTO</button>
          <button class="seg-btn branch-pill ${this.activeTechBranch === 'contracts' ? 'active' : ''}" data-branch="contracts"><img src="./assets/ui/icon_value.png" alt="" />VALUE</button>
        </div>
        ${
          hasAutoBuyer
            ? `<button id="btn-toggle-autobuy" class="seg-btn ${s.autoBuyersEnabled ? 'active' : ''}">AUTO: ${s.autoBuyersEnabled ? 'ON' : 'OFF'}</button>`
            : `<span class="dock-summary">BP: ${s.blueprints}</span>`
        }
      </div>
      <div class="grid-2">${nodes}</div>`;
  }

  private renderContractsTab(): void {
    const active = this.engine.state.activeContractIds
      .map((id) => CONTRACTS.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));

    // Top: 3-Column Visual Specialist Engineer Bot Roster (Deep Color Ribbons!)
    const bots = ENGINEER_BOTS.map((bot) => {
      const unlocked = this.engine.isBotUnlocked(bot.id);
      const colorCls = !unlocked
        ? 'locked'
        : bot.id === 'sparky'
        ? 'orange'
        : bot.id === 'magneto'
        ? 'teal'
        : 'red';
      const shortSkill =
        bot.id === 'sparky' ? '4x CRANE' : bot.id === 'magneto' ? '+45% ALLOY' : '2x LAUNCH';
      return `
        <div class="collector-tile bot-tile ${colorCls}">
          <div class="tile-ribbon">${bot.name}</div>
          <div class="tile-body">
            <img class="tile-icon-md" src="./assets/sprites/bot_${bot.id}.png" alt="${bot.name}" style="${unlocked ? '' : 'filter:brightness(0.25);'}" />
            <div class="bot-skill-pill">${shortSkill}</div>
            <div class="tile-mini-meta">${unlocked ? 'ACTIVE' : `${bot.unlockLaunches} LAUNCH`}</div>
          </div>
        </div>`;
    }).join('');

    // Below: Compact Visual Reward Mission Trackers (Zero overlapping pills!)
    const cards = active
      .map((c) => {
        const prog = Math.min(c.target, this.engine.getContractProgress(c));
        const pct = Math.round((prog / c.target) * 100);
        const done = prog >= c.target;
        const rewardIco = c.rewardBlueprints > 0 ? './assets/ui/icon_blueprint.png' : './assets/ui/icon_alloy.png';
        return `
          <div class="upgrade-row ${done ? 'affordable' : ''}">
            <div class="upg-icon-box">
              <img src="${rewardIco}" alt="Reward" />
            </div>
            <div class="upg-info">
              <div class="upg-head">
                <span class="upg-name">${c.title}</span>
                <span class="upg-stat">${formatNumber(prog)}/${formatNumber(c.target)}</span>
              </div>
              <div class="milestone-row">
                <div class="milestone-bar"><div class="milestone-fill" style="width:${pct}%"></div></div>
                <span class="milestone-lbl">+${formatNumber(c.rewardAlloy)}${c.rewardBlueprints ? ` +${c.rewardBlueprints}BP` : ''}</span>
              </div>
            </div>
            <button class="buy-btn green" data-contract="${c.id}" ${done ? '' : 'disabled'}>
              <span>${done ? 'CLAIM' : `${pct}%`}</span>
              <span class="buy-sub">${done ? 'TAP!' : 'GOAL'}</span>
            </button>
          </div>`;
      })
      .join('');

    this.elDockBody.innerHTML = `
      <div class="grid-3">${bots}</div>
      ${cards || '<div class="card-compact"><span class="upg-name">All Orbital Missions Cleared!</span></div>'}`;
  }

  private renderCodexTab(prefixHtml = ''): void {
    const highest = this.engine.getHighestUnlockedClassId();
    const globalBonus = Math.round((this.engine.getCodexGlobalMultiplier() - 1) * 100);

    const cards = MECHA_CLASSES.map((mc) => {
      const unlocked = mc.id <= highest;
      const launches = this.engine.state.classLaunches[mc.id] ?? 0;
      const isSelected = this.engine.state.selectedClassId === mc.id;
      const tileClass = !unlocked ? 'locked' : isSelected ? 'orange' : '';

      return `
        <div class="collector-tile ${tileClass}">
          <div class="tile-ribbon">${unlocked ? mc.name : `TIER ${mc.id + 1}`}</div>
          <div class="tile-body">
            <button style="border:none;background:none;padding:0;cursor:pointer;" data-inspect-class="${mc.id}" ${unlocked ? '' : 'disabled'}>
              <div class="tile-art-wrap">
                <img class="tile-art-lg" src="./assets/mechas/portrait_${mc.id}_${mc.key}.png" alt="${mc.name}" />
                ${unlocked ? '' : '<img class="tile-lock-badge" src="./assets/ui/icon_lock.png" alt="Locked" />'}
              </div>
            </button>
            <div class="tile-stat-chip">${unlocked ? `${launches} LAUNCHED` : `NEED ${mc.unlockLaunches}`}</div>
            <button class="buy-btn ${isSelected ? 'green' : 'blue'} tile-buy-btn" data-select-class="${mc.id}" ${unlocked && !isSelected ? '' : 'disabled'}>
              <span>${!unlocked ? 'LOCKED' : isSelected ? 'ACTIVE' : `BUILD · ${formatNumber(mc.basePayout)}`}</span>
            </button>
          </div>
        </div>`;
    }).join('');

    this.elDockBody.innerHTML = `
      ${prefixHtml || `<div class="dock-toolbar"><span class="dock-summary">CODEX BONUS: +${globalBonus}% ALL</span><span class="dock-summary">TAP MECHA FOR DETAILS</span></div>`}
      <div class="grid-2">${cards}</div>`;
  }

  private openMechaShowcaseModal(classId: number): void {
    const mc = MECHA_CLASSES[classId];
    if (!mc) return;
    const launches = this.engine.state.classLaunches[mc.id] ?? 0;
    const milestones = CODEX_MILESTONES.map((m) => {
      const hit = launches >= m.launches;
      return `<div class="tile-stat-chip" style="background:${hit ? '#10b981' : 'rgba(15,23,42,0.12)'};color:${hit ? '#fff' : 'inherit'};">${hit ? '✓ ' : ''}${m.launches}x (+${m.bonusPct}%)</div>`;
    }).join('');

    this.openModal(`
      <div class="modal-header">
        <h2 class="modal-title">${mc.name}</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <div class="modal-inner">
        <div style="text-align:center;margin-bottom:8px;">
          <img src="./assets/mechas/class_${mc.id}_${mc.key}.png" alt="${mc.name}" style="height:185px;object-fit:contain;filter:drop-shadow(0 8px 14px rgba(15,23,42,0.35));" />
          <div style="display:flex;justify-content:center;gap:6px;flex-wrap:wrap;margin-top:6px;">${milestones}</div>
        </div>
        <p class="justified-copy" style="margin-bottom:10px;">${mc.lore}</p>
        <button id="showcase-deploy" class="btn-primary">BUILD ${mc.name.toUpperCase()} (${formatNumber(mc.basePayout)} BASE)</button>
      </div>
    `);
    document.getElementById('showcase-deploy')!.onclick = () => {
      this.engine.selectMechaClass(mc.id);
      this.closeModal();
      this.renderDock();
    };
  }

  /* =========================================================
     MODALS (Settings, Daily, Achievements, Shop, Airdrop, Offline, About)
     ========================================================= */
  private openModal(html: string): void {
    this.modalOpen = true;
    this.elModalCard.innerHTML = html;
    this.elModalBackdrop.classList.remove('hidden');
    this.elModalCard.querySelector('.modal-close')?.addEventListener('click', () => this.closeModal());
  }

  private closeModal(): void {
    this.modalOpen = false;
    this.elModalBackdrop.classList.add('hidden');
  }

  private openSettingsModal(): void {
    const st = this.engine.state.settings;
    const removeAds = this.engine.state.removeAdsOwned;

    this.openModal(`
      <div class="modal-header">
        <h2 class="modal-title">HANGAR CONSOLE</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <div class="modal-inner">
        <div class="settings-row">
          <span>Theme</span>
          <div class="seg-btns">
            <button id="set-light" class="seg-btn ${st.theme === 'light' ? 'active' : ''}">Light</button>
            <button id="set-dark" class="seg-btn ${st.theme === 'dark' ? 'active' : ''}">Dark</button>
          </div>
        </div>
        <div class="settings-row">
          <span style="display:flex;align-items:center;gap:6px;"><img src="./assets/ui/icon_sound.png" style="width:22px;height:22px;" alt="" />SFX ${Math.round(st.sfxVolume * 100)}%</span>
          <input id="set-sfx" type="range" min="0" max="100" value="${Math.round(st.sfxVolume * 100)}" />
        </div>
        <div class="settings-row">
          <span style="display:flex;align-items:center;gap:6px;"><img src="./assets/ui/icon_sound.png" style="width:22px;height:22px;" alt="" />Bay ${Math.round(st.ambienceVolume * 100)}%</span>
          <input id="set-amb" type="range" min="0" max="100" value="${Math.round(st.ambienceVolume * 100)}" />
        </div>
        <div class="settings-row">
          <span>Audio &amp; Haptics</span>
          <div class="seg-btns">
            <button id="set-mute" class="seg-btn ${st.muted ? 'active' : ''}">${st.muted ? 'MUTED' : 'ON'}</button>
            <button id="set-haptics" class="seg-btn ${st.haptics ? 'active' : ''}">VIB ${st.haptics ? 'ON' : 'OFF'}</button>
          </div>
        </div>
        <div class="settings-row">
          <span>Battery Saver</span>
          <button id="set-battery" class="seg-btn ${st.batterySaver ? 'active' : ''}">${st.batterySaver ? 'ON' : 'OFF'}</button>
        </div>
        <div style="margin-top:12px;">
          <button id="set-remove-ads" class="btn-primary" ${removeAds ? 'disabled' : ''}>
            ${removeAds ? '✓ VIP REMOVE ADS ACTIVE' : 'REMOVE ADS VIP · $4.99'}
          </button>
        </div>
        <div class="modal-btn-row">
          <button id="set-restore" class="btn-secondary">Restore</button>
          <button id="set-about" class="btn-secondary">About F7</button>
          <button id="set-rate" class="btn-secondary">Rate ★</button>
          <button id="set-share" class="btn-secondary">Share</button>
        </div>
        <div style="margin-top:8px;">
          <button id="set-reset" class="btn-secondary" style="color:#dc2626;">Reset Save</button>
        </div>
      </div>
    `);

    const applyAudio = () => {
      audioEngine.configure(st.sfxVolume, st.ambienceVolume, st.muted);
      this.engine.saveNow();
    };

    document.getElementById('set-light')!.onclick = () => {
      st.theme = 'light';
      f7Bridge.applyThemeChrome('light');
      this.engine.saveNow();
      this.openSettingsModal();
    };
    document.getElementById('set-dark')!.onclick = () => {
      st.theme = 'dark';
      f7Bridge.applyThemeChrome('dark');
      this.engine.saveNow();
      this.openSettingsModal();
    };
    document.getElementById('set-sfx')!.oninput = (e) => {
      st.sfxVolume = Number((e.target as HTMLInputElement).value) / 100;
      applyAudio();
    };
    document.getElementById('set-amb')!.oninput = (e) => {
      st.ambienceVolume = Number((e.target as HTMLInputElement).value) / 100;
      applyAudio();
    };
    document.getElementById('set-mute')!.onclick = () => {
      st.muted = !st.muted;
      applyAudio();
      this.openSettingsModal();
    };
    document.getElementById('set-haptics')!.onclick = () => {
      st.haptics = !st.haptics;
      this.engine.saveNow();
      this.openSettingsModal();
    };
    document.getElementById('set-battery')!.onclick = () => {
      st.batterySaver = !st.batterySaver;
      this.engine.saveNow();
      this.openSettingsModal();
    };
    document.getElementById('set-remove-ads')!.onclick = async () => {
      const res = await f7Bridge.purchaseRemoveAds();
      if (res.purchased) {
        this.engine.state.removeAdsOwned = true;
        this.engine.saveNow();
      }
      this.showToast(res.message);
      this.openSettingsModal();
    };
    document.getElementById('set-restore')!.onclick = async () => {
      const res = await f7Bridge.restorePurchases();
      if (res.removeAdsOwned) {
        this.engine.state.removeAdsOwned = true;
        this.engine.saveNow();
      }
      this.showToast(res.message);
      this.openSettingsModal();
    };
    document.getElementById('set-about')!.onclick = () => this.openAboutModal();
    document.getElementById('set-rate')!.onclick = () => void f7Bridge.rateApp();
    document.getElementById('set-share')!.onclick = () => {
      const mc = MECHA_CLASSES[this.engine.getHighestUnlockedClassId()];
      void f7Bridge.shareGame(this.engine.state.totalLaunches, mc.name);
    };
    document.getElementById('set-reset')!.onclick = () => {
      if (confirm('Reset all hangar progress? Your Remove Ads purchase and settings will be preserved.')) {
        this.engine.resetFullProgress();
        this.closeModal();
        this.showToast('Hangar save reset cleanly.');
      }
    };
  }

  private openAboutModal(): void {
    this.openModal(`
      <div class="modal-header">
        <h2 class="modal-title">ABOUT F7 DEVELOPER</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <div class="modal-inner">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;background:#07060C;padding:12px;border-radius:12px;border:2px solid #334155;">
          <img src="./assets/brand/f7_mark.svg" alt="F7 Developer" style="width:44px;height:44px;" />
          <div>
            <div style="font-family:'Russo One',sans-serif;font-size:17px;color:#FFFFFF;">F7 DEVELOPER</div>
            <div style="font-size:12px;color:#94A3B8;">Mecha Forge: Hangar Idle · v1.0.0</div>
          </div>
        </div>
        <p class="justified-copy">
          Mecha Forge: Hangar Idle is a 2D portrait idle simulation crafted by F7 Developer. Command automated welding gantries, deploy cargo drones, overclock your reactor conduits, and launch six distinct industrial mecha classes into orbit.
        </p>
        <div class="modal-btn-row">
          <button id="about-rate" class="btn-primary">Rate ★</button>
          <button id="about-back" class="btn-secondary">Back</button>
        </div>
      </div>
    `);
    document.getElementById('about-rate')!.onclick = () => void f7Bridge.rateApp();
    document.getElementById('about-back')!.onclick = () => this.openSettingsModal();
  }

  private openShopModal(): void {
    const owned = this.engine.state.removeAdsOwned;
    this.openModal(`
      <div class="modal-header">
        <h2 class="modal-title">BOOSTS &amp; TROPHIES</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <div class="modal-inner">
        <div class="hero-offer-card">
          <img class="hero-offer-ico" src="./assets/ui/icon_shield_noads.png" alt="VIP" />
          <div>
            <div class="upg-name" style="color:#0f172a;">REMOVE ADS VIP</div>
            <div class="dock-summary" style="color:#475569;">No Banners or Breaks</div>
          </div>
          <button id="shop-buy-noads" class="buy-btn" ${owned ? 'disabled' : ''}>
            <span>${owned ? 'OWNED' : '$4.99'}</span>
            <span class="buy-sub">FOREVER</span>
          </button>
        </div>
        <div class="hero-offer-card blue-card">
          <img class="hero-offer-ico" src="./assets/ui/icon_shop.png" alt="Boost" />
          <div>
            <div class="upg-name">2x WELD BOOST</div>
            <div class="dock-summary">2x All Speed · 10 Min</div>
          </div>
          <button id="shop-ad-boost" class="buy-btn blue">
            <span>FREE</span>
            <span class="buy-sub">AD 2x</span>
          </button>
        </div>
        <div class="hero-offer-card blue-card">
          <img class="hero-offer-ico" src="./assets/ui/icon_rocket.png" alt="Launch" />
          <div>
            <div class="upg-name">INSTANT LAUNCH</div>
            <div class="dock-summary">Finish Mecha to 100%</div>
          </div>
          <button id="shop-ad-launch" class="buy-btn green">
            <span>LAUNCH</span>
            <span class="buy-sub">AD</span>
          </button>
        </div>
        <div class="modal-btn-row">
          <button id="shop-open-trophies" class="btn-primary btn-blue">Trophy Hall</button>
          <button id="shop-restore" class="btn-secondary">Restore VIP</button>
        </div>
      </div>
    `);

    document.getElementById('shop-open-trophies')!.onclick = () => this.openAchievementsModal();

    document.getElementById('shop-buy-noads')!.onclick = async () => {
      const res = await f7Bridge.purchaseRemoveAds();
      if (res.purchased) {
        this.engine.state.removeAdsOwned = true;
        this.engine.saveNow();
      }
      this.showToast(res.message);
      this.openShopModal();
    };
    document.getElementById('shop-restore')!.onclick = async () => {
      const res = await f7Bridge.restorePurchases();
      if (res.removeAdsOwned) {
        this.engine.state.removeAdsOwned = true;
        this.engine.saveNow();
      }
      this.showToast(res.message);
      this.openShopModal();
    };
    document.getElementById('shop-ad-boost')!.onclick = async () => {
      const res = await f7Bridge.showRewarded('shop_weld_2x');
      if (res.rewarded) {
        this.engine.grantAdWeldBoost();
        this.closeModal();
      }
    };
    document.getElementById('shop-ad-launch')!.onclick = async () => {
      const res = await f7Bridge.showRewarded('shop_instant_launch');
      if (res.rewarded) {
        this.engine.grantAdInstantLaunch();
        this.closeModal();
      }
    };
  }

  private openDailyModal(): void {
    const canClaim = this.engine.canClaimDailyReward();
    const curIdx = this.engine.state.dailyStreak % DAILY_REWARDS.length;

    const iconFor = (type: string) =>
      type === 'alloy_mult'
        ? './assets/ui/icon_alloy.png'
        : type === 'blueprints'
        ? './assets/ui/icon_blueprint.png'
        : type === 'frenzy'
        ? './assets/ui/icon_fire.png'
        : './assets/ui/icon_gift.png';

    const cells = DAILY_REWARDS.map((r, idx) => {
      const isCurrent = idx === curIdx && canClaim;
      const isPast = idx < curIdx;
      if (idx === 6) {
        return `
          <div class="daily-tile day7 ${isCurrent ? 'current' : ''} ${isPast ? 'claimed' : ''}">
            <div style="display:flex;align-items:center;gap:10px;">
              <img class="daily-ico" style="margin:0;" src="${iconFor(r.type)}" alt="${r.label}" />
              <div style="text-align:left;">
                <div style="font-family:'Russo One',sans-serif;font-size:14px;color:#fef08a;">DAY 7 MEGA CRATE</div>
                <div style="font-family:'Chakra Petch',sans-serif;font-weight:800;font-size:13px;color:#ffffff;">${r.label}</div>
              </div>
            </div>
            <div class="tile-stat-chip" style="background:rgba(255,255,255,0.2);color:#ffffff;">GRAND</div>
          </div>`;
      }
      return `
        <div class="daily-tile ${isCurrent ? 'current' : ''} ${isPast ? 'claimed' : ''}">
          <div class="tile-ribbon" style="${isCurrent ? 'background:linear-gradient(180deg,#f97316,#c2410c);' : ''}">DAY ${r.day}</div>
          <img class="daily-ico" src="${iconFor(r.type)}" alt="${r.label}" />
          <div class="daily-lbl">${r.label}</div>
        </div>`;
    }).join('');

    this.openModal(`
      <div class="modal-header">
        <h2 class="modal-title">7-DAY SUPPLY DROP</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <div class="modal-inner">
        <div class="daily-grid">${cells}</div>
        <button id="btn-claim-daily" class="btn-primary" ${canClaim ? '' : 'disabled'}>
          ${canClaim ? `CLAIM DAY ${DAILY_REWARDS[curIdx].day}!` : 'CLAIMED TODAY'}
        </button>
      </div>
    `);

    document.getElementById('btn-claim-daily')!.onclick = () => {
      if (this.engine.claimDailyReward()) {
        this.closeModal();
      }
    };
  }

  private openAchievementsModal(): void {
    const items = ACHIEVEMENTS.map((a) => {
      const prog = Math.min(a.target, this.engine.getAchievementProgress(a.metric));
      const claimed = this.engine.state.claimedAchievements.includes(a.id);
      const ready = !claimed && prog >= a.target;
      const tileClass = claimed ? 'locked' : ready ? 'green' : '';
      return `
        <div class="collector-tile ${tileClass}">
          <div class="tile-ribbon">${a.name}</div>
          <div class="tile-body">
            <img class="tile-icon-md" src="./assets/ui/icon_trophy.png" alt="Trophy" />
            <div class="tile-stat-chip">${prog} / ${a.target}</div>
            <button class="buy-btn ${claimed ? '' : 'green'} tile-buy-btn" data-ach="${a.id}" ${ready ? '' : 'disabled'}>
              <span>${claimed ? 'DONE' : `+${a.rewardBlueprints} BP`}</span>
            </button>
          </div>
        </div>`;
    }).join('');

    this.openModal(`
      <div class="modal-header">
        <h2 class="modal-title">TROPHY HALL</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <div class="modal-inner">
        <div class="grid-2">${items}</div>
      </div>
    `);

    this.elModalCard.querySelectorAll<HTMLButtonElement>('button[data-ach]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.ach && this.engine.claimAchievement(b.dataset.ach)) {
          this.openAchievementsModal();
        }
      };
    });
  }

  private openAirdropModal(): void {
    const pop = this.engine.pendingAirdropPopup;
    if (!pop) return;
    this.openModal(`
      <div class="modal-header">
        <h2 class="modal-title">${pop.title}</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <div class="modal-inner">
        <div style="text-align:center;margin-bottom:10px;">
          <img src="./assets/ui/icon_crate.png" alt="Supply Crate" style="width:74px;height:74px;" />
          <div style="font-family:'Russo One',sans-serif;font-size:20px;color:var(--accent-orange);margin-top:4px;">${pop.baseValueLabel}</div>
        </div>
        <div class="modal-btn-row">
          <button id="airdrop-claim-1x" class="btn-secondary">Claim 1x</button>
          <button id="airdrop-claim-2x" class="btn-primary">Ad · 2x Reward!</button>
        </div>
      </div>
    `);
    this.elModalCard.querySelector('.modal-close')!.addEventListener('click', () => {
      this.engine.claimAirdropReward(false);
    });
    document.getElementById('airdrop-claim-1x')!.onclick = () => {
      this.engine.claimAirdropReward(false);
      this.closeModal();
    };
    document.getElementById('airdrop-claim-2x')!.onclick = async () => {
      const res = await f7Bridge.showRewarded('supply_crate_2x');
      this.engine.claimAirdropReward(res.rewarded);
      this.closeModal();
    };
  }

  private openOfflineModal(): void {
    const rep = this.engine.offlineReport;
    if (!rep) return;
    this.openModal(`
      <div class="modal-header">
        <h2 class="modal-title">NIGHT SHIFT COMPLETE!</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <div class="modal-inner">
        <div style="text-align:center;padding:12px;background:var(--bg-surface-alt);border:2px solid var(--border-subtle);border-radius:14px;margin-bottom:12px;">
          <img src="./assets/ui/icon_alloy.png" alt="Alloy" style="width:52px;height:52px;" />
          <div style="font-family:'Russo One',sans-serif;font-size:26px;color:var(--accent-orange);">+${formatNumber(rep.alloyEarned)} Alloy</div>
          <div class="dock-summary">Away ${formatDuration(rep.cappedSec)}${rep.mechsLaunched > 0 ? ` · ${rep.mechsLaunched} Launched` : ''}</div>
        </div>
        <div class="modal-btn-row">
          <button id="off-claim-1x" class="btn-secondary">Collect</button>
          <button id="off-claim-2x" class="btn-primary">Ad · 2x Alloy!</button>
        </div>
      </div>
    `);
    this.elModalCard.querySelector('.modal-close')!.addEventListener('click', () => {
      this.engine.claimOfflineEarnings(false);
    });
    document.getElementById('off-claim-1x')!.onclick = () => {
      this.engine.claimOfflineEarnings(false);
      this.closeModal();
    };
    document.getElementById('off-claim-2x')!.onclick = async () => {
      const res = await f7Bridge.showRewarded('offline_2x');
      this.engine.claimOfflineEarnings(res.rewarded);
      this.closeModal();
    };
  }

  private openPrestigeConfirmModal(): void {
    const bp = this.engine.getPrestigeBlueprintsReady();
    if (bp <= 0) return;
    this.openModal(`
      <div class="modal-header">
        <h2 class="modal-title">ORBITAL PRESTIGE</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <div class="modal-inner">
        <div style="text-align:center;margin-bottom:10px;">
          <img src="./assets/ui/icon_blueprint.png" alt="BP" style="width:64px;height:64px;" />
          <div style="font-family:'Russo One',sans-serif;font-size:24px;color:var(--accent-blue);">+${bp} BLUEPRINTS</div>
          <div class="dock-summary">Resets Alloy &amp; Bay · Keeps Tech, Bots &amp; Codex!</div>
        </div>
        <div class="modal-btn-row">
          <button id="prest-cancel" class="btn-secondary">Cancel</button>
          <button id="prest-go" class="btn-primary btn-blue">PRESTIGE!</button>
        </div>
      </div>
    `);
    document.getElementById('prest-cancel')!.onclick = () => this.closeModal();
    document.getElementById('prest-go')!.onclick = () => {
      this.engine.performPrestige();
      this.closeModal();
      this.renderDock();
    };
  }

  /* =========================================================
     3-STEP LIVE REACTIVE INTERACTIVE TUTORIAL (AUTO-ADVANCES AS YOU PLAY!)
     ========================================================= */
  private renderOnboarding(): void {
    const s = this.engine.state;
    const steps = [
      {
        img: './assets/ui/icon_welder.png',
        title: `1. TAP MECHA (${Math.min(5, s.totalTaps)}/5)`,
        sub: 'Each tap builds the Mecha!',
        cta: 'SKIP',
      },
      {
        img: './assets/ui/icon_rocket.png',
        title: '2. REACH 100% & LAUNCH!',
        sub: 'Tap red IGNITE button for Coins!',
        cta: 'SKIP',
      },
      {
        img: './assets/ui/icon_alloy.png',
        title: '3. BUY AN UPGRADE BELOW!',
        sub: 'Auto-builds Mechas for you!',
        cta: 'GOT IT!',
      },
    ];
    const step = steps[this.onboardingStep];
    const dots = [0, 1, 2]
      .map((i) => `<span class="onb-dot ${i <= this.onboardingStep ? 'active' : ''}"></span>`)
      .join('');

    this.elOnboarding.classList.remove('hidden');
    this.elOnboarding.innerHTML = `
      <div class="onb-live-banner">
        <img class="onb-hero-img" src="${step.img}" alt="Guide" />
        <div>
          <div class="onb-headline">${step.title}</div>
          <div class="onb-subline">${step.sub}</div>
          <div class="onb-dots">${dots}</div>
        </div>
        <button id="onb-next" class="buy-btn" style="min-width:72px;">${step.cta}</button>
      </div>
    `;
    document.getElementById('onb-next')!.onclick = () => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      this.engine.state.onboardingDone = true;
      this.engine.saveNow();
      this.elOnboarding.classList.add('hidden');
    };
  }

  public showToast(message: string): void {
    const el = document.createElement('div');
    el.className = 'toast-pill';
    el.textContent = message;
    this.elToastHost.appendChild(el);
    setTimeout(() => el.remove(), 2450);
  }
}

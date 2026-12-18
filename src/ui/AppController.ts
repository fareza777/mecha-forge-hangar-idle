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
  getNextMilestone,
  getTechNodeCost,
  getUpgradeCost,
  getUpgradeMilestoneMultiplier,
} from '../data/gameData';
import { audioEngine } from '../engine/audio';
import { formatDuration, formatNumber, formatRate } from '../engine/format';
import type { MechaForgeEngine } from '../engine/gameEngine';
import { f7Bridge } from '../native/f7Bridge';
import type { DockTab, TechBranch, UpgradeId } from '../types';

export class AppController {
  private engine: MechaForgeEngine;
  private activeTab: DockTab = 'upgrades';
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

  constructor(engine: MechaForgeEngine) {
    this.engine = engine;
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
  }

  private bindStaticButtons(): void {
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

    this.elAlloy.textContent = formatNumber(s.alloy);
    this.elWps.textContent = `${formatRate(this.engine.getPassiveWorkPerSec())}/s`;
    this.elBp.textContent = formatNumber(s.blueprints);

    this.elClassName.textContent = s.isPrototypeOrder ? `★ ${mc.name}` : mc.name;
    this.elStageLabel.textContent =
      s.launchPhase === 'assembling'
        ? `Stage ${stageIdx}/5 · ${STAGE_NAMES[stageIdx]}`
        : s.launchPhase === 'ready_ignite'
        ? '100% READY — IGNITE!'
        : s.launchPhase === 'doors_opening'
        ? 'Opening Blast Doors...'
        : s.launchPhase === 'igniting'
        ? 'Igniting Thrusters!'
        : s.launchPhase === 'liftoff'
        ? 'LIFTOFF!'
        : 'Dropping Next Frame...';

    this.elPayoutTag.textContent = `+${formatNumber(this.engine.getCurrentMechaPayout())}`;
    this.elProgressFill.style.width = `${pct}%`;
    this.elProgressPct.textContent = `${pct}%`;

    // Live Objective Banner
    const obj = this.engine.getCurrentLiveObjective();
    this.elLiveObjective.textContent = obj.text;
    this.elLiveObjective.classList.toggle('urgent', obj.urgent);

    // Thermal Overclock Sweet-Spot Gauge & Coolant Vent Button
    const inSweet = this.engine.isInSweetSpot();
    const overheated = this.engine.isOverheated();
    this.elComboMult.textContent = overheated ? 'HOT!' : `${this.engine.getComboMultiplier()}x`;
    this.elComboFill.style.width = `${Math.round(s.comboHeat)}%`;
    this.elComboPill.classList.toggle('sweet-spot', inSweet);
    this.elComboPill.classList.toggle('overheated', overheated);
    this.elComboZoneHint.textContent = overheated
      ? `COOL ${s.overheatTimer.toFixed(1)}s`
      : inSweet
      ? 'SWEET SPOT!'
      : `HEAT ${Math.round(s.comboHeat)}%`;

    const showVent = s.launchPhase === 'assembling' && !overheated && s.comboHeat >= 68;
    this.elBtnVent.classList.toggle('hidden', !showVent);

    // Rush Order Challenge Badge vs Accept Button
    const rushActive = s.rushTimer > 0;
    this.elRushBadge.classList.toggle('hidden', !rushActive);
    if (rushActive) {
      this.elRushMultTxt.textContent = `${this.engine.getRushPayoutMultiplier().toFixed(1)}x`;
      this.elRushTimerTxt.textContent = `${s.rushTimer.toFixed(1)}s`;
    }
    const canAcceptRush =
      s.launchPhase === 'assembling' && !rushActive && this.engine.getProgressRatio() <= 0.35 && s.totalLaunches >= 1;
    this.elBtnStartRush.classList.toggle('hidden', !canAcceptRush);
    if (canAcceptRush) {
      const nextMult = Math.min(5.0, 2.5 + s.rushStreak * 0.5).toFixed(1);
      this.elBtnStartRush.textContent = `RUSH ${nextMult}x`;
    }

    // Manual IGNITE LAUNCH! (+25% Perfect Bonus) Button
    this.elBtnIgnite.classList.toggle('hidden', s.launchPhase !== 'ready_ignite');

    // Active Timed Buffs
    const buffs: string[] = [];
    if (s.frenzyTimer > 0) buffs.push(`<div class="buff-chip frenzy">3x FRENZY ${formatDuration(s.frenzyTimer)}</div>`);
    if (s.adBoostTimer > 0) buffs.push(`<div class="buff-chip">2x BOOST ${formatDuration(s.adBoostTimer)}</div>`);
    if (s.botActiveTimers.sparky > 0) buffs.push(`<div class="buff-chip frenzy">4x CRANE ${formatDuration(s.botActiveTimers.sparky)}</div>`);
    if (s.doubleLaunchArmed) buffs.push(`<div class="buff-chip frenzy">2x LAUNCH ARMED</div>`);
    this.elActiveBuffs.innerHTML = buffs.join('');

    // Engineer Bot Skills Rail
    const unlockedBots = ENGINEER_BOTS.filter((b) => this.engine.isBotUnlocked(b.id));
    this.elBotSkills.innerHTML = unlockedBots
      .map((bot) => {
        const cd = s.botCooldowns[bot.id];
        const ready = cd <= 0;
        return `
          <button class="bot-skill-btn ${ready ? 'ready' : 'cooldown'}" data-bot="${bot.id}" ${ready ? '' : 'disabled'}>
            <img src="./assets/sprites/bot_${bot.id}.png" alt="${bot.name}" />
            <span class="bot-skill-meta">
              <span class="bot-skill-name">${bot.name}</span>
              <span class="bot-skill-cd">${ready ? 'READY' : formatDuration(cd)}</span>
            </span>
          </button>`;
      })
      .join('');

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
    else if (this.activeTab === 'tech') this.renderTechTab();
    else if (this.activeTab === 'contracts') this.renderContractsTab();
    else this.renderCodexTab();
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
          ? `+${formatRate(def.baseWorkPerSec * Math.max(1, lv) * mult)} WU/s`
          : def.globalPayoutPctPerLv > 0
          ? `+${Math.round(lv * def.globalPayoutPctPerLv * mult)}% Payout`
          : `+${Math.round(lv * def.globalSpeedPctPerLv * mult)}% Speed`;

      return `
        <div class="upgrade-row ${canAfford ? 'affordable' : ''}">
          <div class="upg-icon-box">
            <img src="${def.icon}" alt="${def.name}" />
            <span class="upg-lv-tag">Lv.${lv}</span>
          </div>
          <div class="upg-info">
            <div class="upg-head">
              <span class="upg-name">${def.name}</span>
              <span class="upg-stat">${statStr}</span>
            </div>
            <div class="milestone-row">
              <div class="milestone-bar"><div class="milestone-fill" style="width:${mPct}%"></div></div>
              <span class="milestone-lbl">${lv}/${milestone.next} → ${milestone.multLabel}</span>
            </div>
          </div>
          <button class="buy-btn" data-upgrade="${def.id}" ${canAfford ? '' : 'disabled'}>
            <span>${formatNumber(totalCost)}</span>
            <span class="buy-sub">BUY x${this.buyAmount}</span>
          </button>
        </div>`;
    }).join('');

    this.elDockBody.innerHTML = `
      <div class="dock-toolbar">
        <span class="dock-summary">Passive: ${wps}/s · Tap: ${tap} · Launches: ${s.totalLaunches}</span>
        <div class="seg-btns">
          <button class="seg-btn ${this.buyAmount === 1 ? 'active' : ''}" data-buy-amt="1">x1</button>
          <button class="seg-btn ${this.buyAmount === 10 ? 'active' : ''}" data-buy-amt="10">x10</button>
        </div>
      </div>
      ${rows}`;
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
        return `
          <div class="card-compact ${canAfford ? 'ready-glow' : ''}">
            <div style="min-width:0; flex:1;">
              <div class="upg-head">
                <span class="upg-name">${node.name}</span>
                <span class="upg-stat">Lv.${lv}/${node.maxLevel} · ${node.effectLabel(lv || 1)}</span>
              </div>
              <p class="card-desc">${node.description}</p>
            </div>
            <button class="buy-btn blue" data-tech="${node.id}" ${canAfford ? '' : 'disabled'}>
              <span>${maxed ? 'MAX' : `${cost} BP`}</span>
              <span class="buy-sub">${maxed ? 'DONE' : 'RESEARCH'}</span>
            </button>
          </div>`;
      })
      .join('');

    this.elDockBody.innerHTML = `
      <div class="prestige-banner">
        <div>
          <div class="upg-name">Orbital Prestige (${s.totalPrestiges} Runs)</div>
          <div class="dock-summary">${bpReady > 0 ? `Reset bay to claim +${bpReady} Blueprints!` : 'Launch 8 mechas to unlock Orbital Prestige.'}</div>
        </div>
        <button id="btn-prestige-now" class="buy-btn blue" ${bpReady > 0 ? '' : 'disabled'}>
          <span>+${bpReady} BP</span>
          <span class="buy-sub">PRESTIGE</span>
        </button>
      </div>
      <div class="dock-toolbar">
        <div class="seg-btns">
          <button class="seg-btn ${this.activeTechBranch === 'speed' ? 'active' : ''}" data-branch="speed">Speed</button>
          <button class="seg-btn ${this.activeTechBranch === 'automation' ? 'active' : ''}" data-branch="automation">Automation</button>
          <button class="seg-btn ${this.activeTechBranch === 'contracts' ? 'active' : ''}" data-branch="contracts">Value</button>
        </div>
        ${
          hasAutoBuyer
            ? `<button id="btn-toggle-autobuy" class="seg-btn ${s.autoBuyersEnabled ? 'active' : ''}">Auto-Buy: ${s.autoBuyersEnabled ? 'ON' : 'OFF'}</button>`
            : `<span class="dock-summary">BP: ${s.blueprints}</span>`
        }
      </div>
      ${nodes}`;
  }

  private renderContractsTab(): void {
    const active = this.engine.state.activeContractIds
      .map((id) => CONTRACTS.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));

    const cards = active
      .map((c) => {
        const prog = Math.min(c.target, this.engine.getContractProgress(c));
        const pct = Math.round((prog / c.target) * 100);
        const done = prog >= c.target;
        return `
          <div class="card-compact ${done ? 'ready-glow' : ''}">
            <div style="flex:1; min-width:0;">
              <div class="upg-head">
                <span class="upg-name">${c.title}</span>
                <span class="upg-stat">${formatNumber(prog)} / ${formatNumber(c.target)}</span>
              </div>
              <div class="milestone-row">
                <div class="milestone-bar"><div class="milestone-fill" style="width:${pct}%"></div></div>
                <span class="milestone-lbl">+${formatNumber(c.rewardAlloy)} Alloy${c.rewardBlueprints ? ` +${c.rewardBlueprints} BP` : ''}</span>
              </div>
            </div>
            <button class="buy-btn green" data-contract="${c.id}" ${done ? '' : 'disabled'}>
              <span>${done ? 'CLAIM' : `${pct}%`}</span>
              <span class="buy-sub">REWARD</span>
            </button>
          </div>`;
      })
      .join('');

    // Also show Specialist Engineer Bot Unlock Milestones below contracts!
    const bots = ENGINEER_BOTS.map((bot) => {
      const unlocked = this.engine.isBotUnlocked(bot.id);
      return `
        <div class="card-compact">
          <img src="./assets/sprites/bot_${bot.id}.png" alt="${bot.name}" style="width:36px;height:36px;object-fit:contain;" />
          <div style="flex:1; min-width:0;">
            <div class="upg-head">
              <span class="upg-name">${bot.name} · ${bot.skillName}</span>
              <span class="upg-stat">${unlocked ? 'ACTIVE' : `Unlock: ${bot.unlockLaunches} Launches`}</span>
            </div>
            <p class="card-desc">${bot.passiveDesc}. Active: ${bot.skillDesc}.</p>
          </div>
        </div>`;
    }).join('');

    this.elDockBody.innerHTML = `
      <div class="dock-toolbar">
        <span class="dock-summary">Active Contracts (${this.engine.state.completedContracts.length}/${CONTRACTS.length} Done)</span>
      </div>
      ${cards || '<div class="card-compact"><span class="upg-name">All Orbital Contracts Completed!</span></div>'}
      <div class="dock-toolbar" style="margin-top:4px;">
        <span class="dock-summary">Specialist Engineer Bots (Milestone Unlocks)</span>
      </div>
      ${bots}`;
  }

  private renderCodexTab(): void {
    const highest = this.engine.getHighestUnlockedClassId();
    const globalBonus = Math.round((this.engine.getCodexGlobalMultiplier() - 1) * 100);

    const cards = MECHA_CLASSES.map((mc) => {
      const unlocked = mc.id <= highest;
      const launches = this.engine.state.classLaunches[mc.id] ?? 0;
      const isSelected = this.engine.state.selectedClassId === mc.id;
      const nextM = CODEX_MILESTONES.find((m) => launches < m.launches);

      return `
        <div class="codex-card ${unlocked ? '' : 'locked'}">
          <div class="codex-top-row">
            <img class="codex-portrait" src="./assets/mechas/portrait_${mc.id}_${mc.key}.png" alt="${mc.name}" />
            <div style="min-width:0;">
              <div class="upg-name">${unlocked ? mc.name : 'Classified Frame'}</div>
              <div class="upg-stat">${unlocked ? `${launches} Launched` : `Unlock: ${mc.unlockLaunches} Launches`}</div>
              ${
                unlocked
                  ? `<div class="dock-summary" style="font-size:12px;">${nextM ? nextM.label : 'Mastered!'}</div>`
                  : ''
              }
            </div>
            <button class="buy-btn ${isSelected ? 'green' : 'blue'}" data-select-class="${mc.id}" ${unlocked && !isSelected ? '' : 'disabled'}>
              <span>${!unlocked ? 'LOCKED' : isSelected ? 'ACTIVE' : 'BUILD'}</span>
              <span class="buy-sub">${unlocked ? `${formatNumber(mc.basePayout)}` : `Tier ${mc.id + 1}`}</span>
            </button>
          </div>
          <p class="card-desc">${unlocked ? mc.lore : 'Complete more hangar launches to unlock this aerospace classification blueprint.'}</p>
        </div>`;
    }).join('');

    this.elDockBody.innerHTML = `
      <div class="dock-toolbar">
        <span class="dock-summary">Mecha Codex · Permanent Global Bonus: +${globalBonus}% Speed & Payout</span>
      </div>
      ${cards}`;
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
        <h2 class="modal-title">Hangar Settings</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <div class="settings-row">
        <span>Display Theme</span>
        <div class="seg-btns">
          <button id="set-light" class="seg-btn ${st.theme === 'light' ? 'active' : ''}">Light</button>
          <button id="set-dark" class="seg-btn ${st.theme === 'dark' ? 'active' : ''}">Dark</button>
        </div>
      </div>
      <div class="settings-row">
        <span>Mechanical SFX (${Math.round(st.sfxVolume * 100)}%)</span>
        <input id="set-sfx" type="range" min="0" max="100" value="${Math.round(st.sfxVolume * 100)}" />
      </div>
      <div class="settings-row">
        <span>Hangar Ambience (${Math.round(st.ambienceVolume * 100)}%)</span>
        <input id="set-amb" type="range" min="0" max="100" value="${Math.round(st.ambienceVolume * 100)}" />
      </div>
      <div class="settings-row">
        <span>Mute All Audio</span>
        <button id="set-mute" class="seg-btn ${st.muted ? 'active' : ''}">${st.muted ? 'MUTED' : 'SOUND ON'}</button>
      </div>
      <div class="settings-row">
        <span>Haptic Feedback</span>
        <button id="set-haptics" class="seg-btn ${st.haptics ? 'active' : ''}">${st.haptics ? 'ON' : 'OFF'}</button>
      </div>
      <div class="settings-row">
        <span>Battery Saver Mode</span>
        <button id="set-battery" class="seg-btn ${st.batterySaver ? 'active' : ''}">${st.batterySaver ? 'ON' : 'OFF'}</button>
      </div>
      <div style="margin-top:12px;">
        <button id="set-remove-ads" class="btn-primary" ${removeAds ? 'disabled' : ''}>
          ${removeAds ? '✓ REMOVE ADS ACTIVE' : 'REMOVE ADS — USD 4.99'}
        </button>
      </div>
      <div class="modal-btn-row">
        <button id="set-restore" class="btn-secondary">Restore Purchase</button>
        <button id="set-about" class="btn-secondary">About F7 Dev</button>
        <button id="set-rate" class="btn-secondary">Rate Game ★</button>
        <button id="set-share" class="btn-secondary">Share Hangar</button>
      </div>
      <div style="margin-top:10px;">
        <button id="set-reset" class="btn-secondary" style="color:#ef4444;">Reset Save Data</button>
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
        <h2 class="modal-title">About Mecha Forge</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;background:#07060C;padding:12px;border-radius:12px;">
        <img src="./assets/brand/f7_mark.svg" alt="F7 Developer" style="width:44px;height:44px;" />
        <div>
          <div style="font-family:'Rajdhani',sans-serif;font-weight:700;font-size:18px;color:#FFFFFF;">F7 DEVELOPER</div>
          <div style="font-size:11px;color:#94A3B8;">Mecha Forge: Hangar Idle · v1.0.0</div>
        </div>
      </div>
      <p class="justified-copy">
        Mecha Forge: Hangar Idle is a high-craft 2D portrait idle simulation crafted by F7 Developer. Command automated welding gantries, deploy hovering cargo drones, overclock your reactor conduits, and launch six distinct industrial mecha classes into orbit.
      </p>
      <p class="justified-copy">
        Designed with clean mechanical acoustics, fair milestone progression with zero pay-to-win gambling mechanics, full offline shift support, and reliable dual-slot save protection for smooth 60 FPS play across Android devices.
      </p>
      <div class="modal-btn-row">
        <button id="about-rate" class="btn-primary">Rate on Google Play</button>
        <button id="about-back" class="btn-secondary">Back to Settings</button>
      </div>
    `);
    document.getElementById('about-rate')!.onclick = () => void f7Bridge.rateApp();
    document.getElementById('about-back')!.onclick = () => this.openSettingsModal();
  }

  private openShopModal(): void {
    const owned = this.engine.state.removeAdsOwned;
    this.openModal(`
      <div class="modal-header">
        <h2 class="modal-title">Hangar Boosts & Store</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <p class="justified-copy">
        Accelerate bay operations with optional Rewarded Video boosts, or upgrade once to Remove Ads permanently across all banners and launch breaks.
      </p>
      <div class="card-compact" style="margin-bottom:8px;">
        <img src="./assets/ui/icon_shield_noads.png" alt="VIP" style="width:42px;height:42px;object-fit:contain;" />
        <div style="flex:1;">
          <div class="upg-name">Remove All Forced Ads</div>
          <div class="dock-summary">No Banner or Launch Break Ads forever · $4.99</div>
        </div>
        <button id="shop-buy-noads" class="buy-btn" ${owned ? 'disabled' : ''}>
          <span>${owned ? 'OWNED' : '$4.99'}</span>
          <span class="buy-sub">ONE-TIME</span>
        </button>
      </div>
      <div class="card-compact" style="margin-bottom:8px;">
        <img src="./assets/ui/icon_shop.png" alt="Boost" style="width:42px;height:42px;object-fit:contain;" />
        <div style="flex:1;">
          <div class="upg-name">2x Welding Speed (10m)</div>
          <div class="dock-summary">Doubles all welding arms, drones, and tap output.</div>
        </div>
        <button id="shop-ad-boost" class="buy-btn blue">
          <span>FREE</span>
          <span class="buy-sub">WATCH AD</span>
        </button>
      </div>
      <div class="card-compact" style="margin-bottom:10px;">
        <img src="./assets/ui/icon_rocket.png" alt="Launch" style="width:42px;height:42px;object-fit:contain;" />
        <div style="flex:1;">
          <div class="upg-name">Instant Mecha Launch</div>
          <div class="dock-summary">Completes the active mecha frame to 100% immediately.</div>
        </div>
        <button id="shop-ad-launch" class="buy-btn green">
          <span>LAUNCH</span>
          <span class="buy-sub">WATCH AD</span>
        </button>
      </div>
      <button id="shop-restore" class="btn-secondary">Restore Purchase</button>
    `);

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

    const cells = DAILY_REWARDS.map((r, idx) => {
      const isCurrent = idx === curIdx && canClaim;
      const isPast = idx < curIdx;
      return `
        <div class="daily-cell ${idx === 6 ? 'day7' : ''} ${isCurrent ? 'current' : ''} ${isPast ? 'claimed' : ''}">
          <div style="font-family:'Rajdhani',sans-serif;font-weight:700;font-size:13px;">${r.title}</div>
          <div style="font-weight:700;color:var(--accent-blue);margin-top:3px;">${r.label}</div>
          <div style="font-size:10px;color:var(--text-dim);margin-top:2px;">${isPast ? '✓ Claimed' : isCurrent ? 'READY' : 'Locked'}</div>
        </div>`;
    }).join('');

    this.openModal(`
      <div class="modal-header">
        <h2 class="modal-title">7-Day Daily Supply Rewards</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <p class="justified-copy">
        Check in to Hangar Bay 07 every day to receive escalating Alloy shipments, Orbital Blueprints, and Hyper-Weld Frenzy batteries.
      </p>
      <div class="daily-grid">${cells}</div>
      <button id="btn-claim-daily" class="btn-primary" ${canClaim ? '' : 'disabled'}>
        ${canClaim ? `CLAIM ${DAILY_REWARDS[curIdx].title.toUpperCase()} REWARD` : 'COME BACK TOMORROW'}
      </button>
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
      return `
        <div class="card-compact" style="margin-bottom:6px;">
          <div style="flex:1; min-width:0;">
            <div class="upg-head">
              <span class="upg-name">${a.name}</span>
              <span class="upg-stat">${prog}/${a.target}</span>
            </div>
            <p class="card-desc">${a.description}</p>
          </div>
          <button class="buy-btn ${claimed ? '' : 'green'}" data-ach="${a.id}" ${ready ? '' : 'disabled'}>
            <span>${claimed ? 'DONE' : `+${a.rewardBlueprints} BP`}</span>
            <span class="buy-sub">${claimed ? 'CLAIMED' : ready ? 'CLAIM' : 'LOCKED'}</span>
          </button>
        </div>`;
    }).join('');

    this.openModal(`
      <div class="modal-header">
        <h2 class="modal-title">Hangar Achievements</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      ${items}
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
      <div style="text-align:center;margin-bottom:8px;">
        <img src="./assets/ui/icon_crate.png" alt="Supply Crate" style="width:68px;height:68px;" />
        <div style="font-family:'Rajdhani',sans-serif;font-weight:700;font-size:20px;color:var(--accent-orange);">${pop.baseValueLabel}</div>
      </div>
      <p class="justified-copy">${pop.description}</p>
      <div class="modal-btn-row">
        <button id="airdrop-claim-1x" class="btn-secondary">Claim 1x</button>
        <button id="airdrop-claim-2x" class="btn-primary">Watch Ad · 2x Reward!</button>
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
        <h2 class="modal-title">Night Shift Complete!</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <p class="justified-copy">
        While you were away for <strong>${formatDuration(rep.cappedSec)}</strong>, your autonomous welding arms and cargo drones kept Bay 07 operating smoothly${rep.mechsLaunched > 0 ? ` and launched ${rep.mechsLaunched} mecha(s)` : ''}.
      </p>
      <div style="text-align:center;padding:10px;background:var(--bg-card);border:1.5px solid var(--border);border-radius:12px;margin-bottom:12px;">
        <img src="./assets/ui/icon_alloy.png" alt="Alloy" style="width:42px;height:42px;" />
        <div style="font-family:'Rajdhani',sans-serif;font-weight:700;font-size:26px;color:var(--accent-orange);">+${formatNumber(rep.alloyEarned)} Alloy</div>
      </div>
      <div class="modal-btn-row">
        <button id="off-claim-1x" class="btn-secondary">Collect</button>
        <button id="off-claim-2x" class="btn-primary">Watch Ad · 2x Alloy!</button>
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
        <h2 class="modal-title">Confirm Orbital Prestige</h2>
        <button class="modal-close" aria-label="Close">✕</button>
      </div>
      <p class="justified-copy">
        Rebooting Hangar Bay 07 resets your current Alloy and bay upgrade levels in exchange for <strong>+${bp} Orbital Blueprints</strong>. Your Blueprints, Tech Tree upgrades, Specialist Engineer Bots, Mecha Codex bonuses, and Achievements are kept permanently!
      </p>
      <div class="modal-btn-row">
        <button id="prest-cancel" class="btn-secondary">Not Yet</button>
        <button id="prest-go" class="btn-primary btn-blue">Claim +${bp} Blueprints</button>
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
     3-STEP INTERACTIVE ONBOARDING
     ========================================================= */
  private renderOnboarding(): void {
    const steps = [
      {
        title: 'Welcome to Hangar Bay 07',
        body: 'Tap anywhere on the sunlit mecha bay to fire manual arc welds and build your Overclock Combo multiplier up to 5x! Watch your Scout MK-I assemble visibly across 6 mechanical stages.',
        cta: 'Next: Hangar Automation',
      },
      {
        title: 'Upgrade & Hit Milestone Spikes',
        body: 'Invest Alloy Credits in Welding Arms, Cargo Drones, and your Conveyor Belt below. Every Lv.10, 25, 50, and 100 unlocks explosive 2x–3x output spikes and deploys extra units right inside the bay!',
        cta: 'Next: Dramatic Launch Payouts',
      },
      {
        title: 'Launch, Spot Hotspots & Prestige',
        body: 'At 100%, the armored blast doors slide open and your finished mecha rockets into orbit for a huge Alloy payout! Tap glowing Hotspots (+10% burst) and Supply Air-Drop Drones whenever they appear.',
        cta: 'Start Forging!',
      },
    ];
    const step = steps[this.onboardingStep];
    this.elOnboarding.classList.remove('hidden');
    this.elOnboarding.innerHTML = `
      <div class="onboarding-card">
        <span class="onb-step-pill">BRIEFING ${this.onboardingStep + 1} / 3</span>
        <h2 class="modal-title" style="margin-bottom:8px;">${step.title}</h2>
        <p class="justified-copy">${step.body}</p>
        <button id="onb-next" class="btn-primary">${step.cta}</button>
      </div>
    `;
    document.getElementById('onb-next')!.onclick = () => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      if (this.onboardingStep < 2) {
        this.onboardingStep++;
        this.renderOnboarding();
      } else {
        this.engine.state.onboardingDone = true;
        this.engine.saveNow();
        this.elOnboarding.classList.add('hidden');
        if (this.engine.canClaimDailyReward()) {
          this.openDailyModal();
        }
      }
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

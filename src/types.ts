export type ThemeMode = 'light' | 'dark';
export type ViewMode = 'hangar' | 'battle';
export type DockTab = 'upgrades' | 'armory' | 'tech' | 'contracts';
export type ArmorySubTab = 'weapons' | 'squad' | 'codex';
export type UpgradeId = 'welder' | 'drone' | 'conveyor' | 'reactor' | 'foundry';
export type BotId = 'sparky' | 'magneto' | 'vulcan';
export type TechBranch = 'speed' | 'automation' | 'contracts';
export type WeaponSlot = 'primary' | 'support';
export type WeaponId = 'gatling' | 'railgun' | 'blade' | 'missiles' | 'repair' | 'shield';
export type BattleSkillId = 'missile' | 'beam' | 'parry';
export type EnemyKind = 'drone' | 'walker' | 'gunship' | 'boss_krab' | 'boss_aegis' | 'boss_leviathan';

export type LaunchPhase =
  | 'assembling'
  | 'ready_ignite'
  | 'doors_opening'
  | 'igniting'
  | 'liftoff'
  | 'dropping_next';

export interface MechaClassDef {
  id: number;
  key: string;
  name: string;
  subtitle: string;
  workRequired: number;
  basePayout: number;
  unlockLaunches: number;
  accentColor: string;
  lore: string;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  icon: string;
  baseCost: number;
  costGrowth: number;
  baseWorkPerSec: number;
  baseTapPower: number;
  globalSpeedPctPerLv: number;
  globalPayoutPctPerLv: number;
  description: string;
}

export interface TechNodeDef {
  id: string;
  branch: TechBranch;
  name: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  description: string;
  effectLabel: (lv: number) => string;
}

export interface EngineerBotDef {
  id: BotId;
  name: string;
  title: string;
  unlockLaunches: number;
  passiveDesc: string;
  skillName: string;
  skillDesc: string;
  durationSec: number;
  cooldownSec: number;
  accentColor: string;
}

export interface ContractDef {
  id: string;
  title: string;
  type: 'launches' | 'taps' | 'hotspots' | 'upgrades' | 'airdrops' | 'class_launch' | 'alloy_earned' | 'battle_wave' | 'bosses';
  target: number;
  targetClassId?: number;
  rewardAlloy: number;
  rewardBlueprints: number;
}

export interface WeaponDef {
  id: WeaponId;
  slot: WeaponSlot;
  name: string;
  icon: string;
  roleTag: string;
  unlockWave: number;
  baseCost: number;
  costGrowth: number;
  atkMultiplier: number; // multiplies squad base ATK
  fireIntervalSec: number;
  critChance: number;
  specialLabel: string;
}

export interface BossDef {
  kind: 'boss_krab' | 'boss_aegis' | 'boss_leviathan';
  name: string;
  title: string;
  accentColor: string;
}

export interface PrecisionLockState {
  active: boolean;
  cursor: number; // 0..1 sweeping
  dir: 1 | -1;
  sweetMin: number;
  sweetMax: number;
  timeLeft: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  metric: 'totalLaunches' | 'totalTaps' | 'totalHotspots' | 'totalPrestiges' | 'highestClass' | 'totalUpgrades' | 'totalAirdrops' | 'maxCombo';
  target: number;
  rewardBlueprints: number;
}

export interface DailyRewardDef {
  day: number;
  title: string;
  type: 'alloy_mult' | 'blueprints' | 'frenzy' | 'mega_pack';
  amount: number;
  label: string;
}

export interface SettingsState {
  theme: ThemeMode;
  sfxVolume: number;      // 0..1
  ambienceVolume: number; // 0..1
  muted: boolean;
  haptics: boolean;
  batterySaver: boolean;
}

export interface HotspotState {
  active: boolean;
  xNorm: number; // relative to mecha center (-0.28..0.28)
  yNorm: number; // relative to mecha height (0.18..0.78)
  timeLeft: number;
  maxTime: number;
}

export interface AirdropState {
  active: boolean;
  xNorm: number; // -0.15 -> 1.15
  yNorm: number; // 0.16..0.26
  dir: 1 | -1;
  rewardType: 'frenzy' | 'alloy_surge' | 'progress_boost';
}

export interface PendingAirdropPopup {
  rewardType: 'frenzy' | 'alloy_surge' | 'progress_boost';
  title: string;
  description: string;
  baseValueLabel: string;
  alloyAmount: number;
}

export interface OfflineEarningsReport {
  elapsedSec: number;
  cappedSec: number;
  alloyEarned: number;
  mechsLaunched: number;
}

export interface GameState {
  version: number;
  alloy: number;
  lifetimeAlloyInRun: number;
  lifetimeAlloyTotal: number;
  blueprints: number;
  totalBlueprintsEarned: number;

  // Current Bay Assembly
  currentClassId: number;
  selectedClassId: number; // highest unlocked or player-selected
  currentWork: number;
  isPrototypeOrder: boolean;
  launchPhase: LaunchPhase;
  launchPhaseTimer: number;
  pendingPayout: number;
  pendingBlueprints: number;

  // Upgrades
  upgrades: Record<UpgradeId, number>;

  // Prestige Tech Tree
  tech: Record<string, number>;
  autoBuyersEnabled: boolean;
  totalPrestiges: number;

  // Engineer Bots
  botCooldowns: Record<BotId, number>;
  botActiveTimers: Record<BotId, number>;
  doubleLaunchArmed: boolean;

  // Active Timed Buffs & Skill Challenge Mechanics
  adBoostTimer: number;       // 2x Welding Boost (10m)
  frenzyTimer: number;        // 3x Hyper-Weld Frenzy (30s)
  comboHeat: number;          // 0..100 (Sweet Spot 65..92 = Peak Overclock!)
  comboDecayDelay: number;
  overheatTimer: number;      // >0 if pushed past 100% heat (2.4s steam vent)
  rushTimer: number;          // >0 during Timed Rush Order challenge
  rushMaxTime: number;
  rushStreak: number;         // consecutive Rush wins (0..5)
  perfectLaunchBonus: boolean;

  // Progression & Stats
  totalLaunches: number;
  runLaunches: number;
  launchesSinceAd: number;
  classLaunches: Record<number, number>;
  codexClaimedTier: Record<number, number>; // 0..3 milestones claimed per class
  totalTaps: number;
  totalHotspots: number;
  totalAirdrops: number;
  totalUpgradesBought: number;
  maxComboReached: number;

  // LIVE BATTLE, BOSS RAID, MODULAR WEAPONS & ACTIVE SQUAD
  battleWave: number;
  highestWave: number;
  bossesDefeated: number;
  enemiesDefeated: number;
  perfectParries: number;
  masterworkStacks: number;
  masterworkCurrent: boolean;
  equippedPrimary: WeaponId;
  equippedSupport: WeaponId;
  weaponLevels: Record<WeaponId, number>;
  activeSquad: number[]; // up to 3 unlocked mecha class IDs
  battleSkillCooldowns: Record<BattleSkillId, number>;

  // Contracts & Achievements & Daily Rewards
  completedContracts: string[];
  activeContractIds: string[];
  claimedAchievements: string[];
  dailyStreak: number; // 0..7
  lastDailyClaimDate: string; // YYYY-MM-DD

  // Meta / F7 Standards
  onboardingDone: boolean;
  removeAdsOwned: boolean;
  settings: SettingsState;
  lastSavedAt: number;
  createdAt: number;
}

export interface GameVisualEvent {
  type:
    | 'tap'
    | 'stage_up'
    | 'hotspot_hit'
    | 'launch_start'
    | 'launch_liftoff'
    | 'launch_payout'
    | 'upgrade_bought'
    | 'airdrop_claimed'
    | 'bot_skill'
    | 'toast';
  x?: number;
  y?: number;
  text?: string;
  amount?: number;
  color?: string;
  stage?: number;
  isGold?: boolean;
}

import { CONTRACTS } from '../data/gameData';
import type { GameState } from '../types';

const PRIMARY_KEY = 'mecha_forge_save_v1';
const BACKUP_KEY = 'mecha_forge_save_v1_backup';
const SAVE_VERSION = 1;

interface SaveEnvelope {
  v: number;
  checksum: number;
  data: GameState;
}

function computeChecksum(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createInitialGameState(): GameState {
  const now = Date.now();
  return {
    version: SAVE_VERSION,
    alloy: 0,
    lifetimeAlloyInRun: 0,
    lifetimeAlloyTotal: 0,
    blueprints: 0,
    totalBlueprintsEarned: 0,

    currentClassId: 0,
    selectedClassId: 0,
    currentWork: 0,
    isPrototypeOrder: false,
    launchPhase: 'assembling',
    launchPhaseTimer: 0,
    pendingPayout: 0,
    pendingBlueprints: 0,

    upgrades: {
      welder: 1,
      drone: 0,
      conveyor: 0,
      reactor: 0,
      foundry: 0,
    },

    tech: {},
    autoBuyersEnabled: true,
    totalPrestiges: 0,

    botCooldowns: { sparky: 0, magneto: 0, vulcan: 0 },
    botActiveTimers: { sparky: 0, magneto: 0, vulcan: 0 },
    doubleLaunchArmed: false,

    adBoostTimer: 0,
    frenzyTimer: 0,
    comboHeat: 0,
    comboDecayDelay: 0,
    overheatTimer: 0,
    rushTimer: 0,
    rushMaxTime: 40,
    rushStreak: 0,
    perfectLaunchBonus: false,

    totalLaunches: 0,
    runLaunches: 0,
    launchesSinceAd: 0,
    classLaunches: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    codexClaimedTier: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    totalTaps: 0,
    totalHotspots: 0,
    totalAirdrops: 0,
    totalUpgradesBought: 0,
    maxComboReached: 1,

    battleWave: 1,
    highestWave: 1,
    bossesDefeated: 0,
    enemiesDefeated: 0,
    perfectParries: 0,
    masterworkStacks: 0,
    masterworkCurrent: false,
    equippedPrimary: 'gatling',
    equippedSupport: 'missiles',
    weaponLevels: {
      gatling: 1,
      railgun: 0,
      blade: 0,
      missiles: 1,
      repair: 0,
      shield: 0,
    },
    activeSquad: [0],
    battleSkillCooldowns: { missile: 0, beam: 0, parry: 0 },

    completedContracts: [],
    activeContractIds: CONTRACTS.slice(0, 3).map((c) => c.id),
    claimedAchievements: [],
    dailyStreak: 0,
    lastDailyClaimDate: '',

    onboardingDone: false,
    removeAdsOwned: false,
    settings: {
      theme: 'light',
      sfxVolume: 0.78,
      ambienceVolume: 0.35,
      muted: false,
      haptics: true,
      batterySaver: false,
    },
    lastSavedAt: now,
    createdAt: now,
  };
}

function sanitizeLoadedState(raw: Partial<GameState>): GameState {
  const base = createInitialGameState();
  const merged: GameState = {
    ...base,
    ...raw,
    upgrades: { ...base.upgrades, ...(raw.upgrades ?? {}) },
    tech: { ...(raw.tech ?? {}) },
    botCooldowns: { ...base.botCooldowns, ...(raw.botCooldowns ?? {}) },
    botActiveTimers: { ...base.botActiveTimers, ...(raw.botActiveTimers ?? {}) },
    classLaunches: { ...base.classLaunches, ...(raw.classLaunches ?? {}) },
    codexClaimedTier: { ...base.codexClaimedTier, ...(raw.codexClaimedTier ?? {}) },
    weaponLevels: { ...base.weaponLevels, ...(raw.weaponLevels ?? {}) },
    battleSkillCooldowns: { ...base.battleSkillCooldowns, ...(raw.battleSkillCooldowns ?? {}) },
    activeSquad: Array.isArray(raw.activeSquad) && raw.activeSquad.length > 0 ? raw.activeSquad.slice(0, 3) : [0],
    settings: { ...base.settings, ...(raw.settings ?? {}) },
  };

  // Guard against NaN / negative numbers from corrupted storage
  const numFix = (v: number, fallback = 0) => (Number.isFinite(v) && v >= 0 ? v : fallback);
  merged.alloy = numFix(merged.alloy);
  merged.lifetimeAlloyInRun = numFix(merged.lifetimeAlloyInRun);
  merged.lifetimeAlloyTotal = numFix(merged.lifetimeAlloyTotal);
  merged.blueprints = numFix(merged.blueprints);
  merged.currentWork = numFix(merged.currentWork);
  merged.currentClassId = Math.max(0, Math.min(5, Math.floor(numFix(merged.currentClassId))));
  merged.selectedClassId = Math.max(0, Math.min(5, Math.floor(numFix(merged.selectedClassId))));
  merged.totalLaunches = Math.floor(numFix(merged.totalLaunches));
  merged.runLaunches = Math.floor(numFix(merged.runLaunches));
  if (merged.upgrades.welder < 1) merged.upgrades.welder = 1;
  // Reset any mid-launch transient phase cleanly on reload so player never stalls
  if (merged.launchPhase !== 'assembling') {
    if (merged.pendingPayout > 0) {
      merged.alloy += merged.pendingPayout;
      merged.lifetimeAlloyInRun += merged.pendingPayout;
      merged.lifetimeAlloyTotal += merged.pendingPayout;
      merged.pendingPayout = 0;
    }
    if (merged.pendingBlueprints > 0) {
      merged.blueprints += merged.pendingBlueprints;
      merged.totalBlueprintsEarned += merged.pendingBlueprints;
      merged.pendingBlueprints = 0;
    }
    merged.launchPhase = 'assembling';
    merged.launchPhaseTimer = 0;
    merged.currentWork = 0;
  }
  return merged;
}

function tryReadSlot(key: string): GameState | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const env = JSON.parse(raw) as SaveEnvelope;
    if (!env || typeof env !== 'object' || !env.data) return null;
    const serializedData = JSON.stringify(env.data);
    if (computeChecksum(serializedData) !== env.checksum) {
      return null;
    }
    return sanitizeLoadedState(env.data);
  } catch {
    return null;
  }
}

export function loadGameState(): { state: GameState; recoveredFromBackup: boolean; isNewSave: boolean } {
  const primary = tryReadSlot(PRIMARY_KEY);
  if (primary) {
    return { state: primary, recoveredFromBackup: false, isNewSave: false };
  }
  const backup = tryReadSlot(BACKUP_KEY);
  if (backup) {
    saveGameState(backup);
    return { state: backup, recoveredFromBackup: true, isNewSave: false };
  }
  return { state: createInitialGameState(), recoveredFromBackup: false, isNewSave: true };
}

export function saveGameState(state: GameState): boolean {
  try {
    state.lastSavedAt = Date.now();
    const serializedData = JSON.stringify(state);
    const env: SaveEnvelope = {
      v: SAVE_VERSION,
      checksum: computeChecksum(serializedData),
      data: state,
    };
    const payload = JSON.stringify(env);
    // Rotate previous good primary into backup before writing new primary
    const existingPrimary = localStorage.getItem(PRIMARY_KEY);
    if (existingPrimary) {
      localStorage.setItem(BACKUP_KEY, existingPrimary);
    }
    localStorage.setItem(PRIMARY_KEY, payload);
    if (!existingPrimary) {
      localStorage.setItem(BACKUP_KEY, payload);
    }
    return true;
  } catch {
    return false;
  }
}

export function wipeGameState(): void {
  try {
    localStorage.removeItem(PRIMARY_KEY);
    localStorage.removeItem(BACKUP_KEY);
  } catch {
    // ignore
  }
}

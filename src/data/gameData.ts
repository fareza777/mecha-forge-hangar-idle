import type {
  AchievementDef,
  BossDef,
  ContractDef,
  DailyRewardDef,
  EngineerBotDef,
  MechaClassDef,
  TechNodeDef,
  UpgradeDef,
  WeaponDef,
} from '../types';

export const MILESTONE_LEVELS = [10, 25, 50, 100, 150, 200] as const;

export const MECHA_CLASSES: MechaClassDef[] = [
  {
    id: 0,
    key: 'scout',
    name: 'Scout MK-I',
    subtitle: 'Light Industrial Recon Frame',
    workRequired: 120,
    basePayout: 160,
    unlockLaunches: 0,
    accentColor: '#F97316',
    lore: 'The agile workhorse of Orbital Bay 07. Engineered with modular white-titanium plating and rapid-weld joints, the Scout MK-I enters service in minutes and proves every new hangar calibration run.',
  },
  {
    id: 1,
    key: 'strider',
    name: 'Recon Strider',
    subtitle: 'High-Altitude Interceptor',
    workRequired: 2000,
    basePayout: 1100,
    unlockLaunches: 3,
    accentColor: '#0EA5E9',
    lore: 'Outfitted with twin dorsal sensor fins and cobalt-teal composite armor, the Recon Strider charts upper-atmosphere trade lanes and relays real-time telemetry directly back to the forge.',
  },
  {
    id: 2,
    key: 'vanguard',
    name: 'Heavy Vanguard',
    subtitle: 'Armored Orbital Bastion',
    workRequired: 18000,
    basePayout: 8500,
    unlockLaunches: 10,
    accentColor: '#2563EB',
    lore: 'Built around reinforced shield pauldrons and triple-redundant hydraulics, the Heavy Vanguard guards orbital construction docks against micro-meteorite storms and high-pressure debris fields.',
  },
  {
    id: 3,
    key: 'siege',
    name: 'Siege Walker',
    subtitle: 'Artillery Excavation Juggernaut',
    workRequired: 160000,
    basePayout: 65000,
    unlockLaunches: 24,
    accentColor: '#65A30D',
    lore: 'Twin dorsal plasma-bore cannons and seismic stabilizer boots allow the Siege Walker to clear asteroid quarries and anchor deep-space outposts across hostile frontier sectors.',
  },
  {
    id: 4,
    key: 'titan',
    name: 'Orbital Titan',
    subtitle: 'Aerospace Vernier Colossus',
    workRequired: 1500000,
    basePayout: 520000,
    unlockLaunches: 45,
    accentColor: '#4F46E5',
    lore: 'Constructed with four synchronized vernier thruster wings and a hyper-dense fusion core, the Orbital Titan bridges planetary hangars and deep-orbit relay stations in a single burn.',
  },
  {
    id: 5,
    key: 'dreadnought',
    name: 'Solar Dreadnought',
    subtitle: 'Flagship Radiant Sovereign',
    workRequired: 16000000,
    basePayout: 4800000,
    unlockLaunches: 75,
    accentColor: '#DC2626',
    lore: 'The crowning achievement of Hangar Engineering. Its radiant twelve-fin solar array harvests orbital starlight directly into thrust, commanding legendary contract payouts upon liftoff.',
  },
];

export const STAGE_NAMES = [
  'Empty Frame',
  'Legs & Chassis',
  'Torso & Core',
  'Arms & Guard',
  'Head & Visor',
  'Launch Ready',
] as const;

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'welder',
    name: 'Welding Arms',
    icon: './assets/ui/icon_welder.png',
    baseCost: 30,
    costGrowth: 1.15,
    baseWorkPerSec: 1.6,
    baseTapPower: 1.0,
    globalSpeedPctPerLv: 0,
    globalPayoutPctPerLv: 0,
    description: 'Adds articulated arc-welders & increases tap power. Visibly deploys extra arms at Lv.10, 25 & 50.',
  },
  {
    id: 'drone',
    name: 'Cargo Drones',
    icon: './assets/ui/icon_drone.png',
    baseCost: 110,
    costGrowth: 1.15,
    baseWorkPerSec: 4.5,
    baseTapPower: 0,
    globalSpeedPctPerLv: 0,
    globalPayoutPctPerLv: 0,
    description: 'Autonomous tilt-rotor drones hauling titanium alloy plates. More drones fly in the bay at milestones.',
  },
  {
    id: 'conveyor',
    name: 'Conveyor Feed',
    icon: './assets/ui/icon_conveyor.png',
    baseCost: 380,
    costGrowth: 1.15,
    baseWorkPerSec: 12.0,
    baseTapPower: 0,
    globalSpeedPctPerLv: 0,
    globalPayoutPctPerLv: 0,
    description: 'High-speed bottom assembly belt feeding servos, pistons, and reactor cells nonstop.',
  },
  {
    id: 'reactor',
    name: 'Fusion Reactor',
    icon: './assets/ui/icon_reactor.png',
    baseCost: 1200,
    costGrowth: 1.24,
    baseWorkPerSec: 22.0,
    baseTapPower: 1.0,
    globalSpeedPctPerLv: 8,
    globalPayoutPctPerLv: 0,
    description: 'Supercharges hangar conduits, boosting ALL assembly speed by +8% per level plus milestone spikes.',
  },
  {
    id: 'foundry',
    name: 'Alloy Foundry',
    icon: './assets/ui/icon_foundry.png',
    baseCost: 2200,
    costGrowth: 1.26,
    baseWorkPerSec: 0,
    baseTapPower: 0,
    globalSpeedPctPerLv: 0,
    globalPayoutPctPerLv: 14,
    description: 'Refines aerospace-grade plating, raising EVERY Mecha launch payout by +14% per level.',
  },
];

export const TECH_NODES: TechNodeDef[] = [
  // Branch 1: Speed & Overclock
  {
    id: 'turbo_servos',
    branch: 'speed',
    name: 'Turbo Servos',
    maxLevel: 10,
    baseCost: 2,
    costStep: 2,
    description: 'Upgrades gantry actuators for permanently faster hangar-wide assembly.',
    effectLabel: (lv) => `+${lv * 25}% All Weld Speed`,
  },
  {
    id: 'hyper_capacitor',
    branch: 'speed',
    name: 'Hyper-Capacitor',
    maxLevel: 3,
    baseCost: 4,
    costStep: 4,
    description: 'Raises maximum Overclock Combo multiplier from 5x up to 8x.',
    effectLabel: (lv) => `Max Combo ${5 + lv}x`,
  },
  {
    id: 'plasma_arcs',
    branch: 'speed',
    name: 'Plasma Hotspots',
    maxLevel: 5,
    baseCost: 3,
    costStep: 3,
    description: 'Hotspot Repair bursts deliver extra assembly completion per tap.',
    effectLabel: (lv) => `+${10 + lv * 2}% Hotspot Burst`,
  },
  {
    id: 'thermal_venting',
    branch: 'speed',
    name: 'Thermal Venting',
    maxLevel: 4,
    baseCost: 3,
    costStep: 3,
    description: 'Extends Overclock Combo hold time so high multipliers stay active longer.',
    effectLabel: (lv) => `+${(lv * 0.6).toFixed(1)}s Combo Hold`,
  },
  {
    id: 'quick_drop',
    branch: 'speed',
    name: 'Rapid Launch Cycle',
    maxLevel: 3,
    baseCost: 5,
    costStep: 5,
    description: 'Accelerates blast-door hydraulics and next-frame drop speed.',
    effectLabel: (lv) => `-${lv * 15}% Launch Turnaround`,
  },

  // Branch 2: Automation & Auto-Buyers
  {
    id: 'auto_weld',
    branch: 'automation',
    name: 'Auto-Weld Drone',
    maxLevel: 5,
    baseCost: 3,
    costStep: 3,
    description: 'Automatically performs rhythmic tap welds every second and feeds Overclock.',
    effectLabel: (lv) => `${lv * 2} Auto-Taps / sec`,
  },
  {
    id: 'auto_buy_basic',
    branch: 'automation',
    name: 'Auto-Buyer: Bay Arms',
    maxLevel: 1,
    baseCost: 5,
    costStep: 5,
    description: 'Automatically purchases affordable Welding Arms and Cargo Drones upgrades.',
    effectLabel: (lv) => (lv > 0 ? 'Active (Toggleable)' : 'Locked'),
  },
  {
    id: 'auto_buy_adv',
    branch: 'automation',
    name: 'Auto-Buyer: Core & Forge',
    maxLevel: 1,
    baseCost: 10,
    costStep: 10,
    description: 'Automatically upgrades Conveyor Feed, Fusion Reactor, and Alloy Foundry.',
    effectLabel: (lv) => (lv > 0 ? 'Active (Toggleable)' : 'Locked'),
  },
  {
    id: 'auto_hotspot',
    branch: 'automation',
    name: 'Optical Hotspot Scanner',
    maxLevel: 1,
    baseCost: 12,
    costStep: 12,
    description: 'Hangar sensors automatically weld any glowing Hotspot after 2 seconds.',
    effectLabel: (lv) => (lv > 0 ? 'Auto-Claim Enabled' : 'Locked'),
  },
  {
    id: 'offline_shift',
    branch: 'automation',
    name: 'Extended Night Shift',
    maxLevel: 4,
    baseCost: 3,
    costStep: 3,
    description: 'Expands offline progression cap from 8 hours up to 12 hours.',
    effectLabel: (lv) => `${8 + lv}h Offline Cap`,
  },

  // Branch 3: Mega-Contracts & Value
  {
    id: 'high_margin',
    branch: 'contracts',
    name: 'High-Margin Contracts',
    maxLevel: 10,
    baseCost: 2,
    costStep: 2,
    description: 'Negotiates premium orbital aerospace rates for every completed mecha.',
    effectLabel: (lv) => `+${lv * 35}% Launch Payout`,
  },
  {
    id: 'proto_priority',
    branch: 'contracts',
    name: 'Prototype Priority',
    maxLevel: 2,
    baseCost: 6,
    costStep: 8,
    description: 'Increases Gold Prototype Order frequency (every 5th -> 4th -> 3rd launch).',
    effectLabel: (lv) => `Every ${5 - lv}th Mecha Gold`,
  },
  {
    id: 'bp_refinery',
    branch: 'contracts',
    name: 'Blueprint Refinery',
    maxLevel: 6,
    baseCost: 4,
    costStep: 4,
    description: 'Extracts extra Orbital Blueprints whenever you Prestige or finish Prototypes.',
    effectLabel: (lv) => `+${lv * 25}% Blueprints`,
  },
  {
    id: 'salvage_dividend',
    branch: 'contracts',
    name: 'Starter Grant',
    maxLevel: 5,
    baseCost: 3,
    costStep: 4,
    description: 'Start every fresh Prestige run with immediate Alloy reserves for rapid ramp-up.',
    effectLabel: (lv) => `Start w/ ${lv * 400} Alloy`,
  },
  {
    id: 'orbital_prestige',
    branch: 'contracts',
    name: 'Orbital Supremacy',
    maxLevel: 5,
    baseCost: 8,
    costStep: 8,
    description: 'Multiplies both Weld Speed and Mecha Payout across all tiers.',
    effectLabel: (lv) => `+${lv * 50}% Speed & Value`,
  },
];

export const ENGINEER_BOTS: EngineerBotDef[] = [
  {
    id: 'sparky',
    name: 'SPARKY',
    title: 'Arc-Weld Specialist',
    unlockLaunches: 4,
    passiveDesc: '+15% Passive & Tap Weld Speed',
    skillName: 'Turbo Crane',
    skillDesc: '4x Hangar Assembly Speed for 20s',
    durationSec: 20,
    cooldownSec: 85,
    accentColor: '#F59E0B',
  },
  {
    id: 'magneto',
    name: 'MAGNETO',
    title: 'Alloy Salvage Specialist',
    unlockLaunches: 12,
    passiveDesc: '+20% All Mecha Launch Payouts',
    skillName: 'Magnetic Salvage',
    skillDesc: 'Instant 45% Mecha Payout Alloy Drop',
    durationSec: 1,
    cooldownSec: 110,
    accentColor: '#14B8A6',
  },
  {
    id: 'vulcan',
    name: 'VULCAN',
    title: 'Launch Booster Specialist',
    unlockLaunches: 25,
    passiveDesc: '+25% Tap & Hotspot Power',
    skillName: 'Double Launch',
    skillDesc: 'Next Mecha pays 2x Alloy & +2 Launches',
    durationSec: 1,
    cooldownSec: 150,
    accentColor: '#EF4444',
  },
];

export const CONTRACTS: ContractDef[] = [
  { id: 'c_launch_1', title: 'Launch Scout MK-I', type: 'launches', target: 1, rewardAlloy: 120, rewardBlueprints: 1 },
  { id: 'c_wave_2', title: 'Clear Battle Wave 2', type: 'battle_wave', target: 2, rewardAlloy: 240, rewardBlueprints: 1 },
  { id: 'c_tap_25', title: 'Tap-Weld 25x', type: 'taps', target: 25, rewardAlloy: 90, rewardBlueprints: 0 },
  { id: 'c_upg_5', title: 'Buy 5 Upgrades', type: 'upgrades', target: 5, rewardAlloy: 180, rewardBlueprints: 1 },
  { id: 'c_boss_1', title: 'Defeat 1 Colossal Boss', type: 'bosses', target: 1, rewardAlloy: 950, rewardBlueprints: 3 },
  { id: 'c_launch_3', title: 'Launch 3 Mechas', type: 'launches', target: 3, rewardAlloy: 420, rewardBlueprints: 1 },
  { id: 'c_hot_2', title: 'Fix 2 Hotspots', type: 'hotspots', target: 2, rewardAlloy: 500, rewardBlueprints: 1 },
  { id: 'c_strider_1', title: 'Launch Recon Strider', type: 'class_launch', targetClassId: 1, target: 1, rewardAlloy: 1200, rewardBlueprints: 2 },
  { id: 'c_upg_15', title: 'Buy 15 Upgrades', type: 'upgrades', target: 15, rewardAlloy: 1500, rewardBlueprints: 2 },
  { id: 'c_air_1', title: 'Catch 1 Air-Drop', type: 'airdrops', target: 1, rewardAlloy: 1800, rewardBlueprints: 2 },
  { id: 'c_launch_8', title: 'Launch 8 Mechas', type: 'launches', target: 8, rewardAlloy: 3500, rewardBlueprints: 3 },
  { id: 'c_tap_150', title: 'Tap-Weld 150x', type: 'taps', target: 150, rewardAlloy: 4200, rewardBlueprints: 2 },
  { id: 'c_vanguard_1', title: 'Launch Heavy Vanguard', type: 'class_launch', targetClassId: 2, target: 1, rewardAlloy: 9000, rewardBlueprints: 4 },
  { id: 'c_hot_8', title: 'Fix 8 Hotspots', type: 'hotspots', target: 8, rewardAlloy: 12000, rewardBlueprints: 3 },
  { id: 'c_upg_40', title: 'Buy 40 Upgrades', type: 'upgrades', target: 40, rewardAlloy: 18000, rewardBlueprints: 4 },
  { id: 'c_launch_18', title: 'Launch 18 Mechas', type: 'launches', target: 18, rewardAlloy: 32000, rewardBlueprints: 5 },
  { id: 'c_siege_1', title: 'Launch Siege Walker', type: 'class_launch', targetClassId: 3, target: 1, rewardAlloy: 65000, rewardBlueprints: 6 },
  { id: 'c_air_5', title: 'Catch 5 Air-Drops', type: 'airdrops', target: 5, rewardAlloy: 80000, rewardBlueprints: 5 },
  { id: 'c_upg_80', title: 'Buy 80 Upgrades', type: 'upgrades', target: 80, rewardAlloy: 140000, rewardBlueprints: 7 },
  { id: 'c_launch_35', title: 'Launch 35 Mechas', type: 'launches', target: 35, rewardAlloy: 260000, rewardBlueprints: 8 },
  { id: 'c_titan_1', title: 'Launch Orbital Titan', type: 'class_launch', targetClassId: 4, target: 1, rewardAlloy: 450000, rewardBlueprints: 10 },
  { id: 'c_hot_25', title: 'Fix 25 Hotspots', type: 'hotspots', target: 25, rewardAlloy: 600000, rewardBlueprints: 9 },
  { id: 'c_launch_65', title: 'Launch 65 Mechas', type: 'launches', target: 65, rewardAlloy: 1600000, rewardBlueprints: 14 },
  { id: 'c_dread_1', title: 'Launch Solar Dread', type: 'class_launch', targetClassId: 5, target: 1, rewardAlloy: 3500000, rewardBlueprints: 20 },
  { id: 'c_launch_120', title: 'Launch 120 Mechas', type: 'launches', target: 120, rewardAlloy: 8000000, rewardBlueprints: 25 },
  { id: 'c_upg_200', title: 'Buy 200 Upgrades', type: 'upgrades', target: 200, rewardAlloy: 12000000, rewardBlueprints: 30 },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'a_first_launch', name: 'Liftoff!', description: 'Launch your very first completed Mecha.', metric: 'totalLaunches', target: 1, rewardBlueprints: 1 },
  { id: 'a_ten_launches', name: 'Assembly Line', description: 'Complete 10 total Mecha launches.', metric: 'totalLaunches', target: 10, rewardBlueprints: 3 },
  { id: 'a_fifty_launches', name: 'Orbital Fleet', description: 'Complete 50 total Mecha launches.', metric: 'totalLaunches', target: 50, rewardBlueprints: 8 },
  { id: 'a_hundred_launches', name: 'Titan Foundry', description: 'Complete 100 total Mecha launches.', metric: 'totalLaunches', target: 100, rewardBlueprints: 15 },
  { id: 'a_combo_5', name: 'Overclock Master', description: 'Reach a 5x Hyper-Weld Combo Multiplier.', metric: 'maxCombo', target: 5, rewardBlueprints: 2 },
  { id: 'a_taps_200', name: 'Master Welder', description: 'Perform 200 manual arc welds.', metric: 'totalTaps', target: 200, rewardBlueprints: 2 },
  { id: 'a_hotspots_10', name: 'Precision Arc', description: 'Repair 10 glowing Hotspot weld points.', metric: 'totalHotspots', target: 10, rewardBlueprints: 3 },
  { id: 'a_airdrops_5', name: 'Sky Logistics', description: 'Intercept 5 Supply Air-Drop Drones.', metric: 'totalAirdrops', target: 5, rewardBlueprints: 3 },
  { id: 'a_upg_50', name: 'Hangar Expansion', description: 'Purchase 50 total bay upgrades.', metric: 'totalUpgrades', target: 50, rewardBlueprints: 4 },
  { id: 'a_prestige_1', name: 'Orbital Reboot', description: 'Complete your first Orbital Prestige.', metric: 'totalPrestiges', target: 1, rewardBlueprints: 5 },
  { id: 'a_vanguard', name: 'Bastion Builder', description: 'Unlock the Heavy Vanguard class.', metric: 'highestClass', target: 2, rewardBlueprints: 4 },
  { id: 'a_dreadnought', name: 'Solar Sovereign', description: 'Unlock the Solar Dreadnought flagship.', metric: 'highestClass', target: 5, rewardBlueprints: 12 },
];

export const DAILY_REWARDS: DailyRewardDef[] = [
  { day: 1, title: 'Day 1', type: 'alloy_mult', amount: 2, label: '2x Mecha Alloy' },
  { day: 2, title: 'Day 2', type: 'blueprints', amount: 3, label: '3 Blueprints' },
  { day: 3, title: 'Day 3', type: 'frenzy', amount: 60, label: '60s 3x Frenzy' },
  { day: 4, title: 'Day 4', type: 'alloy_mult', amount: 4, label: '4x Mecha Alloy' },
  { day: 5, title: 'Day 5', type: 'blueprints', amount: 6, label: '6 Blueprints' },
  { day: 6, title: 'Day 6', type: 'frenzy', amount: 120, label: '2m 3x Frenzy' },
  { day: 7, title: 'Day 7', type: 'mega_pack', amount: 12, label: '12 BP + 5x Alloy' },
];

export const CODEX_MILESTONES = [
  { launches: 1, bonusPct: 10, label: '1 Launch (+10% All)' },
  { launches: 10, bonusPct: 25, label: '10 Launches (+25% All)' },
  { launches: 50, bonusPct: 50, label: '50 Launches (+50% All)' },
] as const;

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  return Math.floor(def.baseCost * Math.pow(def.costGrowth, currentLevel));
}

export function getUpgradeMilestoneMultiplier(level: number): number {
  let mult = 1;
  if (level >= 10) mult *= 2.0;
  if (level >= 25) mult *= 2.5;
  if (level >= 50) mult *= 3.0;
  if (level >= 100) mult *= 3.0;
  if (level >= 150) mult *= 3.0;
  if (level >= 200) mult *= 3.0;
  return mult;
}

export function getNextMilestone(level: number): { prev: number; next: number; multLabel: string } {
  let prev = 0;
  for (const m of MILESTONE_LEVELS) {
    if (level < m) {
      const multLabel = m === 10 ? '2x' : m === 25 ? '2.5x' : '3x';
      return { prev, next: m, multLabel };
    }
    prev = m;
  }
  const next = Math.floor(level / 50 + 1) * 50;
  return { prev: next - 50, next, multLabel: '3x' };
}

export function getTechNodeCost(def: TechNodeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}

export const WEAPONS: WeaponDef[] = [
  {
    id: 'gatling',
    slot: 'primary',
    name: 'Rotary Gatling',
    icon: './assets/weapons/wpn_gatling.png',
    roleTag: 'SWARM SHREDDER',
    unlockWave: 1,
    baseCost: 85,
    costGrowth: 1.38,
    atkMultiplier: 1.0,
    fireIntervalSec: 0.26,
    critChance: 0.14,
    specialLabel: 'Rapid kinetic burst',
  },
  {
    id: 'railgun',
    slot: 'primary',
    name: 'Hyper Railgun',
    icon: './assets/weapons/wpn_railgun.png',
    roleTag: 'BOSS PIERCER',
    unlockWave: 2,
    baseCost: 350,
    costGrowth: 1.42,
    atkMultiplier: 3.1,
    fireIntervalSec: 0.78,
    critChance: 0.28,
    specialLabel: '+45% vs Boss Armor',
  },
  {
    id: 'blade',
    slot: 'primary',
    name: 'Plasma Edge',
    icon: './assets/weapons/wpn_blade.png',
    roleTag: 'CRIT SHOCKWAVE',
    unlockWave: 5,
    baseCost: 1800,
    costGrowth: 1.44,
    atkMultiplier: 2.4,
    fireIntervalSec: 0.52,
    critChance: 0.48,
    specialLabel: '48% Crit · Cleave x2',
  },
  {
    id: 'missiles',
    slot: 'support',
    name: 'Homing Pod',
    icon: './assets/weapons/wpn_missiles.png',
    roleTag: 'AUTO VOLLEY',
    unlockWave: 1,
    baseCost: 110,
    costGrowth: 1.4,
    atkMultiplier: 1.75,
    fireIntervalSec: 2.2,
    critChance: 0.18,
    specialLabel: '2x Homing Rockets',
  },
  {
    id: 'repair',
    slot: 'support',
    name: 'Nano Repair',
    icon: './assets/weapons/wpn_repair.png',
    roleTag: 'SQUAD HEALER',
    unlockWave: 3,
    baseCost: 620,
    costGrowth: 1.42,
    atkMultiplier: 0.85,
    fireIntervalSec: 2.6,
    critChance: 0.1,
    specialLabel: 'Heals +14% Squad HP',
  },
  {
    id: 'shield',
    slot: 'support',
    name: 'Aegis Barrier',
    icon: './assets/weapons/wpn_shield.png',
    roleTag: 'PARRY GUARD',
    unlockWave: 6,
    baseCost: 2900,
    costGrowth: 1.45,
    atkMultiplier: 1.35,
    fireIntervalSec: 2.5,
    critChance: 0.24,
    specialLabel: '-35% Dmg · 4x Parry',
  },
];

export const BOSS_DEFS: BossDef[] = [
  {
    kind: 'boss_krab',
    name: 'IRON KRAB MK-IV',
    title: 'Six-Legged Siege Walker',
    accentColor: '#EF4444',
  },
  {
    kind: 'boss_aegis',
    name: 'AEGIS CANNON',
    title: 'Armored Fortress Dreadnought',
    accentColor: '#3B82F6',
  },
  {
    kind: 'boss_leviathan',
    name: 'ORBITAL LEVIATHAN',
    title: 'Solar Winged Super-Mech',
    accentColor: '#F59E0B',
  },
];

export function getWeaponUpgradeCost(def: WeaponDef, currentLevel: number): number {
  return Math.floor(def.baseCost * Math.pow(def.costGrowth, Math.max(0, currentLevel)));
}

export function getWeaponLevelMultiplier(level: number): number {
  if (level <= 0) return 0;
  return 1 + (level - 1) * 0.38;
}

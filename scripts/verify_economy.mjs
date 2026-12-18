// Tuned Economy & Pacing Verification (Minute 1 -> Week 4+ Multi-Prestige Arc)
const UPGRADES = {
  welder: { baseCost: 30, growth: 1.15, wps: 1.6, tap: 1.0 },
  drone: { baseCost: 110, growth: 1.15, wps: 4.5, tap: 0 },
  conveyor: { baseCost: 380, growth: 1.15, wps: 12.0, tap: 0 },
  reactor: { baseCost: 1200, growth: 1.24, wps: 22.0, tap: 1.0, speedPct: 0.08 },
  foundry: { baseCost: 2200, growth: 1.26, wps: 0, tap: 0, payPct: 0.14 },
};

const CLASSES = [
  { name: 'Scout MK-I', work: 240, pay: 160, unlock: 0 },
  { name: 'Recon Strider', work: 2000, pay: 1100, unlock: 3 },
  { name: 'Heavy Vanguard', work: 18000, pay: 8500, unlock: 10 },
  { name: 'Siege Walker', work: 160000, pay: 65000, unlock: 24 },
  { name: 'Orbital Titan', work: 1500000, pay: 520000, unlock: 45 },
  { name: 'Solar Dreadnought', work: 16000000, pay: 4800000, unlock: 75 },
];

const milestoneMult = (lv) => {
  let m = 1;
  if (lv >= 10) m *= 2.0;
  if (lv >= 25) m *= 2.5;
  if (lv >= 50) m *= 3.0;
  if (lv >= 100) m *= 3.0;
  return m;
};

const globalMilestoneMult = (lv) => {
  let m = 1;
  if (lv >= 10) m *= 1.5;
  if (lv >= 25) m *= 1.5;
  if (lv >= 50) m *= 2.0;
  if (lv >= 100) m *= 2.0;
  return m;
};

const cost = (u, lv) => Math.floor(u.baseCost * Math.pow(u.growth, lv));

let alloy = 0;
let work = 0;
let launches = 0;
let launchAnim = 0;
const lv = { welder: 1, drone: 0, conveyor: 0, reactor: 0, foundry: 0 };
const milestones = {};

for (let sec = 1; sec <= 3600; sec++) {
  if (launchAnim > 0) {
    launchAnim -= 1;
    continue;
  }
  const cls = [...CLASSES].reverse().find((c) => launches >= c.unlock);
  const speedMult = (1 + lv.reactor * 0.08) * globalMilestoneMult(lv.reactor);
  const payMult = (1 + lv.foundry * 0.14) * globalMilestoneMult(lv.foundry);
  const wps =
    (lv.welder * 1.6 * milestoneMult(lv.welder) +
      lv.drone * 4.5 * milestoneMult(lv.drone) +
      lv.conveyor * 12.0 * milestoneMult(lv.conveyor) +
      lv.reactor * 22.0 * globalMilestoneMult(lv.reactor) +
      0.5) *
    speedMult;
  const tapPower = (2.0 + lv.welder * 1.0 * milestoneMult(lv.welder)) * speedMult * 1.6;
  const tapsThisSec = sec <= 180 ? 1.0 : 0.25;
  work += wps + tapPower * tapsThisSec;

  if (work >= cls.work) {
    work = 0;
    launchAnim = 3;
    launches += 1;
    const isGold = launches % 5 === 0;
    alloy += Math.round(cls.pay * payMult * (isGold ? 3 : 1));
    if (!milestones[launches] && [1, 3, 10, 24, 45, 75].includes(launches)) {
      milestones[launches] = sec;
    }
  }

  for (const key of Object.keys(UPGRADES)) {
    const c = cost(UPGRADES[key], lv[key]);
    if (alloy >= c) {
      alloy -= c;
      lv[key] += 1;
    }
  }
}

console.log('=== 60-MINUTE RETENTION CURVE VERIFICATION ===');
console.log(`1st Launch (First-90s Hook): ${milestones[1]}s`);
console.log(`3rd Launch (Recon Strider): ${(milestones[3] / 60).toFixed(1)} min`);
console.log(`10th Launch (Heavy Vanguard + Prestige Unlock): ${milestones[10] ? (milestones[10] / 60).toFixed(1) + ' min' : '>60 min'}`);
console.log(`24th Launch (Siege Walker): ${milestones[24] ? (milestones[24] / 60).toFixed(1) + ' min' : '>60 min'}`);
console.log(`45th Launch (Orbital Titan): ${milestones[45] ? (milestones[45] / 60).toFixed(1) + ' min' : '>60 min (Prestige-driven!)'}`);
console.log(`75th Launch (Solar Dreadnought): ${milestones[75] ? (milestones[75] / 60).toFixed(1) + ' min' : '>60 min (Prestige-driven!)'}`);
console.log(`Total Launches at 60 min (Run 1, no Prestige): ${launches}`, lv);

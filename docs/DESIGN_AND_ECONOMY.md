# Mecha Forge: Hangar Idle — Architecture, Economy Math & Asset Manifest

## 1. System Architecture

- **Stack:** Vite + TypeScript + HTML5 High-DPI 2D Canvas (Diorama Engine) + Lightweight Reactive UI Layer + Capacitor Android Wrapper (APK/AAB + Web Export).
- **Package ID:** `com.f7developer.mechaforge`
- **Orientation:** Portrait (`9:16` responsive safe-area layout).
  - **Top 65%:** Live 60 FPS animated 2D Mecha Hangar diorama (Canvas 2D with DPR scaling, layered parallax sky, animated sliding roof blast doors, gantry scaffolding, warning beacons, robotic welding arms, flying cargo drones, supply air-drop drone, moving bottom conveyor belt, 6-stage modular mecha assembly, hotspot weld sparks, floating numbers, arcing alloy bolts, launch thruster flames, and screen shake).
  - **Bottom 35%:** Compact tabbed control dock (`Upgrades`, `Tech Tree`, `Contracts`, `Codex`) + top slim HUD bar (Alloy Credits, Orbital Blueprints, Active Mecha Class & Stage %, Overclock Combo Bar, Engineer Bot Skill Bar, Settings/Daily/Achievements/Shop icons).
- **Audio Architecture (Clean Mechanical SFX — Zero Instrumental BGM):**
  - Procedural Web Audio API sound synthesizer + ambient hangar ventilation/hydraulic hum (non-musical mechanical ambience).
  - Distinct SFX: welding spark crackle, heavy hydraulic clank, drone rotor buzz, tap wrench strike, combo chime (pure percussive metallic resonance), hotspot burst, supply crate pop, warning klaxon, blast-door grind, thruster ignition roar, and launch boom.
  - Separate Ambience & SFX volume sliders + Master Mute toggle in Settings.
- **Persistence & Reliability:**
  - Dual-slot localStorage save (`mecha_forge_save_v1` + `mecha_forge_save_v1_backup`) with SHA-like checksum/version validation, migration support, auto-save every 10 seconds, plus immediate save on `visibilitychange`, `pagehide`, `blur`, and Capacitor `appStateChange`.
  - Offline progression capped at 8 hours (expandable to 12 hours via Tech Tree), with summary modal + optional 2x Rewarded Ad.
- **F7 Developer Standards:**
  - Sequential Dual Splash Screen: (1) *Mecha Forge: Hangar Idle* illustrated title screen (1.8s, tap to skip) → (2) Official *F7 Developer* brand video splash (`f7_splash_portrait_720x1280_silent.mp4`, seamless `#07060C` handoff, tap to skip, 5s timeout).
  - Default English, Default Light Mode + Dark Mode toggle in Settings.
  - Justified narrative/description copy, crisp industrial-sans typography (`Rajdhani` / `Inter` / system fallback bundled locally so offline works 100%).
  - 3-step interactive Onboarding overlay (Tap to Weld → Upgrade Hangar Bays → Launch for Mega Payout).
  - AdMob (Banner above safe area, Interstitial on natural launch breaks every 4 launches never interrupting combos, Rewarded for 2x Offline, 2x Weld Boost 10m, Instant Launch, 2x Supply Drop) + Remove Ads IAP (USD 4.99 + Restore Purchase) + Rate, Share, About, Achievements, 7-Day Daily Rewards.

---

## 2. Economy Math Sheet (Minute 1 → Week 4+)

### Core Assembly Loop
Each Mecha requires **Work Units (`WU`)** to reach 100% assembly across 6 visible stages:
- Stage 0 (`0%–14%`): Empty Frame
- Stage 1 (`15%–34%`): Legs & Chassis
- Stage 2 (`35%–54%`): Torso & Reactor Core
- Stage 3 (`55%–74%`): Arms & Pauldrons
- Stage 4 (`75%–94%`): Head & Visor
- Stage 5 (`95%–100%`): Complete Mecha → Triggers **3.2s Dramatic Launch Sequence**!

### 6+ Distinct Mecha Classes (Escalating Tiers)
| Tier | Class Name | Required Work (WU) | Base Payout (Alloy) | Unlock Requirement |
|---:|---|---:|---:|---|
| 0 | **Scout MK-I** | 120 WU | 150 Alloy | Starter (0 Launches) |
| 1 | **Recon Strider** | 520 WU | 900 Alloy | 3 Launches |
| 2 | **Heavy Vanguard** | 2,400 WU | 5,400 Alloy | 10 Launches |
| 3 | **Siege Walker** | 11,500 WU | 34,000 Alloy | 22 Launches |
| 4 | **Orbital Titan** | 58,000 WU | 230,000 Alloy | 40 Launches |
| 5 | **Solar Dreadnought** | 300,000 WU | 1,650,000 Alloy | 65 Launches |

- **Prototype Gold Order:** Every 5th launch is automatically a **Gold Prototype Order** (`+25%` WU required, **3x Alloy Payout**, + guaranteed **Orbital Blueprint** bonus!).
- **First-90-Seconds Hook Verification:**
  - Base passive rate at start: Lv.1 Welding Arm (`1.5 WU/s`) + Lv.1 Conveyor (`0.5 WU/s`) = `2.0 WU/s`.
  - Base tap power: `3.0 WU/tap`, scaling up to `5x` (`15 WU/tap`) with Overclock Combo Meter!
  - Plus Hotspot Repair (+10% = +12 WU per tap).
  - First Scout MK-I (120 WU):
    - Pure idle: `60 seconds`!
    - Casual tapping (1–2 taps/sec + 1 early upgrade at 30 Alloy): **35–55 seconds** to witness the first full Launch Sequence!
  - Second & Third launches happen in minutes 2–4, unlocking **Recon Strider** right around Minute 4–5!

### Hangar Upgrades & Milestone Spikes
Cost formula: `cost(n) = floor(baseCost * 1.15^n)`
Milestone Multiplier Spikes (applied cumulatively on each upgrade):
- **Lv.10:** `2.0x` output
- **Lv.25:** `2.5x` output
- **Lv.50:** `3.0x` output
- **Lv.100:** `3.0x` output
- **Lv.150 / 200:** `3.0x` output each

| Upgrade | Base Cost | Base Effect | Visual Hangar Evolution |
|---|---:|---|---|
| **Welding Arms** | 25 Alloy | +1.5 WU/s + 1.0 Tap WU | Lv.1: 1 Arm → Lv.10: 2 Arms → Lv.25: 3 Arms → Lv.50: 4 Dual-Arc Arms |
| **Cargo Drones** | 60 Alloy | +4.0 WU/s | Lv.1: 1 Drone → Lv.10: 2 Drones → Lv.25: 3 Drones → Lv.50: 4 Heavy Drones |
| **Conveyor Feed** | 140 Alloy | +10.0 WU/s + Faster Belt | Belt speed & alloy crate density visibly accelerate; Lv.10/25/50 add high-grade cores |
| **Fusion Reactor** | 380 Alloy | +15% Global Weld Speed & Payout | Reactor core conduits glow brighter + higher energy pulse rate |
| **Alloy Foundry** | 900 Alloy | +25% Mecha Launch Value | Adds crane gantries & gold-trimmed alloy plating |

### Active Mini-Events
1. **Overclock Combo Meter:** Rhythm tapping fills combo bar (decays smoothly after 1.6s idle). Tiers: `1x → 1.5x → 2x → 3x → 5x Hyper-Weld` with orange-gold arc sparks.
2. **Supply Air-Drop Drone:** Flies across top bay every 55–80s. Tap to collect one of 3 rotating bonuses (never random paid gacha—deterministic fair cycle or choice):
   - *Hyper-Weld Frenzy* (30s of 3x assembly speed)
   - *Instant Alloy Surge* (instant 25% of current mecha payout)
   - *Free Overclock Boost* (instant +20% assembly progress)
   - Optional Rewarded Ad button on crate popup to **Double the Reward**.
3. **Hotspot Repair:** Glowing weld target appears on the mecha every 14–22s for 6 seconds. Tapping grants instant **+10% assembly burst** + dramatic sparks.

### Multi-Layer Mid & Late Game
1. **Prestige Tech Tree ("Orbital Blueprints"):**
   - Unlocks after 8 total launches (or reaching Heavy Vanguard).
   - Blueprint formula on Prestige: `floor(sqrt(lifetimeAlloyInRun / 8000)) + bonusFromPrototypes`.
   - 3 Branches (15 total upgrades):
     - **Speed & Overclock:** Turbo Servos (+25%/lv), Hyper-Capacitor (Max combo up to 8x), Quick-Drop Bay (-40% launch turnaround), Plasma Arcs (Hotspots +15%), Thermal Venting (slower combo decay).
     - **Automation & Auto-Buyers:** Auto-Weld Bot (auto-taps 3/s), Smart Auto-Buyer: Arms & Drones, Smart Auto-Buyer: Conveyor & Reactor, Auto-Hotspot Scanner, Extended Offline Shift (8h → 12h).
     - **Mega-Contracts & Value:** High-Margin Contracts (+35% payout/lv), Prototype Priority (every 4th→3rd mecha is Gold Prototype), Blueprint Refinery (+25% prestige Blueprints), Salvage Dividend (start prestige with bonus Alloy), Orbital Prestige (permanent +50% tier scaling).
2. **Specialist Engineer Bots (Progression Milestones — ZERO Paid Gacha):**
   - **Unit-01 "SPARKY"** (Unlocked at 5 Launches): Passive +15% Weld Speed | Active Skill *Turbo Crane* (20s of 4x weld speed, 90s CD).
   - **Unit-02 "MAGNETO"** (Unlocked at 15 Launches): Passive +20% Alloy Payout | Active Skill *Magnetic Salvage* (instant 40% mecha value drop, 120s CD).
   - **Unit-03 "VULCAN"** (Unlocked at 30 Launches): Passive +25% Tap & Hotspot Power | Active Skill *Double Launch* (next launch pays 2x Alloy & counts as 2 launches, 180s CD).
3. **Continuous Contracts Queue:** 3 active slots cycling through 30+ progressive contracts ("Launch 3 Scout Mechs", "Reach Lv.10 Welding Arms", "Trigger 5 Hotspots", etc.) granting Alloy + Blueprints.
4. **Mecha Codex:** Tracks all 6 classes, total launches per class, lore entries (justified text), and grants permanent global `+10% / +25% / +50%` milestones at `1 / 10 / 50` launches per class.

---

## 3. Nano Banana (`image-generator`) 2D Asset Manifest

All assets generated in **High-Craft 2D Cel-Shaded Industrial** style (crisp dark slate linework, warm sunlit cream/steel/orange/teal hangar palette tailored for Light Mode, flat solid magenta `#FF00FF` or pure white/green chroma key where needed so Python Pillow cleanly extracts crisp RGBA alpha with zero halo, or direct transparent styling).

### Background & Environment Layers
1. `hangar_sky.png` — Sunlit bright industrial sky with soft clouds & distant orbital elevator silhouette (portrait 9:16 top view).
2. `hangar_interior.png` — Sunlit industrial mecha hangar bay interior: steel gantry trusses, side catwalks, reactor conduits, safety yellow-black floor markings, clean central bay space (transparent upper roof opening so sky shows through when blast doors slide open!).
3. `roof_door_left.png` & `roof_door_right.png` — Heavy armored sliding hangar blast doors with industrial hazard stripes and hydraulic latches.

### Modular Mecha Stages & 6 Mecha Classes
To guarantee crisp alignment and 6 distinct classes with zero jitter:
4. `mecha_stages_sheet.png` — Clean 3x2 uniform grid showing the 6 progressive assembly stages (0: Empty Frame, 1: Legs Installed, 2: Torso & Reactor Core, 3: Arms Mounted, 4: Head & Visor, 5: Complete Painted Mecha) in consistent front-facing heroic silhouette.
5. `mecha_classes_sheet.png` — Clean 3x2 uniform grid showing the 6 distinct completed Mecha Classes in consistent heroic front-facing scale:
   - Row 1: `Scout MK-I` (white/orange agile), `Recon Strider` (teal/grey sleek twin-pod), `Heavy Vanguard` (blue/yellow armored shield shoulders)
   - Row 2: `Siege Walker` (olive/amber quad-thruster artillery), `Orbital Titan` (royal indigo/gold wing-fin colossus), `Solar Dreadnought` (crimson/radiant gold supreme flagship)
   *(In-game, Stage 0–4 use modular frame/part overlays tinted & accented per class, seamlessly transitioning into the class's bespoke Complete Mecha artwork at Stage 5 & Launch!)*

### Animated Sprite Sheets (Uniform Grids — Python Sliced & Pivot-Aligned)
6. `welding_arm_sheet.png` — 4-frame horizontal sprite sheet of an articulated yellow/steel robotic welding arm animating through weld strikes with bright cyan/orange arc spark tip.
7. `cargo_drone_sheet.png` — 4-frame horizontal sprite sheet of a hovering industrial cargo drone carrying a gleaming titanium alloy plate with spinning rotors & thruster glow.
8. `airdrop_drone_sheet.png` — 4-frame horizontal sprite sheet of a bright orange-gold Supply Air-Drop Drone carrying a glowing supply crate with beacon lights.
9. `conveyor_parts_sheet.png` — 4-frame horizontal strip of industrial mechanical parts (servo gear, reactor core cell, armor plate, hydraulic piston) for the moving conveyor belt.
10. `thruster_flame_sheet.png` — 4-frame horizontal sprite sheet of roaring stylized cel-shaded launch plasma exhaust flames (blue-white core, golden-orange outer plume).

### Engineer Bots, UI Icons & Adaptive App Icon
11. `engineer_bots_sheet.png` — 3-item horizontal sprite sheet of the 3 unlockable Specialist Engineer Bots (Sparky yellow welding bot, Magneto teal salvage bot, Vulcan crimson booster bot — friendly non-humanoid industrial robots).
12. `ui_icons_sheet.png` — 3x3 uniform grid of crisp cel-shaded industrial UI icons (Alloy Bolt, Orbital Blueprint, Welding Arm, Cargo Drone, Conveyor Belt, Fusion Reactor, Alloy Foundry, Trophy/Achievement, Supply Crate).
13. `app_icon_512.png` — Premium Android Adaptive App Icon (heroic cel-shaded Mecha head/bust in sunlit hangar glow with crisp orange/steel industrial framing, centered safe zone for adaptive mask).
14. `title_splash_art.png` — High-craft portrait title key art for Splash Screen #1 (*Mecha Forge: Hangar Idle* visual centerpiece — towering mecha silhouette being welded in sunlit hangar bay).

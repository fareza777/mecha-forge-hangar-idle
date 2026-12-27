# Mecha Forge: Idle Robot Battle

A high-craft, full-animation 2D portrait idle game for **Android (Google Play APK/AAB)** and **Web/HTML5**, built by **F7 Developer** using a custom cel-shaded 2D Nano Banana asset pipeline, Python Pillow sprite alignment, and F7 Developer Standards.

## Key Features
- **Live 60 FPS Animated 2D Mecha Hangar Diorama (Top 65%):**
  - Progressive 6-stage visible mecha assembly (`Empty Frame -> Legs -> Torso/Core -> Arms -> Head/Visor -> Launch Ready`).
  - Dramatic Launch Sequence: sliding armored skylight blast doors, flashing warning beacons, roaring plasma thruster flames, smoke clouds, screen shake, and flying alloy payouts.
  - 6 Distinct Unlockable Mecha Classes: *Scout MK-I*, *Recon Strider*, *Heavy Vanguard*, *Siege Walker*, *Orbital Titan*, and *Solar Dreadnought*.
  - Visible Hangar Scaling: Upgrading Welding Arms, Cargo Drones, Conveyor Feed, Fusion Reactor, and Alloy Foundry visibly deploys extra arms, orbiting drones, faster conveyor parts, and pulsing reactor conduits.
- **Multi-Layer Retention & Addictive Gameplay:**
  - **First-90-Seconds Hook:** Fast early pacing brings the player to their first full Mecha Launch in ~35–75 seconds.
  - **Explosive Milestone Spikes:** Exponential upgrade costs (`base * 1.15^n`) paired with 2x–3x production spikes at Lv.10 / 25 / 50 / 100 / 150 / 200 shown via live milestone progress bars.
  - **Active Hangar Mini-Events:** Rhythm Overclock Combo Meter (`1x -> 5x+`), Supply Air-Drop Drones, glowing `+10%` Hotspot Repairs, and 3x Gold Prototype Orders.
  - **Mid & Late Game Depth:** Branching Prestige Tech Tree (*Orbital Blueprints* across Speed, Automation/Auto-Buyers, and Value), 3 unlockable Specialist Engineer Bots (*SPARKY*, *MAGNETO*, *VULCAN*) with cooldown skills (zero paid gacha), continuous 24-contract mission queue, and Mecha Codex with permanent global +% bonuses.
  - **Clean Mechanical Audio:** Procedural Web Audio API industrial SFX & subtle hangar ventilation ambience (zero instrumental BGM), with independent SFX/Ambience sliders and mute toggle.
- **F7 Developer Standards:**
  - Sequential **Dual Splash Screen** (Game Title Key Art -> Official F7 Developer Brand Video).
  - Default English & **Light Mode** with Dark Mode Theme Settings, justified lore/narrative text, and minimal scrolling.
  - 3-Step Interactive Onboarding, 7-Day Daily Rewards, 12 Achievements, Offline Progression (8h–12h cap), About, Rate, and Share.
  - Native Android Capacitor Bridge (`F7NativeBridgePlugin.java`): Policy-compliant **AdMob** (SafeArea-padded Banner above native Android navigation bar, natural-break Interstitial, Rewarded Ads) + **Google Play Billing v8** (`remove_ads_499` USD 4.99 + Restore Purchase).

## Quick Start

```bash
# Install dependencies
npm install

# Run local web dev server
npm run dev

# Build production Web/HTML5 bundle (dist/)
npm run build

# Re-process & pivot-align raw 2D assets via Python Pillow
python scripts/process_assets.py

# Sync & build signed Android APK and Google Play AAB
npx cap sync android
cd android
./gradlew assembleRelease bundleRelease
```

## Production Release Checklist (Google Play)
1. Replace the Google AdMob Test App ID in `android/app/src/main/AndroidManifest.xml` and Test Ad Unit IDs in `android/app/src/main/java/com/f7developer/mechaforge/F7NativeBridgePlugin.java` with your production F7 Developer AdMob IDs.
2. Create the non-consumable In-App Product `remove_ads_499` (USD 4.99) in Google Play Console.
3. Configure your production upload keystore in `android/keystore.properties` (see `android/keystore.properties.example`).

---
Built by **F7 Developer**.

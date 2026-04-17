# Publishing Shadow Ronin to Google Play Store

## Game Overview
Shadow Ronin is a 2D shadow-style fighting RPG with:
- 15 chapters, 109 unique enemy fighters (including 15 bosses)
- Skeletal animation system with shadow silhouette art style
- Combo-based combat: light/heavy attacks, kicks, blocks, dodges, specials
- Full RPG: equipment shop, skill tree, leveling, stats
- Procedural audio — zero external assets
- Touch-optimized with virtual controls
- Only 84KB built size!

## Quick Start
```bash
npm install
npm run dev        # Development server
npm run build      # Production build
```

## Android Build (Capacitor)

### Prerequisites
- Node.js 18+, Android Studio with SDK 34+, Java 17+

### Steps
```bash
npm run build
npx cap init "Shadow Ronin" com.shadowronin.game --web-dir dist
npx cap add android
npx cap sync
npx cap open android
```

### In Android Studio:
1. Set `minSdkVersion 24`, `targetSdkVersion 34`
2. Generate signed AAB: Build → Generate Signed Bundle
3. Create keystore (save securely!)

## Play Store Listing

**Title:** Shadow Ronin - Fighting RPG

**Short Description:**
Master the way of the sword in this shadow fighting RPG with 109 unique enemies!

**Full Description:**
Shadow Ronin is an action-packed 2D fighting RPG inspired by shadow combat games. Battle through 15 chapters of increasingly powerful enemies, from humble dojo students to the Absolute Zero itself. Master the art of combat across 290+ unlockable shadow warriors.

Features:
★ 109 unique enemy fighters across 15 chapters
★ 290+ collectible shadow skins — from legendary warriors to anime heroes
★ Combo-based combat with light/heavy attacks, kicks, blocks, dodges, and specials
★ 5 signature special moves per character including ultimate strikes and counter bursts
★ Equipment shop with weapons, armor, helms, and accessories
★ Skill tree with combat, offense, defense, and energy branches
★ Level-up system with full stat progression
★ Stunning shadow silhouette art style
★ Epic boss battles with cinematic KO finishers
★ Multiple game modes: Campaign, Arena, Tower (100 floors), Boss Rush, Roguelike, Training
★ Gacha skin collection with soft/hard pity guarantee — no mandatory pulls
★ Procedural sound effects — zero external audio assets
★ Free to play — optional purchases available (Remove Ads, Gold Packs, Gems)
★ All gameplay content reachable without purchases
★ Plays offline — no internet required
★ Ultra-lightweight: under 100KB

Free-to-play with optional in-app purchases. Includes optional banner and rewarded ads. Purchase "Remove Ads" ($3.99) for an ad-free experience.

**Category:** Games → Action
**Content Rating:** Everyone 10+

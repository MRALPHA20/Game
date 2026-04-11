# Publishing Shadow Ronin to Google Play Store

## Game Overview
Shadow Ronin is a 2D shadow-style fighting RPG with:
- 10 chapters, 74 unique enemy fighters (including 10 bosses)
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
Master the way of the sword in this shadow fighting RPG with 74 unique enemies!

**Full Description:**
Shadow Ronin is an action-packed 2D fighting RPG inspired by shadow combat games. Battle through 10 chapters of increasingly powerful enemies, from humble dojo students to the Lord of Shadows himself.

Features:
★ 74 unique enemy fighters across 10 chapters
★ Combo-based combat with light/heavy attacks, kicks, blocks, and dodges
★ 3 powerful special moves to unlock
★ Equipment shop with weapons, armor, helms, and accessories
★ Skill tree with combat, offense, defense, and energy branches
★ Level-up system with stat progression
★ Stunning shadow silhouette art style
★ Epic boss battles with multi-round fights
★ Procedural sound effects
★ Zero ads, zero pay-to-win
★ Plays offline — no internet required
★ Ultra-lightweight: under 100KB

**Category:** Games → Action
**Content Rating:** Everyone 10+

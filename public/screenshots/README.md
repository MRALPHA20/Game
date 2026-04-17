# Shadow Ronin — Play Store Screenshot Guide

Play Console requires **at least 4 screenshots** per supported device type.
Recommended: capture on a **phone** (required) and optionally a **tablet** (7-inch or 10-inch).

---

## Required Specs

| Type | Size | Format |
|------|------|--------|
| Phone portrait | 1080×1920 (or 9:16 any resolution) | PNG or JPEG |
| Phone landscape | 1920×1080 | PNG or JPEG |
| 7-inch tablet | 1200×1920 | Optional |
| 10-inch tablet | 1600×2560 | Optional |

The game runs in **landscape only**. Capture at 1920×1080.

---

## How to Capture (Android Emulator — Easiest Method)

1. Open Android Studio → Tools → Device Manager
2. Create a virtual device: Pixel 6 (or any phone), API 34
3. Start the emulator
4. Install the debug APK:
   ```bash
   npm run build && npx cap sync
   # In Android Studio: Run → Run 'app' on the emulator
   ```
5. Navigate to each scene below
6. Emulator toolbar → camera icon (📷) to capture screenshot
7. Screenshots save to your Desktop automatically

---

## The 4 Required Screenshots (minimum)

### Screenshot 1 — Main Menu
**Scene:** Menu screen with the Shadow Ronin title, glow effects, and mode buttons.
- Shows: "SHADOW RONIN" title, Play button, game modes
- Best time: let the idle animation run a few seconds

### Screenshot 2 — Fight Scene (mid-combo)
**Scene:** A fight in progress with both fighters on screen.
- Shows: HP bars, combo counter, dramatic pose
- Tip: pick Knight vs Assassin for maximum size contrast
- Trigger a combo and screenshot at the "LEGENDARY!" moment (25+ hits)

### Screenshot 3 — Skin Gallery / Gacha
**Scene:** The skin shop or gacha pull screen.
- Shows: The variety of 290+ skins, rarity colors, epic/legendary tier
- Best: screenshot mid-pull animation with a Legendary skin reveal

### Screenshot 4 — Character Select
**Scene:** Character select screen with all 6 fighters shown.
- Shows: stat bars, character art, passive descriptions
- Select the Dragon Knight for the most impressive preview

---

## Bonus Screenshots (recommended, improves conversion)

### Screenshot 5 — Tower Mode Floor 10+
- Shows: HUD with floor counter, boss warning, milestone reward pop-up

### Screenshot 6 — Roguelike Buff Pick
- Shows: 3 buff cards with icons and descriptions ("CHOOSE YOUR BLESSING")

### Screenshot 7 — Tournament Bracket
- Shows: 8-fighter bracket with player advancing

### Screenshot 8 — Arena Wave 20+
- Shows: Wave counter, enemy pile-up, combo string

---

## Tips for Better Screenshots

- Use a character with a bright weapon glow (Dragon Knight = red, Assassin = pink)
- Trigger screen flash/shake moments — they look dramatic in screenshots
- Capture at the peak of a move animation, not idle stance
- Avoid the pause menu or any loading states
- The dark silhouette art style screenshots well — high contrast

---

## Feature Graphic (1024×500)

Use the generator at `scripts/generate-assets.html`:
1. Open in Chrome
2. Click "Download Feature Graphic"
3. Upload to Play Console → Store listing → Graphics → Feature graphic

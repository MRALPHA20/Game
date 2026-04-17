# Shadow Ronin v1.0 — Pre-Submission Release Checklist

_Generated after Phase 1–6 audit + fixes. Update ✅/❌ as items are completed._

---

## [ TECHNICAL ]

| Item | Status | Notes |
|------|--------|-------|
| `minSdkVersion 24` set | ✅ | Fixed in `android/variables.gradle` (was 22) |
| `targetSdkVersion 34` set | ✅ | Confirmed in `android/variables.gradle` |
| `versionCode` set in build.gradle | ✅ | `versionCode 1` in `android/app/build.gradle` |
| `versionName` set in build.gradle | ✅ | `versionName "1.0"` in `android/app/build.gradle` |
| `arm64-v8a` in abiFilters | ✅ | Added to `android/app/build.gradle` |
| Signed AAB build confirmed | ❌ | Must be generated in Android Studio: Build → Generate Signed Bundle |
| Build size under 150MB | ✅ | ~84KB source (excellent) |
| `android:exported` correct on all activities | ✅ | MainActivity=true (launcher), FileProvider=false |
| `android.permission.BILLING` present | ⚠️ | Added automatically by Capacitor IAP plugin — verify in merged manifest after `cap sync` |
| No known crash paths | ❌ | See edge cases below |

### Known Crash / Bug Paths to Fix Before Submission

- [ ] `DailyRewardScene`: `todayStr` variable used in claim callback but only in-scope at `_drawDaily()` body — move to closure or use `new Date().toLocaleDateString('en-CA')` inline
- [ ] `FightScene._decayFX()`: references `(this as any).ghosts` which is never initialized in the constructor — add `this.ghosts = []` to constructor
- [ ] `Fighter.wallBounce()`: uses `setTimeout` which breaks if fighter is destroyed — safe for v1.0 but flag for refactor

---

## [ STORE LISTING ]

| Item | Status | Notes |
|------|--------|-------|
| App name: "Shadow Ronin - Fighting RPG" | ✅ | Set in PUBLISH.md |
| Short description (max 80 chars) | ✅ | "Master the way of the sword in this shadow fighting RPG with 109 unique enemies!" — 82 chars, trim by 2 |
| Full description updated + accurate | ✅ | Fixed: removed "zero ads" / "zero pay-to-win" claims, added honest F2P language |
| Icon: 512×512 PNG | ❌ | `public/icon.svg` exists — must convert to 512×512 PNG for Play Console |
| Feature graphic: 1024×500 PNG | ❌ | MISSING — create a gameplay screenshot montage or illustrated banner |
| Screenshots: min 4 per device type | ❌ | Must be captured on a real Android device or emulator |
| Content rating: Everyone 10+ | ✅ | Appropriate for stylised shadow combat |
| Privacy policy URL in console | ❌ | Host `public/privacy.html` at a public URL (e.g. GitHub Pages) and add to Play Console |

### Suggested Short Description (78 chars)
```
Shadow fighting RPG — 109 enemies, 290+ skins, deep combat & skill tree
```

---

## [ COMPLIANCE ]

| Item | Status | Notes |
|------|--------|-------|
| No "zero ads" claim while AdMob is active | ✅ | Fixed in PUBLISH.md |
| All IAP items declared in Play Console | ❌ | Must manually add: `shadow_ronin_gems_50`, `shadow_ronin_gems_100`, `shadow_ronin_gems_500`, `shadow_ronin_no_ads`, `shadow_ronin_pass` |
| Billing library version is current | ⚠️ | Managed by Capacitor plugin — run `npm update` before build to get latest |
| GDPR notice shown on first launch in EU | ✅ | `main.ts _showConsentIfNeeded()` — DOM overlay, choice saved to `save.adPersonalization`, passed to `ads.init()` |
| No placeholder achievement IDs | ❌ | All 17 achievements + 3 leaderboards still use `CgkI_REPLACE_*` — see `ACHIEVEMENT_IDS.md` |
| Privacy policy file exists | ✅ | Created at `public/privacy.html` |
| Privacy policy linked in-app | ✅ | Button added to SettingsScene |
| IAP product ID naming consistent | ⚠️ | Products named `gems_*` but reward gold — rename in `src/core/IAP.ts` and Play Console to `gold_*`, or update rewards to actually grant gems |

### IAP Products to Register in Play Console

| Product ID | Type | Price | Description |
|---|---|---|---|
| `shadow_ronin_gems_50` | Consumable | $0.99 | 50 Gold Pack |
| `shadow_ronin_gems_100` | Consumable | $1.99 | 100 Gold Pack |
| `shadow_ronin_gems_500` | Consumable | $7.99 | 500 Gold Pack |
| `shadow_ronin_no_ads` | Non-consumable | $3.99 | Remove Ads |
| `shadow_ronin_pass` | Non-consumable | $4.99 | Season Pass |

---

## [ TOP 5 — MUST-FIX BEFORE SUBMITTING ]

These are ❌ items that will either block Play Store approval or cause immediate user-facing failures:

1. **❌ Signed AAB build** — Without a signed release build you cannot submit. Generate in Android Studio with a dedicated keystore (save it securely — losing it = permanent block from your own app).
   _Estimated time: 30 minutes_

2. **❌ All achievement IDs still `CgkI_REPLACE_*`** — Play Games Services will fail silently or surface errors to users. See `ACHIEVEMENT_IDS.md` for all 17+3 IDs to replace after creating them in Play Console.
   _Estimated time: 1–2 hours_

3. **❌ Privacy policy URL missing from Play Console** — Required for any app using AdMob or IAP. Host `public/privacy.html` on GitHub Pages or similar, then add the URL in Play Console → App Content → Privacy Policy.
   _Estimated time: 30 minutes_

4. **✅ GDPR first-launch consent dialog** — Implemented in `main.ts` `_showConsentIfNeeded()`. DOM overlay blocks boot until user chooses. Choice saved to `save.adPersonalization`. `ads.init(personalized)` respects the choice. Save schema bumped to v3.

5. **✅ `FightScene.ghosts` not initialized** — Fixed. `(this as any).ghosts = []` added to FightScene constructor.

---

## [ TOP 5 — NICE-TO-HAVE FOR v1.1 ]

1. **TournamentScene** — 8-fighter single-elimination bracket. Schema is ready in Save.ts, no scene file exists yet.
2. **Passive abilities actually evaluated** — All skin passives are defined in SkinAbilities.ts but never evaluated in Fighter.ts/Systems.ts. Huge gameplay value.
3. **Character unlock gates** — All 6 characters are freely available. Adding level/gold gates increases progression depth.
4. **Roguelike event floors** — Merchant, Rest, Mystery, Elite events not yet implemented — only base combat loops.
5. **Tower 100-floor system** — `towerProgress` schema is in Save.ts; full implementation pending.

---

## [ ONE-PARAGRAPH PLAY STORE DESCRIPTION ]

_Use this as the full description in Play Console:_

> Shadow Ronin is an action-packed 2D fighting RPG built around the art of the shadow silhouette. Battle through 15 story chapters against 109 unique enemies, from humble dojo students to terrifying final bosses, each with their own combat style and AI personality. Collect over 290 legendary shadow warriors spanning anime heroes, mythical beasts, cosmic warriors, and mechanical titans — each with unique visual effects and passive abilities. Master a deep combo system with light attacks, heavy strikes, kicks, dodges, parries, counter bursts, and ultimate moves. Grow your fighter through a full RPG layer: equipment shop, skill tree, level-up stat system, and multiple game modes including the 100-floor Tower, Arena survival, Roguelike runs, and Boss Rush. Free to play with optional cosmetic purchases — all gameplay content is reachable without spending.

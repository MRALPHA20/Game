# Shadow Ronin v4.0 — Full Development Spec

**Date:** 2026-04-14  
**Approach:** Priority Pyramid (C) — each phase multiplies value of the next  
**Target:** 186 skins, deep gameplay, rich game modes, full monetization loop

---

## Overview

Shadow Ronin is a 2D shadow-style fighting RPG targeting Android (via Capacitor) and PWA.  
Current state: v3.2 — 80 skins, 18+ scenes, ECS fighter, basic gacha, minimal missions.  
This spec covers the full v4.0 upgrade across 8 sub-projects delivered in dependency order.

---

## Phase 1 — Skin Expansion (80 → 186)

### Goal
Add 106 new skins across 10 categories and 4 tiers. Content that all downstream systems (gacha, missions, progression) reference.

### Tier Distribution (new skins only)

| Tier      | Count | Cost Range        |
|-----------|-------|-------------------|
| COMMON    | 30    | 400–800 gold      |
| RARE      | 35    | 1200–2800 gold    |
| EPIC      | 25    | 3500–7000 gold/gems |
| LEGENDARY | 16    | 10000 gold or IAP |

### Categories (10 total, 6 new)

| Category  | Flavor                      | New Skins |
|-----------|-----------------------------|-----------|
| LEGEND    | Samurai / Warrior           | 10        |
| HERO      | Superhero / Champion        | 10        |
| VILLAIN   | Dark / Evil                 | 12        |
| ANIME     | Anime-inspired              | 10        |
| BEAST     | Animal / Creature warriors  | 12        |
| MYSTIC    | Magic / Supernatural        | 10        |
| ELEMENTAL | Pure element incarnations   | 12        |
| COSMIC    | Space / Void / Quantum      | 10        |
| TECH      | Cyberpunk / Android / Nano  | 10        |
| DEMON     | Infernal / Hellish          | 10        |

### Passive Ability Pool (40 new passive IDs)

`lifesteal_strong`, `thorns_reflect`, `parry_power`, `full_energy_start`,
`armor_break`, `poison_cloud`, `shield_bash`, `aerial_master`, `rage_stack`,
`ghost_dodge`, `chain_crit`, `time_warp`, `barrier_start`, `execute_low`,
`clone_decoy`, `divine_immunity`, `fury_multiplier`, `soul_harvest`,
`bleed_on_hit`, `counter_boost`, `hyper_armor`, `magnet_pull`, `mirror_dodge`,
`resonance`, `berserker_hp`, `frostbolt_extra`, `magma_trail`, `thunder_chain`,
`void_drain`, `nano_repair`, `beast_frenzy`, `crystal_skin`, `wind_dash`,
`fire_aura`, `shadow_clone`, `electric_surge`, `venom_stack`, `star_burst`,
`corrupted_blade`, `echo_strike`

### Visual Feature Extensions

New values for `SkinFeatures` fields:
- `headType`: `fox`, `wolf`, `dragon_head`, `robot`, `demon_horns`, `crystal`, `flame_crown`, `cyber`
- `bodyType`: `beast`, `mech`, `spectral`, `elemental`
- `extras`: `wings_fire`, `wings_ice`, `tail_fire`, `circuits`, `crystals`, `chains`, `flames`
- `eyeShape`: `diamond`, `star`, `cross`, `void`
- `eyeCount`: 3, 6 (exotic legendaries)

### Stats Formula by Tier

| Tier      | HP Range   | ATK Range | DEF Range | SPD Range  | Crit Range |
|-----------|-----------|-----------|-----------|-----------|-----------|
| COMMON    | 70–180    | 9–16      | 3–12      | 90–220    | 0.03–0.12  |
| RARE      | 75–160    | 12–18     | 3–11      | 100–215   | 0.06–0.16  |
| EPIC      | 75–175    | 15–21     | 2–12      | 100–230   | 0.08–0.20  |
| LEGENDARY | 90–190    | 18–26     | 5–14      | 95–225    | 0.08–0.22  |

### Files Modified
- `src/data/Skins.ts` — 106 new skin entries
- `src/data/SkinAbilities.ts` — curated ability overrides for legendaries
- `src/core/SkinRenderer.ts` — support new headType/bodyType/extras values

---

## Phase 2 — Gameplay Feel

### New Moves (`src/fighter/Moves.ts`)

| Move | Description | Damage Mult | Energy Cost |
|------|-------------|-------------|-------------|
| `airSlash` | Attack while airborne | 1.2× | 15 |
| `wallBounce` | Launch enemy into wall for rebound combo | 0.9× | 10 |
| `grabThrow` | Breaks blocks, unblockable, launcher | 1.1× | 20 |
| `ultimateStrike` | Full-energy super, skin-specific | 2.0× | 100 (full bar) |
| `counterBurst` | Perfect parry → immediate counter, 1.5s window | 1.8× | 0 (riposte) |

### Combo System

- **Cancel windows:** 150ms after any normal attack to cancel into a special
- **Dial combos:** Light→Light→Heavy, Light→Heavy→Special chains with predefined timing
- **Air juggle:** Up to 6 air hits before hard knockdown
- **Combo thresholds:** 
  - 8 hits → energy pulse (+15 energy)
  - 15 hits → 500ms haste (+15% speed)
  - 25 hits → screen flash + bonus damage tick

### AI Improvements (`src/fighter/AI.ts`)

- **Anti-air node:** if player is airborne and approaching, AI uses upward attack
- **Punish behavior:** after player whiffs a heavy attack, AI always counterattacks within 200ms
- **Adaptive tracking:** store last 20 player moves; increase dodge probability against most-used move
- **New personality `trickster`:** randomizes between all styles every 3 seconds
- **Boss phase 2:** below 50% HP → `reactionTime -= 40%`, `specialChance += 0.2`, unlock phase-exclusive move

### Hit Feedback

| Event | Hitstop | Shake | Effect |
|-------|---------|-------|--------|
| Light hit | 40ms | Low | Normal particles |
| Heavy hit | 80ms | Medium | Enhanced particles |
| Special | 120ms | High | Directional shake + burst |
| Counter-hit | 60ms + gold flash | Medium | Gold particle burst |
| Ultimate | 200ms + 400ms slowmo | Max | Screen flash + aberration |

- **Directional shake:** `{x, y}` vector derived from hit direction, not just scalar intensity
- **Damage numbers:** size scales 18–40px based on damage dealt; crits display in gold
- **Impact decals:** brief slash mark on arena floor, fades over 2 seconds

### Files Modified
- `src/fighter/Moves.ts` — 5 new moves
- `src/fighter/Fighter.ts` — cancel windows, combo threshold events, directional shake
- `src/fighter/AI.ts` — new BT nodes, trickster style, boss phase 2
- `src/scenes/FightScene.ts` — ultimate slowmo, hit feedback tuning

---

## Phase 3 — Game Mode Depth

### Tower Mode — 100 Floors (`src/scenes/TowerScene.ts`)

**10 Zones (10 floors each):**

| Zone | Floors | Background | Hazard |
|------|--------|-----------|--------|
| Dojo | 1–10 | `dojo` | None |
| Forest | 11–20 | `forest` | Falling leaves slow |
| Temple | 21–30 | `temple` | Trap floors (1 damage/step) |
| Volcano | 31–40 | `volcano` | Fire pillars (3s intervals) |
| Throne | 41–50 | `throne` | None |
| Sky | 51–60 | `snowMountain` | Wind gusts push fighters |
| Abyss | 61–70 | `cemetery` | Poison mist (-1 HP/3s) |
| Void | 71–80 | `nightCity` | Darkness (reduced vision) |
| Hell | 81–90 | `volcano` | All enemies have fire element |
| Zero | 91–100 | custom | No healing, no energy regen |

**Floor type rotation per zone:**
- Floors 1,2,3,4,5 = Normal fights
- Floor 5 = Elite (150% enemy HP, rare buff drop)
- Floor 9 = Shop (spend gold for HP, buffs, or energy refill)
- Floor 10 = Zone Boss (unique enemy + weather element)

**Milestone rewards:**
- Floor 10: 200 gold + zone title
- Floor 25: 500 gold + 2 gems
- Floor 50: 1500 gold + 5 gems + rare skin shard
- Floor 75: 3000 gold + 10 gems + epic skin shard
- Floor 100: 8000 gold + 25 gems + exclusive "Tower Master" legendary skin

**Checkpoint system:** Save progress every 10 floors. First continue from checkpoint is free; subsequent continue costs 1 gem.

### Roguelike Mode Depth (`src/scenes/RoguelikeScene.ts`)

**Event floor system (replaces pure fight progression):**

| Floor Type | Trigger | Effect |
|-----------|---------|--------|
| Normal | Default | Standard fight |
| Merchant | Every 7 floors | Buy buffs for gold (300/600/1200) |
| Rest | Every 5 floors | Heal 40% max HP |
| Elite | Random 15% | +150% enemy HP, drops a rare buff |
| Mystery | Random 10% | Gold bonanza / free buff / curse / story text |
| Boss | Every 10 floors | Chapter boss + special reward |

**20 total buffs** (from current 8), with **synergy bonuses:**
- 3× combat buffs → "Combat Mastery" bonus: all attacks deal +15% damage
- 3× stat buffs → "Stat Legend" bonus: +20% to all stats
- 3× ability buffs → "Ability God" bonus: -30% ability cooldown

**Curse system (floor 21+):**
- Each floor past 20 adds 1 random curse from a pool of 10
- Curses: reduced max HP, energy drain, speed penalty, etc.
- Each active curse adds +20% gold reward for the run

**Run journal:** Track and display: floors cleared, kills, damage dealt, gold earned, active buffs/curses, time spent.

### Tournament Mode (new scene `TournamentScene.ts`)

- 8-fighter bracket: player + 7 CPU opponents
- 3 difficulty tiers: Regional / National / World Championship
- Best-of-3 rounds per match; lose = eliminated
- Win rewards: 200/500/1500 gold for Regional/National/World
- Seasonal leaderboard (top 100 wins tracked in save)

### Challenge Mode (new scene `ChallengeScene.ts`)

- 50 predefined challenges across 5 tiers (10 per tier)
- Examples:
  - "Win without taking damage"
  - "Win in under 20 seconds"
  - "KO enemy using only specials"
  - "Win a fight at 10% HP"
  - "Land a 20-hit combo"
- Completion rewards: gold, gems, exclusive title unlocks

### Files Modified/Created
- `src/scenes/TowerScene.ts` — zone system, hazards, shops, checkpoints, milestones
- `src/scenes/RoguelikeScene.ts` — event floors, synergies, curses, run journal
- `src/scenes/TournamentScene.ts` — new scene
- `src/scenes/ChallengeScene.ts` — new scene
- `src/main.ts` — register new scenes
- `src/data/Enemies.ts` — zone boss entries

---

## Phase 4 — Monetization & Retention

### Gacha Overhaul (`src/scenes/GachaScene.ts`)

**Pity system:**
- `pityCount` increments with each pull, persists in save
- Soft pity: pulls 70–89 — legendary rate increases by 10% per pull
- Hard pity: pull 90 — guaranteed Legendary, resets pityCount to 0

**Wishlist:**
- Player designates 1 Legendary skin as wishlist target
- That skin's pull rate is doubled within the legendary tier

**Featured banner:**
- Rotates every 14 days (stored as banner ID + expiry date in save)
- 1 featured Legendary at 50% of legendary-tier probability

**10-pull:**
- Cost: 900 gems (10% discount vs single pulls)
- Guarantees: at least 1 Rare+ skin in every 10-pull

**Rate display:** Show explicit pull rates on the gacha screen (transparency builds trust).

### Season Pass (`src/scenes/StoreScene.ts` or new `SeasonPassScene.ts`)

- 30-day season with 30 reward levels
- **Free tier:** gold, XP boosters, common/rare skins, titles
- **Premium tier** ($4.99 IAP, `season_pass_premium` product ID):
  - All free rewards doubled
  - +5 gems per level
  - Exclusive seasonal skin (1 per season, LEGENDARY tier, free only via pass)
  - Exclusive title + finisher particle color

**Pass XP sources:**
- Daily mission completed: +50 XP
- Weekly mission completed: +150 XP
- Each fight won: +2 XP
- Each arena wave: +5 XP
- First daily login: +20 XP

### Mission Expansion (`src/core/Missions.ts`)

**50+ permanent achievements** (from current 10):

Categories:
- **Combat:** first blood, parry master, dodge king, combo king, perfect fighter, untouchable, executioner...
- **Style:** fashion victim (use 5 skins), collector (own 20 skins), legendary owner...
- **Modes:** rogue apprentice, rogue legend, tower climber (floor 50), tower master (floor 100), champion (win tournament), challenger (complete 25 challenges)...
- **Social:** online warrior, online master, first online win...
- **Progression:** level 10, level 25, level 50, max skills, max equipment...

**7 daily missions** (rotate at midnight, track UTC date):
- Win 3 fights
- Perform 10 parries
- Deal 500 damage
- Win with a RARE+ skin
- Complete a special move 5 times
- Win without losing a round
- Play any game mode

**5 weekly missions** (rotate Monday):
- Win 20 fights
- Reach wave 15 in Arena
- Clear floor 25 in Tower
- Complete 10 daily missions
- Win online versus match

### Login Streaks

| Day | Reward |
|-----|--------|
| 1 | 50 gold |
| 2 | 100 gold |
| 3 | 150 gold + XP booster |
| 4 | 200 gold |
| 5 | 300 gold |
| 6 | 500 gold |
| 7 | 1000 gold + 1 gem |

- Streak resets if a day is missed (can repair with 1 gem per missed day)
- 30-day milestone: exclusive title + 3 gems

### Save System Expansions (`src/core/Save.ts`)

New fields to add to the save schema:

```typescript
pityCount: number;                    // gacha pity counter
wishlistSkin: string | null;          // skin ID
featuredBanner: { skinId: string; expiresAt: number } | null;
seasonPass: {
  season: number;
  tier: 'free' | 'premium';
  level: number;
  xp: number;
  claimedLevels: number[];
};
loginStreak: {
  count: number;
  lastLoginDate: string;   // ISO date string YYYY-MM-DD
  repairedDays: number;    // how many repair gems spent this streak
};
towerProgress: {
  bestFloor: number;
  checkpointFloor: number;
  checkpointUsed: boolean;
};
rogueStats: {
  bestFloor: number;
  totalRuns: number;
  lastRun: { floor: number; kills: number; buffs: string[]; gold: number } | null;
};
missionProgress: Record<string, number>;   // expanded
missionClaimed: string[];
tournamentStats: {
  bestTier: 'none' | 'regional' | 'national' | 'world';
  totalWins: number;
};
challengesCompleted: string[];
titles: string[];
activeTitle: string | null;
```

### Files Modified/Created
- `src/core/Save.ts` — new fields + migration
- `src/scenes/GachaScene.ts` — pity, wishlist, featured banner, 10-pull
- `src/core/Missions.ts` — 50+ achievements, daily/weekly missions, login streak
- `src/scenes/StoreScene.ts` — season pass UI
- `src/scenes/DailyRewardScene.ts` — login streak integration

---

## Additional Discoveries

These improvements were identified during analysis and should be included:

1. **Equipment set bonuses** — `src/data/Equipment.ts` currently treats equipment as independent; add 2-piece and 3-piece set bonus effects
2. **Skin Gallery improvements** — `SkinGalleryScene.ts` should show passive ability details and show "locked by" info
3. **TypeScript strictness** — several `any` types in scenes, should be typed properly (non-blocking, low priority)
4. **New backgrounds** — Tower zones need `skyArena` and `hellArena` backgrounds in `Renderer.ts`
5. **KO finishers per skin** — Legendaries should have unique `koFinisher` strings used by `FightScene` for dramatic KO slow-mo

---

## Implementation Order (Dependency-Aware)

1. **Save system expansions** — all other phases need new save fields
2. **Skin expansion** (Phase 1) — purely additive, zero risk, foundation for all
3. **Mission expansion** (Phase 4 partial) — reward loop, references new skins
4. **Gacha overhaul** (Phase 4 partial) — pity + wishlist needs more skins
5. **Gameplay feel** (Phase 2) — moves, AI, feedback
6. **Season pass** (Phase 4 final) — wraps missions
7. **Tower depth** (Phase 3 partial) — zones, hazards, milestones
8. **Roguelike depth** (Phase 3 partial) — events, curses, synergies
9. **New modes** (Phase 3 final) — Tournament + Challenge scenes

---

## Success Criteria

- [ ] 186 skins defined in `Skins.ts`, all with unique passives and visual features
- [ ] Pity counter persists correctly across sessions (test at pull 90)
- [ ] Season pass XP accrues from all defined sources
- [ ] Tower reaches floor 100 with correct zone backgrounds and hazards
- [ ] Roguelike merchant/rest/elite/mystery floors all appear
- [ ] Tournament bracket completes end-to-end
- [ ] All 50+ missions have correct goal tracking
- [ ] Login streak persists across app restarts
- [ ] New moves (airSlash, grabThrow, ultimateStrike) trigger correctly from input
- [ ] AI boss phase 2 activates at 50% HP

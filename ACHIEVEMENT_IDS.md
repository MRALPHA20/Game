# Achievement & Leaderboard ID Replacement Guide

Before publishing to Google Play, replace every placeholder ID in
`src/core/PlayServices.ts` with real IDs from the Play Console.

## How to get IDs
1. Open Google Play Console → your app → Play Games Services → Achievements
2. Create each achievement listed below
3. Copy the generated `CgkI…` ID and paste it into `ACHIEVEMENT_MAP`
4. Repeat for Leaderboards in `LEADERBOARD_MAP`

---

## ACHIEVEMENTS (src/core/PlayServices.ts — `ACHIEVEMENT_MAP`)

| Internal Key | Placeholder | In-Game Name | Description | Type |
|---|---|---|---|---|
| `first_blood` | `CgkI_REPLACE_first_blood` | First Blood | Win your first fight | Standard |
| `warrior` | `CgkI_REPLACE_warrior` | Warrior | Win 10 fights | Standard |
| `champion` | `CgkI_REPLACE_champion` | Champion | Win 50 fights | Standard |
| `legend` | `CgkI_REPLACE_legend` | Legend | Win 100 fights | Standard |
| `combo_3` | `CgkI_REPLACE_combo_3` | Combo Starter | Land a 3-hit combo | Standard |
| `combo_5` | `CgkI_REPLACE_combo_5` | Combo Master | Land a 5-hit combo | Standard |
| `combo_10` | `CgkI_REPLACE_combo_10` | Combo God | Land a 10-hit combo | Standard |
| `arena_5` | `CgkI_REPLACE_arena_5` | Survivor | Reach Arena wave 5 | Standard |
| `arena_10` | `CgkI_REPLACE_arena_10` | Gladiator | Reach Arena wave 10 | Standard |
| `arena_20` | `CgkI_REPLACE_arena_20` | Arena Legend | Reach Arena wave 20 | Standard |
| `rich` | `CgkI_REPLACE_rich` | Gold Hoarder | Accumulate 5,000 gold | Standard |
| `collector` | `CgkI_REPLACE_collector` | Collector | Own 3 skins | Standard |
| `chapter1` | `CgkI_REPLACE_chapter1` | Dojo Graduate | Complete Chapter 1 | Standard |
| `chapter5` | `CgkI_REPLACE_chapter5` | Midway Hero | Complete Chapter 5 | Standard |
| `chapter10` | `CgkI_REPLACE_chapter10` | Shadow Master | Complete the final chapter | Standard |
| `level10` | `CgkI_REPLACE_level10` | Rising Star | Reach level 10 | Standard |
| `level25` | `CgkI_REPLACE_level25` | Elite Fighter | Reach level 25 | Standard |

**Total: 17 achievements** — all currently placeholder IDs.

---

## LEADERBOARDS (src/core/PlayServices.ts — `LEADERBOARD_MAP`)

| Internal Key | Placeholder | In-Game Name | Sort Order |
|---|---|---|---|
| `arena_waves` | `CgkI_REPLACE_arena_waves` | Arena Waves Survived | Larger = Better |
| `arena_score` | `CgkI_REPLACE_arena_score` | Arena High Score | Larger = Better |
| `global_rankings` | `CgkI_REPLACE_global_rankings` | Global Fighter Rankings | Larger = Better |

**Total: 3 leaderboards** — all currently placeholder IDs.

---

## Verification Checklist

After replacing all IDs:
- [ ] `grep -r "CgkI_REPLACE" src/` returns no results
- [ ] Sign-in works on a test device with the Play Games app installed
- [ ] Submit a test score to each leaderboard and confirm it appears
- [ ] Unlock each achievement on a test device and confirm it registers

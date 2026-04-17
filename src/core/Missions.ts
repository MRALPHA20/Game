// ── Achievement & Mission System ─────────────────────────────────

import { loadSave, writeSave } from './Save.js';
import { SKINS } from '../data/Skins.js';

export type MissionType = 'achievement' | 'daily' | 'weekly';
export type MissionCategory = 'combat' | 'progression' | 'style' | 'social' | 'collection';

export interface MissionReward {
  gems?: number;
  gold?: number;
  passXp?: number;
  title?: string;
}

export interface Mission {
  id: string;
  name: string;
  desc: string;
  goal: number;
  reward: MissionReward;
  type: MissionType;
  category: MissionCategory;
  /** For dailies/weeklies: which pool slot this occupies (0-based) */
  poolSlot?: number;
  /** Hidden until prerequisite mission is completed */
  requires?: string;
}

// ── Static Achievements (50 total) ───────────────────────────────
export const ACHIEVEMENTS: Mission[] = [
  // ── Combat: Basic ────────────────────────────────────────────
  { id: 'first_blood',      name: 'First Blood',       desc: 'Defeat your first enemy.',            goal: 1,    reward: { gems: 5,  passXp: 10  }, type: 'achievement', category: 'combat' },
  { id: 'ten_wins',         name: 'Street Brawler',    desc: 'Win 10 fights.',                      goal: 10,   reward: { gems: 10, passXp: 20  }, type: 'achievement', category: 'combat' },
  { id: 'fifty_wins',       name: 'Seasoned Fighter',  desc: 'Win 50 fights.',                      goal: 50,   reward: { gems: 25, passXp: 50  }, type: 'achievement', category: 'combat', requires: 'ten_wins' },
  { id: 'two_hundred_wins', name: 'Legendary Warrior', desc: 'Win 200 fights.',                     goal: 200,  reward: { gems: 100, gold: 500, passXp: 150, title: 'The Undefeated' }, type: 'achievement', category: 'combat', requires: 'fifty_wins' },
  { id: 'first_ko',         name: 'Knockout Artist',   desc: 'Achieve your first KO.',              goal: 1,    reward: { gems: 5,  passXp: 10  }, type: 'achievement', category: 'combat' },
  { id: 'fifty_kos',        name: 'Crowd Pleaser',     desc: 'Achieve 50 KOs.',                     goal: 50,   reward: { gems: 30, passXp: 60  }, type: 'achievement', category: 'combat' },

  // ── Combat: Skill ─────────────────────────────────────────────
  { id: 'parry_master',     name: 'Parry Master',      desc: 'Perform 50 parries.',                 goal: 50,   reward: { gems: 20, passXp: 40  }, type: 'achievement', category: 'combat' },
  { id: 'parry_legend',     name: 'Counter Legend',    desc: 'Perform 500 parries.',                goal: 500,  reward: { gems: 75, gold: 300, passXp: 100, title: 'The Deflector' }, type: 'achievement', category: 'combat', requires: 'parry_master' },
  { id: 'dodge_king',       name: 'Untouchable',       desc: 'Perform 100 perfect dodges.',         goal: 100,  reward: { gems: 20, passXp: 40  }, type: 'achievement', category: 'combat' },
  { id: 'dodge_ghost',      name: 'Ghost Step',        desc: 'Perform 1000 perfect dodges.',        goal: 1000, reward: { gems: 80, gold: 400, passXp: 120, title: 'Ghost Step' }, type: 'achievement', category: 'combat', requires: 'dodge_king' },
  { id: 'combo_fanatic',    name: 'Combo King',        desc: 'Reach a 20-hit combo.',               goal: 20,   reward: { gems: 15, passXp: 30  }, type: 'achievement', category: 'style' },
  { id: 'combo_god',        name: 'Combo God',         desc: 'Reach a 50-hit combo.',               goal: 50,   reward: { gems: 50, gold: 250, passXp: 80, title: 'Combo God' }, type: 'achievement', category: 'style', requires: 'combo_fanatic' },
  { id: 'no_damage_win',    name: 'Flawless',          desc: 'Win a fight without taking damage.',  goal: 1,    reward: { gems: 30, passXp: 60  }, type: 'achievement', category: 'style' },
  { id: 'ten_flawless',     name: 'Untouchable God',   desc: 'Win 10 fights without taking damage.',goal: 10,   reward: { gems: 80, gold: 500, passXp: 150, title: 'The Flawless' }, type: 'achievement', category: 'style', requires: 'no_damage_win' },

  // ── Progression ───────────────────────────────────────────────
  { id: 'level_10',         name: 'Rising Fighter',    desc: 'Reach Level 10.',                     goal: 10,   reward: { gems: 15, passXp: 30  }, type: 'achievement', category: 'progression' },
  { id: 'level_25',         name: 'Veteran',           desc: 'Reach Level 25.',                     goal: 25,   reward: { gems: 40, gold: 200, passXp: 80  }, type: 'achievement', category: 'progression', requires: 'level_10' },
  { id: 'level_50',         name: 'Master',            desc: 'Reach Level 50.',                     goal: 50,   reward: { gems: 100, gold: 500, passXp: 200, title: 'Grand Master' }, type: 'achievement', category: 'progression', requires: 'level_25' },
  { id: 'chapter_1',        name: 'Adventure Begins',  desc: 'Complete Chapter 1.',                 goal: 1,    reward: { gems: 10, passXp: 20  }, type: 'achievement', category: 'progression' },
  { id: 'chapter_3',        name: 'Halfway There',     desc: 'Complete Chapter 3.',                 goal: 1,    reward: { gems: 30, gold: 200, passXp: 60  }, type: 'achievement', category: 'progression', requires: 'chapter_1' },
  { id: 'chapter_5',        name: 'Campaign Champion', desc: 'Complete Chapter 5.',                 goal: 1,    reward: { gems: 80, gold: 500, passXp: 150, title: 'Campaign Champion' }, type: 'achievement', category: 'progression', requires: 'chapter_3' },

  // ── Tower ─────────────────────────────────────────────────────
  { id: 'tower_10',         name: 'Tower Initiate',    desc: 'Reach Floor 10 in the Tower.',        goal: 10,   reward: { gems: 10, passXp: 20  }, type: 'achievement', category: 'progression' },
  { id: 'tower_25',         name: 'Ascendant',         desc: 'Reach Floor 25 in the Tower.',        goal: 25,   reward: { gems: 30, gold: 150, passXp: 60  }, type: 'achievement', category: 'progression', requires: 'tower_10' },
  { id: 'tower_50',         name: 'Tower Conqueror',   desc: 'Reach Floor 50 in the Tower.',        goal: 50,   reward: { gems: 70, gold: 400, passXp: 120, title: 'Tower Climber' }, type: 'achievement', category: 'progression', requires: 'tower_25' },
  { id: 'tower_100',        name: 'Apex Climber',      desc: 'Reach Floor 100 in the Tower.',       goal: 100,  reward: { gems: 200, gold: 1000, passXp: 300, title: 'Apex Climber' }, type: 'achievement', category: 'progression', requires: 'tower_50' },

  // ── Roguelike ─────────────────────────────────────────────────
  { id: 'rogue_initiate',   name: 'Rogue Apprentice',  desc: 'Reach Floor 10 in Rogue Mode.',       goal: 10,   reward: { gems: 10, passXp: 20  }, type: 'achievement', category: 'progression' },
  { id: 'rogue_hero',       name: 'Rogue Veteran',     desc: 'Reach Floor 25 in Rogue Mode.',       goal: 25,   reward: { gems: 35, gold: 200, passXp: 70  }, type: 'achievement', category: 'progression', requires: 'rogue_initiate' },
  { id: 'rogue_legend',     name: 'Rogue Legend',      desc: 'Reach Floor 50 in Rogue Mode.',       goal: 50,   reward: { gems: 80, gold: 500, passXp: 150, title: 'Rogue Legend' }, type: 'achievement', category: 'progression', requires: 'rogue_hero' },
  { id: 'rogue_runs_10',    name: 'Repeat Offender',   desc: 'Complete 10 Rogue Mode runs.',        goal: 10,   reward: { gems: 25, passXp: 50  }, type: 'achievement', category: 'progression' },

  // ── PvP ───────────────────────────────────────────────────────
  { id: 'pvp_warrior',      name: 'Online Warrior',    desc: 'Win 5 Online Versus matches.',        goal: 5,    reward: { gems: 25, passXp: 50  }, type: 'achievement', category: 'social' },
  { id: 'pvp_champion',     name: 'Online Champion',   desc: 'Win 25 Online Versus matches.',       goal: 25,   reward: { gems: 75, gold: 400, passXp: 120, title: 'Online Champion' }, type: 'achievement', category: 'social', requires: 'pvp_warrior' },

  // ── Collection ────────────────────────────────────────────────
  { id: 'skins_5',          name: 'Collector',         desc: 'Own 5 skins.',                        goal: 5,    reward: { gems: 15, passXp: 30  }, type: 'achievement', category: 'collection' },
  { id: 'skins_20',         name: 'Wardrobe',          desc: 'Own 20 skins.',                       goal: 20,   reward: { gems: 50, gold: 300, passXp: 100 }, type: 'achievement', category: 'collection', requires: 'skins_5' },
  { id: 'skins_50',         name: 'Hoarder',           desc: 'Own 50 skins.',                       goal: 50,   reward: { gems: 150, gold: 1000, passXp: 250, title: 'The Collector' }, type: 'achievement', category: 'collection', requires: 'skins_20' },
  { id: 'first_legendary',  name: 'Touched by Legend', desc: 'Obtain your first Legendary skin.',   goal: 1,    reward: { gems: 50, passXp: 100 }, type: 'achievement', category: 'collection' },
  { id: 'ten_legendaries',  name: 'Legend Vault',      desc: 'Own 10 Legendary skins.',             goal: 10,   reward: { gems: 200, gold: 2000, passXp: 500, title: 'Legend Vault' }, type: 'achievement', category: 'collection', requires: 'first_legendary' },
  { id: 'first_epic',       name: 'Epic Taste',        desc: 'Obtain your first Epic skin.',        goal: 1,    reward: { gems: 20, passXp: 40  }, type: 'achievement', category: 'collection' },
  { id: 'hundred_pulls',    name: 'Big Spender',       desc: 'Perform 100 Gacha pulls.',            goal: 100,  reward: { gems: 30, gold: 500, passXp: 60  }, type: 'achievement', category: 'collection' },

  // ── Skills ────────────────────────────────────────────────────
  { id: 'skills_unlocked_3', name: 'Student',          desc: 'Unlock 3 skills.',                    goal: 3,    reward: { gems: 10, passXp: 20  }, type: 'achievement', category: 'progression' },
  { id: 'skills_unlocked_10',name: 'Scholar',          desc: 'Unlock 10 skills.',                   goal: 10,   reward: { gems: 30, passXp: 60  }, type: 'achievement', category: 'progression', requires: 'skills_unlocked_3' },
  { id: 'first_evolution',   name: 'Evolved',          desc: 'Evolve a skill for the first time.',  goal: 1,    reward: { gems: 15, passXp: 30  }, type: 'achievement', category: 'progression' },
  { id: 'evolutions_5',      name: 'Power Surge',      desc: 'Evolve 5 skills.',                    goal: 5,    reward: { gems: 50, gold: 300, passXp: 100, title: 'Power Surge' }, type: 'achievement', category: 'progression', requires: 'first_evolution' },

  // ── Style / Misc ──────────────────────────────────────────────
  { id: 'arena_veteran',     name: 'Arena Veteran',    desc: 'Complete 20 Arena fights.',            goal: 20,   reward: { gems: 20, passXp: 40  }, type: 'achievement', category: 'combat' },
  { id: 'tournament_bronze', name: 'Tournament Player',desc: 'Reach Regional tier in Tournament.',   goal: 1,    reward: { gems: 30, passXp: 60  }, type: 'achievement', category: 'social' },
  { id: 'tournament_gold',   name: 'World Class',      desc: 'Reach World tier in Tournament.',      goal: 1,    reward: { gems: 150, gold: 1000, passXp: 300, title: 'World Class' }, type: 'achievement', category: 'social', requires: 'tournament_bronze' },
  { id: 'login_7',           name: 'Devoted',          desc: 'Log in 7 days in a row.',              goal: 7,    reward: { gems: 20, passXp: 40  }, type: 'achievement', category: 'progression' },
  { id: 'login_30',          name: 'Iron Will',        desc: 'Log in 30 days in a row.',             goal: 30,   reward: { gems: 100, gold: 500, passXp: 200, title: 'Iron Will' }, type: 'achievement', category: 'progression', requires: 'login_7' },
  { id: 'dojo_first_trial',  name: 'Student of War',   desc: 'Complete your first Dojo trial.',      goal: 1,    reward: { gems: 10, passXp: 20  }, type: 'achievement', category: 'progression' },
  { id: 'dojo_all_trials',   name: 'Dojo Master',      desc: 'Complete all Dojo trials.',             goal: 20,   reward: { gems: 75, gold: 500, passXp: 150, title: 'Dojo Master' }, type: 'achievement', category: 'progression', requires: 'dojo_first_trial' },
];

// ── Daily Mission Pool (7 rotating slots) ────────────────────────
// Each day, one mission from each slot is chosen via deterministic hash of (date + slot)
export const DAILY_POOL: Mission[][] = [
  // Slot 0 — Kill quota
  [
    { id: 'd_kills_10',   name: 'Daily Slayer',    desc: 'Defeat 10 enemies today.',            goal: 10, reward: { gems: 5,  gold: 50,  passXp: 15 }, type: 'daily', category: 'combat',      poolSlot: 0 },
    { id: 'd_kills_20',   name: 'Rampage',         desc: 'Defeat 20 enemies today.',            goal: 20, reward: { gems: 8,  gold: 80,  passXp: 20 }, type: 'daily', category: 'combat',      poolSlot: 0 },
    { id: 'd_kills_5',    name: 'Quick Strike',    desc: 'Defeat 5 enemies today.',             goal: 5,  reward: { gems: 3,  gold: 30,  passXp: 10 }, type: 'daily', category: 'combat',      poolSlot: 0 },
  ],
  // Slot 1 — Technique
  [
    { id: 'd_parry_5',    name: 'Daily Deflector', desc: 'Perform 5 parries today.',            goal: 5,  reward: { gems: 5,  gold: 50,  passXp: 15 }, type: 'daily', category: 'combat',      poolSlot: 1 },
    { id: 'd_parry_10',   name: 'Shield Dance',    desc: 'Perform 10 parries today.',           goal: 10, reward: { gems: 8,  gold: 80,  passXp: 20 }, type: 'daily', category: 'combat',      poolSlot: 1 },
    { id: 'd_dodge_10',   name: 'Ghost Step',      desc: 'Perform 10 perfect dodges today.',   goal: 10, reward: { gems: 6,  gold: 60,  passXp: 15 }, type: 'daily', category: 'combat',      poolSlot: 1 },
  ],
  // Slot 2 — Style
  [
    { id: 'd_combo_10',   name: 'Style Points',    desc: 'Land a 10-hit combo today.',          goal: 10, reward: { gems: 5,  gold: 50,  passXp: 15 }, type: 'daily', category: 'style',       poolSlot: 2 },
    { id: 'd_combo_15',   name: 'Style King',      desc: 'Land a 15-hit combo today.',          goal: 15, reward: { gems: 8,  gold: 80,  passXp: 20 }, type: 'daily', category: 'style',       poolSlot: 2 },
    { id: 'd_flawless_1', name: 'Flawless Today',  desc: 'Win 1 fight without taking damage.',  goal: 1,  reward: { gems: 10, gold: 100, passXp: 25 }, type: 'daily', category: 'style',       poolSlot: 2 },
  ],
  // Slot 3 — Mode challenge
  [
    { id: 'd_tower_3',    name: 'Tower Climber',   desc: 'Clear 3 Tower floors today.',         goal: 3,  reward: { gems: 6,  gold: 60,  passXp: 15 }, type: 'daily', category: 'progression', poolSlot: 3 },
    { id: 'd_rogue_1',    name: 'Rogue Run',       desc: 'Complete a Rogue Mode run today.',    goal: 1,  reward: { gems: 8,  gold: 80,  passXp: 20 }, type: 'daily', category: 'progression', poolSlot: 3 },
    { id: 'd_arena_3',    name: 'Arena Day',       desc: 'Win 3 Arena fights today.',           goal: 3,  reward: { gems: 5,  gold: 50,  passXp: 15 }, type: 'daily', category: 'progression', poolSlot: 3 },
    { id: 'd_campaign_1', name: 'Campaign Push',   desc: 'Clear 1 campaign stage today.',       goal: 1,  reward: { gems: 5,  gold: 50,  passXp: 15 }, type: 'daily', category: 'progression', poolSlot: 3 },
  ],
  // Slot 4 — Currency
  [
    { id: 'd_earn_200g',  name: 'Gold Rush',       desc: 'Earn 200 gold today.',                goal: 200, reward: { gems: 5, gold: 100, passXp: 15 }, type: 'daily', category: 'collection',  poolSlot: 4 },
    { id: 'd_earn_500g',  name: 'Gold Baron',      desc: 'Earn 500 gold today.',                goal: 500, reward: { gems: 8, gold: 200, passXp: 20 }, type: 'daily', category: 'collection',  poolSlot: 4 },
    { id: 'd_first_win',  name: 'Morning Warm-Up', desc: 'Win your first fight today.',         goal: 1,  reward: { gems: 3,  gold: 30,  passXp: 10 }, type: 'daily', category: 'combat',      poolSlot: 4 },
  ],
  // Slot 5 — Play time
  [
    { id: 'd_fights_5',   name: 'Active Fighter',  desc: 'Fight 5 battles today.',              goal: 5,  reward: { gems: 5,  gold: 50,  passXp: 15 }, type: 'daily', category: 'combat',      poolSlot: 5 },
    { id: 'd_fights_10',  name: 'Busy Day',        desc: 'Fight 10 battles today.',             goal: 10, reward: { gems: 8,  gold: 80,  passXp: 20 }, type: 'daily', category: 'combat',      poolSlot: 5 },
    { id: 'd_ko_3',       name: 'KO Artist',       desc: 'Score 3 KOs today.',                  goal: 3,  reward: { gems: 5,  gold: 50,  passXp: 15 }, type: 'daily', category: 'style',       poolSlot: 5 },
  ],
  // Slot 6 — Login bonus
  [
    { id: 'd_login',      name: 'Check In',        desc: 'Log in today.',                       goal: 1,  reward: { gems: 3,  gold: 50,  passXp: 10 }, type: 'daily', category: 'progression', poolSlot: 6 },
  ],
];

// ── Weekly Mission Pool (5 rotating slots) ───────────────────────
export const WEEKLY_POOL: Mission[][] = [
  // Slot 0 — Combat volume
  [
    { id: 'w_wins_30',     name: 'Weekly Warrior',   desc: 'Win 30 fights this week.',           goal: 30,  reward: { gems: 30, gold: 300, passXp: 80  }, type: 'weekly', category: 'combat',      poolSlot: 0 },
    { id: 'w_wins_50',     name: 'Weekly Champion',  desc: 'Win 50 fights this week.',           goal: 50,  reward: { gems: 50, gold: 500, passXp: 120 }, type: 'weekly', category: 'combat',      poolSlot: 0 },
    { id: 'w_fights_20',   name: 'Grinding Week',    desc: 'Complete 20 fights this week.',      goal: 20,  reward: { gems: 20, gold: 200, passXp: 60  }, type: 'weekly', category: 'combat',      poolSlot: 0 },
  ],
  // Slot 1 — Mastery
  [
    { id: 'w_parry_50',    name: 'Weekly Deflector', desc: 'Perform 50 parries this week.',      goal: 50,  reward: { gems: 25, gold: 250, passXp: 70  }, type: 'weekly', category: 'combat',      poolSlot: 1 },
    { id: 'w_combo_week',  name: 'Style Week',       desc: 'Land a 20-hit combo 5 times.',       goal: 5,   reward: { gems: 30, gold: 300, passXp: 80  }, type: 'weekly', category: 'style',       poolSlot: 1 },
    { id: 'w_flawless_3',  name: 'Flawless Week',    desc: 'Win 3 fights without taking damage.',goal: 3,   reward: { gems: 40, gold: 400, passXp: 100 }, type: 'weekly', category: 'style',       poolSlot: 1 },
  ],
  // Slot 2 — Mode
  [
    { id: 'w_tower_10',    name: 'Tower Week',       desc: 'Clear 10 Tower floors this week.',   goal: 10,  reward: { gems: 30, gold: 300, passXp: 80  }, type: 'weekly', category: 'progression', poolSlot: 2 },
    { id: 'w_rogue_3',     name: 'Rogue Week',       desc: 'Complete 3 Rogue runs this week.',   goal: 3,   reward: { gems: 40, gold: 400, passXp: 100 }, type: 'weekly', category: 'progression', poolSlot: 2 },
    { id: 'w_campaign_5',  name: 'Campaign Week',    desc: 'Clear 5 campaign stages this week.', goal: 5,   reward: { gems: 25, gold: 250, passXp: 70  }, type: 'weekly', category: 'progression', poolSlot: 2 },
  ],
  // Slot 3 — Social
  [
    { id: 'w_pvp_5',       name: 'Online Rival',     desc: 'Win 5 Online Versus matches.',       goal: 5,   reward: { gems: 35, gold: 350, passXp: 90  }, type: 'weekly', category: 'social',      poolSlot: 3 },
    { id: 'w_arena_10',    name: 'Arena Grind',      desc: 'Win 10 Arena fights this week.',     goal: 10,  reward: { gems: 25, gold: 250, passXp: 70  }, type: 'weekly', category: 'combat',      poolSlot: 3 },
    { id: 'w_tournament_1',name: 'Tournament Entry', desc: 'Enter 1 Tournament this week.',      goal: 1,   reward: { gems: 30, gold: 300, passXp: 80  }, type: 'weekly', category: 'social',      poolSlot: 3 },
  ],
  // Slot 4 — Wealth
  [
    { id: 'w_gold_2000',   name: 'Weekly Earner',    desc: 'Earn 2000 gold this week.',          goal: 2000, reward: { gems: 30, gold: 500, passXp: 80 }, type: 'weekly', category: 'collection', poolSlot: 4 },
    { id: 'w_pulls_5',     name: 'Weekly Summoner',  desc: 'Perform 5 Gacha pulls this week.',   goal: 5,   reward: { gems: 20, gold: 200, passXp: 60  }, type: 'weekly', category: 'collection',  poolSlot: 4 },
    { id: 'w_kos_20',      name: 'Weekly KO King',   desc: 'Score 20 KOs this week.',            goal: 20,  reward: { gems: 25, gold: 250, passXp: 70  }, type: 'weekly', category: 'style',       poolSlot: 4 },
  ],
];

// ── Login Streak Rewards ──────────────────────────────────────────
export interface StreakReward { gems?: number; gold?: number; passXp?: number; skinTicket?: boolean }
export const LOGIN_STREAK_REWARDS: StreakReward[] = [
  { gold: 100,  passXp: 10  },  // Day 1
  { gems: 5,    passXp: 15  },  // Day 2
  { gold: 200,  passXp: 20  },  // Day 3
  { gems: 10,   passXp: 25  },  // Day 4
  { gold: 300,  passXp: 30  },  // Day 5
  { gems: 20,   passXp: 40  },  // Day 6
  { gems: 50,   gold: 500, passXp: 100, skinTicket: true }, // Day 7 (weekly bonus)
];

// ── Deterministic Daily/Weekly Selection ─────────────────────────
/** Pick the mission from a pool slot for a given date string "YYYY-MM-DD" */
function hashSelect<T>(pool: T[], dateStr: string, slotIndex: number): T {
  let h = slotIndex * 1000;
  for (let i = 0; i < dateStr.length; i++) h = (h * 31 + dateStr.charCodeAt(i)) >>> 0;
  return pool[h % pool.length];
}

function todayDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function weekStart(): string {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// ── MissionManager ────────────────────────────────────────────────
export class MissionManager {
  /** Get today's active daily missions (7 missions, one per slot) */
  getActiveDailies(): Mission[] {
    const today = todayDate();
    return DAILY_POOL.map((pool, i) => hashSelect(pool, today, i));
  }

  /** Get this week's active weekly missions (5 missions, one per slot) */
  getActiveWeeklies(): Mission[] {
    const week = weekStart();
    return WEEKLY_POOL.map((pool, i) => hashSelect(pool, week, i));
  }

  /** All achievements */
  getAchievements(): Mission[] {
    return ACHIEVEMENTS;
  }

  /** Combined view: achievements + today's dailies + this week's weeklies */
  getAllMissions(): Mission[] {
    return [...ACHIEVEMENTS, ...this.getActiveDailies(), ...this.getActiveWeeklies()];
  }

  /** Update progress toward a mission or achievement by id */
  updateProgress(id: string, amount: number = 1) {
    const save = loadSave();
    if (!save.missionProgress) (save as any).missionProgress = {};

    const all = this.getAllMissions();
    const mission = all.find(m => m.id === id);
    if (!mission) return;

    const current = save.missionProgress[id] || 0;
    if (current >= mission.goal) return;

    save.missionProgress[id] = Math.min(mission.goal, current + amount);

    if (save.missionProgress[id] >= mission.goal) {
      if (import.meta.env?.DEV) console.log(`[Missions] Completed: ${mission.name}`);
    }

    writeSave(save);
  }

  private _updateMany(ids: string[], amount: number = 1) {
    ids.forEach(id => this.updateProgress(id, amount));
  }

  recordParry(amount: number = 1) {
    this._updateMany(['parry_master', 'parry_legend'], amount);
    this.getActiveDailies()
      .filter(m => m.id.startsWith('d_parry_'))
      .forEach(m => this.updateProgress(m.id, amount));
    this.getActiveWeeklies()
      .filter(m => m.id.startsWith('w_parry_'))
      .forEach(m => this.updateProgress(m.id, amount));
  }

  recordPerfectDodge(amount: number = 1) {
    this._updateMany(['dodge_king', 'dodge_ghost'], amount);
    this.getActiveDailies()
      .filter(m => m.id.startsWith('d_dodge_'))
      .forEach(m => this.updateProgress(m.id, amount));
  }

  recordKill(amount: number = 1) {
    this._updateMany(['first_blood'], amount);
    this.getActiveDailies()
      .filter(m => m.id.startsWith('d_kills_'))
      .forEach(m => this.updateProgress(m.id, amount));
  }

  recordCombo(comboSize: number) {
    if (comboSize >= 20) {
      this._updateMany(['combo_fanatic', 'combo_god'], 1);
      this.getActiveDailies()
        .filter(m => m.id.startsWith('d_combo_'))
        .forEach(m => this.updateProgress(m.id, 1));
      this.getActiveWeeklies()
        .filter(m => m.id === 'w_combo_week')
        .forEach(m => this.updateProgress(m.id, 1));
    }
  }

  recordPulls(count: number) {
    this.updateProgress('hundred_pulls', count);
    this.getActiveWeeklies()
      .filter(m => m.id === 'w_pulls_5')
      .forEach(m => this.updateProgress(m.id, count));
  }

  recordSkinCollection() {
    const save = loadSave();
    const owned = new Set((save.ownedSkins || []).concat(SKINS.filter(s => s.free).map(s => s.id)));
    const ownedSkins = SKINS.filter(s => owned.has(s.id));
    const legendaryCount = ownedSkins.filter(s => s.tier === 'LEGENDARY').length;
    const epicCount = ownedSkins.filter(s => s.tier === 'EPIC').length;

    this.updateProgress('skins_5', ownedSkins.length);
    this.updateProgress('skins_20', ownedSkins.length);
    this.updateProgress('skins_50', ownedSkins.length);
    if (legendaryCount > 0) this.updateProgress('first_legendary', 1);
    if (legendaryCount > 0) this.updateProgress('ten_legendaries', legendaryCount);
    if (epicCount > 0) this.updateProgress('first_epic', 1);
  }

  /** Claim reward for a completed mission. Returns true on success. */
  claimReward(id: string): boolean {
    const save = loadSave();
    const all = this.getAllMissions();
    const mission = all.find(m => m.id === id);
    if (!mission) return false;

    const progress = save.missionProgress[id] || 0;
    if (progress < mission.goal) return false;
    if (save.missionClaimed.includes(id)) return false;

    save.missionClaimed.push(id);

    const r = mission.reward;
    if (r.gems)   { save.gems += r.gems; }
    if (r.gold)   { save.gold += r.gold; }
    if (r.passXp) { save.passXp += r.passXp; this._tickPassLevel(save); }
    if (r.title && !save.titles.includes(r.title)) { save.titles.push(r.title); }

    writeSave(save);
    return true;
  }

  /** Claim today's login streak reward. Returns reward or null if already claimed. */
  claimLoginStreak(): StreakReward | null {
    const save = loadSave();
    const today = todayDate();
    const streak = save.loginStreak;

    if (streak.lastLoginDate === today) return null; // Already claimed today

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

    if (streak.lastLoginDate === yStr) {
      streak.count = Math.min(streak.count + 1, 7);
    } else {
      streak.count = 1; // Streak broken
    }
    streak.lastLoginDate = today;

    const rewardIndex = (streak.count - 1) % LOGIN_STREAK_REWARDS.length;
    const reward = LOGIN_STREAK_REWARDS[rewardIndex];

    if (reward.gems)  save.gems  += reward.gems;
    if (reward.gold)  save.gold  += reward.gold;
    if (reward.passXp) { save.passXp += reward.passXp; this._tickPassLevel(save); }

    // Update login achievement progress
    save.missionProgress['login_7']  = Math.min(7,  streak.count);
    save.missionProgress['login_30'] = Math.min(30, (save.missionProgress['login_30'] || 0) + 1);

    writeSave(save);
    return reward;
  }

  /** Get enriched view of all missions with progress */
  getMissions() {
    const save = loadSave();
    const progress = save.missionProgress || {};
    const claimed  = save.missionClaimed  || [];
    return this.getAllMissions().map(m => ({
      ...m,
      current:     progress[m.id] || 0,
      isCompleted: (progress[m.id] || 0) >= m.goal,
      isClaimed:   claimed.includes(m.id),
    }));
  }

  /** Internal: tick season pass level when passXp accumulates */
  private _tickPassLevel(save: ReturnType<typeof loadSave>) {
    const XP_PER_LEVEL = 500;
    while (save.passXp >= (save.seasonPass.level + 1) * XP_PER_LEVEL) {
      save.seasonPass.level++;
      if (import.meta.env?.DEV) console.log(`[SeasonPass] Level up → ${save.seasonPass.level}`);
    }
  }
}

export const missions = new MissionManager();

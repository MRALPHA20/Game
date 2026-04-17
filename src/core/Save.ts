// ── Save / Load System ──────────────────────────────────────────
import { Preferences } from '@capacitor/preferences';

const SAVE_KEY = 'shadow_ronin_save';

// Save schema version. Bump this whenever the shape of DEFAULT_SAVE changes
// in a way that older saves would otherwise silently lose data. Add a
// matching entry in MIGRATIONS keyed on the OLD version it migrates from.
const SAVE_VERSION = 4;

export interface SaveData {
  version: number;
  tutorialComplete?: boolean;
  selectedCharacter: string;
  selectedSkin: string;
  assistSkin: string | null;
  ownedSkins: string[];
  level: number;
  xp: number;
  xpToNext: number;
  gold: number;
  gems: number;
  skillPoints: number;
  stats: {
    strength: number;
    agility: number;
    vitality: number;
    chi: number;
  };
  equipped: {
    weapon: string | null;
    armor: string | null;
    helm: string | null;
    accessory: string | null;
    pet: string | null;
    [key: string]: string | null;
  };
  inventory: string[];
  skills: string[];
  activeSkills: string[];
  skillEvolutions: Record<string, number>;
  completedTrials: string[];
  campaign: {
    currentChapter: number;
    currentStage: number;
    chaptersCompleted: string[];
    stagesCompleted: string[];
  };
  totalFights: number;
  totalWins: number;
  totalKOs: number;
  highestCombo: number;
  settings: {
    audioVolume: number;
    musicVolume: number;
    showDamageNumbers: boolean;
    vibration: boolean;
    keybinds: Record<string, string> | null;
    controlLayout: string;
  };
  purchases?: string[];
  premiumUnlocked?: boolean;
  noAds?: boolean;

  // v4 fields
  pityCount: number;
  wishlistSkin: string | null;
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
    lastLoginDate: string;
    repairedDays: number;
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
  missionProgress: Record<string, number>;
  missionClaimed: string[];
  tournamentStats: {
    bestTier: 'none' | 'regional' | 'national' | 'world';
    totalWins: number;
  };
  challengesCompleted: string[];
  titles: string[];
  activeTitle: string | null;
  passXp: number;
  challenges: {
    daily: Array<{ id: string; name: string; desc: string; goal: number; progress: number; reward: number; type: string; claimed?: boolean }>;
    weekly: Array<{ id: string; name: string; desc: string; goal: number; progress: number; reward: number; type: string; claimed?: boolean }>;
    lastReset: string;
    lastWeeklyReset: string;
  };
  lastSyncAt: number;        // unix ms of last successful cloud sync (0 = never)
  cloudSyncPending: boolean; // true when local save is ahead of cloud
  gdprConsentShown: boolean; // true once the privacy/consent dialog has been shown
  adPersonalization: boolean; // true = user accepted personalized ads
  dailyFreePull: string;   // ISO date string of last free pull, '' if never
  newSkins: string[];      // skin IDs pulled/obtained but not yet viewed in shop
}

const STARTER_SKIN_IDS = ['ronin', 'brawler', 'ninja', 'knight', 'monk', 'assassin'];

const MIGRATIONS: Record<number, (save: any) => any> = {
  3: (save) => {
    save.gdprConsentShown = save.gdprConsentShown ?? false;
    save.adPersonalization = save.adPersonalization ?? false;
    // Ensure starter skins are always owned (retroactive for older saves)
    if (!save.ownedSkins) save.ownedSkins = [];
    for (const id of STARTER_SKIN_IDS) {
      if (!save.ownedSkins.includes(id)) save.ownedSkins.push(id);
    }
    // Initialize challenges if missing
    if (!save.challenges) {
      save.challenges = {
        daily: [
          { id: 'wins',    name: 'Victor',        desc: 'Win 3 fights',               goal: 3,   progress: 0, reward: 200,  type: 'daily'  },
          { id: 'combos',  name: 'Combo Master',  desc: 'Reach an 8-hit combo',       goal: 8,   progress: 0, reward: 150,  type: 'daily'  },
          { id: 'damage',  name: 'Slayer',        desc: 'Deal 500 total damage',      goal: 500, progress: 0, reward: 250,  type: 'daily'  },
          { id: 'arena',   name: 'Gladiator',     desc: 'Reach Wave 10 in Arena',     goal: 10,  progress: 0, reward: 300,  type: 'daily'  },
          { id: 'perfect', name: 'Untouchable',   desc: 'Win a flawless fight',       goal: 1,   progress: 0, reward: 500,  type: 'daily'  },
        ],
        weekly: [
          { id: 'wins_week',  name: 'Grand Champion', desc: 'Win 20 fights this week',  goal: 20,  progress: 0, reward: 1500, type: 'weekly' },
          { id: 'arena_week', name: 'Endless Warrior',desc: 'Reach Wave 25 in Arena',   goal: 25,  progress: 0, reward: 2000, type: 'weekly' },
          { id: 'w_fights_20',name: 'Road Warrior',   desc: 'Play 20 fights this week', goal: 20,  progress: 0, reward: 800,  type: 'weekly' },
        ],
        lastReset: '',
        lastWeeklyReset: '',
      };
    }
    save.dailyFreePull = save.dailyFreePull ?? '';
    save.newSkins = save.newSkins ?? [];
    return save;
  },
  2: (save) => {
    save.lastSyncAt = save.lastSyncAt ?? 0;
    save.cloudSyncPending = save.cloudSyncPending ?? false;
    return save;
  },
  1: (save) => {
    save.pityCount = save.pityCount ?? 0;
    save.wishlistSkin = save.wishlistSkin ?? null;
    save.featuredBanner = save.featuredBanner ?? null;
    save.seasonPass = save.seasonPass ?? { season: 1, tier: 'free', level: 0, xp: 0, claimedLevels: [] };
    save.loginStreak = save.loginStreak ?? { count: 0, lastLoginDate: '', repairedDays: 0 };
    save.towerProgress = save.towerProgress ?? { bestFloor: 0, checkpointFloor: 0, checkpointUsed: false };
    save.rogueStats = save.rogueStats ?? { bestFloor: 0, totalRuns: 0, lastRun: null };
    save.missionProgress = save.missionProgress ?? {};
    save.missionClaimed = save.missionClaimed ?? [];
    save.tournamentStats = save.tournamentStats ?? { bestTier: 'none', totalWins: 0 };
    save.challengesCompleted = save.challengesCompleted ?? [];
    save.titles = save.titles ?? [];
    save.activeTitle = save.activeTitle ?? null;
    save.passXp = save.passXp ?? 0;
    return save;
  },
};

const DEFAULT_SAVE: SaveData = {
  version: SAVE_VERSION,
  tutorialComplete: false,
  // Selected character & skin
  selectedCharacter: 'ronin',
  selectedSkin: 'ronin',
  assistSkin: null,
  ownedSkins: ['ronin', 'brawler', 'ninja', 'knight', 'monk', 'assassin'],

  // Player RPG stats
  level: 1,
  xp: 0,
  xpToNext: 100,
  gold: 200,
  gems: 150,
  skillPoints: 0,

  // Base stats
  stats: {
    strength: 10,    // Affects attack damage
    agility: 10,     // Affects speed, dodge
    vitality: 10,    // Affects HP
    chi: 10,         // Affects special attack power, energy regen
  },

  // Equipment (IDs)
  equipped: {
    weapon: 'fists',
    armor: 'rags',
    helm: null,
    accessory: null,
    pet: null,
  },

  // Inventory (array of item IDs)
  inventory: ['fists', 'rags'],

  // Skills unlocked
  skills: [],
  activeSkills: [],   // Max 2 equipped specials
  skillEvolutions: {}, // skillId -> evolutionIndex (0, 1, 2...)
  completedTrials: [], // dojo trial ids

  // Campaign progress
  campaign: {
    currentChapter: 0,
    currentStage: 0,
    chaptersCompleted: [],
    stagesCompleted: [],
  },

  // Stats tracking
  totalFights: 0,
  totalWins: 0,
  totalKOs: 0,
  highestCombo: 0,

  // v4 systems
  pityCount: 0,
  wishlistSkin: null,
  featuredBanner: null,
  seasonPass: { season: 1, tier: 'free', level: 0, xp: 0, claimedLevels: [] },
  loginStreak: { count: 0, lastLoginDate: '', repairedDays: 0 },
  towerProgress: { bestFloor: 0, checkpointFloor: 0, checkpointUsed: false },
  rogueStats: { bestFloor: 0, totalRuns: 0, lastRun: null },
  missionProgress: {},
  missionClaimed: [],
  tournamentStats: { bestTier: 'none', totalWins: 0 },
  challengesCompleted: [],
  titles: [],
  activeTitle: null,
  passXp: 0,
  challenges: {
    daily: [
      { id: 'wins',    name: 'Victor',        desc: 'Win 3 fights',               goal: 3,   progress: 0, reward: 200,  type: 'daily'  },
      { id: 'combos',  name: 'Combo Master',  desc: 'Reach an 8-hit combo',       goal: 8,   progress: 0, reward: 150,  type: 'daily'  },
      { id: 'damage',  name: 'Slayer',        desc: 'Deal 500 total damage',      goal: 500, progress: 0, reward: 250,  type: 'daily'  },
      { id: 'arena',   name: 'Gladiator',     desc: 'Reach Wave 10 in Arena',     goal: 10,  progress: 0, reward: 300,  type: 'daily'  },
      { id: 'perfect', name: 'Untouchable',   desc: 'Win a flawless fight',       goal: 1,   progress: 0, reward: 500,  type: 'daily'  },
    ],
    weekly: [
      { id: 'wins_week',  name: 'Grand Champion', desc: 'Win 20 fights this week',    goal: 20,  progress: 0, reward: 1500, type: 'weekly' },
      { id: 'arena_week', name: 'Endless Warrior',desc: 'Reach Wave 25 in Arena',     goal: 25,  progress: 0, reward: 2000, type: 'weekly' },
      { id: 'w_fights_20',name: 'Road Warrior',   desc: 'Play 20 fights this week',   goal: 20,  progress: 0, reward: 800,  type: 'weekly' },
    ],
    lastReset: '',
    lastWeeklyReset: '',
  },
  lastSyncAt: 0,
  cloudSyncPending: false,
  gdprConsentShown: false,
  adPersonalization: false,
  dailyFreePull: '',
  newSkins: [],

  // User Settings
  settings: {
    audioVolume: 0.5,
    musicVolume: 0.3,
    showDamageNumbers: true,
    vibration: true,
    keybinds: null, // null = use defaults; otherwise { actionName: 'KeyX', ... }
    controlLayout: 'minimal', // 'minimal' (Brawlhalla-style) or 'classic'
  }
};

function migrateSave(save: any) {
  // Legacy saves have no version field — treat as v0.
  let v = save.version || 0;
  while (v < SAVE_VERSION) {
    const migrate = MIGRATIONS[v];
    if (migrate) {
      save = migrate(save);
    }
    v++;
  }
  save.version = SAVE_VERSION;
  return save;
}

// Internal cache for synchronous access
let _saveCache: SaveData | null = null;

/**
 * Initialize the save system by loading from Native Preferences.
 * Must be called once at app startup before any other scene updates.
 */
export async function initSaveSystem() {
  try {
    const { value } = await Preferences.get({ key: SAVE_KEY });
    if (!value) {
      // Try migrating from legacy localStorage if available
      const legacy = localStorage.getItem(SAVE_KEY);
      if (legacy) {
        const migrated = migrateSave(JSON.parse(legacy));
        _saveCache = deepMerge(deepClone(DEFAULT_SAVE), migrated);
        await writeSave(_saveCache as SaveData);
        // localStorage.removeItem(SAVE_KEY); // Keep legacy for a while to be safe
      } else {
        _saveCache = deepClone(DEFAULT_SAVE);
      }
    } else {
      const parsed = JSON.parse(value);
      const migrated = migrateSave(parsed);
      _saveCache = deepMerge(deepClone(DEFAULT_SAVE), migrated);
    }
  } catch (err) {
    console.error('[Save] Init error:', err);
    _saveCache = deepClone(DEFAULT_SAVE);
  }
  return _saveCache;
}

export function loadSave(): SaveData {
  if (!_saveCache) {
    // Synchronous fallback if init hasn't finished
    return deepClone(DEFAULT_SAVE);
  }
  return _saveCache;
}

export async function writeSave(data: SaveData) {
  _saveCache = data;
  try {
    await Preferences.set({
      key: SAVE_KEY,
      value: JSON.stringify(data)
    });
    // Double write to localStorage for extra redundancy in web/hybrid
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('[Save] Write error:', err);
  }
}

export async function resetSave() {
  _saveCache = deepClone(DEFAULT_SAVE);
  await Preferences.remove({ key: SAVE_KEY });
  localStorage.removeItem(SAVE_KEY);
}

export function addGold(amount: number) {
  const save = loadSave();
  save.gold += amount;
  writeSave(save);
  return save;
}

export function addGems(amount: number) {
  const save = loadSave();
  save.gems += amount;
  writeSave(save);
  return save;
}

export function spendGems(amount: number) {
  const save = loadSave();
  if (save.gems < amount) return false;
  save.gems -= amount;
  writeSave(save);
  return true;
}

export function addXP(amount: number) {
  const save = loadSave();
  save.xp += amount;
  while (save.xp >= save.xpToNext) {
    save.xp -= save.xpToNext;
    save.level++;
    save.skillPoints++;
    save.xpToNext = Math.floor(100 * Math.pow(1.2, save.level - 1));

    // Auto-attribute growth
    save.stats.strength += 1;
    save.stats.agility += 1;
    save.stats.vitality += 1;
    save.stats.chi += 1;
  }
  writeSave(save);
  return save;
}

export function buyItem(itemId: string, cost: number) {
  const save = loadSave();
  if (save.gold < cost) return null;
  if (save.inventory.includes(itemId)) return null;
  save.gold -= cost;
  save.inventory.push(itemId);
  writeSave(save);
  return save;
}

export function equipItem(slot: string, itemId: string | null) {
  const save = loadSave();
  if (itemId !== null && !save.inventory.includes(itemId)) return null;
  save.equipped[slot] = itemId;
  writeSave(save);
  return save;
}

export function unlockSkill(skillId: string) {
  const save = loadSave();
  if (save.skillPoints <= 0) return null;
  if (save.skills.includes(skillId)) return null;
  save.skills.push(skillId);
  save.skillPoints--;
  writeSave(save);
  return save;
}

export function equipSkill(skillId: string) {
  const save = loadSave();
  if (!save.skills.includes(skillId)) return null;

  if (save.activeSkills.includes(skillId)) {
    // Unequip
    save.activeSkills = save.activeSkills.filter(id => id !== skillId);
  } else {
    // Equip
    if (save.activeSkills.length >= 3) save.activeSkills.shift();
    save.activeSkills.push(skillId);
  }

  writeSave(save);
  return save;
}

export function evolveSkill(skillId: string, cost: number) {
  const save = loadSave();
  if (save.gems < cost) return null;
  
  save.gems -= cost;
  const current = save.skillEvolutions[skillId] || 0;
  save.skillEvolutions[skillId] = current + 1;
  
  writeSave(save);
  return save;
}

export function completeStage(chapter: number, stage: number) {
  const save = loadSave();
  const key = `${chapter}-${stage}`;
  if (!save.campaign.stagesCompleted.includes(key)) {
    save.campaign.stagesCompleted.push(key);
  }
  writeSave(save);
  return save;
}

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

function deepMerge(target: any, source: any) {
  for (const key of Object.keys(source)) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      if (!target[key]) target[key] = {};
      deepMerge(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

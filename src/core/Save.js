// ── Save / Load System ──────────────────────────────────────────

const SAVE_KEY = 'shadow_ronin_save';

const DEFAULT_SAVE = {
  // Selected character & skin
  selectedCharacter: 'ronin',
  selectedSkin: 'ronin',
  ownedSkins: [],

  // Player RPG stats
  level: 1,
  xp: 0,
  xpToNext: 100,
  gold: 200,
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
  },

  // Inventory (array of item IDs)
  inventory: ['fists', 'rags'],

  // Skills unlocked
  skills: [],
  activeSkills: [],   // Max 2 equipped specials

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
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return deepClone(DEFAULT_SAVE);
    const saved = JSON.parse(raw);
    return deepMerge(deepClone(DEFAULT_SAVE), saved);
  } catch {
    return deepClone(DEFAULT_SAVE);
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch { /* Storage full */ }
}

export function resetSave() {
  localStorage.removeItem(SAVE_KEY);
}

export function addGold(amount) {
  const save = loadSave();
  save.gold += amount;
  writeSave(save);
  return save;
}

export function addXP(amount) {
  const save = loadSave();
  save.xp += amount;
  while (save.xp >= save.xpToNext) {
    save.xp -= save.xpToNext;
    save.level++;
    save.skillPoints++;
    save.xpToNext = Math.floor(100 * Math.pow(1.2, save.level - 1));
  }
  writeSave(save);
  return save;
}

export function buyItem(itemId, cost) {
  const save = loadSave();
  if (save.gold < cost) return null;
  if (save.inventory.includes(itemId)) return null;
  save.gold -= cost;
  save.inventory.push(itemId);
  writeSave(save);
  return save;
}

export function equipItem(slot, itemId) {
  const save = loadSave();
  if (!save.inventory.includes(itemId) && itemId !== null) return null;
  save.equipped[slot] = itemId;
  writeSave(save);
  return save;
}

export function unlockSkill(skillId) {
  const save = loadSave();
  if (save.skillPoints <= 0) return null;
  if (save.skills.includes(skillId)) return null;
  save.skills.push(skillId);
  save.skillPoints--;
  writeSave(save);
  return save;
}

export function equipSkill(skillId) {
  const save = loadSave();
  if (!save.skills.includes(skillId)) return null;
  if (save.activeSkills.length >= 2) save.activeSkills.shift();
  if (!save.activeSkills.includes(skillId)) save.activeSkills.push(skillId);
  writeSave(save);
  return save;
}

export function completeStage(chapter, stage) {
  const save = loadSave();
  const key = `${chapter}-${stage}`;
  if (!save.campaign.stagesCompleted.includes(key)) {
    save.campaign.stagesCompleted.push(key);
  }
  writeSave(save);
  return save;
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function deepMerge(target, source) {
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

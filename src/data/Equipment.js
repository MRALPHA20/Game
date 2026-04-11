// ── Equipment Definitions ───────────────────────────────────────

export const WEAPONS = {
  fists: {
    id: 'fists', name: 'Bare Fists', type: 'fists',
    desc: 'Your own two hands. Fast but weak.',
    attack: 0, speed: 0, critChance: 0,
    cost: 0, level: 0,
    glow: null, weapon: null,
  },
  wooden_sword: {
    id: 'wooden_sword', name: 'Wooden Blade', type: 'sword',
    desc: 'A simple practice sword. Better than nothing.',
    attack: 3, speed: 0, critChance: 0.02,
    cost: 100, level: 1,
    glow: '#886633', weapon: { length: 35, width: 3 },
  },
  iron_katana: {
    id: 'iron_katana', name: 'Iron Katana', type: 'sword',
    desc: 'A sharp katana forged from iron. Reliable.',
    attack: 7, speed: 5, critChance: 0.05,
    cost: 350, level: 3,
    glow: '#aabbcc', weapon: { length: 40, width: 2.5 },
  },
  shadow_blade: {
    id: 'shadow_blade', name: 'Shadow Blade', type: 'sword',
    desc: 'A dark blade that absorbs light. High crit chance.',
    attack: 12, speed: 10, critChance: 0.12,
    cost: 800, level: 5,
    glow: '#6633cc', weapon: { length: 42, width: 2.5 },
  },
  dragon_fang: {
    id: 'dragon_fang', name: 'Dragon Fang', type: 'sword',
    desc: 'Forged from dragon bone. Devastating power.',
    attack: 18, speed: -5, critChance: 0.08,
    cost: 1500, level: 8,
    glow: '#ff4400', weapon: { length: 45, width: 3.5 },
  },
  void_reaper: {
    id: 'void_reaper', name: 'Void Reaper', type: 'sword',
    desc: 'A legendary blade from the void. Ultimate weapon.',
    attack: 25, speed: 10, critChance: 0.15,
    cost: 3000, level: 12,
    glow: '#00ffcc', weapon: { length: 48, width: 3 },
  },
  bamboo_staff: {
    id: 'bamboo_staff', name: 'Bamboo Staff', type: 'spear',
    desc: 'Long reach, good for keeping distance.',
    attack: 4, speed: 5, critChance: 0.01,
    cost: 150, level: 1,
    glow: '#88aa44', weapon: { length: 55, width: 2 },
  },
  steel_spear: {
    id: 'steel_spear', name: 'Steel Spear', type: 'spear',
    desc: 'A well-crafted spear with excellent reach.',
    attack: 10, speed: 8, critChance: 0.04,
    cost: 600, level: 4,
    glow: '#88aacc', weapon: { length: 60, width: 2.5 },
  },
};

export const ARMOR = {
  rags: {
    id: 'rags', name: 'Worn Rags', type: 'armor',
    desc: 'Tattered clothes. No protection.',
    defense: 0, hp: 0,
    cost: 0, level: 0,
    color: '#1a1a1a',
  },
  leather: {
    id: 'leather', name: 'Leather Armor', type: 'armor',
    desc: 'Basic leather protection.',
    defense: 3, hp: 10,
    cost: 150, level: 1,
    color: '#2a1a0a',
  },
  chain_mail: {
    id: 'chain_mail', name: 'Chain Mail', type: 'armor',
    desc: 'Linked metal rings. Good protection, slightly heavy.',
    defense: 7, hp: 20,
    cost: 500, level: 3,
    color: '#1a1a2a',
  },
  shadow_garb: {
    id: 'shadow_garb', name: 'Shadow Garb', type: 'armor',
    desc: 'Enchanted dark cloth. Light yet protective.',
    defense: 10, hp: 15,
    cost: 900, level: 5,
    color: '#0a0a15',
  },
  dragon_scale: {
    id: 'dragon_scale', name: 'Dragon Scale', type: 'armor',
    desc: 'Armor forged from dragon scales. Superior defense.',
    defense: 16, hp: 40,
    cost: 1800, level: 8,
    color: '#1a0a00',
  },
  void_plate: {
    id: 'void_plate', name: 'Void Plate', type: 'armor',
    desc: 'Armor from beyond the void. Ultimate protection.',
    defense: 22, hp: 60,
    cost: 3500, level: 12,
    color: '#050510',
  },
};

export const HELMS = {
  straw_hat: {
    id: 'straw_hat', name: 'Straw Hat', type: 'helm',
    desc: 'A simple hat. Looks cool though.',
    defense: 1, hp: 5,
    cost: 50, level: 0,
  },
  iron_helm: {
    id: 'iron_helm', name: 'Iron Helm', type: 'helm',
    desc: 'Standard iron helmet.',
    defense: 4, hp: 10,
    cost: 300, level: 2,
  },
  shadow_mask: {
    id: 'shadow_mask', name: 'Shadow Mask', type: 'helm',
    desc: 'A mask that strikes fear. Boosts crit.',
    defense: 3, hp: 5, critBonus: 0.05,
    cost: 700, level: 4,
  },
  demon_helm: {
    id: 'demon_helm', name: 'Demon Helm', type: 'helm',
    desc: 'Forged in hellfire. Great protection.',
    defense: 8, hp: 25,
    cost: 1200, level: 7,
  },
};

export const ACCESSORIES = {
  power_ring: {
    id: 'power_ring', name: 'Ring of Power', type: 'accessory',
    desc: '+5 Attack',
    attack: 5,
    cost: 400, level: 2,
  },
  swift_boots: {
    id: 'swift_boots', name: 'Swift Boots', type: 'accessory',
    desc: '+20 Speed',
    speed: 20,
    cost: 350, level: 2,
  },
  life_amulet: {
    id: 'life_amulet', name: 'Life Amulet', type: 'accessory',
    desc: '+30 Max HP',
    hp: 30,
    cost: 500, level: 3,
  },
  chi_orb: {
    id: 'chi_orb', name: 'Chi Orb', type: 'accessory',
    desc: '+30 Max Energy, +50% Energy Regen',
    energy: 30, energyRegen: 4,
    cost: 600, level: 4,
  },
  void_pendant: {
    id: 'void_pendant', name: 'Void Pendant', type: 'accessory',
    desc: '+8 ATK, +8 DEF, +20 HP',
    attack: 8, defense: 8, hp: 20,
    cost: 2000, level: 8,
  },
};

// Helper: get all shop items for a given level
export function getShopItems(playerLevel) {
  const items = [];
  const addItems = (obj) => {
    Object.values(obj).forEach(item => {
      if (item.level <= playerLevel + 2 && item.cost > 0) items.push(item);
    });
  };
  addItems(WEAPONS);
  addItems(ARMOR);
  addItems(HELMS);
  addItems(ACCESSORIES);
  return items.sort((a, b) => a.cost - b.cost);
}

// Get item by ID from any category
export function getItemById(id) {
  return WEAPONS[id] || ARMOR[id] || HELMS[id] || ACCESSORIES[id] || null;
}

// Calculate total stats from equipped items
export function calculateEquipStats(equipped) {
  let stats = { attack: 0, defense: 0, hp: 0, speed: 0, critChance: 0, energy: 0, energyRegen: 0 };
  for (const id of Object.values(equipped)) {
    if (!id) continue;
    const item = getItemById(id);
    if (!item) continue;
    if (item.attack) stats.attack += item.attack;
    if (item.defense) stats.defense += item.defense;
    if (item.hp) stats.hp += item.hp;
    if (item.speed) stats.speed += item.speed;
    if (item.critChance) stats.critChance += item.critChance;
    if (item.critBonus) stats.critChance += item.critBonus;
    if (item.energy) stats.energy += item.energy;
    if (item.energyRegen) stats.energyRegen += item.energyRegen;
  }
  return stats;
}

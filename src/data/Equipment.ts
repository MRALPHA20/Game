// ── Equipment Definitions ───────────────────────────────────────

export type ItemType = 'fists' | 'sword' | 'spear' | 'dagger' | 'greatsword' | 'armor' | 'helm' | 'accessory' | 'pet';

export interface BaseItem {
  id: string;
  name: string;
  type: ItemType;
  desc: string;
  cost: number;
  level: number;
}

export interface Weapon extends BaseItem {
  attack: number;
  speed: number;
  critChance: number;
  glow: string | null;
  weapon: { length: number; width: number } | null;
  element?: string;
  elementPower?: number;
  trait?: string;
  traitPower?: number;
}

export interface Armor extends BaseItem {
  defense: number;
  hp: number;
  color: string;
  attack?: number;
  trait?: string;
  traitPower?: number;
}

export interface Helm extends BaseItem {
  defense: number;
  hp: number;
  critBonus?: number;
}

export interface Accessory extends BaseItem {
  attack?: number;
  defense?: number;
  hp?: number;
  speed?: number;
  critChance?: number;
  energy?: number;
  energyRegen?: number;
}

export interface Pet extends BaseItem {
  attack?: number;
  speed?: number;
  critChance?: number;
  element?: string;
  elementPower?: number;
  trait?: string;
  traitPower?: number;
  color: string;
  ability?: { type: 'projectile' | 'heal' | 'buff', value: number, cooldown: number, element?: string };
}

export type Item = Weapon | Armor | Helm | Accessory | Pet;

export const WEAPONS: Record<string, Weapon> = {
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
    desc: 'Forged from dragon bone. Devastating power. Fire damage.',
    attack: 18, speed: -5, critChance: 0.08,
    cost: 1500, level: 8,
    glow: '#ff4400', weapon: { length: 45, width: 3.5 },
    element: 'fire', elementPower: 5,
  },
  void_reaper: {
    id: 'void_reaper', name: 'Void Reaper', type: 'sword',
    desc: 'A legendary blade from the void. Ultimate weapon. Shadow power.',
    attack: 25, speed: 10, critChance: 0.15,
    cost: 3000, level: 12,
    glow: '#00ffcc', weapon: { length: 48, width: 3 },
    element: 'void', elementPower: 10,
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
  mjolnir: {
    id: 'mjolnir', name: 'Thunder Hammer', type: 'sword',
    desc: 'Whosoever holds this hammer... Lightning strikes.',
    attack: 30, speed: -10, critChance: 0.1,
    cost: 5000, level: 15,
    glow: '#00ffff', weapon: { length: 30, width: 8 },
    element: 'lightning', elementPower: 15,
  },
  muramasa: {
    id: 'muramasa', name: 'Cursed Muramasa', type: 'sword',
    desc: 'A bloodthirsty blade. High speed and lifesteal.',
    attack: 22, speed: 20, critChance: 0.25,
    cost: 4500, level: 14,
    glow: '#ff0033', weapon: { length: 42, width: 2 },
    trait: 'lifesteal', traitPower: 0.1,
  },
  excalibur: {
    id: 'excalibur', name: 'Excalibur', type: 'sword',
    desc: 'The legendary sword of kings. Holy aura.',
    attack: 35, speed: 5, critChance: 0.15,
    cost: 6000, level: 18,
    glow: '#ffffaa', weapon: { length: 45, width: 3 },
    element: 'light', elementPower: 20,
  },
  frost_edge: {
    id: 'frost_edge', name: 'Frost Edge', type: 'sword',
    desc: 'A blade chilled by the arctic winds. Freezes enemies.',
    attack: 15, speed: 5, critChance: 0.05,
    cost: 1200, level: 7,
    glow: '#00ccff', weapon: { length: 40, width: 2.5 },
    element: 'frost', elementPower: 10,
  },
  // New weapons
  blood_katana: {
    id: 'blood_katana', name: 'Blood Katana', type: 'sword',
    desc: 'A katana forged in blood. Drains life from enemies.',
    attack: 16, speed: 12, critChance: 0.1,
    cost: 2500, level: 10,
    glow: '#ff0033', weapon: { length: 42, width: 2.5 },
    trait: 'lifesteal', traitPower: 0.05,
  },
  gale_spear: {
    id: 'gale_spear', name: 'Gale Spear', type: 'spear',
    desc: 'A spear light as the wind. Incredible speed.',
    attack: 14, speed: 25, critChance: 0.08,
    cost: 2200, level: 9,
    glow: '#ccffdd', weapon: { length: 65, width: 2 },
  },
  sun_blade: {
    id: 'sun_blade', name: 'Sun Blade', type: 'sword',
    desc: 'Radiates the heat of the sun. Scorches foes.',
    attack: 20, speed: 5, critChance: 0.1,
    cost: 3200, level: 11,
    glow: '#ffcc00', weapon: { length: 45, width: 3 },
    element: 'fire', elementPower: 12,
  },
  obsidian_dagger: {
    id: 'obsidian_dagger', name: 'Obsidian Dagger', type: 'dagger',
    desc: 'Short, fast, and incredibly sharp.',
    attack: 5, speed: 40, critChance: 0.2,
    cost: 400, level: 2,
    glow: '#333333', weapon: { length: 15, width: 1.5 },
  },
  iron_greatsword: {
    id: 'iron_greatsword', name: 'Iron Greatsword', type: 'greatsword',
    desc: 'A massive blade that requires two hands. Slow but heavy hits.',
    attack: 15, speed: -20, critChance: 0.05,
    cost: 800, level: 4,
    glow: '#aaaaaa', weapon: { length: 55, width: 6 },
  },
  shadow_shiv: {
    id: 'shadow_shiv', name: 'Shadow Shiv', type: 'dagger',
    desc: 'A dagger that strikes from the dark. High critical power.',
    attack: 10, speed: 50, critChance: 0.35,
    cost: 1800, level: 8,
    glow: '#aa00ff', weapon: { length: 18, width: 1.2 },
    trait: 'backstab', traitPower: 2.0,
  },
  titans_edge: {
    id: 'titans_edge', name: 'Titans Edge', type: 'greatsword',
    desc: 'The blade of a fallen giant. Unstoppable force.',
    attack: 40, speed: -40, critChance: 0.1,
    cost: 5500, level: 16,
    glow: '#ffaa00', weapon: { length: 70, width: 8 },
    element: 'earth', elementPower: 20,
  },
};

export const ARMOR: Record<string, Armor> = {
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
    desc: 'Armor forged from dragon scales. Superior defense. Fire resist.',
    defense: 16, hp: 40,
    cost: 1800, level: 8,
    color: '#1a0a00',
    trait: 'fire_resist', traitPower: 0.5,
  },
  void_plate: {
    id: 'void_plate', name: 'Void Plate', type: 'armor',
    desc: 'Armor from beyond the void. Ultimate protection.',
    defense: 22, hp: 60,
    cost: 3500, level: 12,
    color: '#050510',
  },
  god_cloth: {
    id: 'god_cloth', name: 'God Cloth', type: 'armor',
    desc: 'Armor worn by divinity. Unbreakable. Damage reflect.',
    defense: 35, hp: 150,
    cost: 8000, level: 20,
    color: '#ffffcc',
    trait: 'reflect', traitPower: 0.2,
  },
  nano_suit: {
    id: 'nano_suit', name: 'Nano Suit', type: 'armor',
    desc: 'Advanced cybernetic protection. Auto-regen.',
    defense: 25, hp: 100,
    cost: 5500, level: 15,
    color: '#00aaff',
    trait: 'regen', traitPower: 1,
  },
  // New armors
  frost_armor: {
    id: 'frost_armor', name: 'Frost Armor', type: 'armor',
    desc: 'Armor made of never-melting ice.',
    defense: 18, hp: 50,
    cost: 2600, level: 9,
    color: '#aaccff',
  },
  berserker_mail: {
    id: 'berserker_mail', name: 'Berserker Mail', type: 'armor',
    desc: 'Sacrifices defense for raw offensive power.',
    defense: 12, hp: 30, attack: 10,
    cost: 2800, level: 10,
    color: '#440000',
  },
};

export const HELMS: Record<string, Helm> = {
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
  infinity_crown: {
    id: 'infinity_crown', name: 'Infinity Crown', type: 'helm',
    desc: 'A crown of cosmic power.',
    defense: 15, hp: 50, critBonus: 0.1,
    cost: 4000, level: 15,
  },
  // New helms
  samurai_kabuto: {
    id: 'samurai_kabuto', name: 'Samurai Kabuto', type: 'helm',
    desc: 'Traditional helmet of a noble warrior.',
    defense: 6, hp: 15,
    cost: 900, level: 5,
  },
  void_hood: {
    id: 'void_hood', name: 'Void Hood', type: 'helm',
    desc: 'A hood that hides the face in eternal darkness.',
    defense: 12, hp: 35, critBonus: 0.08,
    cost: 2500, level: 11,
  },
};

export const ACCESSORIES: Record<string, Accessory> = {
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
  web_shooter: {
    id: 'web_shooter', name: 'Web Shooter', type: 'accessory',
    desc: '+15 Speed, +5% Crit',
    speed: 15, critChance: 0.05,
    cost: 3000, level: 10,
  },
  vibro_shield: {
    id: 'vibro_shield', name: 'Vibranium Shield', type: 'accessory',
    desc: '+20 Defense, +50 HP',
    defense: 20, hp: 50,
    cost: 4500, level: 12,
  },
  cursed_eye: {
    id: 'cursed_eye', name: 'Cursed Eye', type: 'accessory',
    desc: '+15 Attack, -10 Defense, +10% Crit',
    attack: 15, defense: -10, critChance: 0.1,
    cost: 3500, level: 13,
  },
  // New accessories
  dragon_heart: {
    id: 'dragon_heart', name: 'Dragon Heart', type: 'accessory',
    desc: 'Beats with the power of fire. +10 ATK, +50 HP.',
    attack: 10, hp: 50,
    cost: 4200, level: 14,
  },
  frost_pendant: {
    id: 'frost_pendant', name: 'Frost Pendant', type: 'accessory',
    desc: 'Chills the air around you. +15 DEF.',
    defense: 15,
    cost: 3800, level: 13,
  },
};

export const PETS: Record<string, Pet> = {
  spirit_wolf: {
    id: 'spirit_wolf', name: 'Spirit Wolf', type: 'pet',
    desc: 'A loyal spirit wolf. +10% Speed, +5 ATK. Buffs speed.',
    speed: 15, attack: 5,
    cost: 1500, level: 5,
    color: '#00aaff',
    ability: { type: 'buff', value: 1.2, cooldown: 8000 }
  },
  fire_drake: {
    id: 'fire_drake', name: 'Fire Drake', type: 'pet',
    desc: 'A small dragon. Launches fireballs.',
    attack: 8, element: 'fire', elementPower: 5,
    cost: 2500, level: 8,
    color: '#ff4400',
    ability: { type: 'projectile', value: 15, cooldown: 5000, element: 'fire' }
  },
  shadow_raven: {
    id: 'shadow_raven', name: 'Shadow Raven', type: 'pet',
    desc: 'A bird of dark omens. Boosts crit chance.',
    critChance: 0.1,
    cost: 3000, level: 10,
    color: '#441166',
    ability: { type: 'buff', value: 0.2, cooldown: 10000 }
  },
  healing_pixie: {
    id: 'healing_pixie', name: 'Healing Pixie', type: 'pet',
    desc: 'A magical sprite. Heals you periodically.',
    trait: 'regen', traitPower: 0.5,
    cost: 4000, level: 12,
    color: '#00ffaa',
    ability: { type: 'heal', value: 10, cooldown: 12000 }
  },
};

// Helper: get all shop items for a given level
export function getShopItems(playerLevel: number): Item[] {
  const items: Item[] = [];
  const addItems = (obj: Record<string, Item>) => {
    Object.values(obj).forEach(item => {
      if (item.level <= playerLevel + 2 && item.cost > 0) items.push(item);
    });
  };
  addItems(WEAPONS as any);
  addItems(ARMOR as any);
  addItems(HELMS as any);
  addItems(ACCESSORIES as any);
  addItems(PETS as any);
  return items.sort((a, b) => a.level - b.level || a.cost - b.cost);
}

export function getItemById(id: string): Item | null {
  return WEAPONS[id] || ARMOR[id] || HELMS[id] || ACCESSORIES[id] || PETS[id] || null;
}

// Calculate total stats from equipped items
export function getEquipmentStats(equipped: Record<string, string | null>) {
  let stats: any = { 
    attack: 0, defense: 0, hp: 0, maxHp: 0, speed: 0, critChance: 0, energy: 0, energyRegen: 0,
    elements: {}, traits: {}, pet: null
  };
  for (const id of Object.values(equipped)) {
    if (!id) continue;
    const item = getItemById(id);
    if (!item) continue;
    
    if ('attack' in item && item.attack) stats.attack += item.attack;
    if ('defense' in item && item.defense) stats.defense += item.defense;
    if ('hp' in item && item.hp) {
      stats.hp += item.hp;
      stats.maxHp += item.hp;
    }
    if ('speed' in item && item.speed) stats.speed += item.speed;
    if ('critChance' in item && item.critChance) stats.critChance += item.critChance;
    if ('critBonus' in item && item.critBonus) stats.critChance += item.critBonus;
    if ('energy' in item && item.energy) stats.energy += item.energy;
    if ('energyRegen' in item && item.energyRegen) stats.energyRegen += item.energyRegen;

    // Elemental & Traits
    if ('element' in item && item.element) {
      stats.elements[item.element] = (stats.elements[item.element] || 0) + (item.elementPower || 0);
    }
    if ('trait' in item && item.trait) {
      stats.traits[item.trait] = (stats.traits[item.trait] || 0) + (item.traitPower || 0);
    }
    
    if (item.type === 'pet') {
        stats.pet = item;
    }
  }
  return stats;
}

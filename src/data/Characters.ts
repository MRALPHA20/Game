// ── Character Definitions ───────────────────────────────────────
// 6 playable characters with unique stats, weapons, and visual styles.

export type CharacterStats = {
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  critChance: number;
  energyRegen: number;
};

export type CharacterWeapon = {
  length: number;
  width: number;
} | null;

export type CharacterPassive = {
  id: string;
  name: string;
  desc: string;
};

export type Character = {
  id: string;
  name: string;
  title: string;
  desc: string;
  stats: CharacterStats;
  weaponType: string;
  weapon: CharacterWeapon;
  weaponGlow: string | null;
  eyeColor: string;
  color: string;
  bodyScale: number;
  specials: string[];
  passive: CharacterPassive;
  unlockLevel?: number;    // min player level to unlock (0 = free)
  unlockCost?: number;     // gold cost to unlock
  unlockCondition?: string; // display string for lock overlay
};

export const CHARACTERS: Record<string, Character> = {
  ronin: {
    id: 'ronin',
    name: 'Shadow Ronin',
    title: 'The Wandering Blade',
    desc: 'A balanced swordsman who walks the path between light and shadow.',
    stats: { maxHp: 100, attack: 10, defense: 5, speed: 150, critChance: 0.05, energyRegen: 8 },
    weaponType: 'sword',
    weapon: { length: 40, width: 2.5 },
    weaponGlow: '#00ccff',
    eyeColor: '#00ccff',
    color: '#0a0a0a',
    bodyScale: 1,
    specials: ['dashStrike'],
    passive: {
      id: 'shadow_step',
      name: 'Shadow Step',
      desc: 'Every 5th consecutive hit in a combo is a guaranteed critical strike.',
    },
    // ronin is free — no unlock gates
  },

  brawler: {
    id: 'brawler',
    name: 'Iron Fist',
    title: 'The Unstoppable Brawler',
    desc: 'A hulking brawler who crushes foes with raw strength. No weapon needed.',
    stats: { maxHp: 140, attack: 14, defense: 8, speed: 110, critChance: 0.03, energyRegen: 6 },
    weaponType: 'fists',
    weapon: null,
    weaponGlow: null,
    eyeColor: '#ff6600',
    color: '#0d0a08',
    bodyScale: 1.2,
    specials: ['spinKick'],
    passive: {
      id: 'berserker',
      name: 'Berserker',
      desc: 'Attack increases by 1% for every 10% HP missing, up to +10% at 1 HP.',
    },
    unlockLevel: 5,
    unlockCost: 500,
    unlockCondition: 'Reach Level 5 or pay 500 Gold',
  },

  ninja: {
    id: 'ninja',
    name: 'Wind Dancer',
    title: 'The Swift Shadow',
    desc: 'A lightning-fast ninja who strikes before the enemy can react. Fragile but deadly.',
    stats: { maxHp: 70, attack: 8, defense: 3, speed: 210, critChance: 0.15, energyRegen: 10 },
    weaponType: 'sword',
    weapon: { length: 22, width: 1.8 },
    weaponGlow: '#00ff88',
    eyeColor: '#00ff88',
    color: '#080a08',
    bodyScale: 0.85,
    specials: ['dashStrike'],
    passive: {
      id: 'blur',
      name: 'Blur',
      desc: 'While blocking, 15% chance to fully evade the hit with no damage taken.',
    },
    unlockLevel: 10,
    unlockCost: 1000,
    unlockCondition: 'Reach Level 10 or pay 1000 Gold',
  },

  knight: {
    id: 'knight',
    name: 'Dragon Knight',
    title: 'The Iron Fortress',
    desc: 'A towering tank wielding a massive greatsword. Slow but devastating.',
    stats: { maxHp: 160, attack: 18, defense: 12, speed: 90, critChance: 0.08, energyRegen: 5 },
    weaponType: 'sword',
    weapon: { length: 55, width: 4.5 },
    weaponGlow: '#ff0000',
    eyeColor: '#ff0000',
    color: '#0a0505',
    bodyScale: 1.3,
    specials: ['shadowWave'],
    passive: {
      id: 'iron_wall',
      name: 'Iron Wall',
      desc: 'The very first hit taken each round is completely negated.',
    },
    unlockLevel: 0,
    unlockCost: 2000,
    unlockCondition: 'Clear Chapter 3 or pay 2000 Gold',
  },

  monk: {
    id: 'monk',
    name: 'Shadow Monk',
    title: 'The Chi Master',
    desc: 'A disciplined monk who channels chi energy. Excels at special attacks.',
    stats: { maxHp: 90, attack: 9, defense: 4, speed: 160, critChance: 0.06, energyRegen: 15 },
    weaponType: 'fists',
    weapon: null,
    weaponGlow: null,
    eyeColor: '#aa33ff',
    color: '#0a080d',
    bodyScale: 1,
    specials: ['shadowWave', 'spinKick'],
    passive: {
      id: 'chi_flow',
      name: 'Chi Flow',
      desc: 'Energy regenerates at 2× speed when below 30% of maximum energy.',
    },
    unlockLevel: 0,
    unlockCost: 2000,
    unlockCondition: 'Reach Tower Floor 20 or pay 2000 Gold',
  },

  assassin: {
    id: 'assassin',
    name: 'Void Assassin',
    title: 'The Glass Cannon',
    desc: 'An assassin from the void. Extreme speed and crit, but paper thin.',
    stats: { maxHp: 55, attack: 12, defense: 1, speed: 230, critChance: 0.25, energyRegen: 9 },
    weaponType: 'sword',
    weapon: { length: 28, width: 2 },
    weaponGlow: '#ff0066',
    eyeColor: '#ff0066',
    color: '#08050a',
    bodyScale: 0.9,
    specials: ['dashStrike'],
    passive: {
      id: 'lethal',
      name: 'Lethal',
      desc: 'Critical hits deal 3× damage instead of the normal 1.5×.',
    },
    unlockLevel: 0,
    unlockCost: 3000,
    unlockCondition: 'Win 25 Versus matches or pay 3000 Gold',
  },

  archer: {
    id: 'archer',
    name: 'Phantom Archer',
    title: 'The Unseen Death',
    desc: 'Strikes from mid-range before enemies can close the gap. Fragile but precise.',
    stats: { maxHp: 65, attack: 11, defense: 2, speed: 185, critChance: 0.18, energyRegen: 9 },
    weaponType: 'sword',
    weapon: { length: 30, width: 1.5 },
    weaponGlow: '#88ffcc',
    eyeColor: '#88ffcc',
    color: '#050d08',
    bodyScale: 0.88,
    specials: ['dashStrike'],
    passive: {
      id: 'phantom_shot',
      name: 'Phantom Shot',
      desc: 'Every 3rd consecutive hit fires a second phantom strike at 50% damage.',
    },
    unlockLevel: 0,
    unlockCost: 3500,
    unlockCondition: 'Reach Arena Wave 15 or pay 3500 Gold',
  },

  samurai: {
    id: 'samurai',
    name: 'Crimson Samurai',
    title: 'One Strike, One Kill',
    desc: 'Patience and precision. The first strike of every round is devastating.',
    stats: { maxHp: 110, attack: 22, defense: 6, speed: 135, critChance: 0.10, energyRegen: 7 },
    weaponType: 'sword',
    weapon: { length: 65, width: 3 },
    weaponGlow: '#cc0000',
    eyeColor: '#cc0000',
    color: '#0d0302',
    bodyScale: 1.1,
    specials: ['shadowWave'],
    passive: {
      id: 'iaido',
      name: 'Iaido',
      desc: 'First attack of each round deals 3× damage if the samurai has not yet taken a hit.',
    },
    unlockLevel: 0,
    unlockCost: 4000,
    unlockCondition: 'Complete Chapter 10 or pay 4000 Gold',
  },

  witch: {
    id: 'witch',
    name: 'Storm Witch',
    title: 'The Thunder Weaver',
    desc: 'Channels elemental lightning. Specials have a chance to chain and hit twice.',
    stats: { maxHp: 80, attack: 13, defense: 3, speed: 170, critChance: 0.12, energyRegen: 14 },
    weaponType: 'fists',
    weapon: null,
    weaponGlow: '#ffff00',
    eyeColor: '#ffff00',
    color: '#080805',
    bodyScale: 0.95,
    specials: ['shadowWave', 'spinKick'],
    passive: {
      id: 'chain_lightning',
      name: 'Chain Lightning',
      desc: 'Specials have a 30% chance to chain and strike a second time at 60% damage.',
    },
    unlockLevel: 0,
    unlockCost: 4500,
    unlockCondition: 'Reach Tower Floor 50 or pay 4500 Gold',
  },

  berserker_king: {
    id: 'berserker_king',
    name: 'Berserker King',
    title: 'The Undying Rage',
    desc: 'Absurd HP and defense. Rage builds as he is injured — near death, nearly unstoppable.',
    stats: { maxHp: 200, attack: 20, defense: 15, speed: 85, critChance: 0.04, energyRegen: 4 },
    weaponType: 'fists',
    weapon: null,
    weaponGlow: '#ff4400',
    eyeColor: '#ff4400',
    color: '#0d0400',
    bodyScale: 1.4,
    specials: ['spinKick'],
    passive: {
      id: 'undying',
      name: 'Undying',
      desc: 'Once per round, survive a lethal hit at 1 HP, then become invincible for 800ms.',
    },
    unlockLevel: 0,
    unlockCost: 6000,
    unlockCondition: 'Win a Tournament or pay 6000 Gold',
  },
};

// Ordered list for display
export const CHARACTER_LIST = [
  CHARACTERS.ronin,
  CHARACTERS.brawler,
  CHARACTERS.ninja,
  CHARACTERS.knight,
  CHARACTERS.monk,
  CHARACTERS.assassin,
  CHARACTERS.archer,
  CHARACTERS.samurai,
  CHARACTERS.witch,
  CHARACTERS.berserker_king,
];

export function getCharacterById(id: string): Character {
  return CHARACTERS[id] || CHARACTERS.ronin;
}

export default CHARACTERS;

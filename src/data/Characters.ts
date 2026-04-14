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
];

export function getCharacterById(id: string): Character {
  return CHARACTERS[id] || CHARACTERS.ronin;
}

export default CHARACTERS;

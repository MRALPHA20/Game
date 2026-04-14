import { FighterConfig } from '../types/game';

// ── Campaign Enemies & Chapter Data ─────────────────────────────
// 100+ unique enemy characters across 15 chapters

export type EnemyConfig = FighterConfig & {
  aiStyle: string;
  aiDifficulty: number;
};

export type Stage = {
  name: string;
  enemy: EnemyConfig;
  rewards: { gold: number; xp: number };
  isBoss?: boolean;
};

export type Chapter = {
  id: number;
  name: string;
  background: string;
  description: string;
  stages: Stage[];
  intro?: string[];
};

// Helper to create enemy configs
function enemy(
  name: string,
  hp: number,
  atk: number,
  def: number,
  spd: number,
  weaponType: string,
  weapon: any,
  glow: string | null,
  eyeColor: string,
  color: string,
  style: string,
  diff: number,
  specials: string[] = [],
  scale = 1
): EnemyConfig {
  return {
    name, maxHp: hp, attack: atk, defense: def, speed: spd,
    weaponType, weapon, weaponGlow: glow,
    eyeColor, color, bodyScale: scale,
    specials, aiStyle: style, aiDifficulty: diff,
  };
}

const W_NONE = null;
const W_SHORT = { length: 22, width: 2 };
const W_SWORD = { length: 35, width: 2.5 };
const W_KATANA = { length: 40, width: 2.5 };
const W_LONG = { length: 45, width: 3 };
const W_GREAT = { length: 52, width: 3.5 };
const W_STAFF = { length: 55, width: 2 };
const W_SPEAR = { length: 60, width: 2.5 };
const W_LANCE = { length: 65, width: 3 };
const W_DAGGER = { length: 18, width: 1.5 };

export const CHAPTERS: Chapter[] = [
  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 1: THE DOJO — Training grounds
  // ═══════════════════════════════════════════════════════════════
  {
    id: 0, name: 'The Dojo', background: 'dojo',
    description: 'Begin your training at the mountain dojo.',
    stages: [
      {
        name: 'First Steps',
        enemy: enemy('Apprentice Kai', 50, 2, 1, 90, 'fists', W_NONE, null, '#ff6633', '#1a1008', 'balanced', 0.1),
        rewards: { gold: 40, xp: 25 },
      },
      {
        name: 'Sparring Match',
        enemy: enemy('Student Hiro', 60, 3, 1, 100, 'fists', W_NONE, null, '#ff7744', '#151008', 'balanced', 0.15),
        rewards: { gold: 50, xp: 30 },
      },
      {
        name: 'Sword Lesson',
        enemy: enemy('Student Yuki', 65, 4, 2, 105, 'sword', W_SWORD, '#886633', '#ff8844', '#12100a', 'balanced', 0.18),
        rewards: { gold: 60, xp: 40 },
      },
      {
        name: 'Staff Practice',
        enemy: enemy('Student Ren', 70, 4, 2, 110, 'spear', W_STAFF, '#88aa44', '#88cc44', '#120d08', 'defensive', 0.2),
        rewards: { gold: 65, xp: 45 },
      },
      {
        name: 'Advanced Class',
        enemy: enemy('Senior Akira', 80, 5, 3, 115, 'sword', W_KATANA, '#aabbcc', '#ffaa55', '#100d08', 'balanced', 0.25),
        rewards: { gold: 80, xp: 55 },
      },
      {
        name: 'Dojo Challenge',
        enemy: enemy('Elite Takao', 90, 6, 3, 120, 'sword', W_KATANA, '#ccaa88', '#ffbb66', '#0d0a06', 'aggressive', 0.3),
        rewards: { gold: 100, xp: 70 },
      },
      {
        name: 'The Master', isBoss: true,
        enemy: enemy('Master Takeshi', 160, 8, 5, 130, 'sword', W_LONG, '#aabbcc', '#ffaa00', '#0a0a0a', 'balanced', 0.38, ['dashStrike'], 1.1),
        rewards: { gold: 200, xp: 120 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 2: BAMBOO FOREST — Bandits
  // ═══════════════════════════════════════════════════════════════
  {
    id: 1, name: 'Bamboo Forest', background: 'forest',
    description: 'Face the bandits lurking in the dark forest.',
    stages: [
      {
        name: 'Forest Patrol',
        enemy: enemy('Bandit Scout', 75, 6, 2, 130, 'fists', W_NONE, null, '#66ff33', '#0a1208', 'aggressive', 0.25),
        rewards: { gold: 80, xp: 50 },
      },
      {
        name: 'Ambush',
        enemy: enemy('Bandit Rogue', 80, 7, 2, 145, 'sword', W_DAGGER, '#33ff66', '#44ff22', '#081006', 'ninja', 0.3),
        rewards: { gold: 90, xp: 55 },
      },
      {
        name: 'Club Fighter',
        enemy: enemy('Bandit Brute', 110, 9, 5, 85, 'fists', W_NONE, null, '#88ff33', '#0d1208', 'berserker', 0.28, [], 1.15),
        rewards: { gold: 100, xp: 60 },
      },
      {
        name: 'Dual Blades',
        enemy: enemy('Twin-Blade Liu', 85, 8, 2, 160, 'sword', W_SHORT, '#33ffaa', '#00ff88', '#061008', 'ninja', 0.35),
        rewards: { gold: 110, xp: 65 },
      },
      {
        name: 'Archer\'s Stand',
        enemy: enemy('Ranger Mei', 75, 9, 3, 140, 'spear', W_STAFF, '#44cc44', '#55ff44', '#0a0d06', 'defensive', 0.33),
        rewards: { gold: 120, xp: 70 },
      },
      {
        name: 'Spear Guard',
        enemy: enemy('Captain Jin', 100, 10, 5, 125, 'spear', W_SPEAR, '#88aa44', '#88ff44', '#080d05', 'defensive', 0.35),
        rewards: { gold: 130, xp: 80 },
      },
      {
        name: 'Shadow Thief',
        enemy: enemy('Shadow Thief Kira', 85, 12, 3, 175, 'sword', W_DAGGER, '#33ff88', '#00ff66', '#050d08', 'ninja', 0.4, ['spinKick']),
        rewards: { gold: 150, xp: 90 },
      },
      {
        name: 'Forest Lord', isBoss: true,
        enemy: enemy('Bandit King Ryu', 200, 14, 7, 140, 'sword', W_LONG, '#44ff44', '#00ff44', '#060a04', 'aggressive', 0.48, ['dashStrike', 'spinKick'], 1.15),
        rewards: { gold: 350, xp: 200 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 3: MOUNTAIN PASS — Ronin & Samurai
  // ═══════════════════════════════════════════════════════════════
  {
    id: 2, name: 'Mountain Pass', background: 'dojo',
    description: 'Cross the mountain where ronin and samurai clash.',
    stages: [
      {
        name: 'Lost Ronin',
        enemy: enemy('Ronin Daichi', 100, 10, 4, 125, 'sword', W_KATANA, '#8899aa', '#7799cc', '#0d0d12', 'balanced', 0.35),
        rewards: { gold: 130, xp: 80 },
      },
      {
        name: 'Mountain Monk',
        enemy: enemy('Monk Genjo', 120, 8, 6, 110, 'spear', W_STAFF, '#ccaa55', '#ffcc44', '#12100a', 'defensive', 0.38),
        rewards: { gold: 140, xp: 85 },
      },
      {
        name: 'Wind Swordsman',
        enemy: enemy('Hayate', 95, 12, 3, 165, 'sword', W_KATANA, '#66ccff', '#44aaff', '#080a12', 'ninja', 0.4),
        rewards: { gold: 150, xp: 90 },
      },
      {
        name: 'Iron Defense',
        enemy: enemy('Tetsu the Wall', 160, 8, 12, 75, 'fists', W_NONE, null, '#aaaacc', '#101015', 'defensive', 0.35, [], 1.2),
        rewards: { gold: 155, xp: 95 },
      },
      {
        name: 'Thunder Strike',
        enemy: enemy('Raiden', 105, 14, 4, 150, 'sword', W_KATANA, '#ffff44', '#ffff00', '#0d0d08', 'aggressive', 0.42, ['dashStrike']),
        rewards: { gold: 170, xp: 100 },
      },
      {
        name: 'Spear Master',
        enemy: enemy('Spearmaster Yari', 115, 11, 6, 130, 'spear', W_SPEAR, '#aabb88', '#88cc66', '#0a0d08', 'balanced', 0.43),
        rewards: { gold: 180, xp: 110 },
      },
      {
        name: 'Shogun\'s Guard', isBoss: true,
        enemy: enemy('General Nobunaga', 250, 16, 9, 135, 'sword', W_GREAT, '#ffcc44', '#ff8800', '#0a0808', 'boss', 0.55, ['dashStrike', 'spinKick'], 1.2),
        rewards: { gold: 500, xp: 280 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 4: SHADOW TEMPLE — Dark Warriors
  // ═══════════════════════════════════════════════════════════════
  {
    id: 3, name: 'Shadow Temple', background: 'temple',
    description: 'Enter the cursed temple of ancient warriors.',
    stages: [
      {
        name: 'Temple Guard',
        enemy: enemy('Stone Sentinel', 140, 11, 10, 85, 'spear', W_SPEAR, '#8866cc', '#aa66ff', '#0a0515', 'defensive', 0.4),
        rewards: { gold: 170, xp: 100 },
      },
      {
        name: 'Shadow Acolyte',
        enemy: enemy('Dark Acolyte', 100, 13, 4, 145, 'fists', W_NONE, null, '#aa44ff', '#0d0818', 'aggressive', 0.42),
        rewards: { gold: 180, xp: 110 },
      },
      {
        name: 'Phantom Blade',
        enemy: enemy('Phantom Sai', 95, 15, 3, 170, 'sword', W_KATANA, '#9955ff', '#cc66ff', '#0a0515', 'ninja', 0.45, ['spinKick']),
        rewards: { gold: 190, xp: 115 },
      },
      {
        name: 'Spirit Warrior',
        enemy: enemy('Spirit of Musashi', 130, 14, 7, 130, 'sword', W_LONG, '#7744cc', '#8855ff', '#080510', 'balanced', 0.47),
        rewards: { gold: 200, xp: 120 },
      },
      {
        name: 'Dark Monk',
        enemy: enemy('Cursed Monk Zenko', 120, 16, 6, 155, 'fists', W_NONE, null, '#cc44ff', '#100818', 'aggressive', 0.5, ['spinKick', 'shadowWave']),
        rewards: { gold: 220, xp: 130 },
      },
      {
        name: 'Twin Shadows',
        enemy: enemy('Shadow Mirror', 105, 17, 4, 175, 'sword', W_SHORT, '#bb33ff', '#dd44ff', '#080512', 'ninja', 0.52, ['dashStrike']),
        rewards: { gold: 240, xp: 140 },
      },
      {
        name: 'Cursed Knight',
        enemy: enemy('Death Knight Kuro', 170, 15, 11, 100, 'sword', W_GREAT, '#6633aa', '#9944ff', '#05050a', 'berserker', 0.48, ['shadowWave'], 1.2),
        rewards: { gold: 250, xp: 150 },
      },
      {
        name: 'Shadow Priest', isBoss: true,
        enemy: enemy('High Priest Void', 300, 18, 9, 135, 'sword', W_LONG, '#aa33ff', '#ff00ff', '#0a0010', 'boss', 0.6, ['dashStrike', 'shadowWave'], 1.2),
        rewards: { gold: 600, xp: 350 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 5: PIRATE COAST — Sea Warriors
  // ═══════════════════════════════════════════════════════════════
  {
    id: 4, name: 'Pirate Coast', background: 'forest',
    description: 'Battle seasoned pirates along the coast.',
    stages: [
      {
        name: 'Dock Brawler',
        enemy: enemy('Pirate Scum', 100, 12, 3, 120, 'fists', W_NONE, null, '#44ccff', '#0a1015', 'berserker', 0.38),
        rewards: { gold: 160, xp: 100 },
      },
      {
        name: 'Cutlass Jack',
        enemy: enemy('Jack Cutlass', 110, 14, 4, 135, 'sword', W_SWORD, '#44aacc', '#33ccff', '#08101a', 'aggressive', 0.42),
        rewards: { gold: 180, xp: 110 },
      },
      {
        name: 'Harpoon Master',
        enemy: enemy('Harpooner Naga', 130, 13, 6, 115, 'spear', W_LANCE, '#338899', '#22aabb', '#0a1218', 'defensive', 0.44),
        rewards: { gold: 190, xp: 115 },
      },
      {
        name: 'Sea Witch',
        enemy: enemy('Witch Morgana', 90, 18, 3, 160, 'spear', W_STAFF, '#44ffcc', '#00ffaa', '#05100d', 'ninja', 0.48, ['shadowWave']),
        rewards: { gold: 210, xp: 125 },
      },
      {
        name: 'First Mate',
        enemy: enemy('First Mate Razor', 140, 16, 7, 130, 'sword', W_KATANA, '#2288aa', '#44bbdd', '#081015', 'aggressive', 0.5, ['dashStrike']),
        rewards: { gold: 230, xp: 135 },
      },
      {
        name: 'Ghost Ship Captain',
        enemy: enemy('Captain Wraith', 120, 19, 5, 170, 'sword', W_LONG, '#00cccc', '#00ffff', '#050d10', 'ninja', 0.53, ['spinKick', 'dashStrike']),
        rewards: { gold: 260, xp: 150 },
      },
      {
        name: 'Pirate King', isBoss: true,
        enemy: enemy('Pirate Lord Drake', 320, 20, 10, 145, 'sword', W_GREAT, '#00aaff', '#00ccff', '#080810', 'boss', 0.62, ['dashStrike', 'spinKick', 'shadowWave'], 1.2),
        rewards: { gold: 700, xp: 400 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 6: DESERT RUINS — Sand Warriors
  // ═══════════════════════════════════════════════════════════════
  {
    id: 5, name: 'Desert Ruins', background: 'dojo',
    description: 'Cross the scorching desert and its ancient ruins.',
    stages: [
      {
        name: 'Sand Raider',
        enemy: enemy('Desert Raider', 120, 14, 5, 140, 'sword', W_SWORD, '#ccaa44', '#ffcc33', '#1a150a', 'aggressive', 0.45),
        rewards: { gold: 200, xp: 120 },
      },
      {
        name: 'Scorpion Fighter',
        enemy: enemy('Scorpion Fang', 100, 17, 3, 170, 'sword', W_SHORT, '#cc8800', '#ffaa00', '#151008', 'ninja', 0.48),
        rewards: { gold: 220, xp: 130 },
      },
      {
        name: 'Sand Golem',
        enemy: enemy('Sand Golem', 200, 14, 14, 70, 'fists', W_NONE, null, '#ccaa33', '#1a1508', 'berserker', 0.42, [], 1.3),
        rewards: { gold: 230, xp: 135 },
      },
      {
        name: 'Dust Devil',
        enemy: enemy('Whirlwind Zara', 110, 18, 4, 185, 'fists', W_NONE, null, '#ffcc44', '#120d05', 'ninja', 0.52, ['spinKick']),
        rewards: { gold: 250, xp: 145 },
      },
      {
        name: 'Tomb Guardian',
        enemy: enemy('Ancient Guardian', 180, 16, 12, 90, 'spear', W_LANCE, '#aa8833', '#ddaa44', '#0d0a05', 'defensive', 0.5, ['shadowWave'], 1.15),
        rewards: { gold: 270, xp: 155 },
      },
      {
        name: 'Mummy Lord',
        enemy: enemy('Pharaoh Anubis', 160, 19, 8, 140, 'sword', W_LONG, '#ffaa00', '#ff8800', '#100a00', 'balanced', 0.55, ['dashStrike', 'shadowWave']),
        rewards: { gold: 300, xp: 170 },
      },
      {
        name: 'Sphinx', isBoss: true,
        enemy: enemy('Sphinx of Ruin', 380, 22, 11, 140, 'sword', W_GREAT, '#ffcc00', '#ffaa00', '#0d0800', 'boss', 0.68, ['dashStrike', 'spinKick', 'shadowWave'], 1.25),
        rewards: { gold: 800, xp: 450 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 7: INFERNO PEAK — Fire Warriors
  // ═══════════════════════════════════════════════════════════════
  {
    id: 6, name: 'Inferno Peak', background: 'volcano',
    description: 'Ascend the volcanic mountain of flame.',
    stages: [
      {
        name: 'Ember Scout',
        enemy: enemy('Ember Imp', 100, 16, 3, 170, 'fists', W_NONE, null, '#ff4400', '#1a0800', 'aggressive', 0.48),
        rewards: { gold: 240, xp: 140 },
      },
      {
        name: 'Flame Swordsman',
        enemy: enemy('Blaze Edge', 130, 18, 5, 145, 'sword', W_KATANA, '#ff4400', '#ff6600', '#150800', 'aggressive', 0.52),
        rewards: { gold: 260, xp: 150 },
      },
      {
        name: 'Lava Brute',
        enemy: enemy('Magma Golem', 220, 20, 14, 80, 'fists', W_NONE, null, '#ff6600', '#1a0800', 'berserker', 0.5, ['shadowWave'], 1.3),
        rewards: { gold: 280, xp: 160 },
      },
      {
        name: 'Fire Dancer',
        enemy: enemy('Ember Assassin', 115, 22, 4, 190, 'sword', W_SHORT, '#ff4400', '#ff2200', '#150500', 'ninja', 0.55, ['spinKick']),
        rewards: { gold: 300, xp: 170 },
      },
      {
        name: 'Inferno Knight',
        enemy: enemy('Flame Knight', 180, 20, 10, 120, 'sword', W_GREAT, '#ff3300', '#ff4400', '#100400', 'balanced', 0.55, ['dashStrike'], 1.15),
        rewards: { gold: 320, xp: 180 },
      },
      {
        name: 'Molten Fury',
        enemy: enemy('Pyro Master', 140, 24, 6, 165, 'sword', W_LONG, '#ff2200', '#ff0000', '#120300', 'aggressive', 0.6, ['dashStrike', 'shadowWave']),
        rewards: { gold: 350, xp: 200 },
      },
      {
        name: 'Volcano Lord', isBoss: true,
        enemy: enemy('Inferno Dragon', 420, 26, 13, 150, 'sword', W_GREAT, '#ff3300', '#ff0000', '#0d0200', 'boss', 0.75, ['dashStrike', 'spinKick', 'shadowWave'], 1.35),
        rewards: { gold: 1000, xp: 550 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 8: FROZEN WASTES — Ice Warriors
  // ═══════════════════════════════════════════════════════════════
  {
    id: 7, name: 'Frozen Wastes', background: 'temple',
    description: 'Brave the frozen north and its icy warriors.',
    stages: [
      {
        name: 'Frost Scout',
        enemy: enemy('Ice Hunter', 120, 17, 5, 150, 'spear', W_SPEAR, '#88ccff', '#66bbff', '#08101a', 'balanced', 0.5),
        rewards: { gold: 280, xp: 160 },
      },
      {
        name: 'Snow Wolf',
        enemy: enemy('Wolf Fang', 100, 20, 3, 190, 'fists', W_NONE, null, '#88ddff', '#05081a', 'ninja', 0.55),
        rewards: { gold: 300, xp: 170 },
      },
      {
        name: 'Ice Shield',
        enemy: enemy('Glacier Guard', 200, 16, 16, 80, 'sword', W_LONG, '#44aaff', '#2288ff', '#060812', 'defensive', 0.52, ['shadowWave'], 1.2),
        rewards: { gold: 320, xp: 180 },
      },
      {
        name: 'Blizzard Blade',
        enemy: enemy('Blizzard Sai', 130, 22, 6, 165, 'sword', W_KATANA, '#44ccff', '#00aaff', '#080a15', 'aggressive', 0.58, ['dashStrike']),
        rewards: { gold: 340, xp: 190 },
      },
      {
        name: 'Frost Mage',
        enemy: enemy('Cryomancer Yuki', 110, 25, 4, 155, 'spear', W_STAFF, '#00ccff', '#00eeff', '#050a12', 'balanced', 0.6, ['shadowWave', 'spinKick']),
        rewards: { gold: 370, xp: 210 },
      },
      {
        name: 'Winter Knight',
        enemy: enemy('Frost Paladin', 190, 22, 12, 125, 'sword', W_GREAT, '#3399ff', '#2277ff', '#060815', 'balanced', 0.62, ['dashStrike', 'shadowWave'], 1.15),
        rewards: { gold: 400, xp: 230 },
      },
      {
        name: 'Ice Queen', isBoss: true,
        enemy: enemy('Queen Glacialis', 450, 27, 14, 155, 'sword', W_LONG, '#00ccff', '#00eeff', '#050810', 'boss', 0.78, ['dashStrike', 'spinKick', 'shadowWave'], 1.2),
        rewards: { gold: 1200, xp: 650 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 9: DEMON REALM — Demons
  // ═══════════════════════════════════════════════════════════════
  {
    id: 8, name: 'Demon Realm', background: 'volcano',
    description: 'Descend into the demon realm. Only the strong survive.',
    stages: [
      {
        name: 'Lesser Demon',
        enemy: enemy('Imp Warrior', 130, 20, 6, 160, 'sword', W_SHORT, '#ff2244', '#ff0033', '#1a0508', 'aggressive', 0.55),
        rewards: { gold: 350, xp: 200 },
      },
      {
        name: 'Hellhound',
        enemy: enemy('Demon Hound', 110, 24, 3, 200, 'fists', W_NONE, null, '#ff0044', '#150408', 'berserker', 0.58),
        rewards: { gold: 380, xp: 220 },
      },
      {
        name: 'Blood Knight',
        enemy: enemy('Blood Paladin', 180, 22, 11, 130, 'sword', W_GREAT, '#cc0033', '#ff0044', '#100308', 'balanced', 0.6, ['dashStrike'], 1.2),
        rewards: { gold: 400, xp: 240 },
      },
      {
        name: 'Shadow Demon',
        enemy: enemy('Shade Demon', 120, 26, 4, 185, 'sword', W_KATANA, '#ff0066', '#ff0088', '#0d020a', 'ninja', 0.63, ['spinKick', 'dashStrike']),
        rewards: { gold: 430, xp: 260 },
      },
      {
        name: 'Demon Samurai',
        enemy: enemy('Oni Samurai', 170, 24, 9, 145, 'sword', W_LONG, '#ff1133', '#ff0022', '#0a0205', 'balanced', 0.65, ['dashStrike', 'shadowWave']),
        rewards: { gold: 460, xp: 280 },
      },
      {
        name: 'Succubus',
        enemy: enemy('Demoness Lilith', 130, 28, 5, 190, 'sword', W_SHORT, '#ff0088', '#ff00aa', '#10050a', 'ninja', 0.68, ['spinKick', 'shadowWave']),
        rewards: { gold: 500, xp: 300 },
      },
      {
        name: 'Arch Demon',
        enemy: enemy('Archdemon Belial', 220, 26, 13, 130, 'sword', W_GREAT, '#aa0022', '#cc0033', '#080204', 'berserker', 0.65, ['shadowWave'], 1.3),
        rewards: { gold: 550, xp: 330 },
      },
      {
        name: 'Demon Lord', isBoss: true,
        enemy: enemy('Demon Lord Abaddon', 520, 30, 15, 160, 'sword', W_GREAT, '#ff0033', '#ff0000', '#0a0005', 'boss', 0.85, ['dashStrike', 'spinKick', 'shadowWave'], 1.35),
        rewards: { gold: 1500, xp: 800 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 10: THE VOID THRONE — Final Chapter
  // ═══════════════════════════════════════════════════════════════
  {
    id: 9, name: 'The Void Throne', background: 'throne',
    description: 'Face the ultimate warrior in his dark domain.',
    stages: [
      {
        name: 'Void Sentinel',
        enemy: enemy('Void Watcher', 170, 24, 10, 150, 'spear', W_LANCE, '#ff0066', '#ff0088', '#0a0008', 'defensive', 0.65),
        rewards: { gold: 450, xp: 260 },
      },
      {
        name: 'Dark Ronin',
        enemy: enemy('Shadow Ronin', 150, 27, 7, 170, 'sword', W_KATANA, '#cc0044', '#ff0066', '#080008', 'ninja', 0.7, ['dashStrike', 'spinKick']),
        rewards: { gold: 480, xp: 280 },
      },
      {
        name: 'Void Berserker',
        enemy: enemy('Chaos Berserker', 230, 28, 12, 120, 'sword', W_GREAT, '#ff0044', '#ff0033', '#0a0005', 'berserker', 0.68, ['shadowWave'], 1.25),
        rewards: { gold: 520, xp: 300 },
      },
      {
        name: 'Twin Void Blades',
        enemy: enemy('Void Assassin', 140, 30, 5, 200, 'sword', W_SHORT, '#ff0055', '#ff0077', '#050005', 'ninja', 0.75, ['spinKick', 'dashStrike']),
        rewards: { gold: 560, xp: 330 },
      },
      {
        name: 'Void Knight',
        enemy: enemy('Void Paladin', 250, 26, 16, 130, 'sword', W_GREAT, '#cc0055', '#ff0066', '#080005', 'balanced', 0.72, ['dashStrike', 'shadowWave'], 1.2),
        rewards: { gold: 600, xp: 360 },
      },
      {
        name: 'Elite Guard',
        enemy: enemy('Void Elite', 200, 28, 12, 165, 'sword', W_LONG, '#ff0066', '#ff0044', '#0a0008', 'boss', 0.78, ['dashStrike', 'spinKick', 'shadowWave'], 1.15),
        rewards: { gold: 650, xp: 400 },
      },
      {
        name: 'Right Hand',
        enemy: enemy('General Eclipse', 280, 30, 14, 155, 'sword', W_GREAT, '#aa0044', '#cc0055', '#050005', 'boss', 0.82, ['dashStrike', 'spinKick', 'shadowWave'], 1.2),
        rewards: { gold: 800, xp: 500 },
      },
      {
        name: 'Lord of Shadows', isBoss: true,
        enemy: enemy('Lord of Shadows', 600, 35, 18, 170, 'sword', W_GREAT, '#ff0044', '#ff0000', '#050005', 'boss', 0.95, ['dashStrike', 'spinKick', 'shadowWave'], 1.4),
        rewards: { gold: 3000, xp: 1500 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 11: CEMETERY OF SOULS — Undead & Reapers
  // ═══════════════════════════════════════════════════════════════
  {
    id: 10, name: 'Cemetery of Souls', background: 'cemetery',
    description: 'Brave the cursed graveyard where the dead do not rest.',
    stages: [
      {
        name: 'Grave Guard',
        enemy: enemy('Ghost Guard', 200, 30, 12, 160, 'spear', W_SPEAR, '#8833cc', '#aa44ff', '#080010', 'defensive', 0.65, ['shadowWave']),
        rewards: { gold: 600, xp: 350 },
      },
      {
        name: 'Skeleton Archer',
        enemy: enemy('Bone Archer', 180, 32, 10, 150, 'spear', W_STAFF, '#ccccff', '#ffffff', '#0a0a10', 'balanced', 0.68, ['iceShard']),
        rewards: { gold: 650, xp: 380 },
      },
      {
        name: 'Cursed Ronin',
        enemy: enemy('Lost Soul', 220, 35, 15, 170, 'sword', W_KATANA, '#9944dd', '#bb66ff', '#050005', 'ninja', 0.72, ['teleportStrike', 'dashStrike']),
        rewards: { gold: 700, xp: 420 },
      },
      {
        name: 'Grave Crawler',
        enemy: enemy('Crypt Horror', 350, 28, 25, 100, 'fists', W_NONE, null, '#44cc44', '#050d05', 'berserker', 0.65, ['gammaSlam'], 1.3),
        rewards: { gold: 750, xp: 450 },
      },
      {
        name: 'Wraith Stalker',
        enemy: enemy('Shadow Wraith', 210, 40, 12, 200, 'sword', W_DAGGER, '#7700cc', '#aa00ff', '#030008', 'ninja', 0.78, ['teleportStrike', 'shadowWave']),
        rewards: { gold: 800, xp: 480 },
      },
      {
        name: 'Death Knight',
        enemy: enemy('Undead Paladin', 320, 38, 22, 130, 'sword', W_GREAT, '#cc0033', '#ff0044', '#0d0205', 'balanced', 0.75, ['dashStrike', 'shadowWave'], 1.2),
        rewards: { gold: 900, xp: 550 },
      },
      {
        name: 'The Soul Reaper', isBoss: true,
        enemy: enemy('High Reaper Thanatos', 750, 45, 20, 175, 'spear', W_LANCE, '#8833cc', '#ff00ff', '#050008', 'boss', 0.88, ['dashStrike', 'shadowWave', 'teleportStrike'], 1.4),
        rewards: { gold: 2500, xp: 1200 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 12: NEON UNDERWORLD — Cyber Ninjas
  // ═══════════════════════════════════════════════════════════════
  {
    id: 11, name: 'Neon Underworld', background: 'nightCity',
    description: 'Infiltrate the high-tech city of the future.',
    stages: [
      {
        name: 'Street Slasher',
        enemy: enemy('Cyber Thug', 250, 35, 15, 150, 'sword', W_SWORD, '#00ffcc', '#00ffaa', '#050d0a', 'aggressive', 0.7),
        rewards: { gold: 800, xp: 450 },
      },
      {
        name: 'Neon Assassin',
        enemy: enemy('Laser Ninja', 200, 40, 12, 220, 'sword', W_SHORT, '#ff00ff', '#ff00aa', '#0a000a', 'ninja', 0.75, ['teleportStrike', 'spinKick']),
        rewards: { gold: 850, xp: 480 },
      },
      {
        name: 'Enforcer Bot',
        enemy: enemy('Security Unit-7', 400, 32, 30, 110, 'fists', W_NONE, null, '#00eeff', '#080d10', 'defensive', 0.72, ['lightningBolt'], 1.2),
        rewards: { gold: 900, xp: 520 },
      },
      {
        name: 'Data Thief',
        enemy: enemy('Hacker Shade', 220, 45, 14, 200, 'sword', W_DAGGER, '#33ff66', '#44ff22', '#050d05', 'ninja', 0.8, ['teleportStrike']),
        rewards: { gold: 1000, xp: 580 },
      },
      {
        name: 'Glitch Shadow',
        enemy: enemy('Protocol Zero', 210, 48, 12, 240, 'sword', W_KATANA, '#00ffff', '#ffffff', '#000000', 'ninja', 0.85, ['teleportStrike', 'dashStrike']),
        rewards: { gold: 1100, xp: 650 },
      },
      {
        name: 'Chrome Guard',
        enemy: enemy('Iron Cyborg', 350, 42, 25, 140, 'sword', W_GREAT, '#88aacc', '#aabbcc', '#0a0a0d', 'balanced', 0.82, ['dashStrike', 'shadowWave'], 1.25),
        rewards: { gold: 1200, xp: 750 },
      },
      {
        name: 'The Matrix Master', isBoss: true,
        enemy: enemy('System Overlord', 850, 52, 28, 185, 'sword', W_LONG, '#ff00ff', '#00ffff', '#050505', 'boss', 0.92, ['teleportStrike', 'snap', 'shadowWave'], 1.35),
        rewards: { gold: 3500, xp: 1800 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 13: SUMMIT OF THE ANCIENTS — Gods & Giants
  // ═══════════════════════════════════════════════════════════════
  {
    id: 12, name: 'Summit of the Ancients', background: 'snowMountain',
    description: 'Ascend the peak of the gods where frost giants rule.',
    stages: [
      {
        name: 'Giant Sentinel',
        enemy: enemy('Frost Giant', 500, 40, 25, 90, 'sword', W_GREAT, '#66ccff', '#88ddff', '#050a14', 'berserker', 0.75, ['gammaSlam', 'iceShard'], 1.5),
        rewards: { gold: 1200, xp: 700 },
      },
      {
        name: 'Shield Maiden',
        enemy: enemy('Valkyrie Kara', 300, 48, 20, 180, 'spear', W_SPEAR, '#ffee00', '#ffffff', '#0d0a05', 'balanced', 0.8, ['dashStrike', 'lightningBolt']),
        rewards: { gold: 1300, xp: 750 },
      },
      {
        name: 'Thunder Shaman',
        enemy: enemy('Storm Caller', 280, 45, 15, 165, 'spear', W_STAFF, '#ffdd33', '#ffffff', '#0d0b05', 'defensive', 0.82, ['lightningBolt', 'iceShard']),
        rewards: { gold: 1400, xp: 850 },
      },
      {
        name: 'Mountain Pillar',
        enemy: enemy('Ancient Golem', 700, 38, 45, 80, 'fists', W_NONE, null, '#aa8844', '#0d0a05', 'defensive', 0.78, ['gammaSlam'], 1.6),
        rewards: { gold: 1500, xp: 950 },
      },
      {
        name: 'Winged Fury',
        enemy: enemy('Frost Phoenix', 400, 55, 20, 210, 'spear', W_LANCE, '#00eeff', '#ffffff', '#050d10', 'ninja', 0.88, ['iceShard', 'spinKick'], 1.2),
        rewards: { gold: 1700, xp: 1100 },
      },
      {
        name: 'Peak Guardian',
        enemy: enemy('Mountain Deity', 380, 60, 28, 175, 'sword', W_KATANA, '#ffcc00', '#ffaa00', '#100a00', 'balanced', 0.9, ['lightningBolt', 'dashStrike'], 1.15),
        rewards: { gold: 2000, xp: 1300 },
      },
      {
        name: 'The All-Father', isBoss: true,
        enemy: enemy('God King Odin', 1000, 70, 35, 170, 'spear', W_LANCE, '#ffffff', '#ffff00', '#0a0a05', 'boss', 0.98, ['lightningBolt', 'gammaSlam', 'shadowWave', 'plusUltra'], 1.45),
        rewards: { gold: 5000, xp: 2500 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 14: ABYSSAL TRENCH — Sea Horrors
  // ═══════════════════════════════════════════════════════════════
  {
    id: 13, name: 'Abyssal Trench', background: 'underwater',
    description: 'Sink into the crushing depths of the abyss.',
    stages: [
      {
        name: 'Trench Scout',
        enemy: enemy('Deep One', 350, 45, 22, 160, 'sword', W_SHORT, '#00ccff', '#00ffff', '#05081a', 'aggressive', 0.8, ['waterSlash']),
        rewards: { gold: 1800, xp: 1200 },
      },
      {
        name: 'Coral Guard',
        enemy: enemy('Reef Warrior', 420, 52, 28, 145, 'spear', W_SPEAR, '#44ffcc', '#00ffaa', '#05100d', 'defensive', 0.85, ['dashStrike', 'waterSlash']),
        rewards: { gold: 2000, xp: 1350 },
      },
      {
        name: 'Abyssal Siren',
        enemy: enemy('Sea Witch', 300, 60, 18, 200, 'spear', W_STAFF, '#cc66ff', '#ff00ff', '#0a0510', 'ninja', 0.9, ['spinKick', 'waterSlash', 'shadowWave']),
        rewards: { gold: 2200, xp: 1500 },
      },
      {
        name: 'Shell Smasher',
        enemy: enemy('Crustacean Brute', 600, 48, 55, 100, 'fists', W_NONE, null, '#ff4400', '#1a0800', 'berserker', 0.82, ['gammaSlam'], 1.4),
        rewards: { gold: 2500, xp: 1700 },
      },
      {
        name: 'Shocking Hunter',
        enemy: enemy('Eel Assassin', 320, 65, 20, 230, 'sword', W_DAGGER, '#ffdd33', '#ffffff', '#0d0d05', 'ninja', 0.92, ['lightningBolt', 'waterSlash']),
        rewards: { gold: 2800, xp: 1900 },
      },
      {
        name: 'Leviathan Fang',
        enemy: enemy('Shark General', 550, 75, 30, 160, 'sword', W_GREAT, '#ff2200', '#ff0000', '#0d0200', 'aggressive', 0.95, ['dashStrike', 'spinKick', 'waterSlash'], 1.3),
        rewards: { gold: 3200, xp: 2200 },
      },
      {
        name: 'King of the Abyss', isBoss: true,
        enemy: enemy('Sea King Kraken', 1200, 85, 45, 155, 'spear', W_LANCE, '#00ccff', '#0000ff', '#050510', 'boss', 1.0, ['waterSlash', 'gammaSlam', 'shadowWave', 'snap'], 1.5),
        rewards: { gold: 8000, xp: 4000 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CHAPTER 15: THE MULTIVERSE RIFT — Final Bosses
  // ═══════════════════════════════════════════════════════════════
  {
    id: 14, name: 'The Multiverse Rift', background: 'throne',
    description: 'Face the ultimate warriors from every dimension.',
    stages: [
      {
        name: 'Saiyan Spirit',
        enemy: enemy('Z-Warrior', 500, 80, 35, 190, 'fists', W_NONE, '#ffcc00', '#ffffff', '#0d0a00', 'balanced', 0.95, ['rasengan', 'dashStrike', 'plusUltra'], 1.1),
        rewards: { gold: 4000, xp: 3000 },
      },
      {
        name: 'Bald Hero',
        enemy: enemy('One-Punch Man', 400, 200, 25, 210, 'fists', W_NONE, null, '#ffffff', '#1a1a00', 'aggressive', 1.0, ['onePunch']),
        rewards: { gold: 5000, xp: 4000 },
      },
      {
        name: 'Web-Slinger',
        enemy: enemy('Spider-Ronin', 450, 75, 30, 240, 'sword', W_DAGGER, '#ff2244', '#ffffff', '#0d0205', 'ninja', 1.0, ['webShoot', 'spinKick', 'dashStrike']),
        rewards: { gold: 6000, xp: 5000 },
      },
      {
        name: 'Green Rage',
        enemy: enemy('The Jade Giant', 1200, 100, 70, 110, 'fists', W_NONE, null, '#44ff44', '#051a05', 'berserker', 0.98, ['gammaSlam'], 1.8),
        rewards: { gold: 7000, xp: 6000 },
      },
      {
        name: 'God of Light',
        enemy: enemy('Solar Champion', 600, 110, 45, 180, 'spear', W_STAFF, '#ffcc00', '#ffdd33', '#0d0a00', 'balanced', 1.0, ['fireball', 'plusUltra', 'lightningBolt']),
        rewards: { gold: 8000, xp: 7000 },
      },
      {
        name: 'Inevitability',
        enemy: enemy('The Mad Titan', 900, 120, 60, 140, 'fists', W_NONE, '#cc66ff', '#cc66ff', '#0a0510', 'boss', 1.0, ['snap', 'shadowWave', 'gammaSlam'], 1.5),
        rewards: { gold: 10000, xp: 8000 },
      },
      {
        name: 'The Absolute', isBoss: true,
        enemy: enemy('Absolute Zero', 2000, 150, 80, 220, 'sword', W_GREAT, '#ff0044', '#ffffff', '#000000', 'boss', 1.2, ['onePunch', 'snap', 'teleportStrike', 'rasengan', 'plusUltra'], 1.6),
        rewards: { gold: 50000, xp: 20000 },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // SECRET CHAPTER 16: THE DIMENSIONAL RIFT
  // ═══════════════════════════════════════════════════════════════
  {
    id: 15, name: 'The Dimensional Rift', background: 'nightCity',
    description: 'A tear in spacetime reveals cosmic horrors.',
    stages: [
      {
        name: 'Rift Walker',
        enemy: enemy('Void Stalker', 800, 150, 60, 250, 'sword', W_KATANA, '#00ffff', '#ffffff', '#0a0a0a', 'ninja', 1.0, ['teleportStrike', 'dashStrike']),
        rewards: { gold: 12000, xp: 10000 },
      },
      {
        name: 'Cosmic Anomaly',
        enemy: enemy('Glitch Entity', 1000, 180, 50, 280, 'fists', W_NONE, null, '#ff00ff', '#1a0515', 'aggressive', 1.1, ['snap', 'spinKick']),
        rewards: { gold: 15000, xp: 12000 },
      },
      {
        name: 'Time Weaver',
        enemy: enemy('Chrono Master', 1200, 160, 80, 200, 'spear', W_STAFF, '#ffff00', '#ffffff', '#050a1a', 'defensive', 1.15, ['shadowWave', 'rasengan']),
        rewards: { gold: 20000, xp: 15000 },
      },
      {
        name: 'Dimensional Lord', isBoss: true,
        enemy: enemy('Omega Prime', 3000, 250, 100, 300, 'sword', W_GREAT, '#ffffff', '#000000', '#ffffff', 'boss', 1.3, ['onePunch', 'plusUltra', 'gammaSlam', 'lightningBolt', 'snap'], 1.8),
        rewards: { gold: 100000, xp: 50000 },
      },
    ],
  },
];

// ── Per-chapter narrative intro cards ───────────────────────────
// Attached after the main CHAPTERS declaration so we don't clutter every
// chapter object. Shown by FightScene before the first stage of a chapter.
const CHAPTER_INTROS: Record<number, string[]> = {
  0:  ['Master Takeshi has accepted you as a student.', 'Prove yourself through the Dojo\'s seven trials.'],
  1:  ['A caravan was ambushed in the Bamboo Forest.', 'Ryu the Bandit King hides where no light reaches.'],
  2:  ['The Mountain Pass is thick with imperial patrols.', 'General Nobunaga has marked you as a traitor.'],
  3:  ['The Shadow Temple whispers to those who listen.', 'Only silence answers the High Priest\'s prayers.'],
  4:  ['Drake the Pirate Lord captured the sea itself.', 'Board his fleet — or watch the coast burn.'],
  5:  ['The Desert Ruins remember a forgotten age.', 'Something stirs beneath the dunes again.'],
  6:  ['Ashfall blackens the sky above Inferno Peak.', 'The Fire Lord waits at the summit of his throne.'],
  7:  ['Frost has not melted on this mountain in a thousand years.', 'The Ice Empress will add you to her collection.'],
  8:  ['The Demon Realm bleeds through torn reality.', 'Malzeth the Corrupted wears a face you once knew.'],
  9:  ['Every kingdom\'s fallen king kneels at the Void Throne.', 'Take your seat — or take his head.'],
  10: ['Cemetery of Souls opens its gates for the living once a century.', 'You arrived a decade early.'],
  11: ['Under neon rain, corporate samurai rule the Underworld.', 'Cross the Grid — pay the toll in blood.'],
  12: ['The Summit holds secrets older than language.', 'The Ancients are waking. Again.'],
  13: ['Pressure crushes bone at the Abyssal Trench.', 'Something vast uncoils in the dark below.'],
  14: ['The Rift tears — a thousand realities leak through.', 'All versions of you are fighting right now.'],
  15: ['The Dimensional Rift is the last door.', 'Close it. End the war. Or become the key.'],
};

for (const ch of CHAPTERS) {
  if (CHAPTER_INTROS[ch.id]) ch.intro = CHAPTER_INTROS[ch.id];
}

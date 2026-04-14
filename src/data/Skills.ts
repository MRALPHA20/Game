// ── Skill Tree Definitions ──────────────────────────────────────

export type SkillEvolution = {
  id: string;
  name: string;
  desc: string;
  cost: number;
  speedMult?: number;
  damageMult?: number;
  unblockable?: boolean;
  hitCount?: number;
  launcher?: boolean;
  fullScreen?: boolean;
  burnMult?: number;
  explosive?: boolean;
  freezeMult?: number;
  slowMult?: number;
};

export type SkillBonus = {
  attackMult?: number;
  defenseMult?: number;
  critChance?: number;
  comboDamageMult?: number;
  blockEfficiency?: number;
  secondWind?: boolean;
  energy?: number;
  energyRegenMult?: number;
};

export type Skill = {
  id: string;
  name: string;
  desc: string;
  type: 'special' | 'passive';
  branch: 'combat' | 'hero' | 'elemental' | 'legendary' | 'offense' | 'defense' | 'energy';
  cost: number;
  levelReq: number;
  prereqs: string[];
  evolutions?: SkillEvolution[];
  bonus?: SkillBonus;
};

export const SKILL_TREE: Record<string, Skill> = {
  // ── Combat Skills ──
  dashStrike: {
    id: 'dashStrike', name: 'Dash Strike',
    desc: 'Dash forward with a powerful strike. High knockback.',
    type: 'special', branch: 'combat', cost: 1, levelReq: 2,
    prereqs: [],
    evolutions: [
      { id: 'dashStrike_v2', name: 'Sonic Dash', desc: 'Increased distance and faster execution.', cost: 10, speedMult: 1.5 },
      { id: 'dashStrike_v3', name: 'Shadow Step', desc: 'Unblockable dash strike with critical damage.', cost: 25, unblockable: true, damageMult: 2 },
    ]
  },
  spinKick: {
    id: 'spinKick', name: 'Spin Kick',
    desc: 'Spinning double kick. Hits twice.',
    type: 'special', branch: 'combat', cost: 1, levelReq: 3,
    prereqs: [],
    evolutions: [
      { id: 'spinKick_v2', name: 'Cyclone Kick', desc: 'Hits 4 times with wider range.', cost: 10, hitCount: 4 },
      { id: 'spinKick_v3', name: 'Dragon Tornado', desc: 'Final hit launches enemy high.', cost: 30, launcher: true },
    ]
  },
  shadowWave: {
    id: 'shadowWave', name: 'Shadow Wave',
    desc: 'Release a wave of shadow energy. Long range.',
    type: 'special', branch: 'combat', cost: 2, levelReq: 5,
    prereqs: ['dashStrike'],
    evolutions: [
      { id: 'shadowWave_v2', name: 'Abyssal Tide', desc: 'Larger wave that hits multiple times.', cost: 15, damageMult: 1.4 },
      { id: 'shadowWave_v3', name: 'Void Annihilation', desc: 'Screen-wide wave that drains energy.', cost: 40, fullScreen: true },
    ]
  },

  // ── Hero Skills ──
  webShoot: {
    id: 'webShoot', name: 'Web Shoot',
    desc: 'Shoot a sticky web that binds enemies briefly.',
    type: 'special', branch: 'hero', cost: 2, levelReq: 4,
    prereqs: [],
  },
  batarang: {
    id: 'batarang', name: 'Batarang',
    desc: 'Quick throwing weapon. Fast and reliable.',
    type: 'special', branch: 'hero', cost: 1, levelReq: 3,
    prereqs: [],
  },
  shieldThrow: {
    id: 'shieldThrow', name: 'Shield Throw',
    desc: 'Throw a heavy shield that breaks through blocks.',
    type: 'special', branch: 'hero', cost: 2, levelReq: 6,
    prereqs: ['batarang'],
  },
  gammaSlam: {
    id: 'gammaSlam', name: 'Gamma Slam',
    desc: 'Massive ground slam. High damage and knockback.',
    type: 'special', branch: 'hero', cost: 3, levelReq: 10,
    prereqs: [],
  },

  // ── Elemental Skills ──
  fireball: {
    id: 'fireball', name: 'Fireball',
    desc: 'Launch a ball of fire that burns targets.',
    type: 'special', branch: 'elemental', cost: 2, levelReq: 5,
    prereqs: [],
    evolutions: [
      { id: 'fireball_v2', name: 'Magma Sphere', desc: 'Increased burn duration and damage.', cost: 12, burnMult: 1.5 },
      { id: 'fireball_v3', name: 'Star Flare', desc: 'Massive explosion on impact.', cost: 35, explosive: true },
    ]
  },
  iceShard: {
    id: 'iceShard', name: 'Ice Shard',
    desc: 'Shoot a sharp icicle that slows enemies.',
    type: 'special', branch: 'elemental', cost: 2, levelReq: 5,
    prereqs: [],
    evolutions: [
      { id: 'iceShard_v2', name: 'Frost Spike', desc: 'Freezes target for longer.', cost: 12, freezeMult: 1.5 },
      { id: 'iceShard_v3', name: 'Absolute Zero', desc: 'Massive slow area effect.', cost: 35, slowMult: 0.2 },
    ]
  },
  lightningBolt: {
    id: 'lightningBolt', name: 'Lightning Bolt',
    desc: 'Call down a bolt of pure electricity.',
    type: 'special', branch: 'elemental', cost: 3, levelReq: 8,
    prereqs: ['fireball'],
  },
  waterSlash: {
    id: 'waterSlash', name: 'Water Slash',
    desc: 'A fluid sword strike that reaches far.',
    type: 'special', branch: 'elemental', cost: 2, levelReq: 4,
    prereqs: [],
  },

  // ── Anime / Legendary Skills ──
  rasengan: {
    id: 'rasengan', name: 'Rasengan',
    desc: 'Concentrated spiraling energy blast.',
    type: 'special', branch: 'legendary', cost: 3, levelReq: 12,
    prereqs: ['shadowWave'],
  },
  teleportStrike: {
    id: 'teleportStrike', name: 'Teleport Strike',
    desc: 'Phase through space to strike from behind.',
    type: 'special', branch: 'legendary', cost: 2, levelReq: 15,
    prereqs: ['dashStrike'],
  },
  plusUltra: {
    id: 'plusUltra', name: 'Plus Ultra',
    desc: 'Surpass your limits with a justice-fueled punch.',
    type: 'special', branch: 'legendary', cost: 4, levelReq: 20,
    prereqs: ['gammaSlam'],
  },
  onePunch: {
    id: 'onePunch', name: 'Absolute Punch',
    desc: 'The ultimate fist. High energy cost, lethal force.',
    type: 'special', branch: 'legendary', cost: 5, levelReq: 30,
    prereqs: ['plusUltra'],
  },
  snap: {
    id: 'snap', name: 'The Snap',
    desc: 'Inevitability. High energy, screen-wide damage.',
    type: 'special', branch: 'legendary', cost: 5, levelReq: 35,
    prereqs: ['teleportStrike'],
  },
  meteorStrike: {
    id: 'meteorStrike', name: 'Meteor Strike',
    desc: 'Call down a flaming meteor from the sky.',
    type: 'special', branch: 'legendary', cost: 4, levelReq: 25,
    prereqs: ['fireball'],
  },
  heatVision: {
    id: 'heatVision', name: 'Heat Vision',
    desc: 'Fire twin beams of intense heat from the eyes.',
    type: 'special', branch: 'hero', cost: 2, levelReq: 8,
    prereqs: [],
  },
  sonicScream: {
    id: 'sonicScream', name: 'Sonic Scream',
    desc: 'A powerful vocal blast that stuns enemies.',
    type: 'special', branch: 'hero', cost: 2, levelReq: 6,
    prereqs: [],
  },
  soulDrain: {
    id: 'soulDrain', name: 'Soul Drain',
    desc: 'Drain life force from the enemy to heal yourself.',
    type: 'special', branch: 'legendary', cost: 3, levelReq: 15,
    prereqs: [],
  },
  earthquake: {
    id: 'earthquake', name: 'Earthquake',
    desc: 'Slam the ground to create a shockwave.',
    type: 'special', branch: 'elemental', cost: 2, levelReq: 7,
    prereqs: [],
  },
  vineWhip: {
    id: 'vineWhip', name: 'Vine Whip',
    desc: 'Lash out with thorny vines from the earth.',
    type: 'special', branch: 'elemental', cost: 2, levelReq: 4,
    prereqs: [],
  },
  dragonRoar: {
    id: 'dragonRoar', name: 'Dragon Roar',
    desc: 'Unleash a devastating cone of fire.',
    type: 'special', branch: 'legendary', cost: 3, levelReq: 12,
    prereqs: [],
  },

  // ── Passive — Offense ──
  sharpBlade: {
    id: 'sharpBlade', name: 'Sharp Blade',
    desc: '+10% Attack damage',
    type: 'passive', branch: 'offense', cost: 1, levelReq: 1,
    prereqs: [],
    bonus: { attackMult: 0.1 },
  },
  criticalEye: {
    id: 'criticalEye', name: 'Critical Eye',
    desc: '+8% Critical hit chance',
    type: 'passive', branch: 'offense', cost: 1, levelReq: 3,
    prereqs: ['sharpBlade'],
    bonus: { critChance: 0.08 },
  },
  comboMaster: {
    id: 'comboMaster', name: 'Combo Master',
    desc: '+20% combo damage bonus',
    type: 'passive', branch: 'offense', cost: 2, levelReq: 5,
    prereqs: ['criticalEye'],
    bonus: { comboDamageMult: 0.2 },
  },

  // ── Passive — Defense ──
  ironSkin: {
    id: 'ironSkin', name: 'Iron Skin',
    desc: '+10% Defense',
    type: 'passive', branch: 'defense', cost: 1, levelReq: 1,
    prereqs: [],
    bonus: { defenseMult: 0.1 },
  },
  quickReflexes: {
    id: 'quickReflexes', name: 'Quick Reflexes',
    desc: 'Block reduces 90% damage instead of 80%',
    type: 'passive', branch: 'defense', cost: 1, levelReq: 3,
    prereqs: ['ironSkin'],
    bonus: { blockEfficiency: 0.1 },
  },
  secondWind: {
    id: 'secondWind', name: 'Second Wind',
    desc: 'Regen 5 HP when below 30% HP each round',
    type: 'passive', branch: 'defense', cost: 2, levelReq: 6,
    prereqs: ['quickReflexes'],
    bonus: { secondWind: true },
  },

  // ── Passive — Energy ──
  innerChi: {
    id: 'innerChi', name: 'Inner Chi',
    desc: '+20 Max Energy',
    type: 'passive', branch: 'energy', cost: 1, levelReq: 2,
    prereqs: [],
    bonus: { energy: 20 },
  },
  chiFlow: {
    id: 'chiFlow', name: 'Chi Flow',
    desc: '+50% Energy regeneration',
    type: 'passive', branch: 'energy', cost: 1, levelReq: 4,
    prereqs: ['innerChi'],
    bonus: { energyRegenMult: 0.5 },
  },
};

export function getAvailableSkills(unlockedSkills: string[], level: number): Skill[] {
  return Object.values(SKILL_TREE).filter(skill => {
    if (unlockedSkills.includes(skill.id)) return false;
    if (level < skill.levelReq) return false;
    return skill.prereqs.every(p => unlockedSkills.includes(p));
  });
}

export function getSkillBonuses(unlockedSkills: string[]) {
  const bonuses: any = {
    attackMult: 0, defenseMult: 0, critChance: 0,
    comboDamageMult: 0, blockEfficiency: 0, secondWind: false,
    energy: 0, energyRegenMult: 0,
  };
  for (const id of unlockedSkills) {
    const skill = SKILL_TREE[id];
    if (skill?.bonus) {
      for (const [key, val] of Object.entries(skill.bonus)) {
        if (typeof val === 'boolean') bonuses[key] = val;
        else bonuses[key] = (bonuses[key] || 0) + val;
      }
    }
  }
  return bonuses;
}

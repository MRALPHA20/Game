import { SKINS, Skin } from './Skins';

export type ParticleType = 'spark' | 'wave' | 'explosion' | 'beam' | 'circle' | 'trail';
export type AbilityEffect = 'projectile' | 'aoe' | 'buff' | 'debuff' | 'dash' | 'summon';

export interface SkinAbility {
  skinId: string;
  name: string;
  description: string;
  damage: number;
  cooldown: number;
  effectType: AbilityEffect;
  particleType: ParticleType;
  particleCount: number;
  soundKey: string;
  animationKey: string;
  screenShake: boolean;
  slowMoFrame: boolean;
}

const TIER_DAMAGE: Record<string, number> = { DEFAULT: 60, COMMON: 75, RARE: 100, EPIC: 130, LEGENDARY: 170 };
const TIER_COOLDOWN: Record<string, number> = { DEFAULT: 8, COMMON: 10, RARE: 11, EPIC: 13, LEGENDARY: 16 };
const TIER_PARTICLES: Record<string, number> = { DEFAULT: 20, COMMON: 24, RARE: 28, EPIC: 36, LEGENDARY: 48 };

const VERBS = ['Strike','Surge','Burst','Barrage','Wave','Crash','Fury','Rend','Blitz','Howl','Edge','Crush','Quake','Storm','Cry','Bloom','Arc','Pulse','Rain','Lash'];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function pickParticle(skin: Skin): ParticleType {
  const p = ((skin.passive && skin.passive.id) || '').toLowerCase();
  const n = skin.name.toLowerCase();
  const k = p + ' ' + n;
  if (/burn|fire|flame|heat|inferno|solar|magma|phoenix|pyre|blaze/.test(k)) return 'explosion';
  if (/ice|frost|freeze|slow|cryo|arctic|absolute.zero|glac/.test(k)) return 'beam';
  if (/thunder|lightning|shock|bolt|divine.bolt|pulsar/.test(k)) return 'beam';
  if (/poison|venom|drain|bleed|soul|death|plague|toxin/.test(k)) return 'trail';
  if (/speed|dodge|blitz|dash|wind|flash|velocity/.test(k)) return 'trail';
  if (/heal|shield|armor|guard|aura|holy|bless|regen/.test(k)) return 'circle';
  if (/quake|slam|smash|titan|earthquake|crush|hulk|stomp/.test(k)) return 'wave';
  if (/cosmic|void|dimension|quantum|star|glitch|shadow|spirit/.test(k)) return 'spark';
  return 'spark';
}

function pickEffect(skin: Skin): AbilityEffect {
  const p = ((skin.passive && skin.passive.id) || '').toLowerCase();
  if (/heal|armor|shield|revive|regen|aura|speed.boost|rage|frenzy/.test(p)) return 'buff';
  if (/poison|weaken|slow|fear|stun|drain|death.mark|mark/.test(p)) return 'debuff';
  if (/clone|summon|nanite/.test(p)) return 'summon';
  if (/dash|dodge|phase|teleport/.test(p)) return 'dash';
  if (/aoe|quake|slam|smash|breath|thorns|chain/.test(p)) return 'aoe';
  return 'projectile';
}

function pickSound(effect: AbilityEffect): string {
  const m: Record<AbilityEffect, string> = {
    projectile: 'whoosh',
    aoe: 'boom',
    buff: 'chime',
    debuff: 'drain',
    dash: 'dash',
    summon: 'summon',
  };
  return m[effect];
}

const CURATED: Record<string, Partial<SkinAbility>> = {
  // Base characters
  ronin: { name: 'Shadow Edge', description: 'A silent blade draw that leaves a dark trail across the arena.', effectType: 'dash', particleType: 'trail', damage: 95 },
  brawler: { name: 'Iron Combo', description: 'A four-punch iron-knuckled finisher that ends in an uppercut.', effectType: 'aoe', particleType: 'wave', damage: 90 },
  ninja: { name: 'Wind Cyclone', description: 'A spinning blade whirlwind that pulls enemies in.', effectType: 'aoe', particleType: 'circle', damage: 85 },
  knight: { name: 'Dragon Lance', description: 'A skyward lance thrust powered by dragon fire.', effectType: 'projectile', particleType: 'explosion', damage: 110 },
  monk: { name: 'Palm of the Void', description: 'A single chi-charged palm strike that ignores armor.', effectType: 'projectile', particleType: 'circle', damage: 100 },
  assassin: { name: 'Void Stab', description: 'Teleports behind the target and lands a silent backstab.', effectType: 'dash', particleType: 'trail', damage: 130 },

  // Gods / mythology
  zeus_avatar: { name: 'Divine Thunder', description: 'Calls a pillar of lightning from the heavens that detonates on impact.', effectType: 'aoe', particleType: 'beam', damage: 180 },
  hades_reaper: { name: 'Soul Drain', description: 'Tethers to the target, stealing HP and slowing them for 4 seconds.', effectType: 'debuff', particleType: 'wave', damage: 110 },
  poseidon_lord: { name: 'Tidal Crush', description: 'Summons a roaring wave that hurls enemies backwards.', effectType: 'aoe', particleType: 'wave', damage: 140 },
  ares_warlord: { name: 'Blood Crusade', description: 'Gains 40% damage for each enemy currently on the field.', effectType: 'buff', particleType: 'explosion', damage: 150 },
  athena_guardian: { name: 'Aegis Veil', description: 'Generates a reflective barrier for 5 seconds.', effectType: 'buff', particleType: 'circle', damage: 0 },
  odin_wise: { name: 'Gungnir Cast', description: 'Hurls a runic spear that pierces every enemy in line.', effectType: 'projectile', particleType: 'beam', damage: 175 },
  thor_god: { name: 'Mjolnir Call', description: 'Summons lightning that strikes in a widening arc.', effectType: 'aoe', particleType: 'beam', damage: 175 },
  loki_trickster: { name: 'Twin Illusion', description: 'Swaps places with a mirage and unleashes a backstab.', effectType: 'dash', particleType: 'trail', damage: 130 },
  anubis_warden: { name: 'Judgment Scale', description: 'Instantly stuns any foe below 30% HP for 4 seconds.', effectType: 'debuff', particleType: 'beam', damage: 80 },
  ra_solar: { name: 'Solar Pyre', description: 'Bathes the arena in sunfire for 3 seconds, burning all foes.', effectType: 'aoe', particleType: 'explosion', damage: 165 },
  isis_mystic: { name: 'Mending Wings', description: 'Heals self for 25% max HP and cleanses debuffs.', effectType: 'buff', particleType: 'circle', damage: 0 },
  sun_wukong_m: { name: '72 Transformations', description: 'Spawns a decoy clone that mirrors the next incoming attack.', effectType: 'summon', particleType: 'spark', damage: 120 },
  susanoo_storm: { name: 'Kusanagi Typhoon', description: 'Unleashes a storm blade that cuts through all lines.', effectType: 'aoe', particleType: 'wave', damage: 155 },
  amaterasu_light: { name: 'Radiant Dawn', description: 'Emits blinding light that stuns and damages all enemies.', effectType: 'aoe', particleType: 'explosion', damage: 160 },
  medusa_venom: { name: 'Gaze of Stone', description: 'Freezes the target in place for 3 seconds.', effectType: 'debuff', particleType: 'beam', damage: 105 },
  achilles_hero: { name: 'Heel of Glory', description: 'A charging spear lunge that ignores resistance.', effectType: 'dash', particleType: 'trail', damage: 140 },
  hercules_titan: { name: 'Twelve Labors', description: 'Twelve super-armored punches in a single combo.', effectType: 'aoe', particleType: 'explosion', damage: 175 },
  shiva_destroyer: { name: 'Tandava Dance', description: 'A cosmic spin that lands six radial strikes in rapid succession.', effectType: 'aoe', particleType: 'circle', damage: 170 },
  kali_blade: { name: 'Thousand-Arm Dance', description: 'A many-armed storm of blades shredding defense.', effectType: 'aoe', particleType: 'spark', damage: 175 },
  fenrir_wolf: { name: 'Devouring Howl', description: 'A sonic bite that fears enemies and drains their energy.', effectType: 'debuff', particleType: 'wave', damage: 150 },

  // Superheroes
  spider_web_p: { name: 'Web Trap', description: 'Fires a sticky web that immobilizes the target for 3 seconds.', effectType: 'debuff', particleType: 'trail', damage: 50 },
  iron_suit_p: { name: 'Repulsor Burst', description: 'A charged palm blast that knocks the target clean off-screen.', effectType: 'projectile', particleType: 'beam', damage: 135 },
  cap_shield_p: { name: 'Ricochet Throw', description: 'A bouncing shield that chains to up to 3 enemies.', effectType: 'projectile', particleType: 'circle', damage: 110 },
  flash_speed_p: { name: 'Velocity Blitz', description: 'Three accelerating dashes, each strike faster than the last.', effectType: 'dash', particleType: 'trail', damage: 140 },
  dead_pool_p: { name: 'Regenerate', description: 'Healing factor: recovers 5% max HP each second for 6 seconds.', effectType: 'buff', particleType: 'spark', damage: 0, cooldown: 25 },
  bat_night_p: { name: 'Night Ambush', description: 'Drops a smoke pellet that blinds and strikes from darkness.', effectType: 'debuff', particleType: 'trail', damage: 95 },
  super_man_p: { name: 'Heat Lance', description: 'Narrow beam of solar heat that pierces armor.', effectType: 'projectile', particleType: 'beam', damage: 180 },
  hulk_smash_p: { name: 'Thunder Clap', description: 'Two massive hands crash together to unleash a shockwave.', effectType: 'aoe', particleType: 'wave', damage: 165 },
  thor_hammer_p: { name: 'Mjolnir Fury', description: 'Channels lightning through the hammer for a wide arc strike.', effectType: 'aoe', particleType: 'beam', damage: 140 },
  wonder_woman_p: { name: 'Lasso Pull', description: 'Yanks the target in and strikes them with a bracer combo.', effectType: 'aoe', particleType: 'trail', damage: 125 },
  aqua_man_p: { name: 'Trident Tide', description: 'A wave-crested trident jab that chains through water.', effectType: 'projectile', particleType: 'wave', damage: 100 },
  green_lantern_p: { name: 'Willforge Cannon', description: 'Manifests a cannon of pure willpower and fires.', effectType: 'projectile', particleType: 'beam', damage: 130 },
  black_panther_p: { name: 'Kinetic Release', description: 'Unleashes all stored kinetic energy in a violet nova.', effectType: 'aoe', particleType: 'explosion', damage: 140 },
  wolverine_claws_p: { name: 'Berserker Slash', description: 'Six unblockable claw swipes that apply bleed stacks.', effectType: 'aoe', particleType: 'spark', damage: 150 },
  doctor_strange_p: { name: 'Mirror Dimension', description: 'Yanks the target into a pocket realm and returns.', effectType: 'debuff', particleType: 'circle', damage: 120 },
  ant_man_p: { name: 'Pym Impact', description: 'Shrinks then grows mid-strike for a density-stacked punch.', effectType: 'projectile', particleType: 'spark', damage: 155 },
  vision_soul_p: { name: 'Density Phase', description: 'Becomes intangible, then solidifies inside the target.', effectType: 'dash', particleType: 'circle', damage: 130 },
  scarlet_witch_p: { name: 'Hex Bloom', description: 'A reality-warp that makes the target take double damage.', effectType: 'debuff', particleType: 'wave', damage: 115 },
  star_lord_p: { name: 'Element Guns', description: 'Rapid-fire dual pistols with escalating damage.', effectType: 'projectile', particleType: 'spark', damage: 110 },
  thanos_gauntlet_p: { name: 'Fingersnap', description: 'Drains 20% max HP from every enemy on the field.', effectType: 'debuff', particleType: 'explosion', damage: 170 },
  iron_avenger: { name: 'Nano Swarm', description: 'Releases nanite blades that chase and carve the target.', effectType: 'projectile', particleType: 'spark', damage: 155 },
  amazon_princess: { name: 'Truth Lasso', description: 'Binds the enemy then performs a skyward slam.', effectType: 'aoe', particleType: 'trail', damage: 150 },
  dark_god: { name: 'Erasure', description: 'Deletes the target from existence for 3 seconds.', effectType: 'debuff', particleType: 'explosion', damage: 190 },
  clown_prince: { name: 'Wildcard Bomb', description: 'Throws a joke grenade with a randomized chaotic effect.', effectType: 'aoe', particleType: 'explosion', damage: 140 },

  // Anime
  super_saiyan_g: { name: 'Zenkai Surge', description: 'Damage scales as HP drops — up to +100% at 1 HP.', effectType: 'buff', particleType: 'explosion', damage: 150 },
  soul_reaper_k: { name: 'Bankai Release', description: 'Unleashes true form — doubles damage output for 8 seconds.', effectType: 'buff', particleType: 'wave', damage: 0 },
  one_punch_s: { name: 'Serious Strike', description: 'Long windup — a one-shot knockout on connect.', effectType: 'projectile', particleType: 'beam', damage: 999, cooldown: 40 },
  one_punch: { name: 'Ordinary Punch', description: 'A casual punch that still carries immense force.', effectType: 'projectile', particleType: 'wave', damage: 150 },
  ninja_fox_u: { name: 'Shadow Clone', description: 'Spawns two shadow clones that each attack independently.', effectType: 'summon', particleType: 'spark', damage: 100 },
  titan_shifter_e: { name: 'Colossus Form', description: 'Grows to twice size and slams the ground in a massive AOE.', effectType: 'aoe', particleType: 'explosion', damage: 190 },
  all_might: { name: 'United States of Smash', description: 'A one-punch full-body haymaker carrying the weight of a nation.', effectType: 'aoe', particleType: 'explosion', damage: 200 },
  shadow_monarch: { name: 'Shadow Army', description: 'Commands an army of shadows to barrage the target.', effectType: 'summon', particleType: 'trail', damage: 155 },
  ultra_instinct: { name: 'Mastered Autododge', description: 'Perfect-dodges all incoming attacks for 4 seconds.', effectType: 'buff', particleType: 'circle', damage: 0 },
  ghost_uchiha: { name: 'Amaterasu Flame', description: 'Black flames that burn until the fight ends.', effectType: 'debuff', particleType: 'explosion', damage: 125 },
  shinigami: { name: 'Death Sentence', description: 'Marks a foe with their true name — 50% HP loss after 6 seconds.', effectType: 'debuff', particleType: 'trail', damage: 80 },
  straw_hat_l: { name: 'Gum-Gum Bazooka', description: 'A two-handed rubber-stretch cannon-punch.', effectType: 'projectile', particleType: 'wave', damage: 145 },
  fullmetal_a: { name: 'Transmute Spear', description: 'Forms a spear from the ground and thrusts it upward.', effectType: 'projectile', particleType: 'spark', damage: 120 },
  death_note_l: { name: 'Name Written', description: 'Marks the target — they fall in 40 seconds if not revived.', effectType: 'debuff', particleType: 'trail', damage: 20 },
  demon_slayer_t: { name: 'Water Breathing: Tenth Form', description: 'A constant flowing slash that chains for six hits.', effectType: 'aoe', particleType: 'wave', damage: 150 },
  jujutsu_sorcerer: { name: 'Domain Expansion', description: 'Forces a sure-hit zone for 4 seconds.', effectType: 'debuff', particleType: 'circle', damage: 180 },
  berserk_g: { name: 'Dragonslayer Cleave', description: 'A two-handed sword cleave that crushes armor to pieces.', effectType: 'aoe', particleType: 'explosion', damage: 185 },
  sword_art_k: { name: 'Starburst Stream', description: 'A sixteen-hit dual-blade combo of the black swordsman.', effectType: 'aoe', particleType: 'spark', damage: 165 },
  re_zero_s: { name: 'Return by Death', description: 'If this ability would KO you, heal 50% HP instead.', effectType: 'buff', particleType: 'circle', damage: 0 },
  overlord_a: { name: 'Grasp Heart', description: 'Instantly executes any enemy below 25% HP.', effectType: 'debuff', particleType: 'trail', damage: 60 },
  fate_saber: { name: 'Excalibur', description: 'A skyward-charged holy beam of annihilation.', effectType: 'projectile', particleType: 'beam', damage: 200 },
  hunter_killua: { name: 'Godspeed', description: 'Enters Godspeed mode for 5 seconds, striking at lightning pace.', effectType: 'buff', particleType: 'trail', damage: 130 },
  my_hero_deku: { name: 'Delaware Smash', description: 'A fingertip flick that produces hurricane-force wind.', effectType: 'projectile', particleType: 'wave', damage: 140 },
  black_clover_a: { name: 'Demon-Slayer Swing', description: 'An anti-magic greatsword cleave that cancels enemy abilities.', effectType: 'aoe', particleType: 'wave', damage: 150 },
  chainsaw_man_d: { name: 'Chainsaw Rush', description: 'A spinning saw-head tackle that rips through defense.', effectType: 'dash', particleType: 'spark', damage: 170 },
  solo_leveling_j: { name: 'Arise, My Shadows', description: 'Summons three shadow soldiers to barrage the target.', effectType: 'summon', particleType: 'wave', damage: 160 },
  spirit_fox: { name: 'Ninefold Flame', description: 'Nine tails of fire lash outward in a radial burst.', effectType: 'aoe', particleType: 'explosion', damage: 110 },
  blade_demon: { name: 'Bloody Moon Slash', description: 'A crescent cut that paints the air crimson.', effectType: 'projectile', particleType: 'trail', damage: 115 },
  dragon_sage: { name: 'Sage Mode Roar', description: 'A natural-energy roar that ignores shields.', effectType: 'aoe', particleType: 'wave', damage: 130 },
  lightning_monk: { name: 'Thunderclap Palm', description: 'An open-palm strike that discharges in a forked bolt.', effectType: 'projectile', particleType: 'beam', damage: 95 },

  // Cyber
  neon_glitch: { name: 'Glitch Dash', description: 'Teleports forward leaving a corrupted afterimage that strikes.', effectType: 'dash', particleType: 'trail', damage: 100 },
  data_wraith: { name: 'Packet Flood', description: 'Sprays twelve micro-packets in a cone for rapid chip damage.', effectType: 'projectile', particleType: 'spark', damage: 110 },
  void_hacker: { name: 'System Crash', description: 'Disables all enemy special abilities for 5 seconds.', effectType: 'debuff', particleType: 'wave', damage: 70 },
  cyber_ronin_v2: { name: 'Overclock Edge', description: 'Accelerates CPU clock — attack speed triples for 5 seconds.', effectType: 'buff', particleType: 'trail', damage: 0 },
  plasma_reaver: { name: 'Plasma Lance', description: 'A plasma-cutter thrust that burns through defense.', effectType: 'projectile', particleType: 'beam', damage: 140 },
  chrome_sentinel: { name: 'Hardened Protocol', description: 'Activates defense plating — 80% damage reduction for 4 seconds.', effectType: 'buff', particleType: 'circle', damage: 0 },
  pulsar_knight: { name: 'Radiation Flare', description: 'Emits a ring of gamma radiation that melts armor.', effectType: 'aoe', particleType: 'explosion', damage: 145 },
  binary_assassin: { name: 'Logic Loop', description: 'Traps the target in a recursion stun for 2 seconds.', effectType: 'debuff', particleType: 'spark', damage: 95 },
  vector_striker: { name: 'Vector Sprint', description: 'An ultra-fast dash-attack that leaves a trail of afterimages.', effectType: 'dash', particleType: 'trail', damage: 90 },
  quantum_sage: { name: 'Probability Shift', description: 'Rolls the dice — damage between 1 and 300.', effectType: 'projectile', particleType: 'spark', damage: 150 },
  circuit_breaker: { name: 'Short Circuit', description: 'Overloads enemy systems with a static burst.', effectType: 'debuff', particleType: 'beam', damage: 105 },
  cyber_monk_01: { name: 'Inner Battery', description: 'Discharges stored power as a palm strike of pure current.', effectType: 'projectile', particleType: 'beam', damage: 85 },
  laser_titan: { name: 'Focused Lance', description: 'A concentrated laser that burns straight through armor.', effectType: 'projectile', particleType: 'beam', damage: 125 },
  grid_runner: { name: 'Grid Sprint', description: 'Dashes along grid lines striking each intersection.', effectType: 'dash', particleType: 'trail', damage: 80 },
  neural_slayer: { name: 'Synapse Burn', description: "Attacks the target's neural pathways, silencing them.", effectType: 'debuff', particleType: 'wave', damage: 135 },
  optic_phantom: { name: 'Refraction Strike', description: 'Splits into 3 optical copies that all strike at once.', effectType: 'aoe', particleType: 'spark', damage: 115 },
  servo_brawler: { name: 'Piston Pummel', description: 'A six-punch hydraulic combo powered by servos.', effectType: 'aoe', particleType: 'wave', damage: 90 },
  nanite_queen: { name: 'Swarm Devour', description: 'Unleashes nanites that drain HP from the target.', effectType: 'debuff', particleType: 'trail', damage: 150 },
  proxy_warrior: { name: 'Remote Strike', description: 'Deploys a drone that attacks from afar.', effectType: 'summon', particleType: 'spark', damage: 75 },
  glitch_emperor: { name: 'Reality Corruption', description: 'Everything on screen glitches and tears for 4 seconds.', effectType: 'debuff', particleType: 'beam', damage: 165 },
  mecha_warrior: { name: 'Railgun Slug', description: 'A charged magnetic slug that punches through walls.', effectType: 'projectile', particleType: 'beam', damage: 135 },
  cyber_ninja: { name: 'Digital Kunai', description: 'Hurls encrypted blades that home and explode.', effectType: 'projectile', particleType: 'spark', damage: 120 },

  // Elemental
  flame_boxer: { name: 'Inferno Combo', description: 'A blazing 4-punch combo that applies a burn stack per hit.', effectType: 'aoe', particleType: 'explosion', damage: 95 },
  frost_archer: { name: 'Cryo Arrow', description: 'A frost-bolt projectile that freezes the target on impact.', effectType: 'projectile', particleType: 'beam', damage: 90 },
  earth_guardian: { name: 'Seismic Stomp', description: 'A ground-shake that knocks down all nearby foes.', effectType: 'aoe', particleType: 'wave', damage: 100 },
  wind_runner: { name: 'Gale Slash', description: 'A wind-cutting slash that ignores distance.', effectType: 'projectile', particleType: 'trail', damage: 85 },
  poison_fang: { name: 'Venom Strike', description: 'Two quick strikes that stack a lethal toxin.', effectType: 'debuff', particleType: 'trail', damage: 80 },
  magma_titan: { name: 'Lava Geyser', description: 'A molten pillar erupts from beneath the target.', effectType: 'aoe', particleType: 'explosion', damage: 140 },
  arctic_wolf: { name: 'Frostbite Lunge', description: 'A chilling leap that freezes on contact.', effectType: 'dash', particleType: 'beam', damage: 105 },
  thunder_beast: { name: 'Voltage Roar', description: 'A thunderclap that paralyzes all nearby foes.', effectType: 'aoe', particleType: 'beam', damage: 115 },
  storm_goddess: { name: 'Tempest Crown', description: 'Summons seven lightning strikes in a spiral pattern.', effectType: 'aoe', particleType: 'beam', damage: 135 },
  ice_emperor: { name: 'Absolute Cold', description: 'Freezes the arena, slowing all foes for 6 seconds.', effectType: 'debuff', particleType: 'beam', damage: 120 },
  solar_knight: { name: 'Sunburst Slash', description: 'A radiant sword arc that blinds and burns.', effectType: 'aoe', particleType: 'explosion', damage: 100 },
  sand_wraith: { name: 'Sandstorm Veil', description: 'A blinding vortex that hides the attacker.', effectType: 'debuff', particleType: 'trail', damage: 85 },
  crystal_mage: { name: 'Prism Shard', description: 'A refractive crystal that splits into three beams.', effectType: 'projectile', particleType: 'spark', damage: 90 },
  beast_tamer: { name: 'Wild Pounce', description: 'Summons a beast spirit that mauls the target.', effectType: 'summon', particleType: 'trail', damage: 95 },
  steel_samurai: { name: 'Iaido Flash', description: 'A single draw-cut that resolves in a blink.', effectType: 'dash', particleType: 'trail', damage: 115 },

  // Fantasy
  lich_king_p: { name: 'Death Coil', description: 'An unholy coil that damages all enemies — and self.', effectType: 'aoe', particleType: 'wave', damage: 180 },
  paladin_light: { name: 'Holy Judgement', description: 'Heals self 20% HP and deals bonus damage to VILLAIN-type foes.', effectType: 'buff', particleType: 'explosion', damage: 130 },
  dragon_slayer_f: { name: "Dragon's Bane", description: 'Massive bonus damage against boss-type opponents.', effectType: 'projectile', particleType: 'beam', damage: 160 },
  elven_bladedancer: { name: 'Moonblade Waltz', description: 'A graceful multi-slash that never misses its mark.', effectType: 'aoe', particleType: 'spark', damage: 110 },
  dwarven_juggernaut: { name: 'Runed Charge', description: 'A shield-first charge that stuns on impact.', effectType: 'dash', particleType: 'wave', damage: 140 },
  undead_scourge: { name: 'Plague Burst', description: 'Releases spores that damage and slow nearby foes.', effectType: 'debuff', particleType: 'circle', damage: 85 },
  arcane_weaver: { name: 'Mana Lance', description: 'Weaves raw mana into a piercing lance of energy.', effectType: 'projectile', particleType: 'beam', damage: 130 },
  shadow_druid: { name: 'Thorn Cocoon', description: 'Traps the target in vines for 3 seconds.', effectType: 'debuff', particleType: 'trail', damage: 90 },
  mystic_ranger: { name: "Tracker's Volley", description: 'Fires a 5-arrow volley that homes in.', effectType: 'projectile', particleType: 'trail', damage: 95 },
  chaos_sorcerer: { name: 'Chaos Bolt', description: 'A bolt of pure entropy with randomized damage.', effectType: 'projectile', particleType: 'spark', damage: 140 },
  valkyrie_soul: { name: 'Einherjar Call', description: 'Calls the spirit of a fallen hero to strike.', effectType: 'summon', particleType: 'beam', damage: 135 },
  goblin_king_v: { name: 'Coin Shot', description: 'Throws a bag of coins — damage scales with gold count.', effectType: 'projectile', particleType: 'spark', damage: 75 },
  necromancer_v: { name: 'Raise Dead', description: 'Summons a skeleton minion for 10 seconds.', effectType: 'summon', particleType: 'trail', damage: 125 },
  iron_dwarf: { name: 'Forge Hammer', description: 'A smith-hammer strike that grants self super-armor.', effectType: 'aoe', particleType: 'wave', damage: 90 },
  spirit_elf: { name: 'Spirit Phase', description: 'Briefly becomes untargetable and counter-attacks.', effectType: 'buff', particleType: 'circle', damage: 110 },
  dark_paladin: { name: 'Unholy Smite', description: 'A corrupt smite that heals self on hit.', effectType: 'debuff', particleType: 'trail', damage: 135 },
  forest_warden: { name: 'Root Prison', description: 'Roots the target in place for 3 seconds.', effectType: 'debuff', particleType: 'trail', damage: 100 },
  storm_mage: { name: 'Chain Lightning', description: 'Forks to 4 targets, each dealing diminishing damage.', effectType: 'aoe', particleType: 'beam', damage: 120 },
  frost_giant_f: { name: 'Glacier Slam', description: 'Smashes an ice-fist into the ground for a frozen shockwave.', effectType: 'aoe', particleType: 'beam', damage: 175 },
  demon_knight_v: { name: 'Hellblade', description: 'A cursed sword arc that burns in black flame.', effectType: 'aoe', particleType: 'explosion', damage: 120 },

  // Cosmic / Mythic
  phoenix_lord: { name: 'Rebirth Flame', description: 'Dies spectacularly, reviving with 50% HP on knockout.', effectType: 'buff', particleType: 'explosion', damage: 140 },
  cosmic_warden: { name: 'Starwarden Spiral', description: 'A cosmic vortex that pulls and crushes.', effectType: 'aoe', particleType: 'spark', damage: 150 },
  void_emperor: { name: 'Null Crush', description: 'Erases a zone in front for 2 seconds.', effectType: 'aoe', particleType: 'wave', damage: 170 },
  dragon_god: { name: 'Celestial Roar', description: 'A reality-splitting dragon roar that pierces planes.', effectType: 'aoe', particleType: 'wave', damage: 180 },
  shadow_reaper: { name: 'Soul Scythe', description: 'A scythe-swing that collects souls on kill.', effectType: 'aoe', particleType: 'trail', damage: 160 },
  golden_warrior: { name: 'Gilded Combo', description: 'Every hit in this combo costs coin but deals +50%.', effectType: 'aoe', particleType: 'spark', damage: 155 },
  celestial_titan: { name: 'Astral Smash', description: 'A falling-star fist that shakes the stage.', effectType: 'aoe', particleType: 'explosion', damage: 165 },
  omega_wraith: { name: 'Omega Reap', description: 'Marks all enemies for death in 6 seconds.', effectType: 'debuff', particleType: 'trail', damage: 180 },
  time_weaver: { name: 'Temporal Loop', description: 'Rewinds your position 2 seconds into the past.', effectType: 'buff', particleType: 'circle', damage: 120 },
  shadow_emperor: { name: 'Night Reign', description: 'Darkens the arena; enemies miss 50% of attacks.', effectType: 'debuff', particleType: 'trail', damage: 140 },
  world_breaker: { name: 'Worldshatter', description: 'Fractures the ground in a massive radius.', effectType: 'aoe', particleType: 'wave', damage: 190 },
  eternal_guardian: { name: 'Eternal Ward', description: 'Immortal for 5 seconds, cannot be KO.', effectType: 'buff', particleType: 'circle', damage: 0 },
  void_walker: { name: 'Void Step', description: 'Phases out and reappears flanking, striking twice.', effectType: 'dash', particleType: 'trail', damage: 150 },
  storm_emperor: { name: 'Sovereign Storm', description: 'Summons a personal thunderstorm around you.', effectType: 'aoe', particleType: 'beam', damage: 155 },
  demon_slayer: { name: 'Sun Breathing', description: 'A dawn-colored blade arc that burns demon-types.', effectType: 'aoe', particleType: 'explosion', damage: 160 },
  berserker_king: { name: 'King Rampage', description: 'Attack power +100% for 6 seconds but defense halved.', effectType: 'buff', particleType: 'explosion', damage: 130 },
  gravity_lord: { name: 'Gravity Well', description: 'Pulls enemies to a point then crushes them.', effectType: 'aoe', particleType: 'circle', damage: 160 },
  mirror_knight: { name: 'Mirror Strike', description: 'Returns 100% of the next hit received.', effectType: 'buff', particleType: 'spark', damage: 100 },
  chaos_demon: { name: 'Chaos Rift', description: 'Opens a rift that fires random elemental projectiles.', effectType: 'aoe', particleType: 'explosion', damage: 145 },

  // Heroes / Villains lowers
  jade_giant: { name: 'Gamma Slam', description: 'A two-fisted slam that cracks the ground wide.', effectType: 'aoe', particleType: 'wave', damage: 135 },
  steel_titan: { name: 'Steel Drive', description: 'A charge that flattens everything in its path.', effectType: 'dash', particleType: 'wave', damage: 125 },
  web_striker: { name: 'Spin-Kick Web', description: 'A web-tether kick that yanks the target down.', effectType: 'aoe', particleType: 'trail', damage: 95 },
  shadow_bat: { name: 'Batswarm', description: 'Releases a swarm of bats that flanks the target.', effectType: 'summon', particleType: 'trail', damage: 105 },
  thunder_hammer: { name: 'Hammer of Storms', description: 'A lightning-charged hammer smash.', effectType: 'aoe', particleType: 'beam', damage: 120 },
  dark_sovereign: { name: 'Sovereign Decree', description: 'Stuns all enemies for 2 seconds in a wide ring.', effectType: 'debuff', particleType: 'wave', damage: 110 },
  mystic_sage: { name: 'Arcane Surge', description: 'Regenerates energy on hit and grants a free cast.', effectType: 'buff', particleType: 'circle', damage: 85 },
  blood_queen: { name: 'Sanguine Feast', description: 'Every hit in this combo steals HP.', effectType: 'debuff', particleType: 'trail', damage: 120 },
  death_reaper: { name: 'Soul Claim', description: 'Fear-pulses the target for 2 seconds.', effectType: 'debuff', particleType: 'wave', damage: 130 },
  neon_ghost: { name: 'Phase Dash', description: 'Dashes through the target without taking damage.', effectType: 'dash', particleType: 'trail', damage: 115 },
  vampire_lord: { name: 'Nightfeast', description: 'A three-hit bite combo that drains HP fast.', effectType: 'aoe', particleType: 'trail', damage: 115 },
  sun_god: { name: 'Sunfire Halo', description: 'A burning halo rotates around you, damaging on contact.', effectType: 'buff', particleType: 'explosion', damage: 130 },
  kraken_lord: { name: 'Tentacle Grasp', description: 'Summons tentacles to trap and crush the target.', effectType: 'aoe', particleType: 'trail', damage: 140 },
  nature_spirit: { name: 'Bloom Ward', description: 'Grows healing flowers that restore HP over time.', effectType: 'buff', particleType: 'circle', damage: 90 },
  plague_doctor: { name: 'Miasma Cloud', description: 'A poisonous cloud that weakens enemies.', effectType: 'debuff', particleType: 'trail', damage: 110 },
  star_warrior: { name: 'Starcaster', description: 'A beam of starlight that chains between foes.', effectType: 'aoe', particleType: 'beam', damage: 135 },
  titan_breaker: { name: 'Titan Cleaver', description: 'A two-handed overhead that cleaves armor.', effectType: 'aoe', particleType: 'wave', damage: 145 },
  wraith_queen: { name: 'Wraithbind', description: 'Summons ghost-chains that root enemies.', effectType: 'debuff', particleType: 'trail', damage: 125 },
  ancient_dragon: { name: 'Primal Breath', description: 'A wide dragon-breath cone of primal flame.', effectType: 'aoe', particleType: 'explosion', damage: 150 },
  shadow_ninja: { name: 'Shuriken Storm', description: 'Unleashes a storm of spinning blades in all directions.', effectType: 'aoe', particleType: 'spark', damage: 100 },
  iron_golem: { name: 'Golem Fist', description: 'A slow but devastating stone fist strike.', effectType: 'aoe', particleType: 'wave', damage: 135 },
  phoenix_dancer: { name: 'Pyrocircle', description: 'Dances within a ring of fire that damages all nearby.', effectType: 'aoe', particleType: 'explosion', damage: 115 },
  jungle_predator: { name: 'Hunter Leap', description: 'A lunge-pounce with bonus damage from above.', effectType: 'dash', particleType: 'trail', damage: 115 },
  cosmic_knight: { name: 'Starguard Slam', description: 'A shield slam powered by cosmic weight.', effectType: 'aoe', particleType: 'spark', damage: 120 },
  demon_hunter: { name: 'Hunter Mark', description: 'Marks a target for execution below 25% HP.', effectType: 'debuff', particleType: 'trail', damage: 125 },
  war_machine: { name: 'Missile Salvo', description: 'Launches a salvo of heat-seeking missiles.', effectType: 'projectile', particleType: 'explosion', damage: 130 },
  psychic_blade: { name: 'Psi-Slash', description: 'A mind-blade that bypasses physical defense.', effectType: 'projectile', particleType: 'spark', damage: 115 },
  void_stalker: { name: 'Void Ambush', description: 'Vanishes and strikes from the void for double damage.', effectType: 'dash', particleType: 'trail', damage: 140 },
  ghost_samurai: { name: 'Ghost Iai', description: 'A spectral sword-draw that passes through armor.', effectType: 'dash', particleType: 'circle', damage: 130 },
  wolf_stalker: { name: 'Pack Frenzy', description: 'Increases attack speed and bleed chance.', effectType: 'buff', particleType: 'trail', damage: 85 },
  iron_bear: { name: 'Ursa Slam', description: 'A heavy ground pound that stuns.', effectType: 'aoe', particleType: 'wave', damage: 140 },
  serpent_sage: { name: 'Venom Cloud', description: 'Creates a poisonous area of effect.', effectType: 'debuff', particleType: 'trail', damage: 110 },
  rune_blade: { name: 'Arcane Slash', description: 'A magical sword arc that restores energy.', effectType: 'projectile', particleType: 'spark', damage: 120 },
  spirit_dancer: { name: 'Spectral Waltz', description: 'A multi-hit dance that avoids projectiles.', effectType: 'aoe', particleType: 'circle', damage: 115 },
  hex_witch: { name: 'Cursed Bolt', description: 'Fires a hex that reduces enemy defense.', effectType: 'projectile', particleType: 'trail', damage: 105 },
  ember_fist: { name: 'Spark Punch', description: 'A rapid series of burning jabs.', effectType: 'aoe', particleType: 'explosion', damage: 95 },
  tide_slayer: { name: 'Wave Cutter', description: 'A water-bladed strike that pushes back.', effectType: 'projectile', particleType: 'wave', damage: 125 },
  boulder_monk: { name: 'Stone Palm', description: 'A heavy palm strike that ignores knockback.', effectType: 'projectile', particleType: 'wave', damage: 130 },
  star_ranger: { name: 'Cosmic Snipe', description: 'A long-range star-bolt.', effectType: 'projectile', particleType: 'beam', damage: 145 },
  void_lurker: { name: 'Null Strike', description: 'A void-powered dash that silences.', effectType: 'dash', particleType: 'trail', damage: 135 },
  pulsar_knight_v2: { name: 'Gamma Pulse', description: 'A radial burst of radiation.', effectType: 'aoe', particleType: 'explosion', damage: 155 },
  nano_blade: { name: 'Digital Rend', description: 'Nano-machines carve the target from within.', effectType: 'debuff', particleType: 'spark', damage: 115 },
  cyber_strike: { name: 'Neural Overload', description: 'A high-speed combo that drains energy.', effectType: 'aoe', particleType: 'beam', damage: 110 },
  shock_glove: { name: 'Tesla Punch', description: 'A punch that chains lightning to nearby foes.', effectType: 'projectile', particleType: 'beam', damage: 105 },
  imp_lord: { name: 'Hellish Swarm', description: 'Summons minor imps to distract and damage.', effectType: 'summon', particleType: 'explosion', damage: 120 },
  shadow_fiend: { name: 'Soul Feast', description: 'Drains HP in a wide area around the user.', effectType: 'aoe', particleType: 'trail', damage: 130 },
  hellfire_scout: { name: 'Brimstone Dash', description: 'Leaves a trail of fire while dashing.', effectType: 'dash', particleType: 'explosion', damage: 115 },
  jade_blade: { name: 'Emerald Slash', description: 'A green-energy arc that heals on hit.', effectType: 'projectile', particleType: 'spark', damage: 110 },
  crimson_fang: { name: 'Blood Lunge', description: 'A fast lunge that restores HP.', effectType: 'dash', particleType: 'trail', damage: 125 },
  silver_wolf_ronin: { name: 'Silver Flash', description: 'A lightning-fast draw that ignores armor.', effectType: 'dash', particleType: 'beam', damage: 140 },
  aqua_guard: { name: 'Bubble Shield', description: 'A defensive barrier that reflects projectiles.', effectType: 'buff', particleType: 'circle', damage: 0 },
  pyro_punch: { name: 'Magma Haymaker', description: 'A fire-infused punch that creates a lava pool.', effectType: 'aoe', particleType: 'explosion', damage: 135 },
  gale_force: { name: 'Tornado Kick', description: 'A spinning kick that launches enemies.', effectType: 'aoe', particleType: 'wave', damage: 110 },
  plague_doctor_v2: { name: 'Miasma Breath', description: 'A cone of poisonous gas.', effectType: 'debuff', particleType: 'trail', damage: 120 },
  iron_tyrant: { name: 'Iron Mandate', description: 'Increases own defense and knockback.', effectType: 'buff', particleType: 'wave', damage: 90 },
  night_stalker: { name: 'Nocturnal Hunt', description: 'Becomes invisible and gains crit chance.', effectType: 'buff', particleType: 'trail', damage: 130 },
  cyber_samurai_anime: { name: 'Hacker Slice', description: 'A glitchy strike that teleports the target.', effectType: 'debuff', particleType: 'spark', damage: 115 },
  ghost_student: { name: 'Phantom Lecture', description: 'A spectral wave that reduces energy regen.', effectType: 'debuff', particleType: 'circle', damage: 85 },
  lunar_hero_anime: { name: 'Moonlight Edge', description: 'A crescent moon beam of light.', effectType: 'projectile', particleType: 'beam', damage: 140 },
  tiger_blade: { name: 'Feline Pounce', description: 'A pouncing slash that stuns.', effectType: 'dash', particleType: 'trail', damage: 120 },
  thunder_eagle: { name: 'Sky Bolt', description: 'Fires lightning from above.', effectType: 'projectile', particleType: 'beam', damage: 135 },
  jade_tortoise: { name: 'Shell Barrier', description: 'Becomes immune to knockback for 5s.', effectType: 'buff', particleType: 'wave', damage: 0 },
  blood_wolf: { name: 'Sanguine Howl', description: 'Buffs attack and life-steal.', effectType: 'buff', particleType: 'trail', damage: 130 },
  oracle_blade: { name: 'Foresight Strike', description: 'A strike that cannot be dodged.', effectType: 'projectile', particleType: 'spark', damage: 125 },
  dreamweaver: { name: 'Nightmare Spiral', description: 'Confuses enemies in a spiral area.', effectType: 'debuff', particleType: 'circle', damage: 110 },
  soul_binder: { name: 'Ether Chains', description: 'Roots enemies in place.', effectType: 'debuff', particleType: 'trail', damage: 95 },
  alchemy_knight: { name: 'Transmute Armor', description: 'Converts energy into temporary HP.', effectType: 'buff', particleType: 'spark', damage: 0 },
  cyclone_dancer: { name: 'Wind Dance', description: 'A multi-hit spinning combo.', effectType: 'aoe', particleType: 'wave', damage: 120 },
  blizzard_knight: { name: 'Frost Charge', description: 'A freezing charge that slows.', effectType: 'dash', particleType: 'beam', damage: 115 },
  magma_fist: { name: 'Volcanic Impact', description: 'A heavy punch that causes an explosion.', effectType: 'aoe', particleType: 'explosion', damage: 140 },
  thunder_monk_rare: { name: 'Static Palm', description: 'A palm strike that stuns.', effectType: 'projectile', particleType: 'beam', damage: 105 },
  nebula_dancer: { name: 'Star Dance', description: 'A graceful multi-hit combo with star particles.', effectType: 'aoe', particleType: 'spark', damage: 130 },
  dark_star: { name: 'Singularity', description: 'A black hole that pulls and damages.', effectType: 'aoe', particleType: 'spark', damage: 155 },
  quasar_blade: { name: 'Starlight Slash', description: 'A beam of energy that pierces all.', effectType: 'projectile', particleType: 'beam', damage: 165 },
  mech_soldier: { name: 'Railgun Shot', description: 'A powerful piercing shot.', effectType: 'projectile', particleType: 'beam', damage: 145 },
  plasma_cutter: { name: 'Plasma Burst', description: 'A radial wave of plasma.', effectType: 'aoe', particleType: 'beam', damage: 135 },
  overclocked: { name: 'Turbo Mode', description: 'Increases all stats for 5s.', effectType: 'buff', particleType: 'trail', damage: 0 },
  chaos_herald: { name: 'Entropy Blast', description: 'A random elemental explosion.', effectType: 'aoe', particleType: 'explosion', damage: 150 },
  bone_reaper: { name: 'Ossuary Reap', description: 'A scythe swing that restores health on kill.', effectType: 'aoe', particleType: 'trail', damage: 130 },
  void_imp: { name: 'Nether Spit', description: 'A void projectile that debuffs attack.', effectType: 'projectile', particleType: 'trail', damage: 85 },
  obsidian_ronin: { name: 'Volcanic Slash', description: 'A burning sword draw.', effectType: 'dash', particleType: 'explosion', damage: 140 },
  gold_samurai: { name: 'Gilded Blade', description: 'A strike that yields extra gold on hit.', effectType: 'projectile', particleType: 'spark', damage: 120 },
  thunder_blade_legend: { name: 'Heavenly Bolt', description: 'A lightning strike from the gods.', effectType: 'aoe', particleType: 'beam', damage: 180 },
  sand_wanderer: { name: 'Sand Vortex', description: 'A blinding sandstorm.', effectType: 'debuff', particleType: 'wave', damage: 95 },
  shield_hero: { name: 'Invincible Shield', description: 'Reflects all damage for 3s.', effectType: 'buff', particleType: 'circle', damage: 0 },
  titan_fist_rare: { name: 'Titan Punch', description: 'A massive punch with huge knockback.', effectType: 'projectile', particleType: 'wave', damage: 150 },
  quicksilver_hero: { name: 'Silver Streak', description: 'A dash-attack at light speed.', effectType: 'dash', particleType: 'trail', damage: 145 },
  venom_lord: { name: 'Toxic Throne', description: 'Creates a large poisonous zone.', effectType: 'aoe', particleType: 'trail', damage: 160 },
  thunder_thief: { name: 'Electric Heist', description: 'Steals energy from the target.', effectType: 'debuff', particleType: 'beam', damage: 80 },
  mind_breaker: { name: 'Psychic Crush', description: 'A mental wave that stuns and silences.', effectType: 'aoe', particleType: 'circle', damage: 140 },
  void_stalker_v2: { name: 'Void Hunter', description: 'A stronger void dash with armor pierce.', effectType: 'dash', particleType: 'trail', damage: 160 },
  hero_zero: { name: 'Blank Slate', description: 'Resets all enemy cooldowns.', effectType: 'debuff', particleType: 'spark', damage: 50 },
  gear_second_fighter: { name: 'Jet Pistol', description: 'A rapid stretching punch.', effectType: 'projectile', particleType: 'wave', damage: 155 },
  bankai_master: { name: 'Final Release', description: 'Massive stat boost and AOE slash.', effectType: 'buff', particleType: 'wave', damage: 190 },
  kirin: { name: 'Lightning Beast', description: 'Summons a lightning dragon.', effectType: 'projectile', particleType: 'beam', damage: 200 },
  black_panther_beast: { name: 'Primal Pounce', description: 'A kinetic-charged jump attack.', effectType: 'dash', particleType: 'explosion', damage: 165 },
  ancient_dragon_beast: { name: 'Eldritch Breath', description: 'Void-fire breath cone.', effectType: 'aoe', particleType: 'explosion', damage: 185 },
  arcane_lord: { name: 'Forbidden Sigil', description: 'A magical explosion that silences.', effectType: 'aoe', particleType: 'circle', damage: 175 },
  time_keeper: { name: 'Chronos Lock', description: 'Freezes time for the target.', effectType: 'debuff', particleType: 'circle', damage: 100 },
  soul_weaver: { name: 'Fate Threads', description: 'Links enemies to share damage.', effectType: 'debuff', particleType: 'trail', damage: 130 },
  storm_titan_epic: { name: 'Tempest Hammer', description: 'A massive hammer smash with lightning.', effectType: 'aoe', particleType: 'beam', damage: 190 },
  volcanic_emperor: { name: 'Magma Command', description: 'Summons lava from the ground.', effectType: 'aoe', particleType: 'explosion', damage: 180 },
  arctic_sovereign: { name: 'Permafrost Shield', description: 'Increases defense and slows attackers.', effectType: 'buff', particleType: 'beam', damage: 0 },
  singularity_epic: { name: 'Event Horizon', description: 'A black hole that destroys all projectiles.', effectType: 'aoe', particleType: 'spark', damage: 170 },
  nova_burst: { name: 'Supernova', description: 'A massive light explosion.', effectType: 'aoe', particleType: 'explosion', damage: 185 },
  dark_energy_fighter: { name: 'Dark Matter Blast', description: 'A beam of dark energy.', effectType: 'projectile', particleType: 'beam', damage: 175 },
  ultra_mech: { name: 'Omega Cannon', description: 'The ultimate mechanical beam.', effectType: 'projectile', particleType: 'beam', damage: 200 },
  nano_swarm: { name: 'Nano Cloud', description: 'A cloud of nanites that heals self and damages foes.', effectType: 'aoe', particleType: 'spark', damage: 140 },
  quantum_blade_epic: { name: 'Blink Slash', description: 'A multi-hit teleport combo.', effectType: 'dash', particleType: 'spark', damage: 180 },
  inferno_lord: { name: 'Hellfire Pillar', description: 'A massive pillar of fire.', effectType: 'aoe', particleType: 'explosion', damage: 195 },
  sin_eater: { name: 'Judgment Blade', description: 'Deals damage based on enemy missing HP.', effectType: 'projectile', particleType: 'trail', damage: 150 },
  abyssal_knight: { name: 'Void Shield', description: 'Absorbs damage and releases it in a burst.', effectType: 'buff', particleType: 'circle', damage: 130 },
  twilight_ronin: { name: 'Eclipse Strike', description: 'A strike that blends light and shadow.', effectType: 'dash', particleType: 'spark', damage: 165 },
  jade_emperor_epic: { name: 'Celestial Mandate', description: 'Stuns all enemies on screen.', effectType: 'debuff', particleType: 'beam', damage: 140 },
  supreme_hero: { name: 'Final Justice', description: 'A powerful punch that creates a shockwave.', effectType: 'aoe', particleType: 'explosion', damage: 190 },
  titan_crusher: { name: 'World Breaker', description: 'Massive AOE ground smash.', effectType: 'aoe', particleType: 'wave', damage: 200 },
  overlord_villain: { name: 'Despair Aura', description: 'Decreases all enemy stats.', effectType: 'debuff', particleType: 'trail', damage: 120 },
  ultra_instinct_fighter: { name: 'Autonomous Strike', description: 'A series of perfect counter-attacks.', effectType: 'buff', particleType: 'circle', damage: 180 },
  nen_master: { name: 'Aura Burst', description: 'Releases a burst of life energy.', effectType: 'aoe', particleType: 'spark', damage: 165 },
  zeus_champion: { name: 'Master Bolt', description: 'The ultimate lightning projectile.', effectType: 'projectile', particleType: 'beam', damage: 195 },
  titan_god: { name: 'Earthen Grasp', description: 'Summons giant hands from the earth.', effectType: 'aoe', particleType: 'wave', damage: 185 },
  void_dragon: { name: 'Event Horizon Breath', description: 'A black hole breath weapon.', effectType: 'aoe', particleType: 'spark', damage: 200 },
  phoenix_reborn: { name: 'Eternal Flame', description: 'Complete heal and massive AOE explosion.', effectType: 'buff', particleType: 'explosion', damage: 180 },
  shadow_god_legend: { name: 'Oblivion Strike', description: 'A strike that erases all enemy buffs.', effectType: 'debuff', particleType: 'trail', damage: 190 },
  storm_emperor_legend: { name: 'Wrath of the Heavens', description: 'A constant storm of lightning and wind.', effectType: 'aoe', particleType: 'beam', damage: 195 },
  blood_titan: { name: 'Crimson Cataclysm', description: 'A blood-fueled explosion of power.', effectType: 'aoe', particleType: 'explosion', damage: 200 },
  crystal_sovereign: { name: 'Prismatic Beam', description: 'A giant beam that refracts to all foes.', effectType: 'projectile', particleType: 'spark', damage: 190 },
  machine_god: { name: 'Deus Ex Machina', description: 'A divine laser from the orbital platform.', effectType: 'projectile', particleType: 'beam', damage: 200 },
  demon_emperor: { name: 'Hell Dominance', description: 'Forces enemies to attack each other.', effectType: 'debuff', particleType: 'explosion', damage: 150 },
  ancient_one_legend: { name: 'Reality Warp', description: 'Changes the battlefield physics.', effectType: 'buff', particleType: 'circle', damage: 160 },
  frost_god: { name: 'Absolute Zero', description: 'Freezes everything on screen for 5s.', effectType: 'debuff', particleType: 'beam', damage: 175 },
  celestial_warrior: { name: 'Star-Fall', description: 'Summons meteors from the heavens.', effectType: 'aoe', particleType: 'explosion', damage: 190 },
  shadow_titan_legend: { name: 'Dark Matter Smash', description: 'A smash that creates a black hole.', effectType: 'aoe', particleType: 'spark', damage: 200 },
  omega_phoenix: { name: 'Omega Flare', description: 'A white-hot explosion of ultimate rebirth.', effectType: 'aoe', particleType: 'explosion', damage: 250 },
};

const _cache: Record<string, SkinAbility> = {};
let _builtAll = false;

function buildSkinAbility(skin: Skin): SkinAbility {
  const c = CURATED[skin.id] || {};
  const effect = (c.effectType || pickEffect(skin)) as AbilityEffect;
  const particle = (c.particleType || pickParticle(skin)) as ParticleType;
  const tier = skin.tier as string;
  const damage = c.damage !== undefined ? c.damage : (TIER_DAMAGE[tier] || 80);
  const cooldown = c.cooldown !== undefined ? c.cooldown : (TIER_COOLDOWN[tier] || 10);
  const count = TIER_PARTICLES[tier] || 24;
  const verb = VERBS[hash(skin.id) % VERBS.length];
  const name = c.name || `${skin.name}'s ${verb}`;
  const description = c.description || `${skin.name} unleashes a signature ${verb.toLowerCase()} fueled by ${(skin.passive && skin.passive.name) || 'raw power'}.`;
  const animationKey = (skin.specials && skin.specials[0]) || 'dashStrike';
  return {
    skinId: skin.id,
    name,
    description,
    damage,
    cooldown,
    effectType: effect,
    particleType: particle,
    particleCount: Math.max(20, count),
    soundKey: pickSound(effect),
    animationKey,
    screenShake: damage > 80,
    slowMoFrame: damage >= 130,
  };
}

export function getSkinAbility(skinId: string): SkinAbility {
  if (_cache[skinId]) return _cache[skinId];
  const skin = SKINS.find(s => s.id === skinId);
  if (!skin) {
    return {
      skinId, name: 'Unknown Strike', description: 'A generic strike.', damage: 50, cooldown: 10,
      effectType: 'projectile', particleType: 'spark', particleCount: 20,
      soundKey: 'whoosh', animationKey: 'dashStrike', screenShake: false, slowMoFrame: false,
    };
  }
  return _cache[skinId] = buildSkinAbility(skin);
}

export function getAllSkinAbilities(): Record<string, SkinAbility> {
  if (!_builtAll) {
    for (const s of SKINS) if (!_cache[s.id]) _cache[s.id] = buildSkinAbility(s);
    _builtAll = true;
  }
  return _cache;
}

export function verifySkinAbilities(): { duplicates: string[]; missing: string[]; total: number } {
  const all = getAllSkinAbilities();
  const seen = new Map<string, string>();
  const duplicates: string[] = [];
  const missing: string[] = [];
  for (const skin of SKINS) {
    const ab = all[skin.id];
    if (!ab) { missing.push(skin.id); continue; }
    const key = ab.name.toLowerCase();
    if (seen.has(key)) duplicates.push(`${skin.id} ↔ ${seen.get(key)} (${ab.name})`);
    else seen.set(key, skin.id);
  }
  return { duplicates, missing, total: SKINS.length };
}

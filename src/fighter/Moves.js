// ── Move / Animation Definitions ────────────────────────────────
// Each move has: name, frames (pose keyframes + hitboxes), and metadata

const PI = Math.PI;
const HALF = PI / 2;

// ── IDLE / MOVEMENT ANIMATIONS ──

export const IDLE = {
  name: 'idle',
  loop: true,
  frames: [
    {
      pose: {
        spine: -HALF - 0.05,
        neck: -HALF,
        upperArmL: -PI * 0.6, forearmL: -0.4,
        upperArmR: -PI * 0.35, forearmR: -0.6,
        upperLegL: HALF - 0.08, lowerLegL: HALF + 0.03,
        upperLegR: HALF + 0.08, lowerLegR: HALF - 0.03,
      },
      duration: 800,
    },
    {
      pose: {
        spine: -HALF - 0.08,
        upperArmL: -PI * 0.58, forearmL: -0.35,
        upperArmR: -PI * 0.37, forearmR: -0.55,
        upperLegL: HALF - 0.06, lowerLegL: HALF + 0.05,
        upperLegR: HALF + 0.06, lowerLegR: HALF - 0.05,
      },
      duration: 800,
    },
  ],
};

export const WALK_FORWARD = {
  name: 'walkForward',
  loop: true,
  frames: [
    {
      pose: {
        spine: -HALF - 0.06,
        upperArmL: -PI * 0.7, forearmL: -0.3,
        upperArmR: -PI * 0.2, forearmR: -0.5,
        upperLegL: HALF - 0.5, lowerLegL: HALF + 0.4,
        upperLegR: HALF + 0.4, lowerLegR: HALF - 0.2,
      },
      duration: 250,
      offsetX: 3,
    },
    {
      pose: {
        upperArmL: -PI * 0.3, forearmL: -0.5,
        upperArmR: -PI * 0.6, forearmR: -0.3,
        upperLegL: HALF + 0.4, lowerLegL: HALF - 0.2,
        upperLegR: HALF - 0.5, lowerLegR: HALF + 0.4,
      },
      duration: 250,
      offsetX: 3,
    },
  ],
};

export const WALK_BACKWARD = {
  name: 'walkBackward',
  loop: true,
  frames: [
    {
      pose: {
        spine: -HALF + 0.05,
        upperArmL: -PI * 0.5, forearmL: -0.4,
        upperArmR: -PI * 0.4, forearmR: -0.5,
        upperLegL: HALF + 0.3, lowerLegL: HALF - 0.15,
        upperLegR: HALF - 0.35, lowerLegR: HALF + 0.3,
      },
      duration: 300,
      offsetX: -2,
    },
    {
      pose: {
        upperLegL: HALF - 0.35, lowerLegL: HALF + 0.3,
        upperLegR: HALF + 0.3, lowerLegR: HALF - 0.15,
      },
      duration: 300,
      offsetX: -2,
    },
  ],
};

// ── ATTACK ANIMATIONS ──

export const LIGHT_PUNCH = {
  name: 'lightPunch',
  type: 'attack',
  sound: 'slash',
  frames: [
    {  // Windup
      pose: {
        spine: -HALF - 0.15,
        upperArmR: -PI * 0.1, forearmR: -1.2,
        upperArmL: -PI * 0.65, forearmL: -0.5,
      },
      duration: 80,
      easing: 'ease-out',
    },
    {  // Strike
      pose: {
        spine: -HALF + 0.1,
        upperArmR: 0.1, forearmR: 0.05,
        upperArmL: -PI * 0.7, forearmL: -0.3,
      },
      duration: 60,
      easing: 'ease-out',
      hitbox: { x: 25, y: -45, w: 50, h: 25 },
      hitStart: 0.1, hitEnd: 0.9,
      damage: 8,
      knockback: 3,
      hitstun: 180,
    },
    {  // Recovery
      pose: {
        spine: -HALF - 0.05,
        upperArmR: -PI * 0.3, forearmR: -0.4,
      },
      duration: 100,
    },
  ],
};

export const HEAVY_PUNCH = {
  name: 'heavyPunch',
  type: 'attack',
  sound: 'heavySlash',
  frames: [
    { // Big windup
      pose: {
        spine: -HALF - 0.3,
        upperArmR: -PI * 0.8, forearmR: -1.5,
        upperArmL: -PI * 0.5, forearmL: -0.6,
      },
      duration: 200,
    },
    { // Powerful strike
      pose: {
        spine: -HALF + 0.2,
        upperArmR: 0.3, forearmR: 0.1,
      },
      duration: 80,
      easing: 'ease-out',
      hitbox: { x: 20, y: -50, w: 60, h: 35 },
      hitStart: 0.05, hitEnd: 0.8,
      damage: 18,
      knockback: 8,
      hitstun: 350,
    },
    { // Recovery
      pose: {
        spine: -HALF - 0.05,
        upperArmR: -PI * 0.35, forearmR: -0.5,
      },
      duration: 250,
    },
  ],
};

export const LIGHT_KICK = {
  name: 'lightKick',
  type: 'attack',
  sound: 'kick',
  frames: [
    { // Windup — lift leg
      pose: {
        spine: -HALF - 0.1,
        upperLegR: HALF - 0.8, lowerLegR: HALF + 0.8,
      },
      duration: 80,
    },
    { // Extend kick
      pose: {
        spine: -HALF + 0.05,
        upperLegR: 0.3, lowerLegR: 0.1,
      },
      duration: 70,
      easing: 'ease-out',
      hitbox: { x: 20, y: -10, w: 55, h: 25 },
      hitStart: 0.1, hitEnd: 0.85,
      damage: 10,
      knockback: 5,
      hitstun: 200,
    },
    { // Recovery
      pose: {
        upperLegR: HALF + 0.1, lowerLegR: HALF,
      },
      duration: 120,
    },
  ],
};

export const HEAVY_KICK = {
  name: 'heavyKick',
  type: 'attack',
  sound: 'kick',
  frames: [
    { // Wind up — crouch and pull leg back
      pose: {
        spine: -HALF - 0.2,
        upperLegR: HALF + 0.3, lowerLegR: HALF + 0.6,
        upperLegL: HALF + 0.1, lowerLegL: HALF + 0.2,
      },
      duration: 180,
      offsetY: 5,
    },
    { // Roundhouse
      pose: {
        spine: -HALF + 0.15,
        upperLegR: -0.2, lowerLegR: -0.1,
        upperArmR: -PI * 0.2, upperArmL: -PI * 0.8,
      },
      duration: 90,
      easing: 'ease-out',
      hitbox: { x: 15, y: -20, w: 65, h: 35 },
      hitStart: 0.05, hitEnd: 0.85,
      damage: 22,
      knockback: 12,
      hitstun: 400,
    },
    { // Recovery
      pose: {
        spine: -HALF,
        upperLegR: HALF, lowerLegR: HALF,
      },
      duration: 280,
      offsetY: 0,
    },
  ],
};

export const UPPER_SLASH = {
  name: 'upperSlash',
  type: 'attack',
  sound: 'heavySlash',
  frames: [
    { // Crouch
      pose: {
        spine: -HALF + 0.1,
        upperArmR: PI * 0.3, forearmR: 0.2,
        upperLegL: HALF + 0.3, lowerLegL: HALF + 0.4,
        upperLegR: HALF + 0.2, lowerLegR: HALF + 0.3,
      },
      duration: 150,
      offsetY: 8,
    },
    { // Rising slash
      pose: {
        spine: -HALF - 0.3,
        upperArmR: -PI * 0.9, forearmR: -0.1,
        upperLegL: HALF - 0.2, lowerLegL: HALF,
        upperLegR: HALF - 0.1, lowerLegR: HALF,
      },
      duration: 80,
      easing: 'ease-out',
      hitbox: { x: 10, y: -70, w: 45, h: 60 },
      hitStart: 0.05, hitEnd: 0.9,
      damage: 15,
      knockback: 10,
      hitstun: 300,
      offsetY: -15,
    },
    { // Recovery
      pose: {
        spine: -HALF - 0.05,
        upperArmR: -PI * 0.4, forearmR: -0.5,
      },
      duration: 200,
      offsetY: 0,
    },
  ],
};

// ── SWORD-SPECIFIC ATTACKS ──

export const SWORD_SLASH = {
  name: 'swordSlash',
  type: 'attack',
  sound: 'slash',
  frames: [
    {
      pose: {
        spine: -HALF - 0.2,
        upperArmR: -PI * 0.85, forearmR: -0.8,
      },
      duration: 100,
    },
    {
      pose: {
        spine: -HALF + 0.1,
        upperArmR: 0.2, forearmR: 0.3,
      },
      duration: 70,
      easing: 'ease-out',
      hitbox: { x: 15, y: -55, w: 70, h: 40 },
      hitStart: 0.05, hitEnd: 0.85,
      damage: 14,
      knockback: 5,
      hitstun: 220,
    },
    {
      pose: { upperArmR: -PI * 0.35, forearmR: -0.5 },
      duration: 130,
    },
  ],
};

export const SWORD_HEAVY = {
  name: 'swordHeavy',
  type: 'attack',
  sound: 'heavySlash',
  frames: [
    {
      pose: {
        spine: -HALF - 0.35,
        upperArmR: -PI * 0.95, forearmR: -1.0,
        upperArmL: -PI * 0.7,
      },
      duration: 250,
    },
    {
      pose: {
        spine: -HALF + 0.25,
        upperArmR: 0.4, forearmR: 0.2,
      },
      duration: 90,
      easing: 'ease-out',
      hitbox: { x: 10, y: -60, w: 85, h: 50 },
      hitStart: 0.05, hitEnd: 0.8,
      damage: 28,
      knockback: 14,
      hitstun: 450,
    },
    {
      pose: { spine: -HALF, upperArmR: -PI * 0.3, forearmR: -0.4 },
      duration: 350,
    },
  ],
};

// ── DEFENSIVE ANIMATIONS ──

export const BLOCK = {
  name: 'block',
  type: 'defense',
  frames: [
    {
      pose: {
        spine: -HALF + 0.05,
        upperArmL: -PI * 0.45, forearmL: -1.3,
        upperArmR: -PI * 0.4, forearmR: -1.2,
        upperLegL: HALF + 0.1, lowerLegL: HALF + 0.15,
        upperLegR: HALF - 0.05, lowerLegR: HALF + 0.1,
      },
      duration: 80,
      easing: 'ease-out',
    },
    {
      pose: {}, // Hold
      duration: 600,
    },
    {
      pose: {
        upperArmL: -PI * 0.55, forearmL: -0.4,
        upperArmR: -PI * 0.35, forearmR: -0.5,
      },
      duration: 100,
    },
  ],
};

export const DODGE_BACK = {
  name: 'dodgeBack',
  type: 'defense',
  sound: 'dodge',
  frames: [
    {
      pose: {
        spine: -HALF + 0.2,
        upperLegL: HALF - 0.3, lowerLegL: HALF + 0.4,
        upperLegR: HALF + 0.2, lowerLegR: HALF + 0.3,
      },
      duration: 80,
      offsetX: -5,
    },
    {
      pose: {
        spine: -HALF + 0.3,
        upperLegL: HALF + 0.3, lowerLegL: HALF,
        upperLegR: HALF - 0.2, lowerLegR: HALF + 0.5,
      },
      duration: 120,
      offsetX: -30,
      offsetY: -10,
    },
    {
      pose: {},
      duration: 100,
      offsetX: -8,
      offsetY: 0,
    },
  ],
};

export const DODGE_FORWARD = {
  name: 'dodgeForward',
  type: 'defense',
  sound: 'dodge',
  frames: [
    {
      pose: {
        spine: -HALF - 0.3,
        upperLegL: HALF - 0.4, lowerLegL: HALF + 0.5,
        upperLegR: HALF + 0.3, lowerLegR: HALF - 0.1,
      },
      duration: 80,
      offsetX: 5,
    },
    {
      pose: {
        spine: -HALF - 0.15,
      },
      duration: 120,
      offsetX: 35,
      offsetY: -8,
    },
    {
      pose: {},
      duration: 100,
      offsetX: 5,
      offsetY: 0,
    },
  ],
};

// ── HIT / STAGGER ANIMATIONS ──

export const HIT_LIGHT = {
  name: 'hitLight',
  type: 'reaction',
  frames: [
    {
      pose: {
        spine: -HALF + 0.2,
        neck: -HALF + 0.15,
        upperArmL: -PI * 0.3, forearmL: -0.2,
        upperArmR: -PI * 0.2, forearmR: -0.3,
      },
      duration: 120,
      easing: 'ease-out',
    },
    {
      pose: {},
      duration: 150,
    },
  ],
};

export const HIT_HEAVY = {
  name: 'hitHeavy',
  type: 'reaction',
  frames: [
    {
      pose: {
        spine: -HALF + 0.35,
        neck: -HALF + 0.25,
        upperArmL: -PI * 0.15, forearmL: -0.1,
        upperArmR: -PI * 0.1, forearmR: -0.15,
        upperLegL: HALF + 0.15,
        upperLegR: HALF - 0.1,
      },
      duration: 80,
      easing: 'ease-out',
      offsetX: -5,
    },
    {
      pose: {
        spine: -HALF + 0.4,
      },
      duration: 150,
      offsetX: -12,
    },
    {
      pose: {},
      duration: 200,
      offsetX: 0,
    },
  ],
};

export const KNOCKDOWN = {
  name: 'knockdown',
  type: 'reaction',
  frames: [
    {
      pose: {
        spine: -0.3,
        neck: 0.1,
        upperArmL: PI * 0.3, forearmL: 0.2,
        upperArmR: PI * 0.2, forearmR: 0.1,
        upperLegL: PI * 0.35, lowerLegL: HALF + 0.5,
        upperLegR: PI * 0.25, lowerLegR: HALF + 0.3,
      },
      duration: 200,
      offsetX: -15,
      offsetY: 10,
    },
    { // On ground
      pose: {
        spine: 0.1,
        upperLegL: HALF + 0.8, lowerLegL: HALF + 0.2,
        upperLegR: HALF + 0.5, lowerLegR: HALF + 0.4,
      },
      duration: 500,
      offsetX: -20,
      offsetY: 20,
    },
    { // Get up
      pose: {
        spine: -HALF + 0.3,
        upperLegL: HALF + 0.3, lowerLegL: HALF + 0.4,
        upperLegR: HALF, lowerLegR: HALF + 0.3,
      },
      duration: 300,
      offsetX: -5,
      offsetY: 5,
    },
    { // Stand
      pose: {},
      duration: 200,
      offsetX: 0,
      offsetY: 0,
    },
  ],
};

// ── SPECIAL MOVES ──

export const SPECIAL_DASH_STRIKE = {
  name: 'dashStrike',
  type: 'special',
  sound: 'special',
  energyCost: 30,
  frames: [
    { // Crouch and pull back
      pose: {
        spine: -HALF - 0.4,
        upperArmR: -PI * 0.9, forearmR: -1.2,
        upperLegL: HALF + 0.4, lowerLegL: HALF + 0.5,
        upperLegR: HALF + 0.2, lowerLegR: HALF + 0.3,
      },
      duration: 200,
      offsetY: 8,
    },
    { // Dash forward with strike
      pose: {
        spine: -HALF + 0.15,
        upperArmR: 0.5, forearmR: 0.2,
        upperLegL: HALF - 0.6, lowerLegL: HALF + 0.3,
        upperLegR: HALF + 0.5, lowerLegR: HALF - 0.2,
      },
      duration: 80,
      easing: 'ease-out',
      hitbox: { x: 0, y: -50, w: 100, h: 45 },
      hitStart: 0.01, hitEnd: 0.95,
      damage: 30,
      knockback: 18,
      hitstun: 500,
      offsetX: 60,
      offsetY: -5,
    },
    { // Follow through
      pose: {
        spine: -HALF + 0.1,
        upperArmR: 0.3, forearmR: 0.5,
      },
      duration: 150,
      offsetX: 70,
      offsetY: 0,
    },
    { // Recovery
      pose: {},
      duration: 250,
      offsetX: 30,
      offsetY: 0,
    },
  ],
};

export const SPECIAL_SPIN_KICK = {
  name: 'spinKick',
  type: 'special',
  sound: 'special',
  energyCost: 25,
  frames: [
    { // Wind up
      pose: {
        spine: -HALF - 0.1,
        upperLegR: HALF + 0.2, lowerLegR: HALF + 0.5,
      },
      duration: 120,
    },
    { // Spin 1
      pose: {
        spine: -HALF + 0.2,
        upperLegR: -0.3, lowerLegR: -0.2,
        upperArmR: 0.5, upperArmL: -PI - 0.5,
      },
      duration: 80,
      easing: 'ease-out',
      hitbox: { x: 10, y: -30, w: 70, h: 40 },
      hitStart: 0.1, hitEnd: 0.9,
      damage: 18,
      knockback: 8,
      hitstun: 250,
    },
    { // Spin 2
      pose: {
        spine: -HALF - 0.1,
        upperLegL: -0.2, lowerLegL: -0.1,
        upperLegR: HALF, lowerLegR: HALF,
      },
      duration: 80,
      easing: 'ease-out',
      hitbox: { x: 10, y: -25, w: 65, h: 35 },
      hitStart: 0.1, hitEnd: 0.9,
      damage: 22,
      knockback: 14,
      hitstun: 350,
    },
    { // Recovery
      pose: {},
      duration: 200,
    },
  ],
};

export const SPECIAL_SHADOW_WAVE = {
  name: 'shadowWave',
  type: 'special',
  sound: 'special',
  energyCost: 40,
  frames: [
    { // Charge
      pose: {
        spine: -HALF - 0.15,
        upperArmR: -PI * 0.5, forearmR: -PI * 0.3,
        upperArmL: -PI * 0.5, forearmL: -PI * 0.3,
      },
      duration: 300,
      offsetY: -3,
    },
    { // Release
      pose: {
        spine: -HALF + 0.1,
        upperArmR: 0.2, forearmR: 0.1,
        upperArmL: -PI + 0.2, forearmL: 0.1,
      },
      duration: 60,
      easing: 'ease-out',
      hitbox: { x: 0, y: -55, w: 120, h: 50 },
      hitStart: 0.01, hitEnd: 0.99,
      damage: 35,
      knockback: 20,
      hitstun: 500,
    },
    { // Recovery
      pose: {},
      duration: 400,
      offsetY: 0,
    },
  ],
};

// ── Compile move sets for weapon types ──

export const MOVE_SETS = {
  fists: {
    light: LIGHT_PUNCH,
    heavy: HEAVY_PUNCH,
    kick: LIGHT_KICK,
    heavyKick: HEAVY_KICK,
    up: UPPER_SLASH,
  },
  sword: {
    light: SWORD_SLASH,
    heavy: SWORD_HEAVY,
    kick: LIGHT_KICK,
    heavyKick: HEAVY_KICK,
    up: UPPER_SLASH,
  },
  spear: {
    light: LIGHT_PUNCH,   // Will be overridden with reach
    heavy: HEAVY_PUNCH,
    kick: LIGHT_KICK,
    heavyKick: HEAVY_KICK,
    up: UPPER_SLASH,
  },
};

export const SPECIAL_MOVES = {
  dashStrike: SPECIAL_DASH_STRIKE,
  spinKick: SPECIAL_SPIN_KICK,
  shadowWave: SPECIAL_SHADOW_WAVE,
};

export const DEFENSE_MOVES = {
  block: BLOCK,
  dodgeBack: DODGE_BACK,
  dodgeForward: DODGE_FORWARD,
};

// ── AERIAL ATTACKS ──

export const JUMP_KICK = {
  name: 'jumpKick',
  type: 'attack',
  sound: 'kick',
  frames: [
    { // Windup in air — tuck legs
      pose: {
        spine: -HALF - 0.15,
        upperArmL: -PI * 0.8, forearmL: -0.2,
        upperArmR: -PI * 0.2, forearmR: -0.3,
        upperLegR: 0.2, lowerLegR: 0.1,
        upperLegL: HALF + 0.3, lowerLegL: HALF + 0.5,
      },
      duration: 60,
    },
    { // Extended kick — legs forward, arms back
      pose: {
        spine: -HALF + 0.1,
        upperArmL: -PI * 0.9, forearmL: -0.4,
        upperArmR: -PI * 0.8, forearmR: -0.3,
        upperLegR: -0.1, lowerLegR: 0.05,
        upperLegL: HALF + 0.4, lowerLegL: HALF + 0.2,
      },
      duration: 80,
      easing: 'ease-out',
      hitbox: { x: 20, y: -30, w: 60, h: 35 },
      hitStart: 0.05, hitEnd: 0.9,
      damage: 25,
      knockback: 15,
      hitstun: 350,
    },
    { // Recovery (still in air)
      pose: {
        spine: -HALF,
        upperArmR: -PI * 0.35, forearmR: -0.5,
        upperLegR: HALF, lowerLegR: HALF,
      },
      duration: 100,
    },
  ],
};

export const DIVE_ATTACK = {
  name: 'diveAttack',
  type: 'attack',
  sound: 'heavySlash',
  launcher: true,  // marks this as a launcher for juggle system
  frames: [
    { // Raise weapon/fist overhead
      pose: {
        spine: -HALF - 0.4,
        upperArmR: -PI * 0.95, forearmR: -0.3,
        upperArmL: -PI * 0.7, forearmL: -0.5,
        upperLegL: HALF + 0.2, lowerLegL: HALF + 0.3,
        upperLegR: HALF + 0.1, lowerLegR: HALF + 0.2,
      },
      duration: 80,
    },
    { // Diagonal downward strike
      pose: {
        spine: -HALF + 0.25,
        upperArmR: 0.4, forearmR: 0.3,
        upperArmL: -PI * 0.5, forearmL: -0.3,
        upperLegL: HALF - 0.2, lowerLegL: HALF + 0.1,
        upperLegR: HALF - 0.1, lowerLegR: HALF,
      },
      duration: 70,
      easing: 'ease-out',
      hitbox: { x: 15, y: -20, w: 55, h: 50 },
      hitStart: 0.05, hitEnd: 0.9,
      damage: 20,
      knockback: 12,
      hitstun: 300,
    },
    { // Recovery
      pose: {
        spine: -HALF,
        upperArmR: -PI * 0.35, forearmR: -0.5,
      },
      duration: 120,
    },
  ],
};

// ── PARRY STUN ANIMATION (played on attacker when parried) ──

export const PARRY_STUN = {
  name: 'parryStun',
  type: 'reaction',
  frames: [
    { // Recoil back
      pose: {
        spine: -HALF + 0.3,
        neck: -HALF + 0.2,
        upperArmL: -PI * 0.1, forearmL: 0.2,
        upperArmR: -PI * 0.1, forearmR: 0.2,
        upperLegL: HALF + 0.1,
        upperLegR: HALF - 0.1,
      },
      duration: 100,
      easing: 'ease-out',
      offsetX: -8,
    },
    { // Hold stunned
      pose: {},
      duration: 250,
      offsetX: -5,
    },
    { // Recover
      pose: {},
      duration: 150,
      offsetX: 0,
    },
  ],
};

// ── JUGGLE HIT REACTION (lighter, keeps target airborne) ──

export const HIT_JUGGLE = {
  name: 'hitJuggle',
  type: 'reaction',
  frames: [
    {
      pose: {
        spine: -HALF + 0.25,
        neck: -HALF + 0.2,
        upperArmL: -PI * 0.2, forearmL: -0.1,
        upperArmR: -PI * 0.15, forearmR: -0.2,
        upperLegL: HALF + 0.3, lowerLegL: HALF + 0.4,
        upperLegR: HALF + 0.2, lowerLegR: HALF + 0.3,
      },
      duration: 100,
      easing: 'ease-out',
    },
    {
      pose: {},
      duration: 150,
    },
  ],
};

export const REACTION_ANIMS = {
  hitLight: HIT_LIGHT,
  hitHeavy: HIT_HEAVY,
  knockdown: KNOCKDOWN,
  parryStun: PARRY_STUN,
  hitJuggle: HIT_JUGGLE,
};

// ── GRAB / THROW ANIMATIONS ──

export const GRAB_REACH = {
  name: 'grabReach',
  type: 'grab',
  frames: [
    { // Startup — arms reach forward
      pose: {
        spine: -HALF + 0.1,
        upperArmL: -PI * 0.2, forearmL: -0.3,
        upperArmR: -PI * 0.2, forearmR: -0.3,
        upperLegL: HALF + 0.1, lowerLegL: HALF + 0.1,
        upperLegR: HALF - 0.05, lowerLegR: HALF + 0.05,
      },
      duration: 150,
      easing: 'ease-out',
      offsetX: 5,
    },
  ],
};

export const GRAB_THROW = {
  name: 'grabThrow',
  type: 'grab',
  sound: 'heavySlash',
  frames: [
    { // Lift — grab and hoist
      pose: {
        spine: -HALF - 0.3,
        upperArmL: -PI * 0.8, forearmL: -0.5,
        upperArmR: -PI * 0.8, forearmR: -0.5,
        upperLegL: HALF + 0.15, lowerLegL: HALF + 0.2,
        upperLegR: HALF - 0.1, lowerLegR: HALF + 0.1,
      },
      duration: 180,
      easing: 'ease-out',
      offsetY: -5,
    },
    { // Slam down
      pose: {
        spine: -HALF + 0.3,
        upperArmR: 0.4, forearmR: 0.2,
        upperArmL: -PI + 0.3, forearmL: 0.1,
        upperLegL: HALF + 0.3, lowerLegL: HALF + 0.3,
        upperLegR: HALF + 0.1, lowerLegR: HALF + 0.2,
      },
      duration: 120,
      easing: 'ease-out',
      offsetX: 8,
      offsetY: 3,
    },
    { // Recovery
      pose: {},
      duration: 200,
      offsetX: 0,
      offsetY: 0,
    },
  ],
};

export const GRAB_WHIFF = {
  name: 'grabWhiff',
  type: 'grab',
  frames: [
    { // Reach and stumble
      pose: {
        spine: -HALF + 0.2,
        upperArmL: -PI * 0.1, forearmL: -0.1,
        upperArmR: -PI * 0.1, forearmR: -0.1,
        upperLegL: HALF - 0.2, lowerLegL: HALF + 0.3,
        upperLegR: HALF + 0.3, lowerLegR: HALF - 0.1,
      },
      duration: 150,
      easing: 'ease-out',
      offsetX: 10,
    },
    { // Stumble forward
      pose: {
        spine: -HALF + 0.3,
        upperArmL: -PI * 0.3, forearmL: -0.2,
        upperArmR: -PI * 0.2, forearmR: -0.2,
      },
      duration: 200,
      offsetX: 15,
    },
    { // Recover
      pose: {},
      duration: 180,
      offsetX: 0,
    },
  ],
};

export const GRAB_TECH = {
  name: 'grabTech',
  type: 'grab',
  frames: [
    { // Push apart
      pose: {
        spine: -HALF + 0.15,
        upperArmL: -PI * 0.3, forearmL: -0.8,
        upperArmR: -PI * 0.3, forearmR: -0.8,
        upperLegL: HALF - 0.2, lowerLegL: HALF + 0.2,
        upperLegR: HALF + 0.2, lowerLegR: HALF,
      },
      duration: 100,
      easing: 'ease-out',
      offsetX: -8,
    },
    { // Slide back
      pose: {
        upperArmL: -PI * 0.5, forearmL: -0.4,
        upperArmR: -PI * 0.4, forearmR: -0.5,
      },
      duration: 150,
      offsetX: -12,
    },
    { // Return to stance
      pose: {},
      duration: 120,
      offsetX: 0,
    },
  ],
};

// ── CHARGED ATTACK ANIMATIONS ──

export const CHARGE_HOLD = {
  name: 'chargeHold',
  type: 'charge',
  loop: true,
  frames: [
    { // Weapon pulled back, body tense — slight tremble via two similar frames
      pose: {
        spine: -HALF - 0.25,
        upperArmR: -PI * 0.85, forearmR: -1.3,
        upperArmL: -PI * 0.6, forearmL: -0.7,
        upperLegL: HALF + 0.1, lowerLegL: HALF + 0.15,
        upperLegR: HALF - 0.05, lowerLegR: HALF + 0.1,
      },
      duration: 100,
      offsetY: 2,
    },
    { // Slight tremble offset
      pose: {
        spine: -HALF - 0.27,
        upperArmR: -PI * 0.87, forearmR: -1.28,
        upperArmL: -PI * 0.62, forearmL: -0.68,
        upperLegL: HALF + 0.12, lowerLegL: HALF + 0.13,
        upperLegR: HALF - 0.03, lowerLegR: HALF + 0.12,
      },
      duration: 100,
      offsetY: 1,
    },
  ],
};

export const CHARGE_RELEASE_1 = {
  name: 'chargeRelease1',
  type: 'attack',
  sound: 'heavySlash',
  frames: [
    { // Normal swing
      pose: {
        spine: -HALF + 0.15,
        upperArmR: 0.3, forearmR: 0.1,
        upperArmL: -PI * 0.7, forearmL: -0.3,
      },
      duration: 90,
      easing: 'ease-out',
      hitbox: { x: 20, y: -50, w: 60, h: 35 },
      hitStart: 0.05, hitEnd: 0.85,
      damage: 18,
      knockback: 8,
      hitstun: 350,
    },
    { // Recovery
      pose: {
        spine: -HALF - 0.05,
        upperArmR: -PI * 0.35, forearmR: -0.5,
      },
      duration: 220,
    },
  ],
};

export const CHARGE_RELEASE_2 = {
  name: 'chargeRelease2',
  type: 'attack',
  sound: 'special',
  frames: [
    { // Powerful swing — wider hitbox
      pose: {
        spine: -HALF + 0.25,
        upperArmR: 0.45, forearmR: 0.15,
        upperArmL: -PI * 0.8, forearmL: -0.2,
      },
      duration: 80,
      easing: 'ease-out',
      hitbox: { x: 15, y: -55, w: 80, h: 45 },
      hitStart: 0.05, hitEnd: 0.85,
      damage: 18,
      knockback: 10,
      hitstun: 400,
    },
    { // Recovery
      pose: {
        spine: -HALF,
        upperArmR: -PI * 0.3, forearmR: -0.4,
      },
      duration: 280,
    },
  ],
};

export const CHARGE_RELEASE_3 = {
  name: 'chargeRelease3',
  type: 'attack',
  sound: 'special',
  frames: [
    { // Massive overhead slam — biggest hitbox
      pose: {
        spine: -HALF - 0.4,
        upperArmR: -PI * 0.95, forearmR: -0.2,
        upperArmL: -PI * 0.8, forearmL: -0.4,
      },
      duration: 60,
    },
    { // Impact
      pose: {
        spine: -HALF + 0.35,
        upperArmR: 0.5, forearmR: 0.25,
        upperArmL: -PI * 0.5, forearmL: -0.2,
        upperLegL: HALF + 0.2, lowerLegL: HALF + 0.25,
        upperLegR: HALF + 0.1, lowerLegR: HALF + 0.15,
      },
      duration: 70,
      easing: 'ease-out',
      hitbox: { x: 5, y: -65, w: 100, h: 60 },
      hitStart: 0.05, hitEnd: 0.9,
      damage: 18,
      knockback: 14,
      hitstun: 500,
      offsetY: 5,
    },
    { // Recovery
      pose: {
        spine: -HALF,
        upperArmR: -PI * 0.3, forearmR: -0.4,
      },
      duration: 350,
      offsetY: 0,
    },
  ],
};

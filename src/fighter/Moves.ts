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

export const SPECIAL_WEB_SHOOT = {
  name: 'webShoot',
  type: 'special',
  sound: 'special',
  energyCost: 30,
  frames: [
    { pose: { spine: -HALF - 0.2, upperArmR: -PI * 0.1, forearmR: -0.5 }, duration: 150 },
    { pose: { spine: -HALF + 0.1, upperArmR: 0.2, forearmR: 0.1 }, duration: 80, easing: 'ease-out', hitbox: { x: 0, y: -45, w: 250, h: 30 }, hitStart: 0.1, hitEnd: 0.9, damage: 15, knockback: 2, hitstun: 800 },
    { pose: {}, duration: 250 },
  ],
};

export const SPECIAL_GAMMA_SLAM = {
  name: 'gammaSlam',
  type: 'special',
  sound: 'special',
  energyCost: 45,
  frames: [
    { pose: { spine: -HALF - 0.5, upperArmR: -PI * 0.9, upperArmL: -PI * 0.9 }, duration: 300, offsetY: -10 },
    { pose: { spine: -HALF + 0.4, upperArmR: 0.5, upperArmL: 0.5 }, duration: 100, easing: 'ease-out', hitbox: { x: -20, y: -20, w: 100, h: 60 }, hitStart: 0.05, hitEnd: 0.9, damage: 45, knockback: 25, hitstun: 600, offsetY: 10 },
    { pose: {}, duration: 400 },
  ],
};

export const SPECIAL_BATARANG = {
  name: 'batarang',
  type: 'special',
  sound: 'special',
  energyCost: 20,
  frames: [
    { pose: { spine: -HALF - 0.3, upperArmR: -PI * 0.8 }, duration: 120 },
    { pose: { spine: -HALF + 0.2, upperArmR: 0.3 }, duration: 60, easing: 'ease-out', hitbox: { x: 0, y: -50, w: 300, h: 20 }, hitStart: 0.1, hitEnd: 0.9, damage: 12, knockback: 5, hitstun: 300 },
    { pose: {}, duration: 150 },
  ],
};

export const SPECIAL_LIGHTNING_BOLT = {
  name: 'lightningBolt',
  type: 'special',
  sound: 'special',
  energyCost: 50,
  frames: [
    { pose: { spine: -HALF - 0.1, upperArmR: -PI * 1.1 }, duration: 400 },
    { pose: { spine: -HALF + 0.2, upperArmR: -PI * 0.5 }, duration: 100, easing: 'ease-out', hitbox: { x: 50, y: -100, w: 40, h: 200 }, hitStart: 0.01, hitEnd: 0.99, damage: 50, knockback: 15, hitstun: 500 },
    { pose: {}, duration: 500 },
  ],
};

export const SPECIAL_RASENGAN = {
  name: 'rasengan',
  type: 'special',
  sound: 'special',
  energyCost: 35,
  frames: [
    { pose: { spine: -HALF + 0.1, upperArmR: PI * 0.5, forearmR: 0.5 }, duration: 400 },
    { pose: { spine: -HALF - 0.3, upperArmR: -PI * 0.1, forearmR: 0.1 }, duration: 100, easing: 'ease-out', hitbox: { x: 0, y: -45, w: 80, h: 80 }, hitStart: 0.01, hitEnd: 0.95, damage: 40, knockback: 20, hitstun: 400, offsetX: 40 },
    { pose: {}, duration: 300 },
  ],
};

export const SPECIAL_WATER_SLASH = {
  name: 'waterSlash',
  type: 'special',
  sound: 'special',
  energyCost: 30,
  frames: [
    { pose: { spine: -HALF - 0.4, upperArmR: -PI * 0.9 }, duration: 200 },
    { pose: { spine: -HALF + 0.3, upperArmR: 0.4 }, duration: 120, easing: 'ease-out', hitbox: { x: 10, y: -50, w: 120, h: 60 }, hitStart: 0.05, hitEnd: 0.95, damage: 32, knockback: 12, hitstun: 400 },
    { pose: {}, duration: 250 },
  ],
};

export const SPECIAL_HEAT_VISION = {
  name: 'heatVision',
  type: 'special',
  sound: 'special',
  energyCost: 40,
  frames: [
    { pose: { spine: -HALF - 0.1, neck: -HALF - 0.2 }, duration: 250 },
    { pose: { neck: -HALF + 0.1 }, duration: 500, hitbox: { x: 0, y: -65, w: 400, h: 10 }, hitStart: 0.01, hitEnd: 0.99, damage: 8, knockback: 1, hitstun: 50 },
    { pose: {}, duration: 200 },
  ],
};

export const SPECIAL_SNAP = {
  name: 'snap',
  type: 'special',
  sound: 'special',
  energyCost: 100,
  frames: [
    { pose: { spine: -HALF, upperArmR: -PI * 0.5, forearmR: -PI * 0.5 }, duration: 800 },
    { pose: { forearmR: -PI * 0.3 }, duration: 100, hitbox: { x: -500, y: -500, w: 1000, h: 1000 }, hitStart: 0.1, hitEnd: 0.2, damage: 99, knockback: 30, hitstun: 1000 },
    { pose: {}, duration: 600 },
  ],
};

export const SPECIAL_ONE_PUNCH = {
  name: 'onePunch',
  type: 'special',
  sound: 'special',
  energyCost: 100,
  frames: [
    { pose: { spine: -HALF - 0.2, upperArmR: -PI * 0.1, forearmR: -1.0 }, duration: 1000 },
    { pose: { spine: -HALF + 0.5, upperArmR: 0.5, forearmR: 0.1 }, duration: 50, easing: 'ease-out', hitbox: { x: 0, y: -45, w: 150, h: 80 }, hitStart: 0.01, hitEnd: 0.99, damage: 100, knockback: 50, hitstun: 2000 },
    { pose: {}, duration: 800 },
  ],
};

export const SPECIAL_PLUS_ULTRA = {
  name: 'plusUltra',
  type: 'special',
  sound: 'special',
  energyCost: 80,
  frames: [
    { pose: { spine: -HALF - 0.4, upperArmR: -PI * 0.9, upperArmL: -PI * 0.9 }, duration: 400 },
    { pose: { spine: -HALF + 0.6, upperArmR: 0.6, upperArmL: 0.6 }, duration: 100, easing: 'ease-out', hitbox: { x: 0, y: -50, w: 200, h: 100 }, hitStart: 0.01, hitEnd: 0.99, damage: 70, knockback: 40, hitstun: 800, offsetX: 50 },
    { pose: {}, duration: 500 },
  ],
};

export const SPECIAL_FIREBALL = {
  name: 'fireball',
  type: 'special',
  sound: 'special',
  energyCost: 30,
  frames: [
    { pose: { spine: -HALF - 0.2, upperArmR: -PI * 0.5, forearmR: -PI * 0.2 }, duration: 200 },
    { pose: { spine: -HALF + 0.1, upperArmR: 0.2 }, duration: 80, hitbox: { x: 0, y: -45, w: 300, h: 40 }, hitStart: 0.1, hitEnd: 0.9, damage: 25, knockback: 5, hitstun: 300 },
    { pose: {}, duration: 200 },
  ],
};

export const SPECIAL_ICE_SHARD = {
  name: 'iceShard',
  type: 'special',
  sound: 'special',
  energyCost: 35,
  frames: [
    { pose: { spine: -HALF - 0.1, upperArmR: -PI * 0.3 }, duration: 150 },
    { pose: { upperArmR: 0.1 }, duration: 100, hitbox: { x: 0, y: -45, w: 280, h: 20 }, hitStart: 0.1, hitEnd: 0.9, damage: 20, knockback: 2, hitstun: 600 },
    { pose: {}, duration: 150 },
  ],
};

export const SPECIAL_SHIELD_THROW = {
  name: 'shieldThrow',
  type: 'special',
  sound: 'special',
  energyCost: 25,
  frames: [
    { pose: { spine: -HALF - 0.3, upperArmL: -PI * 0.8 }, duration: 180 },
    { pose: { spine: -HALF + 0.2, upperArmL: 0.3 }, duration: 80, hitbox: { x: 0, y: -40, w: 350, h: 30 }, hitStart: 0.1, hitEnd: 0.9, damage: 18, knockback: 12, hitstun: 400 },
    { pose: {}, duration: 200 },
  ],
};

export const SPECIAL_SONIC_SCREAM = {
  name: 'sonicScream',
  type: 'special',
  sound: 'special',
  energyCost: 40,
  frames: [
    { pose: { spine: -HALF + 0.1, neck: -HALF - 0.3 }, duration: 300 },
    { pose: { neck: -HALF + 0.1 }, duration: 400, hitbox: { x: 0, y: -60, w: 150, h: 100 }, hitStart: 0.01, hitEnd: 0.99, damage: 30, knockback: 20, hitstun: 500 },
    { pose: {}, duration: 300 },
  ],
};

export const SPECIAL_VINE_WHIP = {
  name: 'vineWhip',
  type: 'special',
  sound: 'special',
  energyCost: 30,
  frames: [
    { pose: { spine: -HALF - 0.4, upperArmR: -PI * 0.9 }, duration: 250 },
    { pose: { spine: -HALF + 0.3, upperArmR: 0.5 }, duration: 100, hitbox: { x: 10, y: -30, w: 180, h: 40 }, hitStart: 0.1, hitEnd: 0.9, damage: 22, knockback: 8, hitstun: 450 },
    { pose: {}, duration: 200 },
  ],
};

export const SPECIAL_TELEPORT_STRIKE = {
  name: 'teleportStrike',
  type: 'special',
  sound: 'special',
  energyCost: 40,
  frames: [
    { pose: { spine: -HALF - 0.2 }, duration: 100, offsetX: 150 },
    { pose: { spine: -HALF + 0.4, upperArmR: 0.5 }, duration: 80, hitbox: { x: 0, y: -50, w: 80, h: 60 }, hitStart: 0.01, hitEnd: 0.9, damage: 35, knockback: 15, hitstun: 400 },
    { pose: {}, duration: 150 },
  ],
};

export const SPECIAL_SOUL_DRAIN = {
  name: 'soulDrain',
  type: 'special',
  sound: 'special',
  energyCost: 50,
  frames: [
    { pose: { spine: -HALF, upperArmL: -PI * 0.4, upperArmR: -PI * 0.4 }, duration: 400 },
    { pose: { upperArmL: -PI * 0.2, upperArmR: -PI * 0.2 }, duration: 300, hitbox: { x: -50, y: -80, w: 100, h: 100 }, hitStart: 0.1, hitEnd: 0.9, damage: 25, knockback: 2, hitstun: 300 },
    { pose: {}, duration: 300 },
  ],
};

export const SPECIAL_METEOR_STRIKE = {
  name: 'meteorStrike',
  type: 'special',
  sound: 'special',
  energyCost: 60,
  frames: [
    { pose: { spine: -HALF - 0.5 }, duration: 500 },
    { pose: { spine: -HALF + 0.3 }, duration: 150, hitbox: { x: 80, y: -150, w: 100, h: 300 }, hitStart: 0.01, hitEnd: 0.9, damage: 60, knockback: 25, hitstun: 700 },
    { pose: {}, duration: 400 },
  ],
};

export const SPECIAL_DRAGON_ROAR = {
  name: 'dragonRoar',
  type: 'special',
  sound: 'special',
  energyCost: 45,
  frames: [
    { pose: { spine: -HALF - 0.2, neck: -HALF - 0.4 }, duration: 350 },
    { pose: { neck: -HALF + 0.2 }, duration: 300, hitbox: { x: 0, y: -65, w: 200, h: 120 }, hitStart: 0.1, hitEnd: 0.9, damage: 38, knockback: 22, hitstun: 550 },
    { pose: {}, duration: 300 },
  ],
};

export const SPECIAL_EARTHQUAKE = {
  name: 'earthquake',
  type: 'special',
  sound: 'special',
  energyCost: 40,
  frames: [
    { pose: { spine: -HALF + 0.2, upperLegL: HALF + 0.3, upperLegR: HALF + 0.3 }, duration: 300, offsetY: -20 },
    { pose: { spine: -HALF - 0.1, upperLegL: HALF, upperLegR: HALF }, duration: 100, hitbox: { x: -100, y: -10, w: 200, h: 50 }, hitStart: 0.05, hitEnd: 0.9, damage: 30, knockback: 10, hitstun: 800, offsetY: 0 },
    { pose: {}, duration: 400 },
  ],
};

// ── SPEAR ANIMATIONS ──

export const SPEAR_THRUST = {
  name: 'spearThrust',
  type: 'attack',
  sound: 'slash',
  frames: [
    { pose: { spine: -HALF - 0.1, upperArmR: -PI * 0.15, forearmR: -PI * 0.6, upperArmL: -PI * 0.45, forearmL: -PI * 0.3 }, duration: 120 },
    { pose: { spine: -HALF + 0.05, upperArmR: 0.1, forearmR: 0.05, upperArmL: -PI * 0.2, forearmL: -0.1 }, duration: 80, easing: 'ease-out',
      hitbox: { x: 45, y: -45, w: 80, h: 20 }, hitStart: 0.1, hitEnd: 0.9, damage: 12, knockback: 4, hitstun: 200 },
    { pose: { spine: -HALF }, duration: 150 },
  ],
};

export const SPEAR_HEAVY = {
  name: 'spearHeavy',
  type: 'attack',
  sound: 'heavySlash',
  frames: [
    { pose: { spine: -HALF - 0.4, upperArmR: -PI * 0.8, forearmR: -PI * 0.2 }, duration: 250 },
    { pose: { spine: -HALF + 0.3, upperArmR: 0.4, forearmR: 0.1 }, duration: 100, easing: 'ease-out',
      hitbox: { x: 30, y: -50, w: 100, h: 40 }, hitStart: 0.1, hitEnd: 0.9, damage: 25, knockback: 8, hitstun: 350 },
    { pose: { spine: -HALF }, duration: 300 },
  ],
};

// ── DAGGER ANIMATIONS ──

export const DAGGER_STAB = {
  name: 'daggerStab',
  type: 'attack',
  sound: 'slash',
  frames: [
    { pose: { upperArmR: -PI * 0.2, forearmR: -PI * 0.8 }, duration: 50 },
    { pose: { upperArmR: 0.2, forearmR: 0.1 }, duration: 40, easing: 'ease-out',
      hitbox: { x: 20, y: -45, w: 35, h: 15 }, hitStart: 0.1, hitEnd: 0.9, damage: 6, knockback: 1, hitstun: 120 },
    { pose: { upperArmR: -PI * 0.3 }, duration: 60 },
  ],
};

export const DAGGER_FLURRY = {
  name: 'daggerFlurry',
  type: 'attack',
  sound: 'slash',
  frames: [
    { pose: { upperArmR: 0.2, forearmR: 0.1 }, duration: 60, hitbox: { x: 20, y: -45, w: 35, h: 15 }, damage: 5, knockback: 1 },
    { pose: { upperArmL: 0.2, forearmL: 0.1 }, duration: 60, hitbox: { x: 20, y: -45, w: 35, h: 15 }, damage: 5, knockback: 1 },
    { pose: { upperArmR: 0.2, forearmR: 0.1 }, duration: 60, hitbox: { x: 20, y: -45, w: 35, h: 15 }, damage: 5, knockback: 2 },
  ],
};

// ── GREATSWORD ANIMATIONS ──

export const GREATSWORD_SLASH = {
  name: 'greatswordSlash',
  type: 'attack',
  sound: 'heavySlash',
  frames: [
    { pose: { spine: -HALF - 0.5, upperArmR: -PI * 0.9, upperArmL: -PI * 0.8 }, duration: 350 },
    { pose: { spine: -HALF + 0.4, upperArmR: 0.5, upperArmL: 0.4 }, duration: 150, easing: 'ease-out',
      hitbox: { x: 30, y: -60, w: 90, h: 80 }, hitStart: 0.2, hitEnd: 0.9, damage: 35, knockback: 12, hitstun: 400 },
    { pose: { spine: -HALF }, duration: 400 },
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
    light: SPEAR_THRUST,
    heavy: SPEAR_HEAVY,
    kick: LIGHT_KICK,
    heavyKick: HEAVY_KICK,
    up: UPPER_SLASH,
  },
  dagger: {
    light: DAGGER_STAB,
    heavy: DAGGER_FLURRY,
    kick: LIGHT_KICK,
    heavyKick: HEAVY_KICK,
    up: UPPER_SLASH,
  },
  greatsword: {
    light: GREATSWORD_SLASH,
    heavy: GREATSWORD_SLASH,
    kick: LIGHT_KICK,
    heavyKick: HEAVY_KICK,
    up: UPPER_SLASH,
  },
};

export const SPECIAL_MOVES = {
  dashStrike: SPECIAL_DASH_STRIKE,
  spinKick: SPECIAL_SPIN_KICK,
  shadowWave: SPECIAL_SHADOW_WAVE,
  webShoot: SPECIAL_WEB_SHOOT,
  gammaSlam: SPECIAL_GAMMA_SLAM,
  batarang: SPECIAL_BATARANG,
  lightningBolt: SPECIAL_LIGHTNING_BOLT,
  rasengan: SPECIAL_RASENGAN,
  waterSlash: SPECIAL_WATER_SLASH,
  heatVision: SPECIAL_HEAT_VISION,
  snap: SPECIAL_SNAP,
  onePunch: SPECIAL_ONE_PUNCH,
  plusUltra: SPECIAL_PLUS_ULTRA,
  fireball: SPECIAL_FIREBALL,
  iceShard: SPECIAL_ICE_SHARD,
  shieldThrow: SPECIAL_SHIELD_THROW,
  sonicScream: SPECIAL_SONIC_SCREAM,
  vineWhip: SPECIAL_VINE_WHIP,
  teleportStrike: SPECIAL_TELEPORT_STRIKE,
  soulDrain: SPECIAL_SOUL_DRAIN,
  meteorStrike: SPECIAL_METEOR_STRIKE,
  dragonRoar: SPECIAL_DRAGON_ROAR,
  earthquake: SPECIAL_EARTHQUAKE,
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

export const AIR_SLASH = {
  name: 'airSlash',
  type: 'attack',
  sound: 'slash',
  frames: [
    {
      pose: {
        spine: -HALF - 0.2,
        upperArmR: -PI * 0.9, forearmR: -0.25,
        upperArmL: -PI * 0.45, forearmL: -0.25,
        upperLegL: HALF + 0.2, lowerLegL: HALF + 0.25,
        upperLegR: HALF + 0.05, lowerLegR: HALF + 0.1,
      },
      duration: 70,
    },
    {
      pose: {
        spine: -HALF + 0.18,
        upperArmR: 0.35, forearmR: 0.22,
        upperArmL: -PI * 0.7, forearmL: -0.2,
        upperLegL: HALF - 0.15, lowerLegL: HALF,
        upperLegR: HALF - 0.05, lowerLegR: HALF + 0.05,
      },
      duration: 80,
      easing: 'ease-out',
      hitbox: { x: 20, y: -45, w: 70, h: 40 },
      hitStart: 0.1, hitEnd: 0.92,
      damage: 18,
      knockback: 10,
      hitstun: 260,
    },
    {
      pose: {
        spine: -HALF,
        upperArmR: -PI * 0.4, forearmR: -0.35,
      },
      duration: 90,
    },
  ],
};

export const COUNTER_BURST = {
  name: 'counterBurst',
  type: 'special',
  sound: 'special',
  energyCost: 25,
  frames: [
    {
      pose: {
        spine: -HALF - 0.25,
        upperArmL: -PI * 0.2, forearmL: -PI * 0.7,
        upperArmR: -PI * 0.25, forearmR: -PI * 0.65,
        upperLegL: HALF + 0.08, lowerLegL: HALF + 0.1,
        upperLegR: HALF - 0.08, lowerLegR: HALF - 0.02,
      },
      duration: 90,
    },
    {
      pose: {
        spine: -HALF + 0.25,
        upperArmL: -PI + 0.5, forearmL: 0.1,
        upperArmR: 0.35, forearmR: 0.25,
        upperLegL: HALF + 0.2, lowerLegL: HALF + 0.15,
        upperLegR: HALF - 0.1, lowerLegR: HALF + 0.05,
      },
      duration: 110,
      easing: 'ease-out',
      hitbox: { x: 10, y: -55, w: 95, h: 60 },
      hitStart: 0.05, hitEnd: 0.9,
      damage: 30,
      knockback: 16,
      hitstun: 420,
    },
    {
      pose: {},
      duration: 180,
    },
  ],
};

// ── WALL BOUNCE — Intentional launcher into wall ──────────────────
// High-knockback kick aimed at screen edge. If enemy is within 60px
// of the wall, takeDamage() auto-detects the wall bounce reaction
// and opens a 400ms follow-up window (counterWindow).
export const WALL_BOUNCE = {
  name: 'wallBounce',
  type: 'special',
  sound: 'kick',
  energyCost: 20,
  frames: [
    { // Wind-up — pivot step forward
      pose: {
        spine: -HALF + 0.1,
        upperArmL: -PI * 0.55, forearmL: -0.4,
        upperArmR: -PI * 0.35, forearmR: -0.5,
        upperLegL: HALF + 0.15, lowerLegL: HALF + 0.2,
        upperLegR: HALF - 0.45, lowerLegR: HALF + 0.6,
      },
      duration: 120,
      easing: 'ease-out',
    },
    { // Explosive side kick — pushes enemy toward wall
      pose: {
        spine: -HALF - 0.05,
        upperArmL: -PI * 0.5, forearmL: -0.35,
        upperArmR: -PI * 0.3, forearmR: -0.45,
        upperLegR: 0.15, lowerLegR: -0.05,
        upperLegL: HALF + 0.3, lowerLegL: HALF + 0.1,
      },
      duration: 80,
      easing: 'ease-out',
      hitbox: { x: 15, y: -10, w: 65, h: 45 },
      hitStart: 0.05, hitEnd: 0.9,
      damage: 14,
      knockback: 18,   // High KB so takeDamage wall-bounce logic fires
      hitstun: 280,
    },
    { // Recovery
      pose: {
        upperLegR: HALF + 0.1, lowerLegR: HALF,
        upperLegL: HALF + 0.05, lowerLegL: HALF + 0.05,
      },
      duration: 200,
    },
  ],
};

export const ULTIMATE_STRIKE = {
  name: 'ultimateStrike',
  type: 'special',
  sound: 'special',
  energyCost: 80,
  launcher: true,
  frames: [
    {
      pose: {
        spine: -HALF - 0.6,
        upperArmR: -PI * 0.98, forearmR: -0.2,
        upperArmL: -PI * 0.85, forearmL: -0.5,
        upperLegL: HALF + 0.2, lowerLegL: HALF + 0.25,
        upperLegR: HALF - 0.1, lowerLegR: HALF + 0.1,
      },
      duration: 220,
      offsetX: -8,
    },
    {
      pose: {
        spine: -HALF + 0.45,
        upperArmR: 0.55, forearmR: 0.35,
        upperArmL: -PI * 0.3, forearmL: -0.15,
        upperLegL: HALF + 0.35, lowerLegL: HALF + 0.15,
        upperLegR: HALF + 0.05, lowerLegR: HALF + 0.12,
      },
      duration: 160,
      easing: 'ease-out',
      offsetX: 16,
      hitbox: { x: 15, y: -70, w: 125, h: 85 },
      hitStart: 0.08, hitEnd: 0.95,
      damage: 48,
      knockback: 20,
      hitstun: 560,
    },
    {
      pose: {},
      duration: 260,
      offsetX: 0,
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

// ── KO FINISHERS ─────────────────────────────────────────────────
// Each weapon type has its own signature killing-blow move. These
// are played by the attacker in FightScene on the hit that reduces
// the defender to 0 HP. They deliberately overshoot damage (which
// doesn't matter — the target is already dead) and have slightly
// exaggerated animation amplitudes for a cinematic feel.

export const KO_SWORD_CLEAVE = {
  name: 'koSwordCleave',
  type: 'ko',
  sound: 'heavySlash',
  frames: [
    { // Massive overhead wind-up — both arms raise the blade
      pose: {
        spine: -HALF - 0.35,
        upperArmR: -PI * 0.9, forearmR: -PI * 0.55,
        upperArmL: -PI * 0.75, forearmL: -PI * 0.4,
        upperLegL: HALF - 0.2, lowerLegL: HALF + 0.25,
        upperLegR: HALF + 0.25, lowerLegR: HALF - 0.15,
      },
      duration: 520,
      easing: 'ease-out',
      offsetX: -6,
      offsetY: -4,
    },
    { // Downward cleave — blade passes through from above to ground
      pose: {
        spine: -HALF + 0.45,
        upperArmR: 0.55, forearmR: 0.15,
        upperArmL: -PI * 0.15, forearmL: -0.05,
        upperLegL: HALF + 0.3, lowerLegL: HALF + 0.4,
        upperLegR: HALF - 0.1, lowerLegR: HALF + 0.25,
      },
      duration: 180,
      easing: 'ease-out',
      offsetX: 14,
      offsetY: 4,
      hitbox: { x: 22, y: -50, w: 70, h: 120 },
      hitStart: 0.0, hitEnd: 0.9,
      damage: 999,
      knockback: 30,
      hitstun: 800,
    },
    { // Hold the pose — silhouette frame
      pose: {},
      duration: 420,
      offsetX: 14,
    },
  ],
};

export const KO_SPEAR_IMPALE = {
  name: 'koSpearImpale',
  type: 'ko',
  sound: 'heavySlash',
  frames: [
    { // Draw back — both hands grip the shaft near the hip
      pose: {
        spine: -HALF + 0.1,
        upperArmR: -PI * 0.25, forearmR: -PI * 0.55,
        upperArmL: -PI * 0.35, forearmL: -PI * 0.5,
        upperLegL: HALF + 0.25, lowerLegL: HALF + 0.2,
        upperLegR: HALF - 0.15, lowerLegR: HALF + 0.05,
      },
      duration: 440,
      easing: 'ease-out',
      offsetX: -10,
    },
    { // Explosive lunge — weight thrown forward, spear fully extended
      pose: {
        spine: -HALF - 0.15,
        upperArmR: -PI * 0.55, forearmR: -0.08,
        upperArmL: -PI * 0.45, forearmL: -0.1,
        upperLegL: HALF - 0.15, lowerLegL: HALF + 0.05,
        upperLegR: HALF + 0.5, lowerLegR: HALF + 0.1,
      },
      duration: 140,
      easing: 'ease-out',
      offsetX: 28,
      hitbox: { x: 55, y: -35, w: 90, h: 55 },
      hitStart: 0.0, hitEnd: 0.95,
      damage: 999,
      knockback: 28,
      hitstun: 800,
    },
    { // Impaled hold — weight leaning forward
      pose: {},
      duration: 400,
      offsetX: 26,
    },
  ],
};

export const KO_FIST_COMBO = {
  name: 'koFistCombo',
  type: 'ko',
  sound: 'hit',
  frames: [
    { // Jab 1 (left)
      pose: {
        spine: -HALF - 0.05,
        upperArmL: -PI * 0.45, forearmL: -0.05,
        upperArmR: -PI * 0.25, forearmR: -PI * 0.6,
      },
      duration: 120,
      easing: 'ease-out',
      offsetX: 6,
      hitbox: { x: 28, y: -50, w: 55, h: 45 },
      hitStart: 0.2, hitEnd: 0.9,
      damage: 60,
      knockback: 4,
      hitstun: 150,
    },
    { // Jab 2 (right)
      pose: {
        upperArmR: -PI * 0.45, forearmR: -0.05,
        upperArmL: -PI * 0.25, forearmL: -PI * 0.6,
      },
      duration: 120,
      easing: 'ease-out',
      offsetX: 8,
      hitbox: { x: 28, y: -50, w: 55, h: 45 },
      hitStart: 0.2, hitEnd: 0.9,
      damage: 60,
      knockback: 4,
      hitstun: 150,
    },
    { // Rising uppercut — the finisher
      pose: {
        spine: -HALF - 0.35,
        upperArmR: -PI * 0.9, forearmR: -PI * 0.2,
        upperArmL: -PI * 0.3, forearmL: -PI * 0.4,
        upperLegL: HALF - 0.1, lowerLegL: HALF + 0.3,
        upperLegR: HALF + 0.4, lowerLegR: HALF - 0.15,
      },
      duration: 160,
      easing: 'ease-out',
      offsetX: 12,
      offsetY: -8,
      hitbox: { x: 22, y: -75, w: 60, h: 80 },
      hitStart: 0.0, hitEnd: 0.95,
      damage: 999,
      knockback: 24,
      hitstun: 800,
    },
    { // Pose hold
      pose: {},
      duration: 380,
      offsetX: 12,
    },
  ],
};

export const KO_DAGGER_EXECUTE = {
  name: 'koDaggerExecute',
  type: 'ko',
  sound: 'slash',
  frames: [
    { pose: { spine: -HALF + 0.2, upperArmR: 0.2, upperArmL: 0.2 }, duration: 100 },
    { pose: { spine: -HALF - 0.3, upperArmR: -PI * 0.5, upperArmL: -PI * 0.5 }, duration: 200, easing: 'ease-out',
      hitbox: { x: 20, y: -45, w: 100, h: 40 }, damage: 999, knockback: 5, hitstun: 800 },
    { pose: {}, duration: 400 },
  ],
};

export const KO_GREATSWORD_CRUSH = {
  name: 'koGreatswordCrush',
  type: 'ko',
  sound: 'heavySlash',
  frames: [
    { pose: { spine: -HALF - 0.8, upperArmR: -PI * 1.1, upperArmL: -PI * 1.0 }, duration: 600 },
    { pose: { spine: -HALF + 0.6, upperArmR: 0.6, upperArmL: 0.5 }, duration: 200, easing: 'ease-out',
      hitbox: { x: 40, y: -20, w: 120, h: 100 }, damage: 999, knockback: 30, hitstun: 900 },
    { pose: {}, duration: 500 },
  ],
};

// Weapon → finisher lookup. Picks the right move for each fighter on KO.
export const KO_FINISHERS = {
  sword: KO_SWORD_CLEAVE,
  spear: KO_SPEAR_IMPALE,
  fists: KO_FIST_COMBO,
  dagger: KO_DAGGER_EXECUTE,
  greatsword: KO_GREATSWORD_CRUSH,
};

// ── Signature KO overrides ──────────────────────────────────────
// Skins can reference these by key via skin.koFinisher = 'kamehameha'.
// Using both arms + a long hold pose reads as "beam attack" even
// though we don't actually fire a beam — silhouette is the point.
export const KO_KAMEHAMEHA = {
  name: 'koKamehameha',
  type: 'ko',
  sound: 'special',
  frames: [
    { // Power-up stance — both hands draw back to the hip
      pose: {
        spine: -HALF + 0.05,
        upperArmL: -PI * 0.15, forearmL: -PI * 0.7,
        upperArmR: -PI * 0.85, forearmR: -PI * 0.7,
        upperLegL: HALF + 0.25, lowerLegL: HALF + 0.15,
        upperLegR: HALF - 0.2, lowerLegR: HALF + 0.1,
      },
      duration: 780,
      easing: 'ease-out',
      offsetX: -4,
      offsetY: -2,
    },
    { // Thrust — both hands extend forward
      pose: {
        spine: -HALF - 0.08,
        upperArmL: -PI * 0.5, forearmL: -0.05,
        upperArmR: -PI * 0.5, forearmR: -0.05,
        upperLegL: HALF + 0.05, lowerLegL: HALF + 0.1,
        upperLegR: HALF + 0.35, lowerLegR: HALF + 0.05,
      },
      duration: 140,
      easing: 'ease-out',
      offsetX: 18,
      hitbox: { x: 40, y: -50, w: 150, h: 60 },
      hitStart: 0.0, hitEnd: 0.95,
      damage: 999,
      knockback: 32,
      hitstun: 900,
    },
    { // Hold — beam sustain
      pose: {},
      duration: 520,
      offsetX: 18,
    },
  ],
};

// One-punch man — wind up, single devastating punch, walk away cool
export const KO_ONE_PUNCH = {
  name: 'koOnePunch',
  type: 'ko',
  sound: 'hit',
  frames: [
    { // Tiny casual wind-up
      pose: {
        spine: -HALF + 0.05,
        upperArmR: -PI * 0.25, forearmR: -PI * 0.55,
        upperArmL: -PI * 0.5, forearmL: -PI * 0.3,
        upperLegL: HALF + 0.2, lowerLegL: HALF + 0.15,
        upperLegR: HALF - 0.15, lowerLegR: HALF + 0.05,
      },
      duration: 360,
      easing: 'ease-out',
      offsetX: -2,
    },
    { // Thunderclap punch
      pose: {
        spine: -HALF - 0.1,
        upperArmR: -PI * 0.5, forearmR: 0,
        upperArmL: -PI * 0.2, forearmL: -PI * 0.55,
        upperLegL: HALF - 0.1, lowerLegL: HALF + 0.15,
        upperLegR: HALF + 0.4, lowerLegR: HALF + 0.1,
      },
      duration: 90,
      easing: 'ease-out',
      offsetX: 22,
      hitbox: { x: 38, y: -55, w: 80, h: 60 },
      hitStart: 0.0, hitEnd: 1.0,
      damage: 9999,
      knockback: 40,
      hitstun: 1200,
    },
    { // Still — "that's it"
      pose: {},
      duration: 600,
      offsetX: 22,
    },
  ],
};

// Flurry of slashes for ninja-style characters
export const KO_FLURRY_SLASH = {
  name: 'koFlurrySlash',
  type: 'ko',
  sound: 'slash',
  frames: [
    { pose: { upperArmR: -PI * 0.7, forearmR: -PI * 0.3, spine: -HALF - 0.1 },
      duration: 90, offsetX: 4,
      hitbox: { x: 25, y: -50, w: 55, h: 45 }, hitStart: 0, hitEnd: 0.9,
      damage: 120, knockback: 3, hitstun: 100 },
    { pose: { upperArmR: -PI * 0.3, forearmR: -PI * 0.6, spine: -HALF + 0.05 },
      duration: 90, offsetX: 8,
      hitbox: { x: 25, y: -40, w: 55, h: 45 }, hitStart: 0, hitEnd: 0.9,
      damage: 120, knockback: 3, hitstun: 100 },
    { pose: { upperArmR: -PI * 0.85, forearmR: -PI * 0.2, spine: -HALF - 0.2 },
      duration: 90, offsetX: 12,
      hitbox: { x: 30, y: -60, w: 60, h: 50 }, hitStart: 0, hitEnd: 0.9,
      damage: 150, knockback: 4, hitstun: 120 },
    { // Finisher cross-slash
      pose: {
        spine: -HALF + 0.3,
        upperArmR: 0.3, forearmR: 0.05,
        upperArmL: -PI * 0.2, forearmL: -0.1,
      },
      duration: 180, offsetX: 18,
      hitbox: { x: 35, y: -50, w: 90, h: 80 }, hitStart: 0, hitEnd: 0.95,
      damage: 999, knockback: 26, hitstun: 800,
    },
    { pose: {}, duration: 380, offsetX: 18 },
  ],
};

// Named registry for skin.koFinisher string references
export const KO_OVERRIDES = {
  kamehameha:  KO_KAMEHAMEHA,
  onePunch:    KO_ONE_PUNCH,
  flurrySlash: KO_FLURRY_SLASH,
  lightning_storm: KO_KAMEHAMEHA,
  titan_slam: KO_FLURRY_SLASH,
  void_collapse: KO_KAMEHAMEHA,
  rebirth_inferno: KO_ONE_PUNCH,
  shadow_world: KO_KAMEHAMEHA,
  hurricane_call: KO_KAMEHAMEHA,
  blood_eruption: KO_FLURRY_SLASH,
  prism_shatter: KO_KAMEHAMEHA,
  system_override: KO_KAMEHAMEHA,
  hellfire_throne: KO_ONE_PUNCH,
  ancient_technique: KO_FLURRY_SLASH,
  absolute_zero: KO_KAMEHAMEHA,
  celestial_judgment: KO_ONE_PUNCH,
  dark_world: KO_FLURRY_SLASH,
  omega_rebirth: KO_ONE_PUNCH,
};

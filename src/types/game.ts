export type Point = { x: number; y: number };
export type Size = { w: number; h: number };
export type Rect = Point & Size;

export type Pose = {
  spine?: number;
  neck?: number;
  upperArmL?: number;
  forearmL?: number;
  upperArmR?: number;
  forearmR?: number;
  upperLegL?: number;
  lowerLegL?: number;
  upperLegR?: number;
  lowerLegR?: number;
};

export type Frame = {
  pose: Pose;
  duration: number;
  easing?: string;
  hitbox?: Rect;
  hitStart?: number;
  hitEnd?: number;
  damage?: number;
  knockback?: number;
  hitstun?: number;
  offsetX?: number;
  offsetY?: number;
  sound?: string;
  isCrit?: boolean;
};

export type Move = {
  name: string;
  type?: 'attack' | 'special' | 'ko' | 'idle' | 'walk' | 'defense' | 'reaction' | 'grab' | 'charge';
  loop?: boolean;
  sound?: string;
  energyCost?: number;
  launcher?: boolean;
  frames: Frame[];
  // For special moves directional variants
  damageMult?: number;
  speedMult?: number;
  hitCount?: number;
  unblockable?: boolean;
  fullScreen?: boolean;
  offsetX?: number;
  offsetY?: number;
  invulnFrames?: number;
};

export interface ISkeleton {
  weapon: any;
  offsetX: number;
  offsetY: number;
  ghosts?: any[];
  time: number;
  pose: Pose;
  update(dt: number, x?: number, y?: number, facing?: number): void;
  play(move: Move, onComplete?: (() => void) | null, onHit?: ((hitbox: Rect, damage: number, kb: number, hitstun: number) => void) | null): void;
  isPlaying(moveName?: string): boolean;
  getCurrentAnimName(): string | null;
  getCurrentFrame(): Frame | null;
  getPose(): Pose;
}

export type FighterConfig = {
  name?: string;
  isPlayer?: boolean;
  facing?: number;
  x?: number;
  maxHp?: number;
  maxEnergy?: number;
  attack?: number;
  defense?: number;
  speed?: number;
  critChance?: number;
  energyRegen?: number;
  weapon?: any;
  weaponType?: string;
  specials?: string[];
  skillEvolutions?: Record<string, string>;
  color?: string;
  eyeColor?: string;
  weaponGlow?: string | null;
  bodyScale?: number;
  features?: any;
  passive?: any;
  skillBonuses?: any;
  elements?: any;
  traits?: any;
  pet?: any;
  koFinisher?: string | null;
};

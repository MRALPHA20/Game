import { Component } from '../core/ECS.js';
import { ISkeleton, Move } from '../types/game.js';

export interface PositionComponent extends Component {
  _type: 'position';
  x: number;
  y: number;
  facing: number;
  velX: number;
  velY: number;
  airborne: boolean;
  airY: number;
  juggled: boolean;
  juggleHits: number;
  juggleMaxHits: number;
  airDashes: number;
  maxAirDashes: number;
  jumps: number;
  maxJumps: number;
  wallJumped: boolean;
}

export interface HealthComponent extends Component {
  _type: 'health';
  hp: number;
  maxHp: number;
}

export interface EnergyComponent extends Component {
  _type: 'energy';
  energy: number;
  maxEnergy: number;
  energyRegen: number;
}

export interface CombatComponent extends Component {
  _type: 'combat';
  attack: number;
  defense: number;
  speed: number;
  critChance: number;
  state: string;
  stateTimer: number;
  hitstun: number;
  blockstun: number;
  invulnFrames: number;
  canCancel: boolean;
  comboCount: number;
  comboTimer: number;
  lastAttack: string | null;
  activeHit: any;
  hitThisSwing: boolean;
  justPerfectDodged: boolean;
  isBlocking: boolean;
  isDodging: boolean;
  parryWindow: number;
  parryFlash: number;
  counterWindow: number;
  isCharging: boolean;
  chargeTime: number;
  chargeLevel: number;
  chargeGlow: number;
  statuses: {
    burn: { timer: number; dps: number };
    freeze: { timer: number; slowMult: number };
    stun: { timer: number };
  };
}

export interface SkeletonComponent extends Component {
  _type: 'skeleton';
  skeleton: ISkeleton;
  weaponType: string;
  moveSet: Record<string, Move>;
  specials: string[];
  skillEvolutions: Record<string, string>;
  color: string;
  eyeColor: string;
  weaponGlow: string | null;
  bodyScale: number;
  features: any;
  koFinisher: string | null;
}

export interface StatsComponent extends Component {
  _type: 'stats';
  name: string;
  passive: any;
  skillBonuses: any;
  elements: any;
  traits: any;
  pet: any;
  roundWins: number;
  secondWindTriggered: boolean;
}

export interface InputComponent extends Component {
  _type: 'input';
  isPlayer: boolean;
  ai?: any;
}

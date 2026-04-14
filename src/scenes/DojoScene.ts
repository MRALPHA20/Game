// ── Dojo Scene — Combo Trials ───────────────────────────────

import Fighter from '../fighter/Fighter.js';
import TouchControls from '../ui/TouchControls.js';
import { loadSave, writeSave } from '../core/Save.js';
import { getSkinById } from '../data/Skins.js';
import { getEquipmentStats } from '../data/Equipment.js';

const TRIALS = [
  { id: 'trial_basic_1', name: 'Basic Chain', sequence: ['light', 'light', 'light'], reward: 100 },
  { id: 'trial_kick_1', name: 'Leg Sweep', sequence: ['light', 'kick'], reward: 150 },
  { id: 'trial_heavy_1', name: 'Heavy Finisher', sequence: ['light', 'light', 'heavy'], reward: 200 },
  { id: 'trial_launch', name: 'Air Launcher', sequence: ['heavy', 'jump', 'light'], reward: 300 },
  { id: 'trial_spec_1', name: 'Special Link', sequence: ['light', 'special1'], reward: 400 },
  { id: 'trial_advanced_1', name: 'Shadow Combo', sequence: ['light', 'kick', 'heavy', 'special2'], reward: 1000, gems: 5 },
];

export default class DojoScene {
  game: any;
  time: number;
  state: 'idle' | 'trial' | 'success';
  timer: number;
  currentTrialIndex: number;
  inputHistory: string[];
  lastInputTime: number;
  controls: TouchControls;
  player!: Fighter;
  dummy: Fighter;

  constructor(game: any) {
    this.game = game;
    this.time = 0;
    this.state = 'idle'; // 'idle', 'trial', 'success'
    this.timer = 0;
    
    this.currentTrialIndex = 0;
    this.inputHistory = [];
    this.lastInputTime = 0;
    
    this.controls = new TouchControls(game);
    this._setupPlayer();
    
    this.dummy = new Fighter({
      name: 'Dojo Master', x: 100, facing: -1, maxHp: 9999, isPlayer: false
    });
  }

  _setupPlayer() {
    const save = loadSave();
    const skin = getSkinById(save.selectedSkin || 'ronin');
    const equipStats = getEquipmentStats(save.equipped);
    this.player = new Fighter({
      name: skin.name, isPlayer: true, facing: 1, x: -100,
      maxHp: 100, maxEnergy: 100, attack: 10, defense: 10, speed: 150,
      weaponType: skin.weaponType, weapon: skin.weapon,
      color: skin.color, bodyScale: skin.bodyScale,
      specials: save.activeSkills.length > 0 ? save.activeSkills : skin.specials,
      pet: equipStats.pet,
    });
    this.player.onSound((s: string) => this.game.audio.play(s));
    this.controls.setSpecials(this.player.specials);
  }


  update(dt: number) {
    this.time += dt;
    this.timer += dt;
    const r = this.game.renderer;
    const input = this.game.input;

    if (input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu'); return;
    }

    // Freeze input during the success flourish so combo history can't bleed into next trial.
    if (this.state !== 'success') {
      this._handleInput(dt, input);
      this._checkTrialProgress();
    } else if (this.timer > 2000) {
      this.state = 'idle';
      this.timer = 0;
      this.inputHistory = [];
      this.currentTrialIndex = (this.currentTrialIndex + 1) % TRIALS.length;
    }

    this.player.update(dt);
    this.dummy.update(dt);

    this._draw(r);
  }

  _handleInput(dt: number, input: any) {
    const p = this.player;
    if (!p.canAct()) return;

    let action: string | null = null;
    if (input.consumeAction('light') || input.consumeBuffer('button_light')) { p.attackLight(); action = 'light'; }
    else if (input.consumeAction('heavy') || input.consumeBuffer('button_heavy')) { p.attackHeavy(); action = 'heavy'; }
    else if (input.consumeAction('kick') || input.consumeBuffer('button_kick')) { p.attackKick(); action = 'kick'; }
    else if (input.consumeAction('jump') || input.consumeBuffer('button_jump')) { p.jump(); action = 'jump'; }
    else if (input.consumeAction('special1') || input.consumeBuffer('button_special1')) { p.useSpecial(0); action = 'special1'; }
    else if (input.consumeAction('special2') || input.consumeBuffer('button_special2')) { p.useSpecial(1); action = 'special2'; }
    else if (input.consumeAction('special3') || input.consumeBuffer('button_special3')) { p.useSpecial(2); action = 'special3'; }

    if (action) {
        this.inputHistory.push(action);
        this.lastInputTime = this.time;
        if (this.inputHistory.length > 10) this.inputHistory.shift();
    }

    // Reset history if too long between inputs
    if (this.time - this.lastInputTime > 2000) {
        this.inputHistory = [];
    }

    // Basic movement
    let move = 0;
    if (input.isActionDown('moveLeft')) move = -1;
    if (input.isActionDown('moveRight')) move = 1;
    const touch = this.controls.getMovement();
    if (touch !== 0) move = touch;
    if (move !== 0) {
      if (move === p.facing) p.moveForward(dt); else p.moveBackward(dt);
    } else p.stopMoving();
  }

  _checkTrialProgress() {
    const trial = TRIALS[this.currentTrialIndex];
    if (!trial) return;

    // Check if the last N inputs match the sequence
    const seq = trial.sequence;
    if (this.inputHistory.length >= seq.length) {
        const lastInputs = this.inputHistory.slice(-seq.length);
        const match = seq.every((val, idx) => val === lastInputs[idx]);
        if (match) {
            this._onTrialSuccess(trial);
            this.inputHistory = [];
        }
    }
  }

  _onTrialSuccess(trial: any) {
    const save = loadSave();
    if (!save.completedTrials) save.completedTrials = [];
    
    if (!save.completedTrials.includes(trial.id)) {
        save.gold += trial.reward;
        if (trial.gems) save.gems += trial.gems;
        save.completedTrials.push(trial.id);
        writeSave(save);
    }
    
    this.game.audio.play('victory');
    this.state = 'success';
    this.timer = 0;
  }

  _draw(r: any) {
    const W = r.W, H = r.H;
    const p = this.player as any;
    r.drawFightBackground('dojo', this.time);
    
    r.drawSkeleton(p.skeleton, p.getRenderX(r), p.getRenderY(r), p.facing, p.color, p.weaponGlow, p.bodyScale);
    if (p.pet) r.drawPet(p.getRenderX(r), p.getRenderY(r), p.facing, p.pet.color || '#fff', this.time);
    r.drawSkeleton(this.dummy.skeleton, this.dummy.getRenderX(r), this.dummy.getRenderY(r), this.dummy.facing, '#333', null, 1);

    // Trial HUD
    const trial = TRIALS[this.currentTrialIndex];
    if (trial) {
        r.drawRoundRect(W/2 - 150, 20, 300, 80, 8, 'rgba(0,0,0,0.7)', '#ffaa00');
        r.drawText(`TRIAL ${this.currentTrialIndex + 1}: ${trial.name}`, W/2, 40, { size: 16, color: '#fff', style: 'bold' });
        
        // Sequence display
        const seqX = W/2 - (trial.sequence.length * 40)/2;
        trial.sequence.forEach((step, i) => {
            const active = this.inputHistory.includes(step); // Simple highlight
            r.drawText(step.toUpperCase(), seqX + i * 45, 75, { size: 10, color: active ? '#00ffaa' : '#888' });
            if (i < trial.sequence.length - 1) r.drawText('>', seqX + i * 45 + 22, 75, { size: 10, color: '#444' });
        });
    }

    if (this.state === 'success') {
        r.drawText('SUCCESS!', W/2, H/2, { size: 40, color: '#00ffaa', style: 'bold', shadow: '#000', shadowBlur: 10 });
    }

    this.controls.draw(r);
  }
}

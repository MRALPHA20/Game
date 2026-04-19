// ── Interactive Tutorial Scene — Master the Shadows ──────────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import TouchControls from '../ui/TouchControls.js';
import { dialogue } from '../core/Dialogue.js';
import { loadSave, writeSave } from '../core/Save.js';
import { getSkinById } from '../data/Skins.js';
import Renderer from '../core/Renderer.js';

export default class TutorialScene {
  game: any;
  state: 'intro' | 'movement' | 'combat' | 'dodge' | 'parry' | 'specials' | 'gacha_intro' | 'missions_intro' | 'complete' = 'intro';
  step: number = 0;
  player!: Fighter;
  dummy!: Fighter;
  controls: TouchControls;
  
  // Task tracking
  taskProgress: number = 0;
  taskGoal: number = 3;
  
  constructor(game: any) {
    this.game = game;
    this.controls = new TouchControls(game);
    this._setupFighters();
    this._startIntro();
  }

  _setupFighters() {
    const skin = getSkinById('ronin') as any;
    this.player = new Fighter({
        name: 'You', isPlayer: true, x: -100, facing: 1,
        maxHp: 100, attack: 10, weaponType: 'sword', color: '#fff'
    });
    
    this.dummy = new Fighter({
        name: 'Master', x: 100, facing: -1,
        maxHp: 9999, attack: 5, weaponType: 'sword', color: '#555'
    });
  }

  _startIntro() {
    dialogue.start([
        { speaker: 'Shadow Master', text: 'Wake up, Ronin. The void is calling.', side: 'right' },
        { speaker: 'Shadow Master', text: 'First, show me you can still move. Move left and right.', side: 'right' }
    ], () => {
        this.state = 'movement';
        this.taskProgress = 0;
        this.taskGoal = 200; // Total distance to move
    });
  }

  update(dt: number) {
    const r = this.game.renderer;
    const input = this.game.input;

    dialogue.update(dt);
    if (dialogue.isActive()) {
        if (input.consumeAction('light') || input.getTapInRegion(0,0,4000,4000)) {
            dialogue.next();
        }
        this._draw(r);
        return;
    }

    this.player.update(dt);
    this.dummy.update(dt);

    switch (this.state) {
        case 'movement':
            const move = this.controls.getMovement() || (input.isActionDown('moveRight') ? 1 : (input.isActionDown('moveLeft') ? -1 : 0));
            if (move !== 0) {
                if (move === this.player.facing) this.player.moveForward(dt);
                else this.player.moveBackward(dt);
                this.taskProgress += Math.abs(move) * (dt / 10);
            } else this.player.stopMoving();

            if (this.taskProgress >= this.taskGoal) {
                this._startCombatTutorial();
            }
            break;

        case 'combat':
            this._handleCombatInput(input, dt);
            this._checkHits();
            if (this.taskProgress >= this.taskGoal) {
                this._startDodgeTutorial();
            }
            break;
            
        case 'dodge':
            this._handleCombatInput(input, dt);
            // Dummy attacks periodically
            this._dummyAutoAttack(dt);
            this._checkHits();
            if (this.taskProgress >= this.taskGoal) {
                this._startParryTutorial();
            }
            break;

        case 'parry':
            this._handleCombatInput(input, dt);
            this._dummyAutoAttack(dt);
            this._checkHits();
            if (this.taskProgress >= this.taskGoal) {
                this._startSpecialsTutorial();
            }
            break;

        case 'specials':
            this._handleCombatInput(input, dt);
            this._checkHits();
            if (this.taskProgress >= this.taskGoal) {
                this._startGachaIntro();
            }
            break;

        case 'gacha_intro':
            // Purely dialogue — tap to advance, then complete
            break;
    }

    this._draw(r);
  }

  _startCombatTutorial() {
    this.state = 'combat';
    this.taskProgress = 0;
    this.taskGoal = 5;
    dialogue.start([
        { speaker: 'Shadow Master', text: 'Good. Now, strike me 5 times with your Light Attack.', side: 'right' }
    ]);
  }

  _startDodgeTutorial() {
    this.state = 'dodge';
    this.taskProgress = 0;
    this.taskGoal = 3;
    dialogue.start([
        { speaker: 'Shadow Master', text: 'You are slow. I will strike back.', side: 'right' },
        { speaker: 'Shadow Master', text: 'Use DODGE to avoid my blade 3 times.', side: 'right' }
    ]);
  }

  _startParryTutorial() {
    this.state = 'parry';
    this.taskProgress = 0;
    this.taskGoal = 2;
    dialogue.start([
        { speaker: 'Shadow Master', text: 'Impressive. But can you deflect?', side: 'right' },
        { speaker: 'Shadow Master', text: 'Hold BLOCK just before I hit you to PARRY. Do it twice.', side: 'right' }
    ]);
  }

  _startSpecialsTutorial() {
    this.state = 'specials';
    this.taskProgress = 0;
    this.taskGoal = 1;
    // Restore dummy HP so the special can be demonstrated
    this.dummy._health.hp = this.dummy._health.maxHp;
    dialogue.start([
        { speaker: 'Shadow Master', text: 'Enough basics. Your Chi is your true weapon.', side: 'right' },
        { speaker: 'Shadow Master', text: 'Fill your Energy bar by fighting, then unleash a SPECIAL move!', side: 'right' },
        { speaker: 'Shadow Master', text: 'Tap the Special button or press Q/E when the bar glows.', side: 'right' },
        { speaker: 'Shadow Master', text: 'Use your Special once to prove your mastery.', side: 'right' },
    ]);
  }

  _startGachaIntro() {
    this.state = 'gacha_intro';
    dialogue.start([
        { speaker: 'Shadow Master', text: 'Well done, Ronin. But power alone is not enough.', side: 'right' },
        { speaker: 'Shadow Master', text: 'The Shadow Summons awaits you.', side: 'right' },
        { speaker: 'Shadow Master', text: 'Spend Gems at the SUMMONS gate to unlock new fighters with unique passives.', side: 'right' },
        { speaker: 'Shadow Master', text: 'Every 90 pulls guarantees a Legendary. Wishlist a fighter to double your odds.', side: 'right' },
    ], () => {
        this._startMissionsIntro();
    });
  }

  _startMissionsIntro() {
    this.state = 'missions_intro';
    dialogue.start([
        { speaker: 'Shadow Master', text: 'One last thing, Ronin. Your journey is tracked.', side: 'right' },
        { speaker: 'Shadow Master', text: 'Daily and Weekly Missions reward you for fighting, winning, and surviving.', side: 'right' },
        { speaker: 'Shadow Master', text: 'Check the REWARDS tab from the main menu every day. Claim your earnings.', side: 'right' },
        { speaker: 'Shadow Master', text: 'Login streaks grant bonus Gems. Miss a day and you lose your streak.', side: 'right' },
        { speaker: 'Shadow Master', text: 'Now go. Honor awaits those who persist.', side: 'right' },
    ], () => {
        this._completeTutorial();
    });
  }

  _completeTutorial() {
    this.state = 'complete';
    dialogue.start([
        { speaker: 'Shadow Master', text: 'You are ready. Go forth and reclaim your honor.', side: 'right' }
    ], () => {
        const save = loadSave();
        (save as any).tutorialComplete = true;
        writeSave(save);
        this.game.changeScene('menu');
    });
  }

  _dummyAutoAttack(dt: number) {
    this.dummy.stateTimer += dt;
    if (this.dummy.stateTimer > 2000 && this.dummy.canAct()) {
        this.dummy.attackLight();
        this.dummy.stateTimer = 0;
    }
  }

  _handleCombatInput(input: any, dt: number) {
    if (input.consumeAction('light')) this.player.attackLight();
    if (input.consumeAction('dodge')) this.player.dodge('forward');
    if (input.isActionDown('block')) this.player.block();
    // Special input (used in specials state)
    if (this.state === 'specials') {
      if (input.consumeAction('special1') || input.isKeyJustPressed('q') || input.isKeyJustPressed('e')) {
        this.player.useSpecial(0);
        this.taskProgress++;
      }
    }
    
    let move = 0;
    if (input.isActionDown('moveLeft')) move = -1;
    if (input.isActionDown('moveRight')) move = 1;
    if (move !== 0) {
        if (move === this.player.facing) this.player.moveForward(dt);
        else this.player.moveBackward(dt);
    } else this.player.stopMoving();
  }

  _checkHits() {
    [this.player, this.dummy].forEach(f => {
        if (f.activeHit && !(f as any).hitThisSwing) {
            const target = f === this.player ? this.dummy : this.player;
            const hb = f.activeHit.hitbox;
            const hitX = f.x + hb.x * f.facing;
            if (Math.abs(hitX - target.x) < hb.w) {
                target.takeDamage(0, 5, 200, false, f);
                (f as any).hitThisSwing = true;
                
                if (this.state === 'combat' && f === this.player) this.taskProgress++;
                if (this.state === 'parry' && target === this.player && target.state === 'parryStun') this.taskProgress++;
            }
        }
    });
    
    // Check dodge
    if (this.state === 'dodge' && this.player.justPerfectDodged) {
        this.player.justPerfectDodged = false;
        this.taskProgress++;
    }
  }

  _draw(r: Renderer) {
    r.drawFightBackground('dojo', 0);
    r.drawSkeleton(
      this.player.skeleton,
      r.W / 2 + this.player.x * r.scale,
      r.groundY,
      this.player.facing,
      this.player._skeleton.color,
      this.player._skeleton.weaponGlow,
      this.player._skeleton.bodyScale,
      this.player._skeleton.features || {},
    );
    r.drawSkeleton(
      this.dummy.skeleton,
      r.W / 2 + this.dummy.x * r.scale,
      r.groundY,
      this.dummy.facing,
      this.dummy._skeleton.color,
      this.dummy._skeleton.weaponGlow,
      this.dummy._skeleton.bodyScale,
      this.dummy._skeleton.features || {},
    );
    
    // UI Task
    if (!dialogue.isActive()) {
        const text = this.state === 'movement' ? 'MOVE LEFT/RIGHT' :
                     this.state === 'combat' ? `STRIKE MASTER (${this.taskProgress}/${this.taskGoal})` :
                     this.state === 'dodge' ? `DODGE ATTACKS (${this.taskProgress}/${this.taskGoal})` :
                     this.state === 'parry' ? `PARRY ATTACKS (${this.taskProgress}/${this.taskGoal})` :
                     this.state === 'specials' ? `USE A SPECIAL MOVE (${this.taskProgress}/${this.taskGoal})` :
                     this.state === 'gacha_intro' ? 'TAP TO CONTINUE' :
                     this.state === 'missions_intro' ? 'TAP TO CONTINUE' : '';
        r.drawText(text, r.W/2, 80, { size: 20, color: '#00ffff', style: 'bold' });
    }

    dialogue.draw(r);
  }
}

// ── Versus Scene — Local 2-Player Combat ────────────────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import AI from '../fighter/AI.js';
import Weather from '../core/Weather.js';
import { Rect } from '../types/game.js';
import { SKINS, TIERS, getSkinById, applySkinStats } from '../data/Skins.js';
import { loadSave } from '../core/Save.js';

// VS roster: all 290 skins — P1 starts at selected skin, P2 browses full list
// (Only owned skins highlighted for P1, but both players can pick any skin in VS mode)

export default class VersusScene {
  game: any;
  phase: 'charSelect' | 'intro' | 'fight' | 'roundEnd' | 'result';
  timer: number;
  p1Cursor: number;
  p2Cursor: number;
  p1Locked: boolean;
  p2Locked: boolean;
  p1Skills: string[];
  p2Skills: string[];
  floatingText: any[];
  player1: Fighter | null;
  player2: Fighter | null;
  round: number;
  maxRounds: number;
  p1RoundWins: number;
  p2RoundWins: number;
  roundTime: number;
  p1Combo: number;
  p1MaxCombo: number;
  p1ComboDisplay: number;
  p1ComboTimer: number;
  p1TotalDamage: number;
  p2Combo: number;
  p2MaxCombo: number;
  p2ComboDisplay: number;
  p2ComboTimer: number;
  p2TotalDamage: number;
  hitFreeze: number;
  screenShake: { x: number; y: number; intensity: number };
  screenFlash: { color: string; alpha: number };
  winner: number;
  resultTimer: number;
  fightAnnounce: number;
  weather: Weather;
  p2IsCpu: boolean = false;
  cpuDifficulty: number = 1; // 0=easy, 1=normal, 2=hard, 3=insane
  ai: AI | null = null;

  constructor(game: any) {
    this.game = game;

    // Phase: 'charSelect', 'intro', 'fight', 'roundEnd', 'result'
    this.phase = 'charSelect';
    this.timer = 0;

    // Character select state — P1 starts at their currently equipped skin
    const _save = loadSave() as any;
    const _selId = _save.selectedSkin || 'ronin';
    const _selIdx = SKINS.findIndex(s => s.id === _selId);
    this.p1Cursor = Math.max(0, _selIdx);
    this.p2Cursor = Math.min(SKINS.length - 1, this.p1Cursor + 1);
    this.p1Locked = false;
    this.p2Locked = false;
    this.p1Skills = ['dashStrike', 'spinKick', 'shadowWave'];
    this.p2Skills = ['dashStrike', 'spinKick', 'shadowWave'];
    this.floatingText = [];

    // Fight state (initialized after char select)
    this.player1 = null;
    this.player2 = null;
    this.round = 1;
    this.maxRounds = 3;
    this.p1RoundWins = 0;
    this.p2RoundWins = 0;
    this.roundTime = 0;

    // Combo tracking per player
    this.p1Combo = 0;
    this.p1MaxCombo = 0;
    this.p1ComboDisplay = 0;
    this.p1ComboTimer = 0;
    this.p1TotalDamage = 0;

    this.p2Combo = 0;
    this.p2MaxCombo = 0;
    this.p2ComboDisplay = 0;
    this.p2ComboTimer = 0;
    this.p2TotalDamage = 0;

    // Effects
    this.hitFreeze = 0;
    this.screenShake = { x: 0, y: 0, intensity: 0 };
    this.screenFlash = { color: '#fff', alpha: 0 };

    // Result
    this.winner = 0; // 1 or 2
    this.resultTimer = 0;

    // Fight announcement
    this.fightAnnounce = 0; // countdown timer for "FIGHT!" text
    
    this.weather = new Weather(game.renderer);
    this.weather.setWeather('dojo');
  }

  // ── CREATE FIGHTERS FROM ROSTER ──

  _createFighters() {
    const skin1 = SKINS[this.p1Cursor] || SKINS[0];
    const skin2 = SKINS[this.p2Cursor] || SKINS[1];
    const stats1 = applySkinStats(skin1);
    const stats2 = applySkinStats(skin2);

    this.player1 = new Fighter({
      name: skin1.name,
      isPlayer: true,
      facing: 1,
      x: -120,
      maxHp: stats1.maxHp,
      maxEnergy: 100,
      attack: stats1.attack,
      defense: stats1.defense,
      speed: stats1.speed,
      critChance: stats1.critChance,
      energyRegen: stats1.energyRegen,
      weaponType: skin1.weaponType,
      weapon: skin1.weapon,
      weaponGlow: skin1.weaponGlow,
      eyeColor: skin1.eyeColor,
      color: skin1.color,
      bodyScale: skin1.bodyScale || 1,
      specials: skin1.specials.length > 0 ? skin1.specials : this.p1Skills,
      passive: skin1.passive,
    });

    this.player2 = new Fighter({
      name: skin2.name,
      isPlayer: false,
      facing: -1,
      x: 120,
      maxHp: stats2.maxHp,
      maxEnergy: 100,
      attack: stats2.attack,
      defense: stats2.defense,
      speed: stats2.speed,
      critChance: stats2.critChance,
      energyRegen: stats2.energyRegen,
      weaponType: skin2.weaponType,
      weapon: skin2.weapon,
      weaponGlow: skin2.weaponGlow,
      eyeColor: skin2.eyeColor,
      color: skin2.color,
      bodyScale: skin2.bodyScale || 1,
      specials: skin2.specials.length > 0 ? skin2.specials : this.p2Skills,
      passive: skin2.passive,
    });

    // Sound callbacks
    const audio = this.game.audio;
    this.player1!.onSound((s: string) => audio.play(s));
    this.player2!.onSound((s: string) => audio.play(s));

    // CPU AI for P2
    if (this.p2IsCpu) {
      this.ai = new AI(this.player2!, this.cpuDifficulty * 0.25 + 0.25);
    } else {
      this.ai = null;
    }
  }

  // ── MAIN UPDATE ──

  update(dt: number) {
    const r = this.game.renderer;
    const input = this.game.input;

    // Hit freeze (slow-mo on hit)
    if (this.hitFreeze > 0) {
      this.hitFreeze -= dt;
      dt *= 0.1;
    }

    this.timer += dt;
    if (this.phase === 'fight' || this.phase === 'intro' || this.phase === 'roundEnd') {
        this.weather.update(dt, [this.player1!, this.player2!]);
    }

    for (let i = this.floatingText.length - 1; i >= 0; i--) {
        const ft = this.floatingText[i];
        ft.y -= 40 * (dt / 1000);
        ft.life -= dt;
        if (ft.life <= 0) this.floatingText.splice(i, 1);
    }

    // Global escape — quit to menu from any phase
    if (input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu');
      return;
    }

    switch (this.phase) {
      case 'charSelect': this._updateCharSelect(dt, input, r); break;
      case 'intro':      this._updateIntro(dt, r); break;
      case 'fight':      this._updateFight(dt, input, r); break;
      case 'roundEnd':   this._updateRoundEnd(dt, r); break;
      case 'result':     this._updateResult(dt, input, r); break;
    }
  }

  // ══════════════════════════════════════════════════════════════
  // CHARACTER SELECT
  // ══════════════════════════════════════════════════════════════

  _updateCharSelect(dt: any, input: any, r: any) {
    const W = r.W, H = r.H;

    const COLS_VS = 5;
    const lastIdx = SKINS.length - 1;

    // P1 controls (WASD)
    if (!this.p1Locked) {
      if (input.isKeyJustPressed('KeyW')) this.p1Cursor = Math.max(0, this.p1Cursor - COLS_VS);
      if (input.isKeyJustPressed('KeyS')) this.p1Cursor = Math.min(lastIdx, this.p1Cursor + COLS_VS);
      if (input.isKeyJustPressed('KeyA')) this.p1Cursor = Math.max(0, this.p1Cursor - 1);
      if (input.isKeyJustPressed('KeyD')) this.p1Cursor = Math.min(lastIdx, this.p1Cursor + 1);
      if (input.isKeyJustPressed('KeyF') || input.isKeyJustPressed('KeyG')) {
        this.p1Locked = true;
        this.game.audio.play('menuSelect');
      }
    } else if (input.isKeyJustPressed('KeyR')) {
      this.p1Locked = false;
    }

    // P2 controls (Arrows)
    if (!this.p2Locked) {
      if (input.isKeyJustPressed('ArrowUp')) this.p2Cursor = Math.max(0, this.p2Cursor - COLS_VS);
      if (input.isKeyJustPressed('ArrowDown')) this.p2Cursor = Math.min(lastIdx, this.p2Cursor + COLS_VS);
      if (input.isKeyJustPressed('ArrowLeft')) this.p2Cursor = Math.max(0, this.p2Cursor - 1);
      if (input.isKeyJustPressed('ArrowRight')) this.p2Cursor = Math.min(lastIdx, this.p2Cursor + 1);
      if (input.isKeyJustPressed('KeyJ') || input.isKeyJustPressed('KeyK')) {
        this.p2Locked = true;
        this.game.audio.play('menuSelect');
      }
    } else if (input.isKeyJustPressed('KeyI')) {
      this.p2Locked = false;
    }

    // P2 CPU toggle — press C on keyboard, or T on touch
    if (input.isKeyJustPressed('KeyC')) {
      this.p2IsCpu = !this.p2IsCpu;
      this.game.audio.play('menuSelect');
    }
    if (this.p2IsCpu && input.isKeyJustPressed('KeyV')) {
      this.cpuDifficulty = (this.cpuDifficulty + 1) % 4;
      this.game.audio.play('menuSelect');
    }

    // Both locked? Start fight
    if (this.p1Locked && this.p2Locked) {
      this._createFighters();
      this.phase = 'intro';
      this.timer = 0;
      return;
    }

    // Back to menu
    if (input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu');
      return;
    }

    // ── DRAW CHARACTER SELECT ──
    r.drawFightBackground('dojo', this.timer);
    r.drawVignette();

    // Darken overlay
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.55)');

    // Title
    r.drawText('SELECT FIGHTER', W / 2, H * 0.07, {
      size: 28, color: '#ff6600', style: 'bold', font: 'monospace',
      shadow: '#ff4400', shadowBlur: 15,
    });

    // Player labels
    r.drawText('P1 — WASD + F to lock', W * 0.25, H * 0.14, {
      size: 11, color: '#00ccff', font: 'monospace',
    });
    // CPU mode indicator for P2
    const cpuLabel = `P2 — ${this.p2IsCpu ? 'CPU [C to toggle, V for diff]' : 'Arrows + J to lock [C = CPU]'}`;
    const diffLabels = ['EASY', 'NORMAL', 'HARD', 'INSANE'];
    r.drawText(cpuLabel, W * 0.75, H * 0.14, { size: 11, color: this.p2IsCpu ? '#ffaa00' : '#ff4444', font: 'monospace' });
    if (this.p2IsCpu) {
      r.drawText(`CPU DIFFICULTY: ${diffLabels[this.cpuDifficulty]}`, W * 0.75, H * 0.20, { size: 10, color: '#ffcc66', font: 'monospace' });
    }

    // Scrollable skin grid — 5 columns, show 4 rows around current selection
    const COLS_DRAW = 5;
    const cellW = Math.floor((W - 20) / COLS_DRAW);
    const cellH = Math.min(58, Math.floor(cellW * 0.7));
    const GAP = 3;
    const gridStartY = H * 0.20;
    const ROWS_VISIBLE = Math.floor((H * 0.62) / (cellH + GAP));

    // Compute scroll so cursors stay in view
    const p1Row = Math.floor(this.p1Cursor / COLS_DRAW);
    const p2Row = Math.floor(this.p2Cursor / COLS_DRAW);
    const focusRow = Math.floor((p1Row + p2Row) / 2);
    const scrollRow = Math.max(0, focusRow - Math.floor(ROWS_VISIBLE / 2));
    const startVis = scrollRow * COLS_DRAW;
    const endVis = Math.min(startVis + ROWS_VISIBLE * COLS_DRAW, SKINS.length);

    for (let i = startVis; i < endVis; i++) {
      const skin = SKINS[i];
      const pos = i - startVis;
      const col = pos % COLS_DRAW;
      const row = Math.floor(pos / COLS_DRAW);
      const cx = 10 + col * (cellW + GAP);
      const cy = gridStartY + row * (cellH + GAP);

      const isP1 = (i === this.p1Cursor);
      const isP2 = (i === this.p2Cursor);
      const tierData = TIERS[skin.tier] || TIERS.COMMON;

      let bg = 'rgba(15,12,8,0.75)';
      let border = '#2a2218';
      if (isP1 && isP2) {
        border = '#ffcc00'; bg = 'rgba(50,40,5,0.85)';
      } else if (isP1) {
        border = this.p1Locked ? '#00ffff' : '#0088cc';
        bg = this.p1Locked ? 'rgba(0,35,55,0.85)' : 'rgba(0,18,35,0.75)';
      } else if (isP2) {
        border = this.p2Locked ? '#ff4444' : '#cc3333';
        bg = this.p2Locked ? 'rgba(55,8,8,0.85)' : 'rgba(35,8,8,0.75)';
      }

      r.drawRoundRect(cx, cy, cellW - GAP, cellH, 4, bg, border, 0.9);
      // Tier stripe
      r.drawRect(cx + 2, cy + 2, cellW - GAP - 4, 2, tierData.color + '88');

      const shortName = skin.name.length > 10 ? skin.name.substring(0, 9) + '.' : skin.name;
      r.drawText(shortName, cx + (cellW - GAP) / 2, cy + 13, {
        size: 7, color: isP1 || isP2 ? '#fff' : '#888', font: 'monospace',
        style: (isP1 || isP2) ? 'bold' : 'normal',
      });
      r.drawText(`${skin.stats.attack}atk/${skin.stats.maxHp}hp`, cx + (cellW - GAP) / 2, cy + 24, {
        size: 6, color: '#555', font: 'monospace',
      });

      if (isP1) r.drawText('P1', cx + 8, cy + cellH - 8, { size: 7, color: '#00ccff', style: 'bold', font: 'monospace' });
      if (isP2) r.drawText('P2', cx + (cellW - GAP) - 8, cy + cellH - 8, { size: 7, color: '#ff4444', style: 'bold', font: 'monospace', align: 'right' });
    }

    // Scroll indicators
    if (scrollRow > 0) {
      r.drawText('▲ more', W / 2, gridStartY - 8, { size: 8, color: '#555', font: 'monospace' });
    }
    if (endVis < SKINS.length) {
      r.drawText('▼ more', W / 2, gridStartY + ROWS_VISIBLE * (cellH + GAP) + 4, { size: 8, color: '#555', font: 'monospace' });
    }

    // Lock / ready status
    const statusY = H - 38;
    if (this.p1Locked) {
      r.drawText('P1 READY!', W * 0.25, statusY, {
        size: 14, color: '#00ffff', style: 'bold', font: 'monospace',
        shadow: '#0088cc', shadowBlur: 10,
      });
    }
    if (this.p2Locked) {
      r.drawText('P2 READY!', W * 0.75, statusY, {
        size: 14, color: '#ff4444', style: 'bold', font: 'monospace',
        shadow: '#cc0000', shadowBlur: 10,
      });
    }

    // Hint
    r.drawText('R / I to unlock  •  ESC back  •  F/J to lock', W / 2, H - 14, {
      size: 8, color: '#443322', font: 'monospace',
    });
  }

  // ══════════════════════════════════════════════════════════════
  // INTRO
  // ══════════════════════════════════════════════════════════════

  _updateIntro(dt: any, r: any) {
    const W = r.W, H = r.H;

    // Update fighter animations during intro
    this.player1!.update(dt);
    this.player2!.update(dt);

    this._drawArena(r);

    // Overlay text
    const introAlpha = Math.min(1, this.timer / 500);

    r.drawText('VS', W / 2, H * 0.3, {
      size: 40, color: '#ff4400', style: 'bold', alpha: introAlpha,
      shadow: '#ff0000', shadowBlur: 20,
    });
    r.drawText(this.player1!.name, W * 0.25, H * 0.5, {
      size: 18, color: '#00ccff', style: 'bold', alpha: introAlpha, font: 'monospace',
    });
    r.drawText(this.player2!.name, W * 0.75, H * 0.5, {
      size: 18, color: '#ff4444', style: 'bold', alpha: introAlpha, font: 'monospace',
    });
    r.drawText(`Round ${this.round} of ${this.maxRounds}`, W / 2, H * 0.6, {
      size: 14, color: '#886644', alpha: introAlpha, font: 'monospace',
    });
    r.drawText('Best of 3', W / 2, H * 0.66, {
      size: 11, color: '#665544', alpha: introAlpha, font: 'monospace',
    });

    if (this.timer > 2000) {
      this.phase = 'fight';
      this.timer = 0;
      this.fightAnnounce = 1000; // Show "FIGHT!" for 1 second
    }
  }

  // ══════════════════════════════════════════════════════════════
  // FIGHT
  // ══════════════════════════════════════════════════════════════

  _updateFight(dt: any, input: any, r: any) {
    this.roundTime += dt;

    // Fight announcement timer
    if (this.fightAnnounce > 0) {
      this.fightAnnounce -= dt;
    }

    // Player 1 input (WASD + F/G/H/R/T)
    this._handleP1Input(dt, input);

    // Player 2 input (Arrows + J/K/L/I/O)
    if (!this.p2IsCpu) {
      this._handleP2Input(dt, input);
    }
    if (this.p2IsCpu && this.ai) {
      this.ai.update(dt, this.player1!);
    }

    // Update fighters
    this.player1!.update(dt);
    this.player2!.update(dt);

    // Face each other
    this.player1!.facing = this.player1!.x < this.player2!.x ? 1 : -1;
    this.player2!.facing = this.player2!.x < this.player1!.x ? 1 : -1;

    // Clamp positions
    const arenaHalf = 250;
    this.player1!.x = Math.max(-arenaHalf, Math.min(arenaHalf, this.player1!.x));
    this.player2!.x = Math.max(-arenaHalf, Math.min(arenaHalf, this.player2!.x));

    // Push apart if overlapping
    const dist = Math.abs(this.player1!.x - this.player2!.x);
    if (dist < 30) {
      const push = (30 - dist) / 2;
      if (this.player1!.x < this.player2!.x) {
        this.player1!.x -= push;
        this.player2!.x += push;
      } else {
        this.player1!.x += push;
        this.player2!.x -= push;
      }
    }

    // Hit detection
    this._checkHits();

    // Combo display timers
    if (this.p1ComboTimer > 0) {
      this.p1ComboTimer -= dt;
      if (this.p1ComboTimer <= 0) this.p1ComboDisplay = 0;
    }
    if (this.p2ComboTimer > 0) {
      this.p2ComboTimer -= dt;
      if (this.p2ComboTimer <= 0) this.p2ComboDisplay = 0;
    }

    // Screen shake decay
    this.screenShake.intensity *= 0.9;
    this.screenShake.x *= 0.8;
    this.screenShake.y *= 0.8;
    this.screenFlash.alpha *= 0.92;

    // Check for round end
    if (this.player1!.hp <= 0 || this.player2!.hp <= 0) {
      this._endRound();
    }

    // Draw
    this._drawArena(r);

    // Fight announcement overlay
    if (this.fightAnnounce > 0) {
      const fAlpha = Math.min(1, this.fightAnnounce / 300);
      const fScale = 30 + (1 - this.fightAnnounce / 1000) * 10;
      r.drawText('FIGHT!', r.W / 2, r.H * 0.35, {
        size: fScale, color: '#ffcc00', style: 'bold', alpha: fAlpha,
        shadow: '#ff6600', shadowBlur: 25, font: 'monospace',
      });
    }
  }

  _handleP1Input(dt: any, input: any) {
    const p = this.player1!;
    const target = this.player2!;
    if (p.state === 'dead') return;
    const canAct = p.canAct();

    if (canAct) {
      if (input.consumeBuffer('KeyW')) p.jump();
      if (input.consumeBuffer('KeyF')) p.attackLight();
      if (input.consumeBuffer('KeyG')) p.attackHeavy();
      if (input.consumeBuffer('KeyH')) {
        const forward = p.facing === 1 ? input.isKeyDown('KeyD') : input.isKeyDown('KeyA');
        if (forward && Math.abs(p.x - target.x) < 50 && !p.airborne) p.grabThrow(target);
        else p.attackKick();
      }
      if (input.consumeBuffer('Digit1')) p.useSpecial(0);
      if (input.consumeBuffer('Digit2')) p.useSpecial(1);
      if (input.consumeBuffer('Digit3')) p.useSpecial(2);
      if (input.consumeBuffer('KeyT')) p.dodge(input.isKeyDown('KeyD') ? 'forward' : 'back');
    }

    let moving = false;
    if (input.isKeyDown('KeyD')) { if (p.facing === 1) p.moveForward(dt); else p.moveBackward(dt); moving = true; }
    else if (input.isKeyDown('KeyA')) { if (p.facing === -1) p.moveForward(dt); else p.moveBackward(dt); moving = true; }
    if (!moving && (p.state === STATES.WALK_F || p.state === STATES.WALK_B)) p.stopMoving();

    if (input.isKeyDown('KeyR')) { if (p.canAct() && !p.isBlocking) p.block(); }
  }

  _handleP2Input(dt: any, input: any) {
    const p = this.player2!;
    const target = this.player1!;
    if (p.state === 'dead') return;
    const canAct = p.canAct();

    if (canAct) {
      if (input.consumeBuffer('ArrowUp')) p.jump();
      if (input.consumeBuffer('KeyJ')) p.attackLight();
      if (input.consumeBuffer('KeyK')) p.attackHeavy();
      if (input.consumeBuffer('KeyL')) {
        const forward = p.facing === 1 ? input.isKeyDown('ArrowRight') : input.isKeyDown('ArrowLeft');
        if (forward && Math.abs(p.x - target.x) < 50 && !p.airborne) p.grabThrow(target);
        else p.attackKick();
      }
      if (input.consumeBuffer('Numpad1')) p.useSpecial(0);
      if (input.consumeBuffer('Numpad2')) p.useSpecial(1);
      if (input.consumeBuffer('Numpad3')) p.useSpecial(2);
      if (input.consumeBuffer('KeyO')) p.dodge(input.isKeyDown('ArrowRight') ? 'forward' : 'back');
    }

    let moving = false;
    if (input.isKeyDown('ArrowRight')) { if (p.facing === 1) p.moveForward(dt); else p.moveBackward(dt); moving = true; }
    else if (input.isKeyDown('ArrowLeft')) { if (p.facing === -1) p.moveForward(dt); else p.moveBackward(dt); moving = true; }
    if (!moving && (p.state === STATES.WALK_F || p.state === STATES.WALK_B)) p.stopMoving();

    if (input.isKeyDown('KeyI')) { if (p.canAct() && !p.isBlocking) p.block(); }
  }

  // ── HIT DETECTION ──

  _checkHits() {
    // P1 hits P2
    if ((this.player1! as any).activeHit && !(this.player1! as any).hitThisSwing) {
      const hit = (this.player1! as any).activeHit;
      const hb = hit.hitbox;
      const px = this.player1!.x + hb.x * this.player1!.facing;
      const py = hb.y;
      const ex = this.player2!.x;
      const ey = 0;

      if (Math.abs(px - ex) < hb.w && Math.abs(py - ey) < hb.h + 20) {
        const dmg = this.player2!.takeDamage(hit.damage, hit.kb, hit.hitstun, hit.isCrit, this.player1);
        (this.player1! as any).hitThisSwing = true;
        (this.player1! as any).activeHit = null;

        const screenX = this.game.renderer.W/2 + this.player2!.x*this.game.renderer.scale;
        const screenY = this.game.renderer.groundY - 80*this.game.renderer.scale;

        if ((this.player2! as any).justPerfectDodged) {
            (this.player2! as any).justPerfectDodged = false;
            this.screenFlash = { color: '#ff00ff', alpha: 0.3 };
            this.floatingText.push({ x: screenX, y: screenY, text: 'PERFECT DODGE!', color: '#ff00ff', size: 24, life: 1000 });
            this.game.audio.play('dodge');
        } else if (this.player2!.isBlocking && (this.player2! as any).parryWindow > 0) {
            this.floatingText.push({ x: screenX, y: screenY, text: 'PARRY!', color: '#00ffff', size: 24, life: 1000 });
        } else if (this.player2!.isBlocking) {
            this.floatingText.push({ x: screenX, y: screenY, text: 'BLOCK', color: '#aaaaaa', size: 16, life: 1000 });
        } else if (dmg > 0) {
            this.p1TotalDamage += dmg;
            this.p1Combo++;
            this.p1ComboDisplay = this.p1Combo;
            this.p1ComboTimer = 1500;
            if (this.p1Combo > this.p1MaxCombo) this.p1MaxCombo = this.p1Combo;

            // Effects
            this.hitFreeze = hit.isCounterBurst ? 120 : hit.isUltimate ? 160 : hit.kb >= 10 ? 80 : 40;
            this.screenShake.intensity = Math.min(8, hit.kb * 0.5);
            this.screenShake.x = this.player1!.facing;
            this.screenShake.y = this.player2!.airborne ? -0.35 : -0.15;
            if (hit.isCrit) this.screenFlash = { color: '#ffff00', alpha: 0.3 };
            if (hit.isCounter || (this.player2! as any).lastHitMeta?.counterHit) {
              this.screenFlash = { color: '#00ddff', alpha: 0.28 };
              this.floatingText.push({ x: screenX, y: screenY - 28, text: 'COUNTER!', color: '#00ddff', size: 22, life: 900 });
            }
            if ((this.player2! as any).lastHitMeta?.wallBounce) {
              this.hitFreeze = Math.max(this.hitFreeze, 110);
              this.screenFlash = { color: '#ff8844', alpha: 0.22 };
            }
            const color = hit.isCrit ? '#ff0000' : '#ffffff';
            this.floatingText.push({ x: screenX, y: screenY, text: Math.floor(dmg).toString() + (hit.isCrit ? '!' : ''), color, size: hit.isCrit ? 26 : 20, life: 1000 });
        }
      }
    }

    // P2 hits P1
    if ((this.player2! as any).activeHit && !(this.player2! as any).hitThisSwing) {
      const hit = (this.player2! as any).activeHit;
      const hb = hit.hitbox;
      const ex = this.player2!.x + hb.x * this.player2!.facing;
      const ey = hb.y;
      const px = this.player1!.x;
      const py = 0;

      if (Math.abs(ex - px) < hb.w && Math.abs(ey - py) < hb.h + 20) {
        const dmg = this.player1!.takeDamage(hit.damage, hit.kb, hit.hitstun, hit.isCrit, this.player2);
        (this.player2! as any).hitThisSwing = true;
        (this.player2! as any).activeHit = null;

        const screenX = this.game.renderer.W/2 + this.player1!.x*this.game.renderer.scale;
        const screenY = this.game.renderer.groundY - 80*this.game.renderer.scale;

        if ((this.player1! as any).justPerfectDodged) {
            (this.player1! as any).justPerfectDodged = false;
            this.screenFlash = { color: '#ff00ff', alpha: 0.3 };
            this.floatingText.push({ x: screenX, y: screenY, text: 'PERFECT DODGE!', color: '#ff00ff', size: 24, life: 1000 });
            this.game.audio.play('dodge');
        } else if (this.player1!.isBlocking && (this.player1! as any).parryWindow > 0) {
            this.floatingText.push({ x: screenX, y: screenY, text: 'PARRY!', color: '#00ffff', size: 24, life: 1000 });
        } else if (this.player1!.isBlocking) {
            this.floatingText.push({ x: screenX, y: screenY, text: 'BLOCK', color: '#aaaaaa', size: 16, life: 1000 });
        } else if (dmg > 0) {
            this.p2TotalDamage += dmg;
            this.p2Combo++;
            this.p2ComboDisplay = this.p2Combo;
            this.p2ComboTimer = 1500;
            if (this.p2Combo > this.p2MaxCombo) this.p2MaxCombo = this.p2Combo;

            // Effects
            this.hitFreeze = hit.isCounterBurst ? 120 : hit.isUltimate ? 160 : hit.kb >= 10 ? 80 : 40;
            this.screenShake.intensity = Math.min(8, hit.kb * 0.5);
            this.screenShake.x = this.player2!.facing;
            this.screenShake.y = this.player1!.airborne ? -0.35 : -0.15;
            if (hit.isCrit) this.screenFlash = { color: '#ffff00', alpha: 0.3 };
            if (hit.isCounter || (this.player1! as any).lastHitMeta?.counterHit) {
              this.screenFlash = { color: '#00ddff', alpha: 0.28 };
              this.floatingText.push({ x: screenX, y: screenY - 28, text: 'COUNTER!', color: '#00ddff', size: 22, life: 900 });
            }
            if ((this.player1! as any).lastHitMeta?.wallBounce) {
              this.hitFreeze = Math.max(this.hitFreeze, 110);
              this.screenFlash = { color: '#ff8844', alpha: 0.22 };
            }
            const color = hit.isCrit ? '#ff0000' : '#ffffff';
            this.floatingText.push({ x: screenX, y: screenY, text: Math.floor(dmg).toString() + (hit.isCrit ? '!' : ''), color, size: hit.isCrit ? 26 : 20, life: 1000 });
        }
      }
    }
  }

  // ── ROUND END ──

  _endRound() {
    const p1Won = this.player2!.hp <= 0;
    if (p1Won) {
      this.p1RoundWins++;
    } else {
      this.p2RoundWins++;
    }

    this.game.audio.play('ko');
    this.screenFlash = { color: '#ffffff', alpha: 0.5 };
    this.screenShake.intensity = 10;

    // Reset combo counters on round end
    this.p1Combo = 0;
    this.p2Combo = 0;

    const needed = Math.ceil(this.maxRounds / 2);
    if (this.p1RoundWins >= needed || this.p2RoundWins >= needed) {
      // Match over
      this.winner = this.p1RoundWins >= needed ? 1 : 2;
      this.phase = 'result';
      this.timer = 0;
      this.resultTimer = 0;
      this.game.audio.play('victory');
    } else {
      // Next round
      this.phase = 'roundEnd';
      this.timer = 0;
    }
  }

  _updateRoundEnd(dt: any, r: any) {
    // Update fighters during round end (for animation)
    this.player1!.update(dt);
    this.player2!.update(dt);

    this._drawArena(r);

    const rAlpha = Math.min(1, this.timer / 300);
    const lastRoundP1Won = this.player2!.hp <= 0;
    const text = lastRoundP1Won ? 'P1 WINS ROUND!' : 'P2 WINS ROUND!';
    const color = lastRoundP1Won ? '#00ccff' : '#ff4444';

    r.drawText(text, r.W / 2, r.H * 0.35, {
      size: 28, color: color, style: 'bold', alpha: rAlpha,
      shadow: '#000', shadowBlur: 10, font: 'monospace',
    });

    if (this.timer > 2000) {
      this.round++;
      this.player1!.resetForRound(-120);
      this.player2!.resetForRound(120);
      this.phase = 'intro';
      this.timer = 0;
      this.roundTime = 0;
    }
  }

  // ══════════════════════════════════════════════════════════════
  // RESULT
  // ══════════════════════════════════════════════════════════════

  _updateResult(dt: any, input: any, r: any) {
    this.resultTimer += dt;

    // Update fighters during result
    this.player1!.update(dt);
    this.player2!.update(dt);

    this._drawArena(r);

    const W = r.W, H = r.H;
    const alpha = Math.min(1, this.resultTimer / 500);

    // Overlay
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.6)', alpha);

    // Winner text
    const winColor = this.winner === 1 ? '#00ccff' : '#ff4444';
    const winName = this.winner === 1 ? this.player1!.name : this.player2!.name;

    r.drawText(`PLAYER ${this.winner} WINS!`, W / 2, H * 0.22, {
      size: 34, color: winColor, style: 'bold', alpha,
      shadow: this.winner === 1 ? '#0066aa' : '#cc0000', shadowBlur: 20,
      font: 'monospace',
    });
    r.drawText(winName, W / 2, H * 0.32, {
      size: 20, color: '#ffcc66', style: 'bold', alpha, font: 'monospace',
    });

    // Stats
    const stats = [
      `Rounds: P1 ${this.p1RoundWins} - ${this.p2RoundWins} P2`,
      `P1 Max Combo: ${this.p1MaxCombo}  |  P2 Max Combo: ${this.p2MaxCombo}`,
      `P1 Damage: ${Math.floor(this.p1TotalDamage)}  |  P2 Damage: ${Math.floor(this.p2TotalDamage)}`,
    ];

    stats.forEach((s, i) => {
      r.drawText(s, W / 2, H * 0.44 + i * 24, {
        size: 12, color: '#ccaa77', font: 'monospace', alpha,
      });
    });

    if (this.resultTimer > 1500) {
      r.drawText('SPACE / ENTER to rematch  |  ESC for menu', W / 2, H * 0.75, {
        size: 12, color: '#887766', font: 'monospace',
        alpha: 0.5 + Math.sin(this.resultTimer * 0.004) * 0.3,
      });

      if (input.isKeyJustPressed('Space') || input.isKeyJustPressed('Enter')) {
        // Rematch with same characters
        this._rematch();
      }
      if (input.isKeyJustPressed('Escape')) {
        this.game.changeScene('menu');
      }
    }
  }

  _rematch() {
    this._createFighters();
    this.round = 1;
    this.p1RoundWins = 0;
    this.p2RoundWins = 0;
    this.roundTime = 0;
    this.p1Combo = 0;
    this.p1MaxCombo = 0;
    this.p1ComboDisplay = 0;
    this.p1ComboTimer = 0;
    this.p1TotalDamage = 0;
    this.p2Combo = 0;
    this.p2MaxCombo = 0;
    this.p2ComboDisplay = 0;
    this.p2ComboTimer = 0;
    this.p2TotalDamage = 0;
    this.winner = 0;
    this.resultTimer = 0;
    this.hitFreeze = 0;
    this.screenShake = { x: 0, y: 0, intensity: 0 };
    this.screenFlash = { color: '#fff', alpha: 0 };
    this.phase = 'intro';
    this.timer = 0;
  }

  cleanup() {
    this.player1?.destroy();
    this.player2?.destroy();
  }

  // ══════════════════════════════════════════════════════════════
  // DRAWING
  // ══════════════════════════════════════════════════════════════

  _drawArena(r: any) {
    const W = r.W, H = r.H;

    // Shake offset
    if (this.screenShake.intensity > 0.1) r.drawScreenShake(this.screenShake.intensity, this.screenShake.x, this.screenShake.y);

    // Background
    r.drawFightBackground('dojo', this.timer);

    // Draw fighters
    this._drawFighter(r, this.player1);
    this._drawFighter(r, this.player2);

    this.weather.draw();

    // Hit effects
    this._drawHitEffects(r, this.player1);
    this._drawHitEffects(r, this.player2);

    // Vignette
    r.drawVignette();

    // Screen flash
    if (this.screenFlash.alpha > 0.01) {
      r.drawScreenFlash(this.screenFlash.color, this.screenFlash.alpha);
    }

    // HUD
    this._drawHUD(r);
  }

  _drawFighter(r: any, fighter: any) {
    const rx = fighter.getRenderX(r);
    const ry = fighter.getRenderY(r);

    // Invuln flash
    if (fighter.invulnFrames > 0 && Math.sin(this.timer * 0.02) > 0) return;

    r.drawSkeleton(
      fighter.skeleton,
      rx, ry,
      fighter.facing,
      fighter.color,
      fighter.weaponGlow,
      fighter.bodyScale,
      fighter.features || {},
    );
  }

  _drawHitEffects(r: any, fighter: any) {
    for (const eff of fighter.hitEffects) {
      const progress = eff.timer / eff.maxTime;
      const rx = r.W / 2 + (fighter.x + eff.x * fighter.facing) * r.scale;
      const ry = r.groundY + eff.y * r.scale;
      r.drawHitSpark(rx, ry, eff.size, eff.color, progress);
    }
  }

  _drawHUD(r: any) {
    const W = r.W, H = r.H;
    const barW = Math.min(200, W * 0.3);
    const barH = 14;
    const pad = 15;

    // P1 HP (left side, blue)
    r.drawBar(pad, pad, barW, barH, this.player1!.hp / this.player1!.maxHp, '#00aaff', 'rgba(0,0,0,0.5)', '#225577');
    r.drawText('P1 ' + this.player1!.name, pad + barW / 2, pad + barH / 2, {
      size: 9, color: '#fff', font: 'monospace',
    });

    // P1 energy
    r.drawBar(pad, pad + barH + 4, barW * 0.7, 6, this.player1!.energy / this.player1!.maxEnergy, '#ffaa00', 'rgba(0,0,0,0.3)');

    // P2 HP (right side, red)
    r.drawBar(W - pad - barW, pad, barW, barH, this.player2!.hp / this.player2!.maxHp, '#ff3333', 'rgba(0,0,0,0.5)', '#772222');
    r.drawText('P2 ' + this.player2!.name, W - pad - barW / 2, pad + barH / 2, {
      size: 9, color: '#fff', font: 'monospace',
    });

    // P2 energy
    r.drawBar(W - pad - barW * 0.7, pad + barH + 4, barW * 0.7, 6, this.player2!.energy / this.player2!.maxEnergy, '#ffaa00', 'rgba(0,0,0,0.3)');

    // Floating text
    this.floatingText.forEach(ft => {
        r.drawText(ft.text, ft.x, ft.y, {
            size: ft.size * r.scale, color: ft.color, style: 'bold italic',
            alpha: ft.life / 1000, shadow: '#000', shadowBlur: 4
        });
    });

    // Round indicators (center top)
    const indicatorY = pad + 6;
    const dotSpacing = 14;

    // P1 round dots (left of center)
    for (let i = 0; i < Math.ceil(this.maxRounds / 2); i++) {
      const dx = W / 2 - 20 - i * dotSpacing;
      const color = i < this.p1RoundWins ? '#00ccff' : 'rgba(255,255,255,0.2)';
      r.drawCircle(dx, indicatorY, 4, color);
    }

    // P2 round dots (right of center)
    for (let i = 0; i < Math.ceil(this.maxRounds / 2); i++) {
      const dx = W / 2 + 20 + i * dotSpacing;
      const color = i < this.p2RoundWins ? '#ff4444' : 'rgba(255,255,255,0.2)';
      r.drawCircle(dx, indicatorY, 4, color);
    }

    // Round number center
    r.drawText(`R${this.round}`, W / 2, indicatorY, {
      size: 10, color: '#886644', font: 'monospace',
    });

    // P1 combo display (left side)
    if (this.p1ComboDisplay > 1) {
      const cAlpha = Math.min(1, this.p1ComboTimer / 500);
      r.drawText(`${this.p1ComboDisplay} COMBO!`, W * 0.2, H * 0.22, {
        size: Math.min(22, 14 + this.p1ComboDisplay * 2), color: '#00ccff',
        style: 'bold', alpha: cAlpha, font: 'monospace',
        shadow: '#0066aa', shadowBlur: 10,
      });
    }

    // P2 combo display (right side)
    if (this.p2ComboDisplay > 1) {
      const cAlpha = Math.min(1, this.p2ComboTimer / 500);
      r.drawText(`${this.p2ComboDisplay} COMBO!`, W * 0.8, H * 0.22, {
        size: Math.min(22, 14 + this.p2ComboDisplay * 2), color: '#ff4444',
        style: 'bold', alpha: cAlpha, font: 'monospace',
        shadow: '#cc0000', shadowBlur: 10,
      });
    }

    // Controls hint (bottom)
    if (this.phase === 'fight') {
      r.drawText('P1: WASD F/G/H R T  |  P2: Arrows J/K/L I O', W / 2, H - 12, {
        size: 8, color: '#443322', font: 'monospace',
      });
    }
  }
}

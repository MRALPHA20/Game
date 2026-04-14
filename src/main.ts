// ── Shadow Ronin — Main Entry Point ─────────────────────────────
// A 2D shadow-style fighting RPG for mobile (Play Store via Capacitor)

import Renderer from './core/Renderer.js';
import Input from './core/Input.js';
import Audio from './core/Audio.js';
import { initSaveSystem, loadSave, writeSave } from './core/Save.js';
import MenuScene from './scenes/MenuScene.js';
import CampaignScene from './scenes/CampaignScene.js';
import FightScene from './scenes/FightScene.js';
import ShopScene from './scenes/ShopScene.js';
import SkillScene from './scenes/SkillScene.js';
import StoreScene from './scenes/StoreScene.js';
import ArenaScene from './scenes/ArenaScene.js';
import CharSelectScene from './scenes/CharSelectScene.js';
import VersusScene from './scenes/VersusScene.js';
import TrainingScene from './scenes/TrainingScene.js';
import SkinShopScene from './scenes/SkinShopScene.js';
import SkinGalleryScene from './scenes/SkinGalleryScene.js';
import DailyRewardScene from './scenes/DailyRewardScene.js';
import BossRushScene from './scenes/BossRushScene.js';
import _GachaScene from './scenes/GachaScene.js';
import DojoScene from './scenes/DojoScene.js';
import SettingsScene from './scenes/SettingsScene.js';
import TowerScene from './scenes/TowerScene.js';
import RoguelikeScene from './scenes/RoguelikeScene.js';
import OnlineVersusScene from './scenes/OnlineVersusScene.js';
import TutorialScene from './scenes/TutorialScene.js';
import Music from './core/Music.js';
import iap from './core/IAP.js';
import ads from './core/Ads.js';
import playServices from './core/PlayServices.js';
import replay from './core/Replay.js';
import { App } from '@capacitor/app';

export default class Game {
  renderer: Renderer;
  input: Input;
  audio: Audio;
  music: Music;
  currentScene: any;
  sceneName: string;
  lastTime: number;
  running: boolean;
  initialized: boolean;
  fadeAlpha: number;
  fadeDir: number;
  fadeSpeed: number;
  pendingScene: string | null;
  pendingCharSelect: any;
  _lastReplay: any;
  debug: {
    enabled: boolean;
    fps: number;
    frames: number;
    accum: number;
    dtAvg: number;
  };

  constructor() {
    const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
    this.renderer = new (Renderer as any)();
    this.input = new Input(canvas, this.renderer);
    this.audio = new Audio();
    this.music = new Music();

    this.currentScene = null;
    this.sceneName = '';
    this.lastTime = 0;
    this.running = true;
    this.initialized = false;

    // Screen transition
    this.fadeAlpha = 1;     // Start fully black
    this.fadeDir = -1;      // -1 = fading in, 1 = fading out
    this.fadeSpeed = 3;     // Alpha change per second
    this.pendingScene = null;
    this.pendingCharSelect = null;

    // Debug overlay (F3 toggle) — on-screen FPS / scene / player state.
    this.debug = {
      enabled: false,
      fps: 0,
      frames: 0,
      accum: 0,
      dtAvg: 0,
    };

    // Prevent default mobile behaviors
    document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault());

    this._setupNativeListeners();
    this._setupResizeListener();
    this._setupOrientationLock();
    this._boot();
  }

  _setupOrientationLock() {
    const tryLock = () => {
      try {
        const screenAny = screen as any;
        if (screenAny.orientation?.lock) {
          screenAny.orientation.lock('landscape').catch(() => {});
        }
      } catch { /* no-op */ }
    };
    window.addEventListener('pointerdown', tryLock, { once: true });
    window.addEventListener('touchstart', tryLock, { once: true });
  }

  _setupResizeListener() {
    window.addEventListener('resize', () => {
      if (!this.renderer) return;
      this.renderer.resize();
      if (this.currentScene?.controls?.resize) {
        try { this.currentScene.controls.resize(); } catch {}
      }
    });
  }

  async _boot() {
    const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
    await this.renderer.init(canvas);
    await initSaveSystem();

    const boot = loadSave();
    this.input.loadKeybinds(boot?.settings?.keybinds);
    this.input.setVibration(boot?.settings?.vibration !== false);

    iap.init().catch(e => console.warn('IAP init fail', e));
    ads.init().catch(e => console.warn('Ads init fail', e));
    playServices.init().catch(e => console.warn('PlayServices init fail', e));

    const initAudio = () => {
      this.audio.init();
      this.audio.resume();

      const save = loadSave();
      if (save.settings) {
        this.audio.volume = save.settings.audioVolume;
        this.music.volume = save.settings.musicVolume;
      }

      const ctx = this.audio.ctx;
      if (ctx) this.music.init(ctx);
      this.music.play('menu');
      ['touchstart', 'mousedown', 'keydown'].forEach(ev => document.removeEventListener(ev, initAudio));
    };
    ['touchstart', 'mousedown', 'keydown'].forEach(ev => document.addEventListener(ev, initAudio, { once: true }));

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.running = false;
      else { this.running = true; this.lastTime = performance.now(); }
    });

    this.initialized = true;
    
    const save = loadSave() as any;
    if (save && !save.tutorialComplete) {
        this._doChangeScene('tutorial');
    } else {
        this._doChangeScene('menu');
    }
    
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _setupNativeListeners() {
    const windowAny = window as any;
    if (typeof window !== 'undefined' && windowAny.Capacitor) {
      App.addListener('backButton', () => {
        if (this.sceneName === 'menu') {
          App.exitApp();
        } else if (this.sceneName === 'fight' && this.currentScene?.paused) {
          this.changeScene('campaign');
        } else if (this.sceneName === 'fight') {
          this.currentScene.paused = true;
        } else {
          this.changeScene('menu');
        }
      });
    }
  }

  changeScene(name: string) {
    if (this.fadeDir === 1) return;
    this.pendingScene = name;
    this.fadeDir = 1;
  }

  _doChangeScene(name: string) {
    this.sceneName = name;
    this.input?.clearTransient?.();

    const musicMap: Record<string, string> = {
      menu:      'menu',
      campaign:  'menu',
      shop:      'menu',
      skills:    'menu',
      store:     'menu',
      skins:     'menu',
      rewards:   'menu',
      charselect:'menu',
      gacha:     'menu',
      settings:  'menu',
      training:  'fight',
      versus:    'fight',
      arena:     'arena',
      bossrush:  'boss',
      tower:     'arena',
      roguelike: 'arena',
      online_versus: 'fight',
      tutorial:  'fight',
      dojo:      'fight',
      };    const mood = musicMap[name] || 'menu';
    this.music.play(mood);
    
    switch (name) {
      case 'menu':    this.currentScene = new (MenuScene as any)(this); break;
      case 'campaign': this.currentScene = new (CampaignScene as any)(this); break;
      case 'shop':    this.currentScene = new (ShopScene as any)(this); break;
      case 'skills':  this.currentScene = new (SkillScene as any)(this); break;
      case 'store':   this.currentScene = new (StoreScene as any)(this); break;
      case 'arena':   this.currentScene = new (ArenaScene as any)(this); break;
      case 'roguelike': this.currentScene = new RoguelikeScene(this); break;
      case 'online_versus': this.currentScene = new OnlineVersusScene(this); break;
      case 'tutorial': this.currentScene = new TutorialScene(this); break;
      case 'charselect': {
        const ctx = this.pendingCharSelect;
        this.currentScene = new (CharSelectScene as any)(this, ctx?.returnTo, ctx?.fightData);
        this.pendingCharSelect = null;
        break;
      }
      case 'versus':  this.currentScene = new (VersusScene as any)(this); break;
      case 'training': this.currentScene = new (TrainingScene as any)(this); break;
      case 'skins':   this.currentScene = new (SkinShopScene as any)(this); break;
      case 'skingallery': case 'gallery': this.currentScene = new (SkinGalleryScene as any)(this); break;
      case 'rewards': this.currentScene = new (DailyRewardScene as any)(this); break;
      case 'bossrush': this.currentScene = new (BossRushScene as any)(this); break;
      case 'tower':    this.currentScene = new (TowerScene as any)(this); break;
      case 'dojo':     this.currentScene = new (DojoScene as any)(this); break;
      case 'settings': this.currentScene = new (SettingsScene as any)(this); break;
      default:        this.currentScene = new (MenuScene as any)(this); break;
    }
  }

  startCharSelect(returnTo: string, fightData: any) {
    this.pendingCharSelect = { returnTo, fightData };
    this.changeScene('charselect');
  }

  startFight(chapter: any, stageIndex: number) {
    this.currentScene = new (FightScene as any)(this, chapter, stageIndex);
    this.sceneName = 'fight';
    const isBoss = chapter.stages[stageIndex]?.isBoss;
    this.music.play(isBoss ? 'boss' : 'fight');
  }

  endFight(won: boolean, chapter: any, stageIndex: number, results: any) {
    const save = loadSave();
    const oldLevel = save.level;
    save.totalFights++;
    if (results.combo > save.highestCombo) save.highestCombo = results.combo;

    this.updateChallenge('damage', results.damageDealt || 0);
    if (results.combo >= 8) this.updateChallenge('combos', results.combo);

    if (won) {
      save.totalWins++;
      this.updateChallenge('wins', 1);
      if (results.damageTaken === 0) this.updateChallenge('perfect', 1);

      save.gold += results.gold;
      save.xp += results.xp;

      while (save.xp >= save.xpToNext) {
          save.xp -= save.xpToNext;
          save.level++;
          save.skillPoints++;
          save.xpToNext = Math.floor(100 * Math.pow(1.2, save.level - 1));
      }
      const key = `${chapter.id}-${stageIndex}`;
      if (!save.campaign.stagesCompleted.includes(key)) {
        save.campaign.stagesCompleted.push(key);
      }
    }

    writeSave(save).then(() => {
      if (save.level > oldLevel) {
        this.audio.play('victory'); 
        (this.renderer as any).drawScreenFlash('#ffffff', 0.5);
      }
      this.changeScene('campaign');
    });
  }

  endArena(results: any) {
    const save = loadSave();
    const oldLevel = save.level;
    save.totalFights += results.kills;
    save.totalWins += results.kills;
    save.totalKOs += results.kills;
    if (results.bestCombo > save.highestCombo) save.highestCombo = results.bestCombo;

    this.updateChallenge('arena', results.waves);
    if (results.waves >= 25) this.updateChallenge('arena_week', results.waves);

    save.gold += results.gold;
    save.xp += results.xp;
    while (save.xp >= save.xpToNext) {
      save.xp -= save.xpToNext;
      save.level++;
      save.skillPoints++;
      save.xpToNext = Math.floor(100 * Math.pow(1.2, save.level - 1));
    }

    if (!(save as any).arena) (save as any).arena = { bestWave: 0, bestScore: 0 };
    if (results.waves > (save as any).arena.bestWave) (save as any).arena.bestWave = results.waves;
    if (results.score > (save as any).arena.bestScore) (save as any).arena.bestScore = results.score;

    playServices.submitScore('arena_waves', (save as any).arena.bestWave);
    playServices.submitScore('arena_score', (save as any).arena.bestScore);

    writeSave(save).then(() => {
      if (save.level > oldLevel) {
        this.audio.play('victory'); 
        (this.renderer as any).drawScreenFlash('#ffffff', 0.5);
      }
      this.changeScene('menu');
    });
  }

  updateChallenge(id: string, amount: number) {
    const save = loadSave() as any;
    if (!save.challenges) return;
    [...save.challenges.daily, ...save.challenges.weekly].forEach(c => {
      if (c.id === id || (c.id === 'wins_week' && id === 'wins')) {
        c.progress += amount;
      } else if (c.id === 'combos' && id === 'combos' && amount >= (c as any).goal) {
        c.progress = (c as any).goal;
      }
    });
    writeSave(save);
  }

  _loop(time: number) {
    if (!this.running || !this.initialized) {
      this.lastTime = time;
      requestAnimationFrame((t) => this._loop(t));
      return;
    }

    const dt = Math.min(time - this.lastTime, 50);
    this.lastTime = time;

    this.input.poll();
    replay.tick();

    if (this.input.isKeyJustPressed('F3')) this.debug.enabled = !this.debug.enabled;
    if (this.input.isKeyJustPressed('F6')) {
      replay.start();
      console.log('[Replay] recording started (seed', replay.seed, ')');
    }
    if (this.input.isKeyJustPressed('F7')) {
      const dump = replay.export();
      replay.stop();
      this._lastReplay = dump;
      console.log('[Replay] stopped.', replay.events.length, 'events.');
      if (typeof window !== 'undefined') (window as any).lastReplay = dump;
    }
    if (this.input.isKeyJustPressed('F8') && this._lastReplay) {
      replay.loadAndPlay(this._lastReplay, this);
      console.log('[Replay] playing back last recording');
    }

    this.debug.frames++;
    this.debug.accum += dt;
    if (this.debug.accum >= 1000) {
      this.debug.fps = Math.round((this.debug.frames * 1000) / this.debug.accum);
      this.debug.dtAvg = +(this.debug.accum / this.debug.frames).toFixed(2);
      this.debug.frames = 0;
      this.debug.accum = 0;
    }

    this.renderer.clear(dt);

    if (this.currentScene) {
      this.currentScene.update(dt);
    }

    if (this.debug.enabled) this._drawDebugOverlay();

    if (this.fadeAlpha > 0 || this.fadeDir > 0) {
      this.fadeAlpha += this.fadeDir * this.fadeSpeed * (dt / 1000);
      this.fadeAlpha = Math.max(0, Math.min(1, this.fadeAlpha));

      if (this.fadeDir > 0 && this.fadeAlpha >= 1 && this.pendingScene) {
        this._doChangeScene(this.pendingScene);
        this.pendingScene = null;
        this.fadeDir = -1;
      }

      (this.renderer as any).drawScreenFlash('#000000', this.fadeAlpha);
    }

    this._drawOrientationWarningIfNeeded();

    this.music.update(dt);
    this.input.endFrame();
    requestAnimationFrame((t) => this._loop(t));
  }

  _drawDebugOverlay() {
    const r = this.renderer;
    if (!r) return;
    const lines = [
      `FPS:   ${this.debug.fps}`,
      `dt:    ${this.debug.dtAvg}ms`,
      `scene: ${this.sceneName}`,
    ];
    const sc = this.currentScene;
    if (sc?.player) {
      const p = sc.player;
      lines.push(
        `player hp: ${Math.floor(p.hp)}/${Math.floor(p.maxHp)}`,
        `player x: ${p.x.toFixed(0)}  state: ${p.state}`,
        `energy: ${Math.floor(p.energy)}/${Math.floor(p.maxEnergy)}  airborne: ${p.airborne}`,
        `hitstun: ${p.hitstun.toFixed(0)}  invuln: ${p.invulnFrames.toFixed(0)}  cancel: ${p.canCancel}`,
      );
    }
    if (sc?.enemy) {
      const e = sc.enemy;
      lines.push(
        `enemy hp: ${Math.floor(e.hp)}/${Math.floor(e.maxHp)}  state: ${e.state}`,
        `enemy hitstun: ${e.hitstun.toFixed(0)}`,
      );
      if (sc.player) {
        const diff = (sc.player.hitstun + sc.player.blockstun) - (e.hitstun + e.blockstun);
        lines.push(`frame Δ: ${(-diff).toFixed(0)}ms`);
      }
    }
    if (sc?.wave !== undefined) lines.push(`wave: ${sc.wave}  kills: ${sc.kills}`);
    if (sc?.bossIndex !== undefined) lines.push(`boss: ${sc.bossIndex + 1}/5`);

    const recent = this.input.history.slice(-5).reverse();
    if (recent.length) {
      lines.push('—inputs—');
      for (const h of recent) {
        const ms = Math.floor((Date.now() - h.t));
        lines.push(`  ${String(ms).padStart(4, ' ')}ms  ${h.label}`);
      }
    }

    const boxW = 250, lineH = 12, padY = 8;
    const boxH = padY * 2 + lines.length * lineH;
    r.drawRect(8, 8, boxW, boxH, 'rgba(0, 0, 0, 0.78)');
    r.drawRect(8, 8, boxW, 1, '#44ff88');
    lines.forEach((ln, i) => {
      const isHeader = ln.startsWith('—');
      r.drawText(ln, 14, padY + 4 + i * lineH, {
        size: 10, color: isHeader ? '#ffcc66' : '#88ffaa', font: 'monospace', align: 'left',
      });
    });
    r.drawText('[F3] hide', 8 + boxW - 6, boxH + 2, {
      size: 8, color: '#44aa66', font: 'monospace', align: 'right',
    });

    [sc?.player, sc?.enemy].forEach(f => {
      if (!f || !f.activeHit || !f.activeHit.hitbox) return;
      const hb = f.activeHit.hitbox;
      const hx = r.W / 2 + (f.x + hb.x * f.facing) * r.scale;
      const hy = r.groundY + (hb.y + (f.airY || 0)) * r.scale;
      const w = hb.w * r.scale;
      const h = hb.h * r.scale;
      
      const color = f === sc.player ? '#00ff00' : '#ff0044';
      r.drawRect(hx - w / 2, hy - h / 2, w, h, color, 0.35);
    });
  }

  _drawOrientationWarningIfNeeded() {
    const r = this.renderer;
    if (!r) return;
    const isPhoneSized = Math.min(r.W, r.H) < 500;
    const isPortrait = r.H > r.W;
    if (!isPhoneSized || !isPortrait) return;
    r.drawRect(0, 0, r.W, r.H, 'rgba(0,0,0,0.9)');
    r.drawText('⟳', r.W / 2, r.H * 0.42, { size: 70, color: '#ffcc33' });
    r.drawText('Please rotate your device', r.W / 2, r.H * 0.55, {
      size: 16, color: '#ffffff', style: 'bold', font: 'monospace',
    });
    r.drawText('Shadow Ronin plays in landscape', r.W / 2, r.H * 0.60, {
      size: 11, color: '#aaaaaa', font: 'monospace',
    });
  }
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('[PWA] service worker registration failed', err);
    });
  });
}

window.addEventListener('DOMContentLoaded', () => {
  (window as any).game = new Game();
});

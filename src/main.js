// ── Shadow Ronin — Main Entry Point ─────────────────────────────
// A 2D shadow-style fighting RPG for mobile (Play Store via Capacitor)

import Renderer from './core/Renderer.js';
import Input from './core/Input.js';
import Audio from './core/Audio.js';
import { loadSave, writeSave, addGold, addXP, completeStage } from './core/Save.js';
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
import DailyRewardScene from './scenes/DailyRewardScene.js';
import Music from './core/Music.js';
import iap from './core/IAP.js';

class Game {
  constructor() {
    const canvas = document.getElementById('gameCanvas');
    this.renderer = new Renderer(canvas);
    this.input = new Input(canvas);
    this.audio = new Audio();
    this.music = new Music();

    this.currentScene = null;
    this.sceneName = '';
    this.lastTime = 0;
    this.running = true;

    // Screen transition
    this.fadeAlpha = 1;     // Start fully black
    this.fadeDir = -1;      // -1 = fading in, 1 = fading out
    this.fadeSpeed = 3;     // Alpha change per second
    this.pendingScene = null;

    // Prevent default mobile behaviors
    document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault());

    // Init audio on first interaction
    const initAudio = () => {
      this.audio.init();
      this.audio.resume();
      // Init music with the same audio context
      const ctx = this.audio.ctx;
      if (ctx) this.music.init(ctx);
      // Start menu music
      this.music.play('menu');
      document.removeEventListener('touchstart', initAudio);
      document.removeEventListener('mousedown', initAudio);
      document.removeEventListener('keydown', initAudio);
    };
    document.addEventListener('touchstart', initAudio, { once: true });
    document.addEventListener('mousedown', initAudio, { once: true });
    document.addEventListener('keydown', initAudio, { once: true });

    // Handle visibility (auto-pause)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.running = false;
      else { this.running = true; this.lastTime = performance.now(); }
    });

    // Init IAP (non-blocking)
    iap.init().catch(() => {});

    // Start (direct, no fade — the initial fadeAlpha=1 handles the intro fade-in)
    this._doChangeScene('menu');
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  // ── Scene Management ──

  changeScene(name) {
    // Fade out then switch
    this.pendingScene = name;
    this.fadeDir = 1; // Start fading out
  }

  _doChangeScene(name) {
    this.sceneName = name;
    // Update music mood
    const musicMap = { menu: 'menu', campaign: 'menu', shop: 'menu', skills: 'menu',
      store: 'menu', skins: 'menu', rewards: 'menu', charselect: 'menu',
      training: 'fight', versus: 'fight', arena: 'arena' };
    if (musicMap[name]) this.music.play(musicMap[name]);
    switch (name) {
      case 'menu':    this.currentScene = new MenuScene(this); break;
      case 'campaign': this.currentScene = new CampaignScene(this); break;
      case 'shop':    this.currentScene = new ShopScene(this); break;
      case 'skills':  this.currentScene = new SkillScene(this); break;
      case 'store':   this.currentScene = new StoreScene(this); break;
      case 'arena':   this.currentScene = new ArenaScene(this); break;
      case 'charselect':
        this.currentScene = new CharSelectScene(this,
          this.pendingCharSelect?.returnTo,
          this.pendingCharSelect?.fightData);
        break;
      case 'versus':  this.currentScene = new VersusScene(this); break;
      case 'training': this.currentScene = new TrainingScene(this); break;
      case 'skins':   this.currentScene = new SkinShopScene(this); break;
      case 'rewards': this.currentScene = new DailyRewardScene(this); break;
      default:        this.currentScene = new MenuScene(this); break;
    }
  }

  startCharSelect(returnTo, fightData) {
    this.pendingCharSelect = { returnTo, fightData };
    this.changeScene('charselect');
  }

  startFight(chapter, stageIndex) {
    this.currentScene = new FightScene(this, chapter, stageIndex);
    this.sceneName = 'fight';
    const isBoss = chapter.stages[stageIndex]?.isBoss;
    this.music.play(isBoss ? 'boss' : 'fight');
  }

  endFight(won, chapter, stageIndex, results) {
    const save = loadSave();
    save.totalFights++;
    if (results.combo > save.highestCombo) save.highestCombo = results.combo;

    if (won) {
      save.totalWins++;
      save.gold += results.gold;

      // Add XP
      save.xp += results.xp;
      while (save.xp >= save.xpToNext) {
        save.xp -= save.xpToNext;
        save.level++;
        save.skillPoints++;
        save.xpToNext = Math.floor(100 * Math.pow(1.2, save.level - 1));
      }

      // Mark stage complete
      const key = `${chapter.id}-${stageIndex}`;
      if (!save.campaign.stagesCompleted.includes(key)) {
        save.campaign.stagesCompleted.push(key);
      }
    }

    writeSave(save);
    this.changeScene('campaign');
  }

  endArena(results) {
    const save = loadSave();
    save.totalFights += results.kills;
    save.totalWins += results.kills;
    save.totalKOs += results.kills;
    if (results.bestCombo > save.highestCombo) save.highestCombo = results.bestCombo;

    // Award gold and XP
    save.gold += results.gold;
    save.xp += results.xp;
    while (save.xp >= save.xpToNext) {
      save.xp -= save.xpToNext;
      save.level++;
      save.skillPoints++;
      save.xpToNext = Math.floor(100 * Math.pow(1.2, save.level - 1));
    }

    // Track arena best (extend save if needed)
    if (!save.arena) save.arena = { bestWave: 0, bestScore: 0 };
    if (results.waves > save.arena.bestWave) save.arena.bestWave = results.waves;
    if (results.score > save.arena.bestScore) save.arena.bestScore = results.score;

    writeSave(save);
    this.changeScene('menu');
  }

  // ── Game Loop ──

  _loop(time) {
    if (!this.running) {
      this.lastTime = time;
      requestAnimationFrame((t) => this._loop(t));
      return;
    }

    const dt = Math.min(time - this.lastTime, 50); // Cap at 50ms
    this.lastTime = time;

    if (this.currentScene) {
      this.currentScene.update(dt);
    }

    // Screen fade transition
    if (this.fadeAlpha > 0 || this.fadeDir > 0) {
      this.fadeAlpha += this.fadeDir * this.fadeSpeed * (dt / 1000);
      this.fadeAlpha = Math.max(0, Math.min(1, this.fadeAlpha));

      if (this.fadeDir > 0 && this.fadeAlpha >= 1 && this.pendingScene) {
        // Fully faded out — switch scene and fade back in
        this._doChangeScene(this.pendingScene);
        this.pendingScene = null;
        this.fadeDir = -1;
      }

      this.renderer.drawScreenFlash('#000000', this.fadeAlpha);
    }

    this.music.update(dt);
    this.input.endFrame();
    requestAnimationFrame((t) => this._loop(t));
  }
}

// ── Boot ──
window.addEventListener('DOMContentLoaded', () => {
  window.game = new Game();
});

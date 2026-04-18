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
import GachaScene from './scenes/GachaScene.js';
import DojoScene from './scenes/DojoScene.js';
import SettingsScene from './scenes/SettingsScene.js';
import TowerScene from './scenes/TowerScene.js';
import RoguelikeScene from './scenes/RoguelikeScene.js';
import TournamentScene from './scenes/TournamentScene.js';
import OnlineVersusScene from './scenes/OnlineVersusScene.js';
import TutorialScene from './scenes/TutorialScene.js';
import SeasonPassScene from './scenes/SeasonPassScene.js';
import VictoryScene from './scenes/VictoryScene.js';
import Music from './core/Music.js';
import iap from './core/IAP.js';
import ads from './core/Ads.js';
import playServices from './core/PlayServices.js';
import replay from './core/Replay.js';
import offline from './core/Offline.js';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { missions } from './core/Missions.js';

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

    // Show loading screen immediately after canvas is ready
    const ctx = (canvas as any).getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#050508';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#00ccff';
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Loading...', canvas.width / 2, canvas.height / 2);
    }

    await initSaveSystem();

    const boot = loadSave();
    this.input.loadKeybinds(boot?.settings?.keybinds);
    this.input.setVibration(boot?.settings?.vibration !== false);

    iap.init().catch(e => console.warn('IAP init fail', e));
    const personalized = await this._showConsentIfNeeded();
    ads.init(personalized).catch(e => console.warn('Ads init fail', e));
    playServices.init().catch(e => console.warn('PlayServices init fail', e));

    offline.init((isOnline) => {
      if (!isOnline) this.showNotification('No internet connection', '#ff6600');
      else this.showNotification('Connection restored', '#44aa33');
    });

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

    // Android hardware back button — pauses fight, exits to menu elsewhere, exits app from menu
    try {
      App.addListener('backButton', () => {
        const name = this.sceneName;
        if (name === 'fight') {
          if (this.currentScene) (this.currentScene as any).paused = !(this.currentScene as any).paused;
        } else if (name === 'menu') {
          App.exitApp();
        } else {
          this.changeScene('menu');
        }
      });
    } catch (_e) { /* no-op on web */ }

    const save = loadSave() as any;
    if (save && !save.tutorialComplete) {
        this._doChangeScene('tutorial');
    } else {
        this._doChangeScene('menu');
    }

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  /**
   * Shows a GDPR consent dialog on first launch (EU compliance).
   * Resolves true if user accepted personalized ads, false otherwise.
   * On subsequent launches the stored preference is reused immediately.
   */
  async _showConsentIfNeeded(): Promise<boolean> {
    const save = loadSave() as any;
    if (save.gdprConsentShown) return !!save.adPersonalization;

    return new Promise<boolean>((resolve) => {
      const css = (el: HTMLElement, styles: Record<string, string>) => Object.assign(el.style, styles);

      const overlay = document.createElement('div');
      css(overlay, {
        position: 'fixed', inset: '0', zIndex: '99999',
        background: 'rgba(0,0,0,0.94)', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', padding: '24px',
        boxSizing: 'border-box', fontFamily: 'monospace', color: '#fff', textAlign: 'center',
      });

      const box = document.createElement('div');
      css(box, { maxWidth: '480px' });

      const icon = document.createElement('div');
      icon.textContent = '[Shadow Ronin]';
      css(icon, { fontSize: '20px', marginBottom: '12px', color: '#00ccff' });

      const title = document.createElement('div');
      title.textContent = 'Privacy Notice';
      css(title, { fontSize: '18px', fontWeight: 'bold', marginBottom: '12px', color: '#00ccff' });

      const body = document.createElement('div');
      css(body, { fontSize: '13px', lineHeight: '1.6', color: '#ccddee', marginBottom: '20px' });
      [
        'Shadow Ronin is free to play and supported by ads.',
        'Personalized ads use your device advertising ID to show more relevant ads.',
        'Non-personalized ads use only your location — no tracking ID is stored.',
        'You can review our full Privacy Policy in Settings at any time.',
      ].forEach(text => {
        const p = document.createElement('p');
        p.textContent = text;
        css(p, { margin: '6px 0' });
        body.appendChild(p);
      });

      const btnRow = document.createElement('div');
      css(btnRow, { display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' });

      const acceptBtn = document.createElement('button');
      acceptBtn.textContent = 'Accept Personalized Ads';
      css(acceptBtn, {
        padding: '12px 22px', border: 'none', borderRadius: '6px',
        background: '#00ccff', color: '#000', fontFamily: 'monospace',
        fontSize: '13px', fontWeight: 'bold', cursor: 'pointer',
      });

      const declineBtn = document.createElement('button');
      declineBtn.textContent = 'Non-Personalized Only';
      css(declineBtn, {
        padding: '12px 22px', border: '2px solid #445566', borderRadius: '6px',
        background: 'transparent', color: '#99aabb', fontFamily: 'monospace',
        fontSize: '13px', cursor: 'pointer',
      });

      btnRow.appendChild(acceptBtn);
      btnRow.appendChild(declineBtn);
      box.appendChild(icon);
      box.appendChild(title);
      box.appendChild(body);
      box.appendChild(btnRow);
      overlay.appendChild(box);
      document.body.appendChild(overlay);

      const finish = (personalized: boolean) => {
        const s = loadSave() as any;
        s.gdprConsentShown = true;
        s.adPersonalization = personalized;
        writeSave(s);
        overlay.remove();
        resolve(personalized);
      };

      acceptBtn.addEventListener('click', () => finish(true));
      declineBtn.addEventListener('click', () => finish(false));
    });
  }

  changeScene(name: string) {
    if (this.fadeDir === 1) return;
    this.pendingScene = name;
    this.fadeDir = 1;
  }

  _doChangeScene(name: string) {
    // Give the outgoing scene a chance to release resources (e.g. ECS entities)
    (this.currentScene as any)?.cleanup?.();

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
      settings:   'menu',
      seasonpass: 'menu',
      training:  'fight',
      versus:    'fight',
      arena:     'arena',
      bossrush:  'boss',
      tournament:'arena',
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
      case 'gacha':   this.currentScene = new (GachaScene as any)(this); break;
      case 'arena':   this.currentScene = new (ArenaScene as any)(this); break;
      case 'roguelike': this.currentScene = new RoguelikeScene(this); break;
      case 'tournament': this.currentScene = new TournamentScene(this); break;
      case 'online_versus': this.currentScene = new OnlineVersusScene(this); break;
      case 'tutorial':    this.currentScene = new TutorialScene(this); break;
      case 'seasonpass':  this.currentScene = new SeasonPassScene(this); break;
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
      case 'victory':  this.currentScene = new VictoryScene(this); break;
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
      // Campaign completion check — chapter 9 (index), last stage index 7
      const isLastStage = chapter.id === 9 && stageIndex >= 7;
      if (isLastStage && !(save as any).campaignComplete) {
        (save as any).campaignComplete = true;
        (this as any)._pendingVictory = true;
      }
      if (results.damageTaken === 0) this.updateChallenge('perfect', 1);
      missions.updateProgress('ten_wins', 1);
      missions.updateProgress('fifty_wins', 1);
      missions.updateProgress('two_hundred_wins', 1);
      missions.updateProgress('no_damage_win', results.damageTaken === 0 ? 1 : 0);
      missions.updateProgress('ten_flawless', results.damageTaken === 0 ? 1 : 0);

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
      if (chapter.id === 0 && stageIndex >= 6) missions.updateProgress('chapter_1', 1);
      if (chapter.id === 2 && stageIndex >= 6) missions.updateProgress('chapter_3', 1);
      if (chapter.id === 4 && stageIndex >= 6) missions.updateProgress('chapter_5', 1);
    }

    missions.updateProgress('d_fights_5', 1);
    missions.updateProgress('d_fights_10', 1);
    missions.updateProgress('w_fights_20', 1);
    if (won) {
      missions.updateProgress('d_first_win', 1);
      missions.updateProgress('w_wins_30', 1);
      missions.updateProgress('w_wins_50', 1);
      missions.updateProgress('d_campaign_1', 1);
      if ((results.kills || 0) > 0) missions.updateProgress('d_ko_3', results.kills || 0);
    }
    if (results.combo >= 20) missions.updateProgress('w_combo_week', 1);

    // Season Pass XP: 50 base per fight, +50 for win, scaled by fight duration
    const spXpGain = 50 + (won ? 50 : 0);
    save.passXp = (save.passXp || 0) + spXpGain;

    writeSave(save).then(() => {
      this._resetChallengesIfNeeded();
      this._syncMetaProgress(save, oldLevel);
      if (save.level > oldLevel) {
        this.audio.play('victory');
        (this.renderer as any).drawScreenFlash('#ffffff', 0.5);
      }
      // Auto-persist last replay to localStorage for Settings → "Copy Replay"
      try {
        const replayData = replay.export();
        if (replayData) {
          localStorage.setItem('sr_last_replay', replayData);
          this._lastReplay = replayData;
        }
      } catch {}

      if ((this as any)._pendingVictory) {
        (this as any)._pendingVictory = false;
        this.changeScene('victory');
      } else {
        this.changeScene('campaign');
      }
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
    missions.updateProgress('arena_veteran', results.kills || 1);
    missions.updateProgress('w_arena_10', results.waves || 0);
    missions.updateProgress('d_arena_3', results.waves || 0);
    missions.updateProgress('first_ko', results.kills || 0);
    missions.updateProgress('fifty_kos', results.kills || 0);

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
      this._syncMetaProgress(save, oldLevel);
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

  _handleSceneError(err: any) {
    // Draw a simple error overlay and let the player navigate to safety
    const r = this.renderer as any;
    if (r && r.W) {
      r.drawRect(0, 0, r.W, r.H, 'rgba(0,0,0,0.85)');
      r.drawText('Something went wrong', r.W / 2, r.H / 2 - 30, {
        size: 18, color: '#ff4444', style: 'bold', font: 'monospace',
      });
      r.drawText('Tap to return to menu', r.W / 2, r.H / 2 + 10, {
        size: 12, color: '#888', font: 'monospace',
      });
    }
    // On the next tap/key, navigate to menu to recover
    const recover = () => {
      document.removeEventListener('pointerdown', recover);
      document.removeEventListener('keydown', recover);
      this.changeScene('menu');
    };
    document.addEventListener('pointerdown', recover, { once: true });
    document.addEventListener('keydown', recover, { once: true });
  }

  _showVictoryOverlay() {
    // Brief victory fanfare — a notification + audio cue
    setTimeout(() => {
      this.showNotification('CAMPAIGN COMPLETE! You are the Shadow Master!', '#ffcc00');
      this.audio.play('victory');
    }, 600);
  }

  _resetChallengesIfNeeded() {
    const save = loadSave() as any;
    if (!save.challenges) return;
    const today = new Date().toDateString();
    const weekStart = (() => {
      const d = new Date();
      d.setDate(d.getDate() - d.getDay());
      return d.toDateString();
    })();
    let changed = false;
    if (save.challenges.lastReset !== today) {
      save.challenges.daily.forEach((c: any) => { c.progress = 0; c.claimed = false; });
      save.challenges.lastReset = today;
      changed = true;
    }
    if (save.challenges.lastWeeklyReset !== weekStart) {
      save.challenges.weekly.forEach((c: any) => { c.progress = 0; c.claimed = false; });
      save.challenges.lastWeeklyReset = weekStart;
      changed = true;
    }
    if (changed) writeSave(save);
  }

  /** Show a brief achievement/notification banner over the current scene */
  showNotification(text: string, color: string = '#00ffcc') {
    (this as any)._notification = { text, color, timer: 3000 };
  }

  _syncMetaProgress(save: any, oldLevel: number) {
    missions.updateProgress('first_ko', save.totalKOs > 0 ? 1 : 0);
    missions.updateProgress('fifty_kos', save.totalKOs || 0);
    missions.updateProgress('level_10', save.level);
    missions.updateProgress('level_25', save.level);
    missions.updateProgress('level_50', save.level);
    if (save.level > oldLevel) {
      missions.updateProgress('skills_unlocked_3', save.skills?.length || 0);
      missions.updateProgress('skills_unlocked_10', save.skills?.length || 0);
    }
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
      if (import.meta.env?.DEV) console.log('[Replay] recording started (seed', replay.seed, ')');
    }
    if (this.input.isKeyJustPressed('F7')) {
      const dump = replay.export();
      replay.stop();
      this._lastReplay = dump;
      if (import.meta.env?.DEV) console.log('[Replay] stopped.', replay.events.length, 'events.');
      if (typeof window !== 'undefined') (window as any).lastReplay = dump;
    }
    if (this.input.isKeyJustPressed('F8') && this._lastReplay) {
      replay.loadAndPlay(this._lastReplay, this);
      if (import.meta.env?.DEV) console.log('[Replay] playing back last recording');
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
      try {
        this.currentScene.update(dt);
      } catch (err: any) {
        console.error('[Game] Scene crash in', this.sceneName, ':', err);
        this._handleSceneError(err);
      }
    }

    if (this.debug.enabled) this._drawDebugOverlay();

    // Global notification banner
    const notif = (this as any)._notification;
    if (notif && notif.timer > 0) {
      notif.timer -= dt;
      const alpha = Math.min(1, notif.timer / 400);
      const r = this.renderer as any;
      r.drawRoundRect(r.W / 2 - 160, 8, 320, 34, 8, 'rgba(0,0,0,0.85)', notif.color, alpha);
      r.drawText(notif.text, r.W / 2, 27, { size: 12, color: notif.color, style: 'bold', alpha, font: 'monospace' });
    }

    // Offline banner
    if (!(offline as any).isOnline) {
      const r = this.renderer as any;
      r.drawRect(0, r.H - 20, r.W, 20, 'rgba(200,80,0,0.85)');
      r.drawText('OFFLINE — some features unavailable', r.W / 2, r.H - 7, { size: 10, color: '#fff', font: 'monospace' });
    }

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

const isAndroidAppAssetsHost = typeof window !== 'undefined' && window.location.hostname === 'appassets.androidplatform.net';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && !Capacitor.isNativePlatform() && !isAndroidAppAssetsHost) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('[PWA] service worker registration failed', err);
    });
  });
}

window.addEventListener('DOMContentLoaded', () => {
  (window as any).game = new Game();
});

// ── Settings & Credits Scene ────────────────────────────────────

import { loadSave, writeSave, resetSave } from '../core/Save.js';
import cloudSave from '../core/CloudSave.js';
import replay from '../core/Replay.js';
import Game from '../main.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';

export default class SettingsScene {
  game: Game;
  time: number;
  showCredits: boolean;
  showControls: boolean;
  capturingAction: string | null;
  confirmReset: boolean;
  toast: string | null;
  toastTimer: number;
  toastColor: string;

  constructor(game: Game) {
    this.game = game;
    this.time = 0;
    this.showCredits = false;
    this.showControls = false;
    this.capturingAction = null;
    this.confirmReset = false;
    this.toast = null;
    this.toastTimer = 0;
    this.toastColor = '#44aa33';
  }

  _saveKeybinds() {
    const save = loadSave();
    if (!save.settings) (save as any).settings = {} as any;
    save.settings.keybinds = { ...this.game.input.keyMap };
    writeSave(save);
  }

  _drawControls(r: Renderer, input: Input, W: number, H: number) {
    const actions = [
      { key: 'moveLeft',  label: 'Move Left' },
      { key: 'moveRight', label: 'Move Right' },
      { key: 'jump',      label: 'Jump' },
      { key: 'block',     label: 'Block' },
      { key: 'dodge',     label: 'Dodge' },
      { key: 'light',     label: 'Light Attack' },
      { key: 'heavy',     label: 'Heavy Attack' },
      { key: 'kick',      label: 'Kick' },
      { key: 'special1',  label: 'Special 1' },
      { key: 'special2',  label: 'Special 2' },
      { key: 'special3',  label: 'Special 3' },
    ];

    const km = this.game.input.keyMap;
    const startY = 86;
    const rowH = 26;

    actions.forEach((a, i) => {
      const y = startY + i * rowH;
      r.drawText(a.label, W / 2 - 110, y + 11, { size: 11, color: '#bbb', align: 'right' });

      const isCapturing = this.capturingAction === a.key;
      r.drawRoundRect(W / 2 - 90, y, 180, 22, 4,
        isCapturing ? '#332200' : '#151515',
        isCapturing ? '#ffcc00' : '#555', 0.9);
      r.drawText(isCapturing ? 'PRESS A KEY…' : km[a.key] || '—', W / 2, y + 11,
        { size: 10, color: isCapturing ? '#ffcc00' : '#ddd', font: 'monospace' });

      if (input.consumeTapInRegion(W / 2 - 90, y, 180, 22)) {
        this.capturingAction = a.key;
        this.game.audio.play('menuSelect');
        this.game.input.beginKeyCapture(a.key, () => {
          this.capturingAction = null;
          this._saveKeybinds();
          this._showToast('Binding saved', '#44aa33');
        });
      }
    });

    // Reset defaults
    const resetBtnY = startY + actions.length * rowH + 8;
    r.drawRoundRect(W / 2 - 80, resetBtnY, 160, 28, 5, '#221500', '#ff8833', 0.85);
    r.drawText('RESET DEFAULTS', W / 2, resetBtnY + 15,
      { size: 11, color: '#ffcc88', style: 'bold' });
    if (input.consumeTapInRegion(W / 2 - 80, resetBtnY, 160, 28)) {
      this.game.input.resetKeybinds();
      this._saveKeybinds();
      this._showToast('Keybinds reset', '#44aa33');
    }
  }

  _showToast(msg: string, color: string = '#44aa33') {
    this.toast = msg;
    this.toastTimer = 2200;
    this.toastColor = color;
  }

  update(dt: number) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const save = loadSave();
    const W = r.W, H = r.H;

    r.drawRect(0, 0, W, H, '#0a0a0a');
    r.drawFightBackground('temple', this.time * 0.5);
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.7)'); // Darken background

    // Title
    const titleText = this.showCredits ? 'CREDITS' : this.showControls ? 'CONTROLS' : 'SETTINGS';
    r.drawText(titleText, W / 2, 40, {
      size: 24, color: '#fff', style: 'bold', font: 'monospace',
      shadow: '#ff4400', shadowBlur: 10
    });

    // Back button — Escape also cancels an active key capture.
    r.drawRoundRect(15, 15, 80, 35, 5, '#222', '#666', 0.8);
    r.drawText('< BACK', 55, 33, { size: 11, color: '#fff' });
    if (input.consumeTapInRegion(15, 15, 80, 35) || input.isKeyJustPressed('Escape')) {
      if (this.capturingAction) {
        // Key capture active — Escape cancels, handled in Input.keydown.
      } else if (this.showCredits) this.showCredits = false;
      else if (this.showControls) this.showControls = false;
      else {
          this.game.audio.play('menuSelect');
          this.game.changeScene('menu');
          return;
      }
    }

    if (this.showCredits) {
      this._drawCredits(r, W, H);
    } else if (this.showControls) {
      this._drawControls(r, input, W, H);
    } else {
      this._drawSettings(r, input, save, W, H);
    }

    // Toast
    if (this.toast && this.toastTimer > 0) {
      this.toastTimer -= dt;
      const alpha = Math.min(1, this.toastTimer / 500);
      r.drawRoundRect(W / 2 - 130, H * 0.18, 260, 36, 6, '#0a0a0a', this.toastColor, alpha);
      r.drawText(this.toast, W / 2, H * 0.18 + 18, {
        size: 12, color: this.toastColor, font: 'monospace', alpha,
      });
    }
  }

  _drawSettings(r: Renderer, input: Input, save: any, W: number, H: number) {
    const startY = 100;
    const rowH = 50;
    const sliderW = 150;

    // --- Audio Volume ---
    r.drawText('Sound Effects', W / 2 - 80, startY, { size: 14, color: '#aaa', align: 'right' });
    this._drawSlider(r, input, W / 2 + 10, startY - 10, sliderW, save.settings.audioVolume, (val: number) => {
      save.settings.audioVolume = val;
      this.game.audio.volume = val;
      writeSave(save);
    });

    // --- Music Volume ---
    r.drawText('Music Volume', W / 2 - 80, startY + rowH, { size: 14, color: '#aaa', align: 'right' });
    this._drawSlider(r, input, W / 2 + 10, startY + rowH - 10, sliderW, save.settings.musicVolume, (val: number) => {
      save.settings.musicVolume = val;
      this.game.music.setVolume(val);
      writeSave(save);
    });

    // --- Damage Numbers ---
    const dnY = startY + rowH * 2;
    r.drawText('Show Damage', W / 2 - 80, dnY, { size: 14, color: '#aaa', align: 'right' });
    const dnActive = save.settings.showDamageNumbers;
    r.drawRoundRect(W / 2 + 10, dnY - 15, 40, 20, 4, dnActive ? '#00aa66' : '#333', '#fff');
    r.drawText(dnActive ? 'ON' : 'OFF', W / 2 + 30, dnY - 5, { size: 10, color: '#fff' });
    if (input.consumeTapInRegionPadded(W / 2 + 10, dnY - 15, 40, 20)) {
        save.settings.showDamageNumbers = !dnActive;
        writeSave(save);
        this.game.audio.play('menuSelect');
    }

    // --- Touch layout (minimal/classic) ---
    const layoutY = startY + rowH * 2.3;
    r.drawText('Touch Layout', W / 2 - 80, layoutY, { size: 14, color: '#aaa', align: 'right' });
    const curLayout = save.settings.controlLayout || 'minimal';
    r.drawRoundRect(W / 2 + 10, layoutY - 15, 90, 20, 4, '#222', '#ffaa33');
    r.drawText(curLayout === 'minimal' ? 'MINIMAL' : 'CLASSIC', W / 2 + 55, layoutY - 5,
      { size: 9, color: '#ffcc66', style: 'bold' });
    if (input.consumeTapInRegionPadded(W / 2 + 10, layoutY - 15, 90, 20)) {
      save.settings.controlLayout = (curLayout === 'minimal') ? 'classic' : 'minimal';
      writeSave(save);
      this.game.audio.play('menuSelect');
      this._showToast('Applied on next fight', '#ffaa33');
    }

    // --- Vibration ---
    const vbY = startY + rowH * 2.8;
    r.drawText('Vibration', W / 2 - 80, vbY, { size: 14, color: '#aaa', align: 'right' });
    const vbActive = save.settings.vibration !== false;
    r.drawRoundRect(W / 2 + 10, vbY - 15, 40, 20, 4, vbActive ? '#00aa66' : '#333', '#fff');
    r.drawText(vbActive ? 'ON' : 'OFF', W / 2 + 30, vbY - 5, { size: 10, color: '#fff' });
    if (input.consumeTapInRegionPadded(W / 2 + 10, vbY - 15, 40, 20)) {
        save.settings.vibration = !vbActive;
        this.game.input.setVibration(save.settings.vibration);
        writeSave(save);
        this.game.audio.play('menuSelect');
        if (save.settings.vibration) this.game.input.vibrate(30); // Preview buzz
    }

    // --- Cloud Sync ---
    const cloudY = startY + rowH * 3;
    const cloudBtnW = 150, cloudBtnH = 32;
    // Sync (upload)
    r.drawRoundRect(W/2 - cloudBtnW - 8, cloudY, cloudBtnW, cloudBtnH, 5, '#001a22', '#00aacc', 0.85);
    r.drawText(cloudSave.isSyncing ? 'SYNCING…' : '☁ SAVE TO CLOUD', W/2 - cloudBtnW/2 - 8, cloudY + 17,
      { size: 10, color: '#66ddff', style: 'bold' });
    if (input.consumeTapInRegion(W/2 - cloudBtnW - 8, cloudY, cloudBtnW, cloudBtnH) && !cloudSave.isSyncing) {
      this.game.audio.play('menuSelect');
      this._showToast('Uploading save…', '#00aacc');
      cloudSave.syncToCloud().then((res: any) => {
        this._showToast(res.message, res.success ? '#44aa33' : '#ff4444');
      });
    }
    // Restore (download)
    r.drawRoundRect(W/2 + 8, cloudY, cloudBtnW, cloudBtnH, 5, '#1a0022', '#aa44cc', 0.85);
    r.drawText('⇣ RESTORE CLOUD', W/2 + 8 + cloudBtnW/2, cloudY + 17,
      { size: 10, color: '#cc88ff', style: 'bold' });
    if (input.consumeTapInRegion(W/2 + 8, cloudY, cloudBtnW, cloudBtnH) && !cloudSave.isSyncing) {
      this.game.audio.play('menuSelect');
      this._showToast('Fetching cloud save…', '#aa44cc');
      cloudSave.fetchFromCloud().then((res: any) => {
        this._showToast(res.message, res.success ? '#44aa33' : '#ff4444');
      });
    }

    // --- Replay export / import ---
    const repY = startY + rowH * 3.5;
    const halfW = 150;
    // Export last recorded replay to clipboard
    r.drawRoundRect(W / 2 - halfW - 8, repY, halfW, 28, 5, '#0a1a22', '#44ccff', 0.85);
    r.drawText('📋 COPY REPLAY', W / 2 - halfW / 2 - 8, repY + 15, {
      size: 10, color: '#88ddff', style: 'bold',
    });
    if (input.consumeTapInRegion(W / 2 - halfW - 8, repY, halfW, 28)) {
      this.game.audio.play('menuSelect');
      const dump = (this.game as any)._lastReplay || replay.export();
      if (dump && dump.length > 20 && typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(dump)
          .then(() => this._showToast('Copied ' + dump.length + ' chars', '#44ccff'))
          .catch(() => this._showToast('Clipboard denied', '#ff4444'));
      } else {
        this._showToast('No replay recorded (F6/F7)', '#ff8844');
      }
    }
    // Play clipboard contents as a replay
    r.drawRoundRect(W / 2 + 8, repY, halfW, 28, 5, '#1a0022', '#aa44cc', 0.85);
    r.drawText('▶ PLAY CLIPBOARD', W / 2 + 8 + halfW / 2, repY + 15, {
      size: 10, color: '#cc88ff', style: 'bold',
    });
    if (input.consumeTapInRegion(W / 2 + 8, repY, halfW, 28)) {
      this.game.audio.play('menuSelect');
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.readText().then(text => {
          try {
            const parsed = JSON.parse(text);
            if (!parsed?.events) throw new Error('not a replay');
            replay.loadAndPlay(parsed, this.game);
            this._showToast('Replaying ' + parsed.events.length + ' events', '#aa44cc');
            this.game.changeScene('menu');
          } catch (e) {
            this._showToast('Invalid replay JSON', '#ff4444');
          }
        }).catch(() => this._showToast('Clipboard read denied', '#ff4444'));
      }
    }

    // --- Controls button ---
    const ctrlY = startY + rowH * 4;
    r.drawRoundRect(W/2 - 160, ctrlY, 150, 32, 6, '#0a1a22', '#44ccff', 0.9);
    r.drawText('CONTROLS / KEYBINDS', W/2 - 85, ctrlY + 17, { size: 10, color: '#88ddff', style: 'bold' });
    if (input.consumeTapInRegion(W/2 - 160, ctrlY, 150, 32)) {
        this.showControls = true;
        this.game.audio.play('menuSelect');
    }

    // --- Credits Button ---
    r.drawRoundRect(W/2 + 10, ctrlY, 150, 32, 6, '#1a1a1a', '#ffaa00', 0.9);
    r.drawText('VIEW CREDITS', W/2 + 85, ctrlY + 17, { size: 11, color: '#fff', style: 'bold' });
    if (input.consumeTapInRegion(W/2 + 10, ctrlY, 150, 32)) {
        this.showCredits = true;
        this.game.audio.play('menuSelect');
    }

    // --- Privacy Policy Button (required for AdMob + IAP) ---
    const ppY = startY + rowH * 4.7;
    r.drawRoundRect(W/2 - 80, ppY, 160, 28, 5, '#0a0a1a', '#5566aa', 0.8);
    r.drawText('PRIVACY POLICY', W/2, ppY + 15, { size: 10, color: '#aabbdd', font: 'monospace' });
    if (input.consumeTapInRegion(W/2 - 80, ppY, 160, 28)) {
        this.game.audio.play('menuSelect');
        // Open privacy policy — works in browser and Capacitor WebView
        if (typeof window !== 'undefined') {
            window.open('privacy.html', '_blank');
        }
    }

    // --- Reset Save ---
    const resetY = H - 60;
    if (this.confirmReset) {
        r.drawText('REALLY DELETE ALL PROGRESS?', W/2, resetY - 25, { size: 10, color: '#ff4444' });
        r.drawRoundRect(W/2 - 110, resetY, 100, 35, 4, '#440000', '#ff0000', 0.9);
        r.drawText('YES, RESET', W/2 - 60, resetY + 17, { size: 10, color: '#fff' });
        if (input.consumeTapInRegion(W/2 - 110, resetY, 100, 35)) {
            resetSave().then(() => window.location.reload());
        }
        r.drawRoundRect(W/2 + 10, resetY, 100, 35, 4, '#222', '#fff', 0.9);
        r.drawText('CANCEL', W/2 + 60, resetY + 17, { size: 10, color: '#fff' });
        if (input.consumeTapInRegion(W/2 + 10, resetY, 100, 35)) {
            this.confirmReset = false;
        }
    } else {
        r.drawRoundRect(W/2 - 60, resetY, 120, 35, 4, '#150505', '#ff4444', 0.7);
        r.drawText('RESET PROGRESS', W/2, resetY + 17, { size: 10, color: '#ff8888' });
        if (input.consumeTapInRegion(W/2 - 60, resetY, 120, 35)) {
            this.confirmReset = true;
            this.game.audio.play('error');
        }
    }
  }

  _drawSlider(r: Renderer, input: Input, x: number, y: number, w: number, val: number, onChange: (val: number) => void) {
    const h = 10;
    r.drawRect(x, y + 4, w, 2, '#444');
    r.drawRect(x, y + 4, w * val, 2, '#ffaa00');
    const handleX = x + w * val;
    r.drawRect(handleX - 5, y, 10, 10, '#fff');

    if (input.isMouseDown() && input.isMouseInRegion(x - 10, y - 10, w + 20, 30)) {
        const newVal = Math.max(0, Math.min(1, (input.mouseX - x) / w));
        onChange(newVal);
    }
  }

  _drawCredits(r: Renderer, W: number, H: number) {
    const list = [
        { role: 'Lead Developer', name: 'Gemini AI' },
        { role: 'Artist & Designer', name: 'Shadow Ronin Studio' },
        { role: 'Combat Mechanics', name: 'Skeletal Engine v2.0' },
        { role: 'Sound Synthesis', name: 'WebAudio Procedural' },
        { role: 'Powered By', name: 'Vite + Capacitor' },
        { role: 'Special Thanks', name: 'The Player' },
    ];

    list.forEach((item, i) => {
        const y = 100 + i * 45;
        r.drawText(item.role.toUpperCase(), W/2, y, { size: 10, color: '#ffaa00', style: 'bold' });
        r.drawText(item.name, W/2, y + 18, { size: 14, color: '#fff' });
    });

    r.drawText('VERSION 1.0.0 (GOLD)', W/2, H - 30, { size: 9, color: '#444', font: 'monospace' });
  }
}


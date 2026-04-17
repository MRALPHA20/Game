// ── Online Versus Scene — Real-time PvP via WebRTC ──────────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import TouchControls from '../ui/TouchControls.js';
import { network } from '../core/Network.js';
import { simulation } from '../core/Simulation.js';
import { loadSave } from '../core/Save.js';
import { getSkinById, applySkinStats } from '../data/Skins.js';
import { getEquipmentStats } from '../data/Equipment.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';

export default class OnlineVersusScene {
  game: any;
  state: 'lobby' | 'connecting' | 'syncing' | 'fight' | 'result' | 'disconnected' = 'lobby';
  peerId: string = '';

  player1!: Fighter;
  player2!: Fighter;
  controls: TouchControls;

  timer: number = 0;
  roundTime: number = 99000; // 99 seconds
  _lastDataTime: number = Date.now();
  _disconnectTimeout: number = 8000; // 8s without data = disconnected
  _result: 'win' | 'loss' | 'draw' | null = null;

  // HTML input overlay for peer ID entry
  private _inputEl: HTMLInputElement | null = null;
  private _connectBtn: HTMLButtonElement | null = null;
  private _overlayEl: HTMLDivElement | null = null;

  constructor(game: any) {
    this.game = game;
    this.controls = new TouchControls(game);

    network.init();
    network.onConnectedCallback = () => {
      this.state = 'syncing';
      this._removeInputOverlay();
      this._sendHandshake();
    };
    network.onDataCallback = (data) => {
      this._lastDataTime = Date.now();
      this._handleNetworkData(data);
    };

    // Show peer ID input overlay after network initializes
    setTimeout(() => this._showInputOverlay(), 300);
  }

  _showInputOverlay() {
    this._removeInputOverlay();

    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(0,0,0,0.88);font-family:monospace;color:#fff;gap:14px;';

    const title = document.createElement('div');
    title.textContent = 'ONLINE PVP';
    title.style.cssText = 'font-size:24px;font-weight:bold;color:#00ffff;letter-spacing:3px;';

    const myIdBox = document.createElement('div');
    myIdBox.style.cssText = 'font-size:11px;color:#aaa;text-align:center;';
    const updateMyId = () => {
      const id = network.id || 'Initializing...';
      const label = document.createTextNode('YOUR ID:');
      const idSpan = document.createElement('span');
      idSpan.style.cssText = 'color:#00ffcc;font-size:13px;font-weight:bold;letter-spacing:2px;';
      idSpan.textContent = id;
      const hint = document.createElement('span');
      hint.style.cssText = 'color:#555;font-size:9px;';
      hint.textContent = '(Share this with your opponent)';
      myIdBox.textContent = '';
      myIdBox.appendChild(label);
      myIdBox.appendChild(document.createElement('br'));
      myIdBox.appendChild(idSpan);
      myIdBox.appendChild(document.createElement('br'));
      myIdBox.appendChild(hint);
    };
    updateMyId();
    const idPoll = setInterval(updateMyId, 500);

    const label = document.createElement('div');
    label.textContent = "Enter opponent's ID:";
    label.style.cssText = 'font-size:12px;color:#aaa;';

    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Paste peer ID here...';
    input.style.cssText = 'padding:10px 14px;font-size:13px;font-family:monospace;background:#111;color:#00ffcc;border:1px solid #336666;border-radius:6px;width:280px;outline:none;text-align:center;';
    this._inputEl = input;

    const connectBtn = document.createElement('button');
    connectBtn.textContent = 'CONNECT';
    connectBtn.style.cssText = 'padding:10px 32px;font-size:14px;font-family:monospace;font-weight:bold;background:#004444;color:#00ffcc;border:2px solid #00ffcc;border-radius:6px;cursor:pointer;letter-spacing:2px;';
    connectBtn.onclick = () => {
      const id = input.value.trim();
      if (id && id !== network.id) {
        this.state = 'connecting';
        network.connect(id);
        connectBtn.textContent = 'CONNECTING...';
        connectBtn.disabled = true;
      }
    };
    this._connectBtn = connectBtn;

    const backBtn = document.createElement('button');
    backBtn.textContent = '< BACK TO MENU';
    backBtn.style.cssText = 'padding:6px 18px;font-size:11px;font-family:monospace;background:transparent;color:#556666;border:1px solid #334444;border-radius:4px;cursor:pointer;margin-top:8px;';
    backBtn.onclick = () => {
      clearInterval(idPoll);
      this._removeInputOverlay();
      this.game.changeScene('menu');
    };

    const note = document.createElement('div');
    note.textContent = 'Both players need the Shadow Ronin app open';
    note.style.cssText = 'font-size:9px;color:#444;text-align:center;';

    overlay.appendChild(title);
    overlay.appendChild(myIdBox);
    overlay.appendChild(label);
    overlay.appendChild(input);
    overlay.appendChild(connectBtn);
    overlay.appendChild(backBtn);
    overlay.appendChild(note);
    document.body.appendChild(overlay);
    this._overlayEl = overlay;

    // Auto-remove interval reference when scene ends
    (overlay as any)._idPoll = idPoll;
  }

  _removeInputOverlay() {
    if (this._overlayEl) {
      const poll = (this._overlayEl as any)._idPoll;
      if (poll) clearInterval(poll);
      this._overlayEl.remove();
      this._overlayEl = null;
    }
    this._inputEl = null;
    this._connectBtn = null;
  }

  _sendHandshake() {
    const save = loadSave() as any;
    const skin = getSkinById(save.selectedSkin || save.selectedCharacter || 'ronin') as any;
    network.send({
      type: 'handshake',
      skinId: skin.id,
      stats: save.stats,
      equipped: save.equipped,
    });
  }

  _handleNetworkData(data: any) {
    if (data.type === 'handshake') {
      this._setupMatch(data);
      this.state = 'fight';
      this.timer = 0;
    } else if (data.type === 'input') {
      simulation.recordInput(data.frame, simulation.remotePlayerId, data.input);
    } else if (data.type === 'disconnect') {
      this.state = 'disconnected';
    }
  }

  _setupMatch(remoteData: any) {
    const save = loadSave() as any;
    const localSkin = getSkinById(save.selectedSkin || save.selectedCharacter || 'ronin') as any;
    this.player1 = this._createFighter(localSkin, save.stats, save.equipped, -120, 1);
    const remoteSkin = getSkinById(remoteData.skinId) as any;
    this.player2 = this._createFighter(remoteSkin, remoteData.stats, remoteData.equipped, 120, -1);
    const p1Id = (this.player1 as any).entityId;
    const p2Id = (this.player2 as any).entityId;
    if (network.isHost) {
      simulation.initNetwork(p1Id, p2Id);
    } else {
      simulation.initNetwork(p2Id, p1Id);
    }
  }

  _createFighter(skin: any, stats: any, equipped: any, x: number, facing: number): Fighter {
    const equipStats = getEquipmentStats(equipped) as any;
    const skinStats = applySkinStats(skin);
    return new Fighter({
      name: skin.name, x, facing,
      maxHp: skinStats.maxHp + stats.vitality * 5 + equipStats.maxHp,
      attack: skinStats.attack + stats.strength + equipStats.attack,
      defense: skinStats.defense + stats.vitality * 0.5 + equipStats.defense,
      speed: skinStats.speed + stats.agility * 1.5 + equipStats.speed,
      critChance: skinStats.critChance,
      weaponType: skin.weaponType, weapon: skin.weapon, weaponGlow: skin.weaponGlow,
      bodyScale: skin.bodyScale, features: skin.features, passive: skin.passive,
      color: skin.color, specials: skin.specials,
    });
  }

  _updateFight(dt: number, input: Input) {
    this.timer += dt;
    this.roundTime = Math.max(0, 99000 - this.timer);

    // Capture and send local input
    const localInput = {
      up:    input.isActionDown('jump'),
      left:  input.isActionDown('moveLeft'),
      right: input.isActionDown('moveRight'),
      light: typeof (input as any).isActionJustPressed === 'function' ? (input as any).isActionJustPressed('light') : false,
      heavy: typeof (input as any).isActionJustPressed === 'function' ? (input as any).isActionJustPressed('heavy') : false,
    };
    simulation.recordInput(simulation.frame, simulation.localPlayerId, localInput);
    network.send({ type: 'input', frame: simulation.frame, input: localInput });
    simulation.update(16.66);

    // Check win conditions
    if (this.player1 && this.player2) {
      if (this.player1.hp <= 0 || this.player2.hp <= 0 || this.roundTime <= 0) {
        let result: 'win' | 'loss' | 'draw';
        if (this.roundTime <= 0) {
          const p1Pct = this.player1.hp / this.player1.maxHp;
          const p2Pct = this.player2.hp / this.player2.maxHp;
          result = p1Pct > p2Pct ? 'win' : (p2Pct > p1Pct ? 'loss' : 'draw');
        } else {
          result = this.player1.hp <= 0 ? 'loss' : 'win';
        }
        this._result = result;
        this.state = 'result';
        this.timer = 0;
        network.send({ type: 'disconnect' });
      }
    }

    // Disconnect detection
    if (Date.now() - this._lastDataTime > this._disconnectTimeout) {
      this.state = 'disconnected';
    }
  }

  update(dt: number) {
    const r = this.game.renderer;
    const input = this.game.input;

    if (this.state === 'fight') {
      this._updateFight(dt, input);
    } else if (this.state === 'result') {
      this.timer += dt;
      if (this.timer > 3000 && input.consumeTapInRegion(0, 0, r.W, r.H)) {
        this._removeInputOverlay();
        this.game.changeScene('menu');
      }
    } else if (this.state === 'disconnected') {
      if (input.consumeTapInRegion(0, 0, r.W, r.H)) {
        this._removeInputOverlay();
        this.game.changeScene('menu');
      }
    }

    if (input.isKeyJustPressed('Escape')) {
      this._removeInputOverlay();
      this.game.changeScene('menu');
      return;
    }

    this._draw(r);
  }

  _draw(r: Renderer) {
    const W = r.W, H = r.H;
    r.drawFightBackground('dojo', this.timer);

    if (this.state === 'fight' && this.player1 && this.player2) {
      r.drawSkeleton(this.player1.skeleton, W / 2 + this.player1.x * r.scale, r.groundY + this.player1.airY * r.scale, this.player1.facing, (this.player1 as any).color);
      r.drawSkeleton(this.player2.skeleton, W / 2 + this.player2.x * r.scale, r.groundY + this.player2.airY * r.scale, this.player2.facing, (this.player2 as any).color);
      this.controls.draw(r);
      this._drawFightHUD(r, W, H);
    }

    if (this.state === 'connecting' || this.state === 'syncing') {
      r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.7)');
      const msg = this.state === 'connecting' ? 'CONNECTING...' : 'SYNCING MATCH...';
      r.drawText(msg, W / 2, H / 2, { size: 24, color: '#00ffff', style: 'bold' });
      r.drawText('Please wait', W / 2, H / 2 + 32, { size: 12, color: '#557777' });
    }

    if (this.state === 'result') {
      r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.85)');
      const color = this._result === 'win' ? '#00ff88' : this._result === 'loss' ? '#ff4444' : '#ffcc00';
      const label = this._result === 'win' ? 'VICTORY' : this._result === 'loss' ? 'DEFEAT' : 'DRAW';
      r.drawText(label, W / 2, H * 0.38, { size: 42, color, style: 'bold', shadow: '#000', shadowBlur: 14 });
      if (this.timer > 3000) {
        r.drawText('Tap to return to menu', W / 2, H * 0.65, { size: 14, color: '#888' });
      }
    }

    if (this.state === 'disconnected') {
      r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.9)');
      r.drawText('CONNECTION LOST', W / 2, H * 0.4, { size: 26, color: '#ff4444', style: 'bold' });
      r.drawText('Opponent disconnected', W / 2, H * 0.52, { size: 14, color: '#888' });
      r.drawText('Tap to return to menu', W / 2, H * 0.65, { size: 12, color: '#556666' });
    }
  }

  _drawFightHUD(r: Renderer, W: number, H: number) {
    const BAR_W = 180, BAR_H = 12;
    // Player 1 (local) HP — left
    const p1Pct = Math.max(0, this.player1.hp / this.player1.maxHp);
    r.drawBar(16, 18, BAR_W, BAR_H, p1Pct, '#44ff44', '#003300', '#00cc44');
    r.drawText(this.player1.name, 16, 12, { size: 9, color: '#aaffaa', align: 'left' });
    // Player 2 (remote) HP — right
    const p2Pct = Math.max(0, this.player2.hp / this.player2.maxHp);
    r.drawBar(W - 16 - BAR_W, 18, BAR_W, BAR_H, p2Pct, '#ff4444', '#330000', '#cc2200');
    r.drawText(this.player2.name, W - 16, 12, { size: 9, color: '#ffaaaa', align: 'right' });
    // Timer — center
    const secs = Math.ceil(this.roundTime / 1000);
    const timerColor = secs <= 10 ? '#ff4444' : '#ffffff';
    r.drawText(`${secs}`, W / 2, 28, { size: 24, color: timerColor, style: 'bold' });
    r.drawText('VS', W / 2, 44, { size: 10, color: '#556666' });
  }
}

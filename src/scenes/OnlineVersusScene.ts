// ── Online Versus Scene — Real-time PvP via WebRTC ──────────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import TouchControls from '../ui/TouchControls.js';
import { network } from '../core/Network.js';
import { simulation } from '../core/Simulation.js';
import { ecs } from '../core/ECS.js';
import { loadSave } from '../core/Save.js';
import { getSkinById } from '../data/Skins.js';
import { getEquipmentStats } from '../data/Equipment.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';

export default class OnlineVersusScene {
  game: any;
  state: 'lobby' | 'connecting' | 'syncing' | 'fight' | 'result' = 'lobby';
  peerId: string = '';
  remoteIdInput: string = '';
  
  player1!: Fighter;
  player2!: Fighter;
  controls: TouchControls;
  
  timer: number = 0;
  roundNumber: number = 1;
  countdown: number = 3000;
  
  constructor(game: any) {
    this.game = game;
    this.controls = new TouchControls(game);
    
    network.init();
    network.onConnectedCallback = () => {
        this.state = 'syncing';
        this._sendHandshake();
    };
    
    network.onDataCallback = (data) => this._handleNetworkData(data);
  }

  update(dt: number) {
    const r = this.game.renderer;
    const input = this.game.input;

    if (this.state === 'lobby') {
        this._updateLobby(input);
    } else if (this.state === 'fight') {
        this._updateFight(dt, input);
    }

    this._draw(r);
  }

  _updateLobby(input: any) {
    // Logic for Peer ID entry and buttons
    if (network.id && !this.peerId) this.peerId = network.id;
    
    // Simplification: In a real UI this would be text fields
    // For now, we'll assume the user uses the debug console or simple taps
  }

  _sendHandshake() {
    const save = loadSave() as any;
    const skin = getSkinById(save.selectedSkin || 'ronin') as any;
    network.send({
        type: 'handshake',
        skinId: skin.id,
        stats: save.stats,
        equipped: save.equipped
    });
  }

  _handleNetworkData(data: any) {
    if (data.type === 'handshake') {
        this._setupMatch(data);
        this.state = 'fight';
    } else if (data.type === 'input') {
        simulation.recordInput(data.frame, simulation.remotePlayerId, data.input);
    }
  }

  _setupMatch(remoteData: any) {
    const save = loadSave() as any;
    const localSkin = getSkinById(save.selectedSkin || 'ronin') as any;
    
    // Create local fighter
    this.player1 = this._createFighter(localSkin, save.stats, save.equipped, -120, 1);
    // Create remote fighter
    const remoteSkin = getSkinById(remoteData.skinId) as any;
    this.player2 = this._createFighter(remoteSkin, remoteData.stats, remoteData.equipped, 120, -1);
    
    // Initialize Simulation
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
    const f = new Fighter({
        name: skin.name,
        x, facing,
        maxHp: skin.stats.maxHp + stats.vitality * 5 + equipStats.maxHp,
        attack: skin.stats.attack + stats.strength + equipStats.attack,
        weaponType: skin.weaponType,
        color: skin.color,
        specials: skin.specials
    });
    return f;
  }

  _updateFight(dt: number, input: any) {
    // 1. Capture local input
    const localInput = {
        up: input.isActionDown('jump'),
        left: input.isActionDown('moveLeft'),
        right: input.isActionDown('moveRight'),
        light: input.isActionJustPressed('light'),
        heavy: input.isActionJustPressed('heavy')
    };
    
    simulation.recordInput(simulation.frame, simulation.localPlayerId, localInput);
    
    // 2. Step simulation
    simulation.update(16.66); // Fixed step for netplay
  }

  _draw(r: Renderer) {
    r.drawFightBackground('dojo', 0);
    
    if (this.state === 'lobby') {
        r.drawText('ONLINE PVP', r.W/2, r.H*0.2, { size: 30, color: '#00ffff' });
        r.drawText(`MY ID: ${network.id || 'INITIALIZING...'}`, r.W/2, r.H*0.4, { size: 16 });
        r.drawText('WAITING FOR CONNECTION...', r.W/2, r.H*0.6, { size: 14, color: '#888' });
    } else if (this.state === 'fight') {
        r.drawSkeleton(this.player1.skeleton, this.player1.getRenderX(r), this.player1.getRenderY(r), this.player1.facing, (this.player1 as any).color);
        r.drawSkeleton(this.player2.skeleton, this.player2.getRenderX(r), this.player2.getRenderY(r), this.player2.facing, (this.player2 as any).color);
        
        r.drawText(`FRAME: ${simulation.frame}`, r.W/2, 20, { size: 10 });
    }
  }
}

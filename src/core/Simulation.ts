import { ecs, ECSSnapshot } from './ECS.js';
import { MovementSystem, CombatSystem, AnimationSystem, InputSystem, AISystem } from '../fighter/Systems.js';
import { network } from './Network.js';

export class Simulation {
  game: any;
  frame: number = 0;
  private snapshots: Map<number, ECSSnapshot> = new Map();
  private maxSnapshots: number = 120; // ~2 seconds at 60fps

  // Input buffer: frame -> entityId -> inputState
  private inputBuffer: Map<number, Map<number, any>> = new Map();
  
  isNetworked: boolean = false;
  localPlayerId: number = 0;
  remotePlayerId: number = 0;

  initNetwork(localId: number, remoteId: number) {
    this.isNetworked = true;
    this.localPlayerId = localId;
    this.remotePlayerId = remoteId;
    
    network.onDataCallback = (data) => {
        if (data.type === 'input') {
            this.recordInput(data.frame, this.remotePlayerId, data.input);
            // If we receive an input for a frame we already processed, we might need rollback
            if (data.frame < this.frame) {
                this.rollback(data.frame);
                this.resimulate(this.frame, 16.66); // Assuming fixed 60fps for resim
            }
        }
    };
  }

  recordInput(frame: number, entityId: number, input: any) {
    if (!this.inputBuffer.has(frame)) {
        this.inputBuffer.set(frame, new Map());
    }
    this.inputBuffer.get(frame)!.set(entityId, input);
    
    if (this.isNetworked && entityId === this.localPlayerId) {
        network.send({ type: 'input', frame, input });
    }
  }

  update(dt: number) {
    // 1. Run systems
    // In a pure ECS rollback, systems would read from inputBuffer[frame]
    InputSystem.update(ecs, this.game?.input, dt);
    AISystem.update(ecs, dt, this.localPlayerId);
    CombatSystem.update(ecs, dt);
    MovementSystem.update(ecs, dt);
    AnimationSystem.update(ecs, dt);

    // 2. Take snapshot
    this.snapshots.set(this.frame, ecs.takeSnapshot());
    if (this.snapshots.size > this.maxSnapshots) {
      this.snapshots.delete(this.frame - this.maxSnapshots);
    }

    this.frame++;
  }

  rollback(targetFrame: number) {
    const snapshot = this.snapshots.get(targetFrame);
    if (snapshot) {
      ecs.restoreSnapshot(snapshot);
      this.frame = targetFrame;
    }
  }

  // Fast-forward from targetFrame to currentFrame
  resimulate(toFrame: number, fixedDt: number) {
    while (this.frame < toFrame) {
      this.update(fixedDt);
    }
  }
}

export const simulation = new Simulation();

// ── Lightweight Entity Component System with Snapshot Support ──

export type EntityId = number;

export interface Component {
  _type: string;
}

export type ECSSnapshot = {
  entities: EntityId[];
  components: { [type: string]: { [id: number]: any } };
  nextId: number;
};

export class ECS {
  private nextEntityId: EntityId = 1;
  private entities: Set<EntityId> = new Set();
  private components: Map<string, Map<EntityId, any>> = new Map();

  createEntity(): EntityId {
    const id = this.nextEntityId++;
    this.entities.add(id);
    return id;
  }

  destroyEntity(id: EntityId) {
    this.entities.delete(id);
    for (const componentMap of this.components.values()) {
      componentMap.delete(id);
    }
  }

  addComponent<T extends Component>(entity: EntityId, component: T) {
    if (!this.components.has(component._type)) {
      this.components.set(component._type, new Map());
    }
    this.components.get(component._type)!.set(entity, component);
  }

  getComponent<T>(entity: EntityId, type: string): T | null {
    return this.components.get(type)?.get(entity) || null;
  }

  removeComponent(entity: EntityId, type: string) {
    this.components.get(type)?.delete(entity);
  }

  query(types: string[]): EntityId[] {
    const result: EntityId[] = [];
    for (const id of this.entities) {
      if (types.every(t => this.components.get(t)?.has(id))) {
        result.push(id);
      }
    }
    return result;
  }

  // ── Snapshot / Rollback support ──

  takeSnapshot(): ECSSnapshot {
    const snapshot: ECSSnapshot = {
      entities: Array.from(this.entities),
      components: {},
      nextId: this.nextEntityId,
    };

    for (const [type, map] of this.components.entries()) {
      snapshot.components[type] = {};
      for (const [id, comp] of map.entries()) {
        // Shallow clone components
        snapshot.components[type][id] = { ...comp };
      }
    }

    return snapshot;
  }

  restoreSnapshot(snapshot: ECSSnapshot) {
    this.entities = new Set(snapshot.entities);
    this.nextEntityId = snapshot.nextId;
    this.components.clear();

    for (const type in snapshot.components) {
      const map = new Map();
      for (const id in snapshot.components[type]) {
        map.set(Number(id), { ...snapshot.components[type][id] });
      }
      this.components.set(type, map);
    }
  }
}

export const ecs = new ECS();

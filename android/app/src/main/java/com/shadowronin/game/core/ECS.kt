package com.shadowronin.game.core

typealias EntityId = Int

interface Component { val type: String }

/**
 * Lightweight Entity Component System — direct port of ECS.ts.
 * Supports snapshot/rollback for replay and rollback netcode.
 */
class ECS {
    private var nextEntityId = 1
    private val entities = mutableSetOf<EntityId>()
    private val components = mutableMapOf<String, MutableMap<EntityId, Any>>()

    fun createEntity(): EntityId {
        val id = nextEntityId++
        entities.add(id)
        return id
    }

    fun destroyEntity(id: EntityId) {
        entities.remove(id)
        components.values.forEach { it.remove(id) }
    }

    fun <T : Any> addComponent(entity: EntityId, type: String, component: T) {
        components.getOrPut(type) { mutableMapOf() }[entity] = component
    }

    @Suppress("UNCHECKED_CAST")
    fun <T> getComponent(entity: EntityId, type: String): T? =
        components[type]?.get(entity) as? T

    fun removeComponent(entity: EntityId, type: String) {
        components[type]?.remove(entity)
    }

    fun query(types: List<String>): List<EntityId> =
        entities.filter { id -> types.all { t -> components[t]?.containsKey(id) == true } }

    fun hasComponent(entity: EntityId, type: String) =
        components[type]?.containsKey(entity) == true

    // ── Snapshot / Rollback ────────────────────────────────────────

    data class Snapshot(
        val entities: Set<EntityId>,
        val components: Map<String, Map<EntityId, Any>>,
        val nextId: Int
    )

    fun takeSnapshot(): Snapshot {
        val compsClone = components.mapValues { (_, map) ->
            map.mapValues { (_, v) ->
                // Shallow clone for data classes / primitive wrappers
                v
            }.toMap()
        }
        return Snapshot(entities.toSet(), compsClone, nextEntityId)
    }

    fun restoreSnapshot(snap: Snapshot) {
        entities.clear(); entities.addAll(snap.entities)
        components.clear()
        snap.components.forEach { (type, map) ->
            components[type] = map.toMutableMap()
        }
        nextEntityId = snap.nextId
    }

    fun clear() {
        entities.clear()
        components.clear()
        nextEntityId = 1
    }
}

// Singleton ECS instance shared across all systems
val ecs = ECS()

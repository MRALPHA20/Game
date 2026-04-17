package com.shadowronin.game.scenes

/**
 * Base interface for all game scenes.
 * update(dt) is called every frame with delta-time in milliseconds.
 * cleanup() is called when scene is replaced.
 */
interface Scene {
    fun update(dt: Float)
    fun cleanup() {}
}

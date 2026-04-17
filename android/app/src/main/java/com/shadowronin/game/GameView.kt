package com.shadowronin.game

import android.content.Context
import android.graphics.Canvas
import android.view.SurfaceHolder
import android.view.SurfaceView

/**
 * SurfaceView-based game loop.
 * Runs a dedicated render thread that calls Game.update(dt) at ~60fps.
 * The main thread stays free for Android UI / system callbacks.
 */
class GameView(context: Context) : SurfaceView(context), SurfaceHolder.Callback {

    private val game = Game(context)
    private var renderThread: RenderThread? = null
    @Volatile private var running = false
    private var surfaceReady = false

    init {
        holder.addCallback(this)
        isFocusable = true
        isFocusableInTouchMode = true
        setOnTouchListener { _, event ->
            game.input.onTouchEvent(event)
            true
        }
    }

    fun resume() {
        if (!surfaceReady) return          // surface not ready yet — surfaceCreated will call resume
        if (running) return                // already running
        running = true
        renderThread = RenderThread().also { it.start() }
    }

    fun pause() {
        running = false
        renderThread?.join()
        renderThread = null
    }

    fun destroy() {
        game.destroy()
    }

    override fun surfaceCreated(h: SurfaceHolder) {
        game.renderer.surfaceHolder = h
        game.start()
        surfaceReady = true
        resume()
    }

    override fun surfaceChanged(h: SurfaceHolder, fmt: Int, w: Int, h2: Int) {
        game.renderer.resize(w, h2)
    }

    override fun surfaceDestroyed(h: SurfaceHolder) {
        surfaceReady = false
        pause()
    }

    private inner class RenderThread : Thread("ShadowRonin-Render") {
        override fun run() {
            var lastTime = System.nanoTime()
            while (running) {
                val now = System.nanoTime()
                val dt = ((now - lastTime) / 1_000_000L).coerceIn(1L, 50L).toFloat()
                lastTime = now

                val canvas: Canvas? = try {
                    holder.lockHardwareCanvas()
                } catch (e: Throwable) {
                    // lockHardwareCanvas() throws NoSuchMethodError on API <26
                    try { holder.lockCanvas() } catch (_: Throwable) { null }
                }

                if (canvas != null) {
                    try {
                        game.update(dt, canvas)
                    } finally {
                        try { holder.unlockCanvasAndPost(canvas) } catch (_: Exception) {}
                    }
                }

                // Target ~60fps: sleep remaining frame budget
                val frameMs = (System.nanoTime() - now) / 1_000_000L
                val sleep = 16L - frameMs
                if (sleep > 0) Thread.sleep(sleep)
            }
        }
    }
}

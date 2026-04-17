package com.shadowronin.game.core

import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.MotionEvent
import android.content.Context
import android.os.Build

data class TapInfo(val x: Float, val y: Float, val time: Long)
data class SwipeInfo(val dx: Float, val dy: Float, val speed: Float)
data class ButtonInfo(
    var x: Float, var y: Float, var w: Float, var h: Float,
    var pressed: Boolean = false, var justPressed: Boolean = false,
    var pressStart: Long = 0L, var lastPressTime: Long = 0L
)

/**
 * Touch input manager — mirrors the TypeScript Input API.
 * Handles multi-touch, virtual buttons, tap/swipe detection, and haptics.
 */
class Input(private val context: Context) {

    val taps = mutableListOf<TapInfo>()
    val swipes = mutableListOf<SwipeInfo>()
    val buttons = mutableMapOf<String, ButtonInfo>()

    var dragDeltaX = 0f
    var dragDeltaY = 0f
    var wheelDeltaY = 0f
    var mouseX = 0f
    var mouseY = 0f
    var vibrationEnabled = true

    private val touches = mutableMapOf<Int, FloatArray>() // id → [startX, startY, x, y, startTime]
    private var lastTouchX = 0f
    private var lastTouchY = 0f
    private var dragging = false

    private val vibrator: Vibrator? by lazy {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }
    }

    // ── Virtual Buttons ────────────────────────────────────────────

    fun registerButton(name: String, x: Float, y: Float, w: Float, h: Float) {
        buttons[name] = ButtonInfo(x, y, w, h)
    }

    fun updateButton(name: String, x: Float, y: Float, w: Float, h: Float) {
        buttons[name]?.apply { this.x = x; this.y = y; this.w = w; this.h = h }
    }

    fun isButtonPressed(name: String) = buttons[name]?.pressed == true
    fun isButtonJustPressed(name: String) = buttons[name]?.justPressed == true
    fun buttonHoldMs(name: String): Long {
        val b = buttons[name] ?: return 0
        return if (b.pressed) System.currentTimeMillis() - b.pressStart else 0
    }

    // ── Touch Events ───────────────────────────────────────────────

    fun onTouchEvent(event: MotionEvent): Boolean {
        val idx = event.actionIndex
        val id = event.getPointerId(idx)
        val tx = event.getX(idx)
        val ty = event.getY(idx)

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> {
                dragging = true
                lastTouchX = tx; lastTouchY = ty; dragDeltaX = 0f; dragDeltaY = 0f
                touches[id] = floatArrayOf(tx, ty, tx, ty, System.currentTimeMillis().toFloat())
                mouseX = tx; mouseY = ty
                checkButtonPress(tx, ty, true, id)
            }
            MotionEvent.ACTION_MOVE -> {
                for (i in 0 until event.pointerCount) {
                    val pid = event.getPointerId(i)
                    val px = event.getX(i); val py = event.getY(i)
                    touches[pid]?.let { it[2] = px; it[3] = py }
                    checkButtonPress(px, py, true, pid)
                }
                dragDeltaX = event.getX(0) - lastTouchX
                dragDeltaY = event.getY(0) - lastTouchY
                lastTouchX = event.getX(0); lastTouchY = event.getY(0)
                mouseX = event.getX(0); mouseY = event.getY(0)
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP -> {
                val touch = touches.remove(id)
                if (touch != null) {
                    val dx = tx - touch[0]; val dy = ty - touch[1]
                    val dist = Math.sqrt((dx * dx + dy * dy).toDouble()).toFloat()
                    val elapsed = System.currentTimeMillis() - touch[4].toLong()
                    if (dist < 20f && elapsed < 350) {
                        taps.add(TapInfo(tx, ty, System.currentTimeMillis()))
                    } else if (dist > 40f && elapsed < 500) {
                        swipes.add(SwipeInfo(dx, dy, dist / elapsed))
                    }
                }
                checkButtonPress(tx, ty, false, id)
                if (event.actionMasked == MotionEvent.ACTION_UP) {
                    dragging = false; dragDeltaX = 0f; dragDeltaY = 0f
                }
            }
            MotionEvent.ACTION_CANCEL -> {
                touches.clear(); dragging = false
                for (b in buttons.values) { b.pressed = false }
            }
        }
        return true
    }

    private fun checkButtonPress(x: Float, y: Float, isDown: Boolean, touchId: Int) {
        for ((_, b) in buttons) {
            val inside = x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h
            if (isDown && inside && !b.pressed) {
                b.justPressed = true
                b.lastPressTime = b.pressStart
                b.pressStart = System.currentTimeMillis()
                b.pressed = true
            } else if (!isDown && b.pressed) {
                b.pressed = false
            }
        }
    }

    // ── Tap / Region Helpers ───────────────────────────────────────

    fun getTapInRegion(x: Float, y: Float, w: Float, h: Float): TapInfo? =
        taps.find { it.x >= x && it.x <= x + w && it.y >= y && it.y <= y + h }

    fun consumeTapInRegion(x: Float, y: Float, w: Float, h: Float): TapInfo? {
        val idx = taps.indexOfFirst { it.x >= x && it.x <= x + w && it.y >= y && it.y <= y + h }
        return if (idx != -1) taps.removeAt(idx) else null
    }

    fun consumeTapInRegionPadded(x: Float, y: Float, w: Float, h: Float,
                                  pad: Float = 12f, vibrateMs: Long = 10): TapInfo? {
        val tap = consumeTapInRegion(x - pad, y - pad, w + pad * 2, h + pad * 2)
        if (tap != null && vibrateMs > 0) vibrate(vibrateMs)
        return tap
    }

    fun isMouseInRegion(x: Float, y: Float, w: Float, h: Float) =
        mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h

    fun getSwipe(): SwipeInfo? = swipes.firstOrNull()

    // ── Haptics ───────────────────────────────────────────────────

    fun vibrate(ms: Long = 15) {
        if (!vibrationEnabled) return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator?.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                vibrator?.vibrate(ms)
            }
        } catch (e: Exception) { /* ignore */ }
    }

    fun setVibration(enabled: Boolean) { vibrationEnabled = enabled }

    // ── Frame End ─────────────────────────────────────────────────

    fun endFrame() {
        taps.clear()
        swipes.clear()
        wheelDeltaY = 0f
        dragDeltaX = 0f
        dragDeltaY = 0f
        for (b in buttons.values) b.justPressed = false
    }

    fun clearTransient() {
        taps.clear(); swipes.clear()
        dragDeltaX = 0f; dragDeltaY = 0f
        for (b in buttons.values) b.justPressed = false
    }
}

package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager

/**
 * Settings scene — audio volume, music volume sliders, vibration toggle.
 * Saves settings to save.settings on every change.
 */
class SettingsScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    // Local copies of settings to allow preview before commit
    private var audioVolume = 0.7f
    private var musicVolume = 0.5f
    private var vibration   = true

    private var draggingSlider: String? = null  // "audio" or "music"

    init {
        val save = SaveManager.load()
        audioVolume = save.settings.audioVolume
        musicVolume = save.settings.musicVolume
        vibration   = save.settings.vibration
    }

    override fun update(dt: Float) {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#050008", "#0d0018")

        r.drawText("SETTINGS", W / 2f, 30f,
            TextOptions(size = 22f, color = "#ffffff", style = "bold", shadow = "#4400aa", shadowBlur = 12f))

        val labelX   = W * 0.20f
        val sliderX  = W * 0.35f
        val sliderW  = W * 0.40f
        val sliderH  = 12f

        // ── Audio Volume ───────────────────────────────────────────
        val audioY = H * 0.28f
        r.drawText("SFX VOLUME", labelX, audioY + 5f,
            TextOptions(size = 10f, color = "#aaaacc", align = "left"))
        r.drawText("${(audioVolume * 100).toInt()}%", sliderX + sliderW + 20f, audioY + 5f,
            TextOptions(size = 9f, color = "#8888cc", align = "left"))
        drawSlider(sliderX, audioY, sliderW, sliderH, audioVolume, "#4488ff")

        val audioKnobX = sliderX + audioVolume * sliderW
        if (input.isMouseInRegion(audioKnobX - 14f, audioY - 10f, 28f, sliderH + 20f)) {
            draggingSlider = "audio"
        }
        if (draggingSlider == "audio") {
            val dx = input.dragDeltaX
            audioVolume = (audioVolume + dx / sliderW).coerceIn(0f, 1f)
            game.audio.setVolume(audioVolume)
            if (input.getTapInRegion(0f, 0f, W, H) == null && kotlin.math.abs(dx) < 0.1f) {
                draggingSlider = null
                saveSettings()
            }
        }
        if (input.consumeTapInRegion(sliderX, audioY - 8f, sliderW, sliderH + 16f) != null) {
            // Direct tap on bar
        }

        // ── Music Volume ───────────────────────────────────────────
        val musicY = H * 0.42f
        r.drawText("MUSIC VOLUME", labelX, musicY + 5f,
            TextOptions(size = 10f, color = "#aaaacc", align = "left"))
        r.drawText("${(musicVolume * 100).toInt()}%", sliderX + sliderW + 20f, musicY + 5f,
            TextOptions(size = 9f, color = "#8888cc", align = "left"))
        drawSlider(sliderX, musicY, sliderW, sliderH, musicVolume, "#44cc88")

        val musicKnobX = sliderX + musicVolume * sliderW
        if (input.isMouseInRegion(musicKnobX - 14f, musicY - 10f, 28f, sliderH + 20f)) {
            if (draggingSlider == null) draggingSlider = "music"
        }
        if (draggingSlider == "music") {
            val dx = input.dragDeltaX
            musicVolume = (musicVolume + dx / sliderW).coerceIn(0f, 1f)
            game.audio.setMusicVolume(musicVolume)
            if (input.getTapInRegion(0f, 0f, W, H) == null && kotlin.math.abs(dx) < 0.1f) {
                draggingSlider = null
                saveSettings()
            }
        }

        // ── Vibration toggle ───────────────────────────────────────
        val vibY = H * 0.56f
        r.drawText("VIBRATION", labelX, vibY + 5f,
            TextOptions(size = 10f, color = "#aaaacc", align = "left"))
        val togW = 70f; val togH = 30f
        val togX = sliderX + sliderW / 2f
        r.drawRoundRect(togX, vibY - 8f, togW, togH, 15f,
            if (vibration) "#002211" else "#111111",
            if (vibration) "#00cc88" else "#555555")
        r.drawCircle(
            if (vibration) togX + togW - 15f else togX + 15f,
            vibY - 8f + togH / 2f, 11f,
            if (vibration) "#00ffcc" else "#444444")
        r.drawText(if (vibration) "ON" else "OFF",
            togX + togW / 2f, vibY + 5f,
            TextOptions(size = 8f, color = if (vibration) "#00ffcc" else "#666666", style = "bold"))
        if (input.consumeTapInRegion(togX, vibY - 8f, togW, togH) != null) {
            vibration = !vibration
            game.input.setVibration(vibration)
            saveSettings()
            if (vibration) game.input.vibrate(30)
            game.audio.play("menuSelect")
        }

        // ── Control layout info ────────────────────────────────────
        val ctrlY = H * 0.70f
        r.drawText("CONTROL LAYOUT", labelX, ctrlY, TextOptions(size = 10f, color = "#aaaacc", align = "left"))
        r.drawText("Default (fixed buttons)", sliderX + sliderW / 2f, ctrlY,
            TextOptions(size = 9f, color = "#666688"))

        // ── Save button ────────────────────────────────────────────
        val saveBtnW = 180f; val saveBtnH = 42f
        val saveBtnX = W / 2f - saveBtnW / 2f; val saveBtnY = H * 0.81f
        val saveHov = input.isMouseInRegion(saveBtnX, saveBtnY, saveBtnW, saveBtnH)
        r.drawRoundRect(saveBtnX, saveBtnY, saveBtnW, saveBtnH, 10f,
            if (saveHov) "#001a22" else "#000d11", "#0088cc")
        r.drawText("SAVE & BACK", W / 2f, saveBtnY + 16f,
            TextOptions(size = 12f, color = "#44ccff", style = "bold"))
        if (input.consumeTapInRegion(saveBtnX, saveBtnY, saveBtnW, saveBtnH) != null) {
            saveSettings()
            game.audio.play("menuSelect")
            game.changeScene("menu")
        }

        // Version info
        r.drawText("Shadow Ronin  v4.0  Void Edition", W / 2f, H * 0.94f,
            TextOptions(size = 7f, color = "#444466", alpha = 0.7f))
    }

    private fun drawSlider(sx: Float, sy: Float, sw: Float, sh: Float, value: Float, color: String) {
        r.drawRoundRect(sx, sy, sw, sh, sh / 2f, "#1a1a2a", "#333355")
        if (value > 0f) r.drawRoundRect(sx, sy, sw * value, sh, sh / 2f, color, color)
        val knobX = sx + value * sw
        r.drawCircle(knobX, sy + sh / 2f, sh * 1.1f, "#ffffff")
        r.drawCircle(knobX, sy + sh / 2f, sh * 0.7f, color)
    }

    private fun saveSettings() {
        val save = SaveManager.load()
        SaveManager.write(save.copy(
            settings = save.settings.copy(
                audioVolume = audioVolume,
                musicVolume = musicVolume,
                vibration   = vibration
            )
        ))
    }

    override fun cleanup() {
        saveSettings()
    }
}

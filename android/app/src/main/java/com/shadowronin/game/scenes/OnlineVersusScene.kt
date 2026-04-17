package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.fighter.Skeleton
import com.shadowronin.game.fighter.IDLE
import kotlin.math.sin

/**
 * Online Versus — shows "COMING SOON" with PvP info. Back button returns to menu.
 */
class OnlineVersusScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private var time = 0f
    private val previewSkel = Skeleton().also { it.play(IDLE) }

    override fun update(dt: Float) {
        time += dt
        val W = r.W; val H = r.H

        r.drawGradientRect(0f, 0f, W, H, "#000a0f", "#001a28")

        // Animated network grid background
        for (i in 0..5) {
            for (j in 0..3) {
                val nx = i * (W / 5f)
                val ny = j * (H / 3f)
                val alpha = 0.04f + sin(time * 0.001f + i * 0.5f + j * 0.7f).toFloat() * 0.02f
                r.drawCircle(nx, ny, 3f, "#00aaff", alpha)
                if (i < 5) r.drawLine(nx, ny, nx + W / 5f, ny, "#00aaff", 0.5f, alpha)
                if (j < 3) r.drawLine(nx, ny, nx, ny + H / 3f, "#00aaff", 0.5f, alpha)
            }
        }

        // Title
        val glow = 0.6f + 0.4f * sin(time * 0.002f).toFloat()
        r.drawText("ONLINE PVP", W / 2f, H * 0.14f,
            TextOptions(size = 28f, color = "#00ccff", style = "bold",
                shadow = "#0066aa", shadowBlur = 16f + glow * 8f))

        r.drawText("COMING SOON", W / 2f, H * 0.26f,
            TextOptions(size = 20f, color = "#ff8844", style = "bold",
                shadow = "#cc4400", shadowBlur = 12f, alpha = glow))

        // Preview skeleton
        val heroX = W / 2f; val heroY = r.groundY
        val save = SaveManager.load()
        val skin = getSkinById(save.selectedSkin)
        previewSkel.update(dt, heroX, heroY, 1)
        r.drawSkeleton(previewSkel, heroX, heroY, 1, skin.color, skin.weaponGlow, 1.1f)

        // Feature list
        val features = listOf(
            "1v1 Ranked Matches",
            "Global Leaderboards",
            "Tournament Brackets",
            "Real-time Battle",
            "Cross-device Play"
        )
        val featureY = H * 0.42f
        features.forEachIndexed { i, feat ->
            val alpha2 = 0.4f + 0.6f * sin(time * 0.0015f + i * 0.4f).toFloat().coerceIn(0f, 1f)
            r.drawText("• $feat", W / 2f, featureY + i * 20f,
                TextOptions(size = 9f, color = "#88ccff", alpha = alpha2))
        }

        // Info panel
        r.drawRoundRect(W * 0.1f, H * 0.70f, W * 0.8f, 48f, 8f, "#000a14", "#0066aa", 0.8f)
        r.drawText("We're working hard to bring you live PvP battles.", W / 2f, H * 0.70f + 14f,
            TextOptions(size = 8f, color = "#88aacc"))
        r.drawText("Stay tuned for updates  —  Shadow Ronin Online is coming!", W / 2f, H * 0.70f + 30f,
            TextOptions(size = 7.5f, color = "#6688aa"))

        // Notify me button
        val notifyW = 200f; val notifyH = 38f
        val notifyX = W / 2f - notifyW / 2f; val notifyY = H * 0.82f
        val notifyHov = input.isMouseInRegion(notifyX, notifyY, notifyW, notifyH)
        r.drawRoundRect(notifyX, notifyY, notifyW, notifyH, 8f,
            if (notifyHov) "#001a2a" else "#000d14", "#00aaff")
        r.drawText("NOTIFY ME", W / 2f, notifyY + 14f,
            TextOptions(size = 11f, color = "#44ccff", style = "bold"))
        if (input.consumeTapInRegion(notifyX, notifyY, notifyW, notifyH) != null) {
            game.audio.play("menuSelect")
        }

        // Back button
        val backW = 120f; val backH = 36f
        val backX = W / 2f - backW / 2f; val backY = H * 0.92f
        r.drawRoundRect(backX, backY, backW, backH, 8f,
            if (input.isMouseInRegion(backX, backY, backW, backH)) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("◄ BACK", W / 2f, backY + 14f, TextOptions(size = 10f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }
    }

    override fun cleanup() {}
}

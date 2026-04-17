package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.Skeleton
import com.shadowronin.game.fighter.IDLE
import kotlin.random.Random

/**
 * Victory celebration — confetti particles, animated fighter.
 * Shows fight stats: wins, kills, combo, level.
 * Tap to continue after 2 seconds.
 */
class VictoryScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private var time = 0f
    private var canTap = false
    private var tapTimer = 2000f  // 2s before tap is enabled

    private val victorySkel = Skeleton().also { it.play(IDLE) }

    private data class Confetti(
        var x: Float, var y: Float,
        val vx: Float, var vy: Float,
        val color: String, val size: Float,
        var rotation: Float, val rotSpeed: Float
    )

    private val confetti = List(60) {
        val colors = listOf("#ffd700","#ff4488","#44ffcc","#ff8844","#cc44ff","#44ccff","#ffffff")
        Confetti(
            x = Random.nextFloat() * 800f,
            y = -20f - Random.nextFloat() * 200f,
            vx = (Random.nextFloat() - 0.5f) * 80f,
            vy = 60f + Random.nextFloat() * 80f,
            color = colors.random(),
            size = 4f + Random.nextFloat() * 6f,
            rotation = Random.nextFloat() * 360f,
            rotSpeed = (Random.nextFloat() - 0.5f) * 400f
        )
    }

    override fun update(dt: Float) {
        time += dt
        tapTimer -= dt
        if (tapTimer <= 0f) canTap = true

        val save = SaveManager.load()
        val W = r.W; val H = r.H

        // Background
        r.drawGradientRect(0f, 0f, W, H, "#0a0500", "#1a1000")

        // Confetti
        val dtSec = dt / 1000f
        confetti.forEach { p ->
            p.x += p.vx * dtSec
            p.vy += 40f * dtSec  // gravity
            p.y += p.vy * dtSec
            p.rotation += p.rotSpeed * dtSec
            if (p.y > H + 20f) { p.y = -20f; p.x = Random.nextFloat() * W }
            val alpha = 0.6f + 0.4f * kotlin.math.sin(time * 0.002f + p.x).toFloat()
            r.drawRect(p.x, p.y, p.size, p.size * 0.6f, p.color, alpha)
        }

        // Victory title
        val glowPulse = 0.5f + 0.5f * kotlin.math.sin(time * 0.003f).toFloat()
        r.drawText("VICTORY!", W / 2f, H * 0.14f,
            TextOptions(size = 38f, color = "#ffd700", style = "bold",
                shadow = "#ff8800", shadowBlur = 20f + glowPulse * 10f))

        // Fighter celebration
        val heroX = W * 0.5f; val heroY = r.groundY
        victorySkel.update(dt, heroX, heroY, 1)
        val skin = getSkinById(save.selectedSkin)
        r.drawSkeleton(victorySkel, heroX, heroY, 1, skin.color, skin.weaponGlow, 1.3f)

        // Stats panel
        val panelW = 260f; val panelH = 120f
        val panelX = W / 2f - panelW / 2f; val panelY = H * 0.52f
        r.drawRoundRect(panelX, panelY, panelW, panelH, 10f, "#0a0800", "#ffcc44", 0.9f)
        r.drawText("FIGHT RESULTS", W / 2f, panelY + 18f,
            TextOptions(size = 10f, color = "#ffd700", style = "bold"))

        val totalFights = save.totalFights
        val totalWins   = save.totalWins
        val winRate = if (totalFights > 0) (totalWins * 100 / totalFights) else 0

        r.drawText("Total Wins: $totalWins",        panelX + 30f, panelY + 40f,
            TextOptions(size = 9f, color = "#ffdd88", align = "left"))
        r.drawText("Total Fights: $totalFights",     panelX + 30f, panelY + 56f,
            TextOptions(size = 9f, color = "#ffdd88", align = "left"))
        r.drawText("Win Rate: $winRate%",            panelX + 30f, panelY + 72f,
            TextOptions(size = 9f, color = "#ffdd88", align = "left"))
        r.drawText("Highest Combo: ${save.highestCombo}", panelX + 30f, panelY + 88f,
            TextOptions(size = 9f, color = "#ffdd88", align = "left"))
        r.drawText("Level: ${save.level}",           panelX + panelW - 30f, panelY + 40f,
            TextOptions(size = 9f, color = "#88ccff", align = "right"))
        r.drawText("Gold: ${save.gold}g",            panelX + panelW - 30f, panelY + 56f,
            TextOptions(size = 9f, color = "#ffd700", align = "right"))
        r.drawText("Gems: ${save.gems}",             panelX + panelW - 30f, panelY + 72f,
            TextOptions(size = 9f, color = "#88aaff", align = "right"))

        // Tap to continue
        if (canTap) {
            val tapPulse = 0.6f + 0.4f * kotlin.math.sin(time * 0.004f).toFloat()
            r.drawText("TAP TO CONTINUE", W / 2f, H * 0.85f,
                TextOptions(size = 12f, color = "#ffffff", style = "bold",
                    shadow = "#888888", shadowBlur = 6f, alpha = tapPulse))
            if (input.consumeTapInRegion(0f, 0f, W, H) != null) {
                game.audio.play("menuSelect")
                game.changeScene("menu")
            }
        } else {
            val remaining = ((tapTimer / 1000f) + 1f).toInt().coerceAtLeast(1)
            r.drawText("Continue in $remaining...", W / 2f, H * 0.85f,
                TextOptions(size = 10f, color = "#666666"))
        }

        // Show actual rewards earned from Game.endFight()
        val xp = game.lastFightXP
        val gold = game.lastFightGold
        val combo = game.lastFightCombo
        r.drawText("+$xp XP  +$gold Gold" + (if (combo > 0) "  ${combo}x Combo" else ""),
            W / 2f, H * 0.92f, TextOptions(size = 8f, color = "#88cc88"))
    }

    override fun cleanup() {}
}

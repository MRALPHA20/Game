package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.Skeleton
import com.shadowronin.game.fighter.IDLE
import kotlin.math.sin
import kotlin.random.Random

class MenuScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private val previewSkeleton = Skeleton().also { it.play(IDLE) }
    private var time = 0f

    private var toastMessage: String? = null
    private var toastTimer = 0f

    data class Particle(var x: Float, var y: Float, val s: Float,
                        val vx: Float, val vy: Float, var alpha: Float)

    private val particles = List(30) {
        Particle(Random.nextFloat() * 800f, Random.nextFloat() * 450f,
            1f + Random.nextFloat() * 2f,
            (Random.nextFloat() - 0.5f) * 20f, -20f - Random.nextFloat() * 30f,
            Random.nextFloat())
    }

    override fun update(dt: Float) {
        time += dt
        val W = r.W; val H = r.H

        r.drawRect(0f, 0f, W, H, "#050508")

        // Particles
        particles.forEach { p ->
            p.y += p.vy * (dt / 1000f)
            if (p.y < -20f) { p.y = H + 20f; p.x = Random.nextFloat() * W }
            val alpha = (p.alpha + sin(time * 0.001f) * 0.2f) * 0.3f
            r.drawCircle(p.x * (W / 800f), p.y * (H / 450f), p.s * r.scale, "#4488ff", alpha)
        }

        val save = SaveManager.load()
        val skin = getSkinById(save.selectedSkin)

        // Player info bar (top)
        r.drawRect(0f, 0f, W, 32f, "#000000", 0.6f)
        r.drawText("Lv.${save.level}", 40f, 18f,
            TextOptions(size = 10f, color = "#88ccff", style = "bold", align = "left"))
        // XP mini bar
        val xpPct = if (save.xpToNext > 0) save.xp.toFloat() / save.xpToNext else 0f
        r.drawRoundRect(80f, 10f, 80f, 8f, 4f, "#111122", "#334466")
        if (xpPct > 0f) r.drawRoundRect(80f, 10f, 80f * xpPct, 8f, 4f, "#4488ff", "#4488ff")
        r.drawText("${save.gold}g", W - 120f, 18f,
            TextOptions(size = 9f, color = "#ffd700", style = "bold", align = "right"))
        r.drawText("${save.gems}", W - 40f, 18f,
            TextOptions(size = 9f, color = "#88aaff", style = "bold", align = "right"))

        // Preview skeleton
        val previewX = W * 0.75f
        val previewY = r.groundY
        previewSkeleton.update(dt, previewX, previewY, -1)
        r.drawSkeleton(previewSkeleton, previewX, previewY, -1, skin.color, skin.weaponGlow, 1.2f)

        // Skin name + tier
        val tierColor = when (skin.tier) {
            "LEGENDARY" -> "#ffaa00"; "EPIC" -> "#cc44ff"; "RARE" -> "#4488ff"; else -> "#88cc88"
        }
        r.drawText(skin.name, previewX, previewY - 220f,
            TextOptions(size = 11f, color = tierColor, style = "bold"))
        r.drawText(skin.tier, previewX, previewY - 205f,
            TextOptions(size = 8f, color = tierColor + "aa"))

        // CHANGE button
        val cBtnW = 100f; val cBtnH = 24f
        val cBtnX = previewX - cBtnW / 2f; val cBtnY = previewY + 10f
        r.drawRoundRect(cBtnX, cBtnY, cBtnW, cBtnH, 4f, "#0a0812", tierColor, 0.8f)
        r.drawText("CHANGE FIGHTER", previewX, cBtnY + 13f, TextOptions(size = 7f, color = tierColor, style = "bold"))
        if (input.consumeTapInRegion(cBtnX, cBtnY, cBtnW, cBtnH) != null) {
            game.audio.play("menuSelect"); game.startCharSelect("menu", null); return
        }

        // Tap fighter to attack
        if (input.getTapInRegion(previewX - 80f, previewY - 200f, 160f, 200f) != null) {
            val atks = listOf(com.shadowronin.game.fighter.SWORD_SLASH,
                              com.shadowronin.game.fighter.UPPER_SLASH,
                              com.shadowronin.game.fighter.HEAVY_PUNCH)
            previewSkeleton.play(atks.random(), { previewSkeleton.play(IDLE) })
            game.audio.play("slash")
        }

        // Logo
        r.drawText("SHADOW RONIN", 40f, 60f,
            TextOptions(size = 32f, color = "#fff", style = "bold", align = "left", shadow = "#00ffff", shadowBlur = 15f))
        r.drawText("V O I D   E D I T I O N", 42f, 90f,
            TextOptions(size = 10f, color = "#00ffff", align = "left"))

        val titleX = 40f; val btnW = 220f; val btnH = 36f
        val startY = if (W > 600f) 160f else 100f; val gap = 44f

        data class BtnDef(val label: String, val scene: String, val color: String)
        val mainButtons = listOf(
            BtnDef("CAMPAIGN",       "campaign",     "#442200"),
            BtnDef("ARENA MODE",     "arena",        "#440022"),
            BtnDef("ROGUE MODE",     "roguelike",    "#002244"),
            BtnDef("ONLINE PVP",     "online_versus","#1a1a1a"),
            BtnDef("TOWER TRIALS",   "tower",        "#330044"),
            BtnDef("TOURNAMENT",     "tournament",   "#442200"),
            BtnDef("VERSUS",         "versus",       "#224400"),
            BtnDef("BOSS RUSH",      "bossrush",     "#440000")
        )

        mainButtons.forEachIndexed { i, btn ->
            val bx = titleX; val by = startY + i * gap
            val hover = input.isMouseInRegion(bx, by, btnW, btnH)
            r.drawShadowWispButton(bx, by, btnW, btnH, btn.label, btn.color, hover)
            if (input.consumeTapInRegion(bx, by, btnW, btnH) != null) {
                game.audio.play("menuSelect"); game.changeScene(btn.scene)
            }
        }

        val gridY = startY + mainButtons.size * gap + 15f
        val halfW = (btnW - 10f) / 2f; val gridH = 32f; val gridGap = 38f

        data class GridBtn(val label: String, val scene: String, val color: String)
        val gridButtons = listOf(
            GridBtn("DOJO",        "dojo",       "#002244"),
            GridBtn("SKINS",       "skinshop",   "#332200"),
            GridBtn("REWARDS",     "rewards",    "#1a0a22"),
            GridBtn("SHOP",        "shop",       "#002244"),
            GridBtn("SKILLS",      "skills",     "#220044"),
            GridBtn("GACHA",       "gacha",      "#2a0a2a"),
            GridBtn("RANKINGS",    "rankings",   "#002211"),
            GridBtn("STORE",       "store",      "#444400"),
            GridBtn("SETTINGS",    "settings",   "#222222"),
            GridBtn("SEASON PASS", "seasonpass", "#221100"),
            GridBtn("TUTORIAL",    "tutorial",   "#002200")
        )

        gridButtons.forEachIndexed { i, btn ->
            val row = i / 2; val col = i % 2
            val bx = titleX + col * (halfW + 10f)
            val by = gridY + row * gridGap
            val hover = input.isMouseInRegion(bx, by, halfW, gridH)
            r.drawShadowWispButton(bx, by, halfW, gridH, btn.label, btn.color, hover)
            if (input.consumeTapInRegion(bx, by, halfW, gridH) != null) {
                game.audio.play("menuSelect"); game.changeScene(btn.scene)
            }
        }

        // Toast
        if (toastTimer > 0f) {
            toastTimer -= dt
            r.drawText(toastMessage ?: "", W / 2f, H - 40f, TextOptions(size = 12f, color = "#00ffff"))
        }
    }

    fun showToast(msg: String) {
        toastMessage = msg; toastTimer = 3000f
    }
}

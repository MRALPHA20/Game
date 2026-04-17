package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.SKINS
import com.shadowronin.game.data.Skin
import com.shadowronin.game.data.getSkinById
import java.time.LocalDate
import kotlin.random.Random

class GachaScene(private val game: Game) : Scene {
    private val r get() = game.renderer
    private val input get() = game.input

    private var state = "idle" // idle, pulling, result
    private var results = listOf<Skin>()
    private var resultScroll = 0f
    private var pullAnimTimer = 0f
    private var pullAnimMax = 1200f
    private var notification = ""
    private var notifTimer = 0f

    override fun update(dt: Float) {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#0a0010", "#1a0030")
        r.drawText("⭐ SHADOW GACHA", W / 2f, 36f, TextOptions(size = 18f, color = "#ffaa00", style = "bold", shadow = "#cc6600", shadowBlur = 10f))

        when (state) {
            "idle" -> drawIdle(W, H, dt)
            "pulling" -> drawPulling(dt, W, H)
            "result" -> drawResult(W, H, dt)
        }

        if (notifTimer > 0f) {
            notifTimer -= dt
            r.drawText(notification, W / 2f, H - 50f, TextOptions(size = 11f, color = "#00ffcc"))
        }

        val bw = 80f; val bh = 28f
        r.drawRoundRect(16f, H - bh - 16f, bw, bh, 6f, "#110011", "#884488")
        r.drawText("◄ BACK", 16f + bw / 2f, H - bh / 2f - 16f + 8f, TextOptions(size = 8f, color = "#cc88cc"))
        if (input.consumeTapInRegion(16f, H - bh - 16f, bw, bh) != null) { game.audio.play("menuSelect"); game.changeScene("menu") }
    }

    private fun drawIdle(W: Float, H: Float, dt: Float) {
        val save = SaveManager.load()
        r.drawText("💎 ${save.gems} GEMS", W / 2f, 65f, TextOptions(size = 12f, color = "#88aaff"))
        r.drawText("PITY: ${save.pityCount} / 50", W / 2f, 82f, TextOptions(size = 9f, color = "#888899"))

        val today = LocalDate.now().toString()
        val freePullAvail = save.dailyFreePull != today

        // Pull buttons
        val btnW = 200f; val btnH = 44f; val cx = W / 2f - btnW / 2f

        if (freePullAvail) {
            r.drawRoundRect(cx, H * 0.35f, btnW, btnH, 8f, "#0a1a0a", "#00ff88")
            r.drawText("FREE PULL (Daily)", cx + btnW / 2f, H * 0.35f + 25f, TextOptions(size = 10f, color = "#00ff88", style = "bold"))
            if (input.consumeTapInRegion(cx, H * 0.35f, btnW, btnH) != null) {
                SaveManager.write(save.copy(dailyFreePull = today))
                doPull(1, cost = 0)
            }
        }

        r.drawRoundRect(cx, H * 0.48f, btnW, btnH, 8f, "#0a0a1a", "#88aaff")
        r.drawText("1 PULL — 100 💎", cx + btnW / 2f, H * 0.48f + 25f, TextOptions(size = 10f, color = "#88aaff", style = "bold"))
        if (input.consumeTapInRegion(cx, H * 0.48f, btnW, btnH) != null) {
            if (save.gems >= 100) doPull(1, 100) else showNotif("Not enough gems!")
        }

        r.drawRoundRect(cx, H * 0.61f, btnW, btnH, 8f, "#150a00", "#ffcc44")
        r.drawText("10 PULL — 900 💎 ✨", cx + btnW / 2f, H * 0.61f + 25f, TextOptions(size = 10f, color = "#ffcc44", style = "bold"))
        if (input.consumeTapInRegion(cx, H * 0.61f, btnW, btnH) != null) {
            if (save.gems >= 900) doPull(10, 900) else showNotif("Not enough gems!")
        }

        r.drawText("Guaranteed EPIC at 50 pulls  •  10x guarantees at least 1 RARE", W / 2f, H * 0.82f, TextOptions(size = 7.5f, color = "#666677"))
    }

    private fun doPull(count: Int, cost: Int) {
        val save = SaveManager.load()
        SaveManager.write(save.copy(gems = save.gems - cost))
        results = generatePulls(count)
        state = "pulling"
        pullAnimTimer = 0f
        game.audio.play("gacha")
    }

    private fun generatePulls(count: Int): List<Skin> {
        val save = SaveManager.load()
        var pity = save.pityCount
        val pulled = mutableListOf<Skin>()
        val ownedSkins = save.ownedSkins.toMutableList()
        val newSkins = save.newSkins.toMutableList()

        for (i in 0 until count) {
            pity++
            val skin = when {
                pity >= 50 -> { pity = 0; SKINS.filter { it.tier == "EPIC" || it.tier == "LEGENDARY" }.random() }
                count == 10 && i == 9 -> SKINS.filter { it.tier != "DEFAULT" }.random()
                else -> {
                    val r2 = Random.nextFloat()
                    when {
                        r2 < 0.02f -> SKINS.filter { it.tier == "LEGENDARY" }.random()
                        r2 < 0.10f -> SKINS.filter { it.tier == "EPIC" }.random()
                        r2 < 0.35f -> SKINS.filter { it.tier == "RARE" }.random()
                        r2 < 0.70f -> SKINS.filter { it.tier == "COMMON" }.random()
                        else -> SKINS.filter { it.tier == "DEFAULT" }.random()
                    }
                }
            }
            pulled.add(skin)
            if (skin.id !in ownedSkins) {
                ownedSkins.add(skin.id)
                newSkins.add(skin.id)
            }
        }
        // Write all changes at once after the loop
        save.ownedSkins = ownedSkins
        save.newSkins = newSkins
        save.pityCount = pity
        SaveManager.write(save)
        if (pulled.any { it.tier == "LEGENDARY" }) game.appReview.requestReview("legendary_pull")
        return pulled
    }

    private fun drawPulling(dt: Float, W: Float, H: Float) {
        pullAnimTimer += dt
        val prog = (pullAnimTimer / pullAnimMax).coerceIn(0f, 1f)
        r.drawText("✨ PULLING...", W / 2f, H / 2f, TextOptions(size = 22f, color = "#ffcc00", style = "bold"))
        r.drawRect(W * 0.2f, H * 0.65f, W * 0.6f * prog, 8f, "#ffcc44")
        if (pullAnimTimer >= pullAnimMax) state = "result"
    }

    private fun drawResult(W: Float, H: Float, dt: Float) {
        resultScroll = (resultScroll - input.dragDeltaY).coerceAtLeast(0f)
        val cols = 2; val cw = (W - 60f) / cols; val ch = 80f; val startY = 80f

        results.forEachIndexed { i, skin ->
            val row = i / cols; val col = i % cols
            val bx = 20f + col * (cw + 10f)
            val by = startY + row * (ch + 10f) - resultScroll
            if (by < -ch || by > H) return@forEachIndexed

            val tc = when (skin.tier) {
                "LEGENDARY" -> "#ffaa00"; "EPIC" -> "#cc44ff"
                "RARE" -> "#4488ff"; "COMMON" -> "#88cc88"; else -> "#aaaaaa"
            }
            r.drawRoundRect(bx, by, cw, ch, 6f, "#0a0a15", tc, 0.9f)
            r.drawText(skin.name, bx + cw / 2f, by + 22f, TextOptions(size = 9f, color = tc, style = "bold"))
            r.drawText(skin.tier, bx + cw / 2f, by + 35f, TextOptions(size = 7f, color = tc + "88"))
            r.drawText(skin.passive.name, bx + cw / 2f, by + 52f, TextOptions(size = 6.5f, color = "#888899"))
        }

        val btnW = 160f; val btnH = 36f
        r.drawRoundRect(W / 2f - btnW / 2f, H - btnH - 20f, btnW, btnH, 8f, "#0a1a0a", "#00ff88")
        r.drawText("PULL AGAIN", W / 2f, H - btnH / 2f - 20f + 10f, TextOptions(size = 10f, color = "#00ff88", style = "bold"))
        if (input.consumeTapInRegion(W / 2f - btnW / 2f, H - btnH - 20f, btnW, btnH) != null) { state = "idle"; resultScroll = 0f }
    }

    private fun showNotif(msg: String) { notification = msg; notifTimer = 2000f }
}

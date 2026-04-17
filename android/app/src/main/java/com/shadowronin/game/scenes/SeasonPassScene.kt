package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager

/**
 * Season pass — tier display, free/premium reward tracks, upgrade button.
 */
class SeasonPassScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private data class PassTier(
        val level: Int, val xpRequired: Int,
        val freeReward: String, val freeAmount: Int, val freeType: String,
        val premiumReward: String, val premiumAmount: Int, val premiumType: String
    )

    private val passTiers: List<PassTier> = buildTiers()
    private fun buildTiers(): List<PassTier> {
        return (1..30).map { lvl ->
            PassTier(
                level = lvl,
                xpRequired = lvl * 100,
                freeReward = if (lvl % 5 == 0) "Gems" else "Gold",
                freeAmount = if (lvl % 5 == 0) 20 else 50 + lvl * 10,
                freeType   = if (lvl % 5 == 0) "gems" else "gold",
                premiumReward = when {
                    lvl % 10 == 0 -> "EPIC SKIN"
                    lvl % 5 == 0  -> "Gems"
                    else          -> "Gold"
                },
                premiumAmount = when {
                    lvl % 10 == 0 -> 1
                    lvl % 5 == 0  -> 50
                    else          -> 100 + lvl * 15
                },
                premiumType = when {
                    lvl % 10 == 0 -> "skin"
                    lvl % 5 == 0  -> "gems"
                    else          -> "gold"
                }
            )
        }
    }

    private var scrollX = 0f
    private var toastMsg = ""
    private var toastTimer = 0f

    override fun update(dt: Float) {
        if (toastTimer > 0f) toastTimer -= dt
        val save = SaveManager.load()
        drawScene(save)
    }

    private fun drawScene(save: com.shadowronin.game.core.SaveData) {
        val W = r.W; val H = r.H
        val passData = save.seasonPass
        val isPremium = passData.tier == "premium" || "season_pass_premium" in save.purchases

        r.drawGradientRect(0f, 0f, W, H, "#050010", "#0f0025")

        // Header
        r.drawText("SEASON PASS", W / 2f, 26f,
            TextOptions(size = 20f, color = if (isPremium) "#ffd700" else "#88aaff",
                style = "bold", shadow = if (isPremium) "#aa8800" else "#334488", shadowBlur = 12f))
        r.drawText("Season ${passData.season}  •  ${if (isPremium) "PREMIUM" else "FREE"}  •  Level ${passData.level}/30",
            W / 2f, 44f, TextOptions(size = 8f, color = if (isPremium) "#ffcc44" else "#8888cc"))

        // XP progress bar
        val xpBarW = W * 0.7f; val xpBarH = 10f
        val xpBarX = W / 2f - xpBarW / 2f; val xpBarY = 52f
        val nextTier = passTiers.getOrNull(passData.level)
        val xpNeeded = nextTier?.xpRequired ?: 100
        val xpPct = (passData.xp.toFloat() / xpNeeded).coerceIn(0f, 1f)
        r.drawRoundRect(xpBarX, xpBarY, xpBarW, xpBarH, 5f, "#0a0a22", "#4466cc")
        if (xpPct > 0f) r.drawRoundRect(xpBarX, xpBarY, xpBarW * xpPct, xpBarH, 5f,
            if (isPremium) "#ffd700" else "#4488ff", if (isPremium) "#ffd700" else "#4488ff")
        r.drawText("${passData.xp}/${xpNeeded} XP", W / 2f, xpBarY + 18f,
            TextOptions(size = 7f, color = "#888899"))

        // Horizontal scroll
        val dx = input.dragDeltaX
        if (kotlin.math.abs(dx) > 2f) {
            scrollX -= dx
            scrollX = scrollX.coerceIn(0f, (passTiers.size * 78f - W + 40f).coerceAtLeast(0f))
        }

        // Tier cards — horizontal scroll
        val cardW = 70f; val cardH = 140f
        val cardY = 82f

        r.drawText("FREE", 8f, cardY + cardH * 0.28f, TextOptions(size = 7f, color = "#aaaacc", align = "left"))
        r.drawText("PREM", 8f, cardY + cardH * 0.72f, TextOptions(size = 7f, color = "#ffcc44", align = "left"))
        r.drawLine(0f, cardY + cardH / 2f, W, cardY + cardH / 2f, "#333355", 1f, 0.3f)

        passTiers.forEachIndexed { i, tier ->
            val cx = 32f + i * (cardW + 6f) - scrollX
            if (cx + cardW < 0f || cx > W) return@forEachIndexed

            val isCurrentLevel = i == passData.level
            val isPastLevel = i < passData.level
            val alreadyClaimed = i in passData.claimedLevels

            // Free row card
            val freeBg = when {
                alreadyClaimed -> "#0a1a0a"
                isPastLevel    -> "#0a100a"
                isCurrentLevel -> "#0a1510"
                else           -> "#0a0a0a"
            }
            r.drawRoundRect(cx, cardY + 4f, cardW, cardH / 2f - 8f, 5f, freeBg,
                if (isCurrentLevel) "#44cc88" else if (isPastLevel) "#226633" else "#222244", 0.8f)
            r.drawText("L${tier.level}", cx + cardW / 2f, cardY + 14f,
                TextOptions(size = 6f, color = if (isCurrentLevel) "#44cc88" else "#555566"))
            r.drawText(tier.freeReward, cx + cardW / 2f, cardY + 28f,
                TextOptions(size = 6f, color = if (isPastLevel) "#44aa44" else "#888899"))
            r.drawText("${tier.freeAmount}", cx + cardW / 2f, cardY + 40f,
                TextOptions(size = 7f, color = if (isPastLevel) "#aaffaa" else "#666688", style = "bold"))

            if (isPastLevel && !alreadyClaimed) {
                val claimBtnH2 = 14f
                val claimBtnY = cardY + cardH / 2f - claimBtnH2 - 10f
                r.drawRoundRect(cx + 4f, claimBtnY, cardW - 8f, claimBtnH2, 4f, "#001a00", "#44cc88")
                r.drawText("CLAIM", cx + cardW / 2f, claimBtnY + 9f,
                    TextOptions(size = 5.5f, color = "#88ffaa", style = "bold"))
                if (input.consumeTapInRegion(cx + 4f, claimBtnY, cardW - 8f, claimBtnH2) != null) {
                    claimTierReward(tier, false, passData, save)
                }
            } else if (alreadyClaimed) {
                r.drawText("✓", cx + cardW - 10f, cardY + 10f,
                    TextOptions(size = 8f, color = "#44cc44", style = "bold"))
            }

            // Premium row card
            val premBg = when {
                !isPremium     -> "#0a0808"
                alreadyClaimed -> "#1a1400"
                isPastLevel    -> "#14100a"
                isCurrentLevel -> "#1a1600"
                else           -> "#0a0808"
            }
            val premCardY = cardY + cardH / 2f + 4f
            r.drawRoundRect(cx, premCardY, cardW, cardH / 2f - 8f, 5f, premBg,
                if (!isPremium) "#2a2200" else if (isCurrentLevel) "#ffd700" else if (isPastLevel) "#886600" else "#443300", 0.8f)
            r.drawText(tier.premiumReward, cx + cardW / 2f, premCardY + 14f,
                TextOptions(size = 6f, color = if (!isPremium) "#443300" else if (isPastLevel) "#ffcc44" else "#886644"))
            r.drawText("${tier.premiumAmount}", cx + cardW / 2f, premCardY + 28f,
                TextOptions(size = 7f, color = if (!isPremium) "#332200" else if (isPastLevel) "#ffdd88" else "#665500", style = "bold"))

            if (!isPremium) {
                r.drawText("LOCK", cx + cardW / 2f, premCardY + 42f,
                    TextOptions(size = 6f, color = "#443300"))
            } else if (isPastLevel && !alreadyClaimed) {
                val pClaimH = 14f
                val pClaimY = premCardY + cardH / 2f - pClaimH - 10f
                r.drawRoundRect(cx + 4f, pClaimY, cardW - 8f, pClaimH, 4f, "#1a1000", "#ffd700")
                r.drawText("CLAIM", cx + cardW / 2f, pClaimY + 9f,
                    TextOptions(size = 5.5f, color = "#ffd700", style = "bold"))
                if (input.consumeTapInRegion(cx + 4f, pClaimY, cardW - 8f, pClaimH) != null) {
                    claimTierReward(tier, true, passData, save)
                }
            }
        }

        // Upgrade button
        if (!isPremium) {
            val upW = 240f; val upH = 48f
            val upX = W / 2f - upW / 2f; val upY = H * 0.76f
            val hover = input.isMouseInRegion(upX, upY, upW, upH)
            r.drawRoundRect(upX, upY, upW, upH, 10f, if (hover) "#221100" else "#110800", "#ffd700")
            r.drawText("UPGRADE TO PREMIUM", W / 2f, upY + 18f,
                TextOptions(size = 13f, color = "#ffd700", style = "bold"))
            r.drawText("\$2.99  •  Unlock all premium rewards", W / 2f, upY + 34f,
                TextOptions(size = 7f, color = "#ccaa44"))
            if (input.consumeTapInRegion(upX, upY, upW, upH) != null) {
                game.iap.purchase("season_pass_premium"); game.audio.play("menuSelect")
            }
        } else {
            r.drawText("PREMIUM ACTIVE", W / 2f, H * 0.78f,
                TextOptions(size = 11f, color = "#ffd700", style = "bold"))
        }

        // Toast
        if (toastTimer > 0f) {
            r.drawRoundRect(W / 2f - 120f, H - 52f, 240f, 34f, 6f, "#050008", "#ffd700")
            r.drawText(toastMsg, W / 2f, H - 36f, TextOptions(size = 9f, color = "#ffdd88"))
        }

        // Back
        val backW = 100f; val backH = 32f
        val backX = W / 2f - backW / 2f; val backY = H - backH - 8f
        r.drawRoundRect(backX, backY, backW, backH, 6f,
            if (input.isMouseInRegion(backX, backY, backW, backH)) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("BACK", W / 2f, backY + 12f, TextOptions(size = 9f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }
    }

    private fun claimTierReward(
        tier: PassTier, isPremium: Boolean,
        passData: com.shadowronin.game.core.SeasonPassData,
        save: com.shadowronin.game.core.SaveData
    ) {
        val type   = if (isPremium) tier.premiumType else tier.freeType
        val amount = if (isPremium) tier.premiumAmount else tier.freeAmount
        save.gold += if (type == "gold") amount else 0
        save.gems += if (type == "gems") amount else 0
        val claimIdx = tier.level - 1
        if (claimIdx !in passData.claimedLevels) passData.claimedLevels.add(claimIdx)
        SaveManager.write(save)
        game.audio.play(if (type == "gems") "chime" else "coin")
        toastMsg = "Claimed: +$amount ${if (type == "gems") "Gems" else "Gold"}!"
        toastTimer = 2000f
    }

    override fun cleanup() {}
}

package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.SKINS
import com.shadowronin.game.data.getSkinById

/**
 * Skin shop — grid of all skins with buy/select buttons.
 * Shows tier color, price, and pink dot badge for new skins (save.newSkins).
 */
class SkinShopScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private var scrollY = 0f
    private var selectedSkinId: String? = null
    private var toastMsg = ""
    private var toastTimer = 0f

    override fun update(dt: Float) {
        if (toastTimer > 0f) toastTimer -= dt
        val save = SaveManager.load()
        drawShop(save)
    }

    private fun drawShop(save: com.shadowronin.game.core.SaveData) {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#050010", "#0e001a")

        // Header
        r.drawText("SKIN SHOP", W / 2f, 26f,
            TextOptions(size = 20f, color = "#cc88ff", style = "bold", shadow = "#660099", shadowBlur = 12f))
        r.drawText("Gold: ${save.gold}g  |  Gems: ${save.gems}", W / 2f, 44f,
            TextOptions(size = 9f, color = "#aaaacc"))

        // Scroll
        val dy = input.dragDeltaY
        if (kotlin.math.abs(dy) > 2f) {
            scrollY -= dy
            val maxScroll = ((SKINS.size / 3f) * 110f).coerceAtLeast(0f)
            scrollY = scrollY.coerceIn(0f, maxScroll)
        }

        val cols = 3
        val cellW = (W - 20f - (cols - 1) * 8f) / cols
        val cellH = 100f
        val startX = 10f; val startY = 58f

        SKINS.forEachIndexed { i, skin ->
            val col = i % cols; val row = i / cols
            val cx = startX + col * (cellW + 8f)
            val cy = startY + row * (cellH + 8f) - scrollY

            if (cy + cellH < 0f || cy > H) return@forEachIndexed

            val owned    = skin.id in save.ownedSkins
            val selected = skin.id == save.selectedSkin
            val isNew    = skin.id in save.newSkins
            val tc = tierColor(skin.tier)

            val bg = when {
                selected -> "#1a0033"
                owned    -> "#0a1a0a"
                else     -> "#0a0a0a"
            }
            val border = when {
                selected -> "#cc44ff"
                owned    -> "#44aa44"
                else     -> tc
            }

            r.drawRoundRect(cx, cy, cellW, cellH, 7f, bg, border, 0.75f)

            // Tier color stripe at top
            r.drawRect(cx, cy, cellW, 4f, tc)

            r.drawText(skin.name, cx + cellW / 2f, cy + 18f,
                TextOptions(size = 7f, color = if (owned) "#ffffff" else "#aaaaaa", style = "bold"))
            r.drawText(skin.tier, cx + cellW / 2f, cy + 32f,
                TextOptions(size = 6f, color = tc, alpha = 0.8f))
            r.drawText(skin.weaponType.uppercase(), cx + cellW / 2f, cy + 46f,
                TextOptions(size = 6f, color = "#666688"))

            // Stats preview
            r.drawText("ATK ${skin.stats.attack.toInt()}", cx + cellW * 0.28f, cy + 62f,
                TextOptions(size = 6f, color = "#ff8888", align = "center"))
            r.drawText("DEF ${skin.stats.defense.toInt()}", cx + cellW / 2f, cy + 62f,
                TextOptions(size = 6f, color = "#88ccff"))
            r.drawText("HP ${skin.stats.maxHp.toInt()}", cx + cellW * 0.72f, cy + 62f,
                TextOptions(size = 6f, color = "#88ff88", align = "center"))

            // Price / owned / selected badge
            val badgeY = cy + 76f
            when {
                selected -> {
                    r.drawRoundRect(cx + 6f, badgeY, cellW - 12f, 18f, 4f, "#330055", "#cc44ff")
                    r.drawText("EQUIPPED", cx + cellW / 2f, badgeY + 8f,
                        TextOptions(size = 6f, color = "#cc88ff", style = "bold"))
                }
                owned -> {
                    r.drawRoundRect(cx + 6f, badgeY, cellW - 12f, 18f, 4f, "#002200", "#44cc44")
                    r.drawText("SELECT", cx + cellW / 2f, badgeY + 8f,
                        TextOptions(size = 6f, color = "#88ff88", style = "bold"))
                    if (input.consumeTapInRegion(cx + 6f, badgeY, cellW - 12f, 18f) != null) {
                        save.selectedSkin = skin.id
                        save.newSkins.remove(skin.id)
                        SaveManager.write(save)
                        game.audio.play("menuSelect")
                    }
                }
                skin.iapOnly == true -> {
                    r.drawRoundRect(cx + 6f, badgeY, cellW - 12f, 18f, 4f, "#1a1a00", "#ccaa00")
                    r.drawText("${skin.iapPrice ?: "IAP"}", cx + cellW / 2f, badgeY + 8f,
                        TextOptions(size = 6f, color = "#ffcc44", style = "bold"))
                    if (input.consumeTapInRegion(cx + 6f, badgeY, cellW - 12f, 18f) != null) {
                        skin.iapProductId?.let { game.iap.purchase(it) }
                    }
                }
                else -> {
                    val price = skin.cost
                    val canAfford = save.gold >= price
                    r.drawRoundRect(cx + 6f, badgeY, cellW - 12f, 18f, 4f,
                        if (canAfford) "#1a1000" else "#111111",
                        if (canAfford) "#ccaa00" else "#555555")
                    r.drawText("${price}g", cx + cellW / 2f, badgeY + 8f,
                        TextOptions(size = 6f, color = if (canAfford) "#ffd700" else "#555555", style = "bold"))
                    if (canAfford && input.consumeTapInRegion(cx + 6f, badgeY, cellW - 12f, 18f) != null) {
                        save.gold -= price
                        if (skin.id !in save.ownedSkins) save.ownedSkins.add(skin.id)
                        if (skin.id !in save.newSkins)   save.newSkins.add(skin.id)
                        SaveManager.write(save)
                        game.audio.play("coin")
                        toastMsg = "Unlocked ${skin.name}!"
                        toastTimer = 2500f
                    }
                }
            }

            // Pink dot badge for new skins
            if (isNew && !selected) {
                r.drawCircle(cx + cellW - 8f, cy + 8f, 6f, "#ff44aa")
                r.drawText("!", cx + cellW - 8f, cy + 12f,
                    TextOptions(size = 7f, color = "#ffffff", style = "bold"))
            }
        }

        // Toast
        if (toastTimer > 0f) {
            r.drawRoundRect(W / 2f - 120f, H - 50f, 240f, 32f, 6f, "#0a001a", "#cc44ff")
            r.drawText(toastMsg, W / 2f, H - 36f, TextOptions(size = 9f, color = "#ee88ff"))
        }

        // Back button
        val backW = 100f; val backH = 32f
        val backX = 14f; val backY = H - backH - 8f
        r.drawRoundRect(backX, backY, backW, backH, 6f,
            if (input.isMouseInRegion(backX, backY, backW, backH)) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("◄ BACK", backX + backW / 2f, backY + 12f, TextOptions(size = 9f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }
    }

    private fun tierColor(tier: String) = when (tier) {
        "LEGENDARY" -> "#ffaa00"
        "EPIC"      -> "#cc44ff"
        "RARE"      -> "#4488ff"
        "COMMON"    -> "#88cc88"
        else        -> "#aaaaaa"
    }

    override fun cleanup() {}
}

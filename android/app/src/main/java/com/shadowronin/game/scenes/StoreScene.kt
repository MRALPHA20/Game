package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager

/**
 * IAP purchase UI — gem packs, no-ads, premium pack.
 * Calls game.iap.purchase(productId) on button tap.
 */
class StoreScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private var toastMsg = ""
    private var toastTimer = 0f

    private data class StoreProduct(
        val productId: String, val label: String, val desc: String,
        val priceStr: String, val gems: Int = 0,
        val highlight: Boolean = false, val color: String = "#4488ff",
        val badge: String = ""
    )

    private val products = listOf(
        StoreProduct("gems_100",  "100 Gems",         "Starter pack",          "$0.99",  gems = 100,  color = "#4488ff"),
        StoreProduct("gems_500",  "500 Gems",         "Great value",           "$3.99",  gems = 500,  color = "#44aaff", highlight = true, badge = "POPULAR"),
        StoreProduct("gems_1200", "1200 Gems",        "Best deal — +100 bonus","$8.99",  gems = 1200, color = "#88ccff", badge = "BEST VALUE"),
        StoreProduct("no_ads",    "Remove Ads",       "One-time purchase",     "$1.99",  color = "#ffcc44"),
        StoreProduct("premium_pack", "Premium Pack",  "Gems + No Ads + skin",  "$4.99",  gems = 200,  color = "#cc44ff", highlight = true, badge = "NEW"),
        StoreProduct("season_pass_premium", "Season Pass",  "Unlock all season rewards", "$2.99", color = "#ff8844")
    )

    override fun update(dt: Float) {
        if (toastTimer > 0f) toastTimer -= dt
        val save = SaveManager.load()
        drawStore(save)
    }

    private fun drawStore(save: com.shadowronin.game.core.SaveData) {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#040010", "#0e0020")

        // Sparkle particles
        for (i in 0..9) {
            val px = ((i * 179 + 37) % W.toInt()).toFloat()
            val py = ((i * 113 + 61) % H.toInt()).toFloat()
            r.drawCircle(px, py, 2f, "#ffcc44", 0.1f + (i % 4) * 0.04f)
        }

        r.drawText("STORE", W / 2f, 30f,
            TextOptions(size = 24f, color = "#ffd700", style = "bold", shadow = "#aa8800", shadowBlur = 14f))
        r.drawText("Gems: ${save.gems}", W / 2f, 50f,
            TextOptions(size = 10f, color = "#88ccff", style = "bold"))

        if (save.purchases.isEmpty()) {
            r.drawText("🎁 First purchase = DOUBLE gems!", W / 2f, 66f,
                TextOptions(size = 8f, color = "#44ffcc"))
        }

        val cardW = (W - 30f - 8f) / 2f; val cardH = 110f
        val startX = 15f; val startY = 80f

        products.forEachIndexed { i, prod ->
            val col = i % 2; val row = i / 2
            val cx = startX + col * (cardW + 8f)
            val cy = startY + row * (cardH + 10f)

            val owned = prod.productId in save.purchases && prod.gems == 0
            val tc = prod.color

            r.drawRoundRect(cx, cy, cardW, cardH, 8f,
                if (prod.highlight) "#0a0820" else "#080810",
                if (owned) "#555555" else tc,
                if (prod.highlight) 1f else 0.8f)

            // Highlight glow
            if (prod.highlight && !owned) {
                r.drawRect(cx, cy, cardW, 3f, tc)
            }

            // Badge
            if (prod.badge.isNotEmpty() && !owned) {
                r.drawRoundRect(cx + cardW - 60f, cy - 10f, 58f, 18f, 4f, tc, tc)
                r.drawText(prod.badge, cx + cardW - 31f, cy - 3f,
                    TextOptions(size = 6f, color = "#000000", style = "bold"))
            }

            r.drawText(prod.label, cx + cardW / 2f, cy + 22f,
                TextOptions(size = 10f, color = if (owned) "#555555" else "#ffffff", style = "bold"))
            r.drawText(prod.desc, cx + cardW / 2f, cy + 38f,
                TextOptions(size = 7f, color = if (owned) "#444444" else "#aaaacc"))

            if (prod.gems > 0 && !owned) {
                r.drawText("💎 ${prod.gems} Gems", cx + cardW / 2f, cy + 56f,
                    TextOptions(size = 8f, color = "#88aaff"))
            }

            // Price / owned button
            val btnW2 = cardW - 24f; val btnH2 = 28f
            val btnX = cx + 12f; val btnY = cy + cardH - btnH2 - 8f

            when {
                owned -> {
                    r.drawRoundRect(btnX, btnY, btnW2, btnH2, 5f, "#1a1a1a", "#555555")
                    r.drawText("OWNED", btnX + btnW2 / 2f, btnY + 11f,
                        TextOptions(size = 8f, color = "#555555", style = "bold"))
                }
                else -> {
                    r.drawRoundRect(btnX, btnY, btnW2, btnH2, 5f,
                        if (input.isMouseInRegion(btnX, btnY, btnW2, btnH2)) "#110033" else "#080020", tc)
                    r.drawText(prod.priceStr, btnX + btnW2 / 2f, btnY + 11f,
                        TextOptions(size = 9f, color = tc, style = "bold"))
                    if (input.consumeTapInRegion(btnX, btnY, btnW2, btnH2) != null) {
                        game.iap.purchase(prod.productId)
                        game.audio.play("menuSelect")
                        toastMsg = "Opening purchase…"
                        toastTimer = 2000f
                    }
                }
            }
        }

        // Restore purchases
        val restoreY = startY + (products.size / 2 + 1) * (cardH + 10f)
        val restoreW = 200f; val restoreH = 32f
        val restoreX = W / 2f - restoreW / 2f
        r.drawRoundRect(restoreX, restoreY, restoreW, restoreH, 6f,
            if (input.isMouseInRegion(restoreX, restoreY, restoreW, restoreH)) "#111111" else "#0a0a0a", "#555566")
        r.drawText("RESTORE PURCHASES", W / 2f, restoreY + 12f,
            TextOptions(size = 8f, color = "#666688"))
        if (input.consumeTapInRegion(restoreX, restoreY, restoreW, restoreH) != null) {
            game.audio.play("menuSelect")
            toastMsg = "Restoring purchases…"
            toastTimer = 2500f
        }

        // Toast
        if (toastTimer > 0f) {
            r.drawRoundRect(W / 2f - 130f, H - 52f, 260f, 34f, 6f, "#040008", "#cc44ff")
            r.drawText(toastMsg, W / 2f, H - 36f, TextOptions(size = 9f, color = "#dd88ff"))
        }

        // Back
        val backW = 100f; val backH = 32f
        val backX = W / 2f - backW / 2f; val backY = H - backH - 8f
        r.drawRoundRect(backX, backY, backW, backH, 6f,
            if (input.isMouseInRegion(backX, backY, backW, backH)) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("◄ BACK", W / 2f, backY + 12f, TextOptions(size = 9f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }
    }

    override fun cleanup() {}
}

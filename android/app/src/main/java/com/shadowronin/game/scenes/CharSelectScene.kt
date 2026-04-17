package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.SKINS
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.Skeleton
import com.shadowronin.game.fighter.IDLE

/**
 * Character select — shows owned skins in a grid.
 * Tap to select; writes to save.selectedSkin.
 * fromScene controls where the back button returns to.
 */
class CharSelectScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    var fromScene: String = "menu"

    private var selectedId = ""
    private var previewSkel = Skeleton().also { it.play(IDLE) }
    private var time = 0f
    private var scrollY = 0f

    init {
        val save = SaveManager.load()
        selectedId = save.selectedSkin
    }

    override fun update(dt: Float) {
        time += dt
        val save = SaveManager.load()

        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#050008", "#0d0018")

        // Header
        r.drawText("SELECT FIGHTER", W / 2f, 28f,
            TextOptions(size = 20f, color = "#ffffff", style = "bold", shadow = "#8800cc", shadowBlur = 12f))

        val ownedIds = save.ownedSkins
        val ownedSkins = SKINS.filter { it.id in ownedIds }

        // Grid layout
        val cols = 4
        val cellW = (W - 40f - (cols - 1) * 8f) / cols
        val cellH = 80f
        val gridStartX = 20f
        val gridStartY = 50f

        val scrollDy = input.dragDeltaY
        if (kotlin.math.abs(scrollDy) > 2f) {
            scrollY -= scrollDy
            val maxScroll = ((ownedSkins.size / cols) * (cellH + 8f)).coerceAtLeast(0f)
            scrollY = scrollY.coerceIn(0f, maxScroll)
        }

        ownedSkins.forEachIndexed { i, skin ->
            val col = i % cols
            val row = i / cols
            val cx = gridStartX + col * (cellW + 8f)
            val cy = gridStartY + row * (cellH + 8f) - scrollY

            if (cy + cellH < 0f || cy > H) return@forEachIndexed

            val isSelected = skin.id == selectedId
            val tierColor = tierColor(skin.tier)
            val bg = if (isSelected) "#1a0033" else "#0a0a0a"
            val border = if (isSelected) "#cc44ff" else tierColor

            r.drawRoundRect(cx, cy, cellW, cellH, 7f, bg, border, if (isSelected) 1f else 0.7f)

            // Tier dot
            r.drawCircle(cx + 10f, cy + 10f, 5f, tierColor)

            // Skin name
            r.drawText(skin.name, cx + cellW / 2f, cy + 22f,
                TextOptions(size = 7f, color = if (isSelected) "#ffffff" else "#aaaaaa", style = if (isSelected) "bold" else "normal"))
            r.drawText(skin.tier, cx + cellW / 2f, cy + 35f,
                TextOptions(size = 6f, color = tierColor, alpha = 0.8f))

            // Weapon type
            r.drawText(skin.weaponType.uppercase(), cx + cellW / 2f, cy + 50f,
                TextOptions(size = 6f, color = "#666688"))

            // Selection checkmark
            if (isSelected) {
                r.drawText("✓", cx + cellW - 14f, cy + 14f,
                    TextOptions(size = 9f, color = "#cc44ff", style = "bold"))
            }

            if (input.consumeTapInRegion(cx, cy, cellW, cellH) != null) {
                selectedId = skin.id
                game.audio.play("menuSelect")
                previewSkel = Skeleton().also { it.play(IDLE) }
            }
        }

        // Preview panel (right side or bottom depending on layout)
        val previewSkin = getSkinById(selectedId)
        val previewX = W * 0.82f
        val previewY = r.groundY

        previewSkel.update(dt, previewX, previewY, 1)
        r.drawSkeleton(previewSkel, previewX, previewY, 1, previewSkin.color, previewSkin.weaponGlow, 1.1f)
        r.drawText(previewSkin.name, previewX, previewY - 160f,
            TextOptions(size = 10f, color = tierColor(previewSkin.tier), style = "bold"))
        r.drawText(previewSkin.tier, previewX, previewY - 146f,
            TextOptions(size = 7f, color = tierColor(previewSkin.tier), alpha = 0.7f))
        r.drawText("ATK: ${previewSkin.stats.attack.toInt()}  DEF: ${previewSkin.stats.defense.toInt()}", previewX, previewY - 128f,
            TextOptions(size = 7f, color = "#aaaacc"))
        r.drawText("HP: ${previewSkin.stats.maxHp.toInt()}  SPD: ${previewSkin.stats.speed.toInt()}", previewX, previewY - 114f,
            TextOptions(size = 7f, color = "#aaaacc"))

        // Select button
        val selW = 130f; val selH = 38f
        val selX = previewX - selW / 2f; val selY = previewY + 15f
        val selHov = input.isMouseInRegion(selX, selY, selW, selH)
        r.drawRoundRect(selX, selY, selW, selH, 8f, if (selHov) "#220044" else "#110033",
            tierColor(previewSkin.tier))
        r.drawText("SELECT", previewX, selY + 14f,
            TextOptions(size = 10f, color = tierColor(previewSkin.tier), style = "bold"))
        if (input.consumeTapInRegion(selX, selY, selW, selH) != null) {
            val s = SaveManager.load()
            SaveManager.write(s.copy(selectedSkin = selectedId))
            game.audio.play("menuSelect")
            game.changeScene(fromScene)
        }

        // Back button
        val backW = 100f; val backH = 34f
        val backX = 20f; val backY = H - backH - 10f
        r.drawRoundRect(backX, backY, backW, backH, 6f,
            if (input.isMouseInRegion(backX, backY, backW, backH)) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("◄ BACK", backX + backW / 2f, backY + 13f, TextOptions(size = 9f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene(fromScene)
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

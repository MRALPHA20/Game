package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.SKINS
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.*
import kotlin.random.Random

/**
 * 2-player local versus OR CPU fight.
 * P1 uses left-side buttons; P2 uses right-side buttons.
 * Toggle CPU opponent with the on-screen CPU button.
 */
class VersusScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    var p2IsCpu: Boolean = true
    var cpuDifficulty: Int = 2  // 0-4

    private lateinit var p1: Fighter
    private lateinit var p2: Fighter
    private var cpuAi: AI? = null

    private val groundY get() = r.groundY
    private val arenaLeft = 0f
    private val arenaRight get() = r.W

    private var hitPauseTimer = 0f
    private val damageNumbers = mutableListOf<Map<String, Any>>()

    private var roundOver = false
    private var winner = ""
    private var roundOverTimer = 0f
    private var p1Wins = 0
    private var p2Wins = 0
    private var roundNum = 1

    // Pre-fight setup state
    private var inSetup = true

    init {
        registerButtons()
        buildFighters()
    }

    // ── Button layout ──────────────────────────────────────────────
    // P1: left half of screen
    // P2: right half of screen (mirrored layout)

    private fun registerButtons() {
        val W = r.W; val H = r.H
        val pad = 12f; val btnW = 60f; val btnH = 44f; val baseY = H - btnH - pad
        val midX = W / 2f

        // P1 controls (left half)
        input.registerButton("p1_left",    pad,                    baseY, btnW, btnH)
        input.registerButton("p1_right",   pad + btnW + 8f,        baseY, btnW, btnH)
        input.registerButton("p1_jump",    pad * 2 + btnW * 2 + 16f, baseY - btnH - 8f, btnW, btnH)
        input.registerButton("p1_light",   pad * 3 + btnW * 2 + 24f, baseY, btnW, btnH)
        input.registerButton("p1_heavy",   pad * 4 + btnW * 3 + 32f, baseY, btnW, btnH)
        input.registerButton("p1_special", midX - btnW - 8f,       baseY - btnH - 8f, btnW, btnH)
        input.registerButton("p1_block",   midX - btnW - 8f,       baseY, btnW, btnH)

        if (!p2IsCpu) {
            // P2 controls (right half, mirrored)
            input.registerButton("p2_right",   W - pad - btnW,                      baseY, btnW, btnH)
            input.registerButton("p2_left",    W - pad * 2 - btnW * 2 - 8f,         baseY, btnW, btnH)
            input.registerButton("p2_jump",    W - pad * 3 - btnW * 3 - 16f,        baseY - btnH - 8f, btnW, btnH)
            input.registerButton("p2_light",   W - pad * 4 - btnW * 3 - 24f,        baseY, btnW, btnH)
            input.registerButton("p2_heavy",   W - pad * 5 - btnW * 4 - 32f,        baseY, btnW, btnH)
            input.registerButton("p2_special", midX + 8f,                           baseY - btnH - 8f, btnW, btnH)
            input.registerButton("p2_block",   midX + 8f,                           baseY, btnW, btnH)
        }
    }

    private fun buildFighters() {
        val save = SaveManager.load()
        val p1Skin = getSkinById(save.selectedSkin)
        val p2Skin = if (p2IsCpu) (SKINS.randomOrNull() ?: SKINS[1]) else getSkinById(save.selectedSkin)

        if (::p1.isInitialized) p1.destroy()
        if (::p2.isInitialized) p2.destroy()
        damageNumbers.clear()
        roundOver = false
        hitPauseTimer = 0f

        p1 = Fighter(FighterConfig(
            x = r.W * 0.25f, facing = 1,
            maxHp = p1Skin.stats.maxHp, attack = p1Skin.stats.attack,
            defense = p1Skin.stats.defense, speed = p1Skin.stats.speed,
            critChance = p1Skin.stats.critChance, energyRegen = p1Skin.stats.energyRegen,
            weaponType = p1Skin.weaponType, skinId = p1Skin.id
        ))
        p1.soundCallback = { game.audio.play(it) }

        p2 = Fighter(FighterConfig(
            x = r.W * 0.75f, facing = -1,
            maxHp = p2Skin.stats.maxHp, attack = p2Skin.stats.attack,
            defense = p2Skin.stats.defense, speed = p2Skin.stats.speed,
            critChance = p2Skin.stats.critChance, energyRegen = p2Skin.stats.energyRegen,
            weaponType = p2Skin.weaponType, skinId = p2Skin.id
        ))
        p2.soundCallback = { game.audio.play(it) }
        p2.facing = -1

        cpuAi = if (p2IsCpu) AI(p2, cpuDifficulty / 4f) else null
    }

    // ── Main update ────────────────────────────────────────────────

    override fun update(dt: Float) {
        if (inSetup) {
            drawSetup()
            return
        }

        if (hitPauseTimer > 0f) { hitPauseTimer -= dt; drawFrame(); return }

        if (roundOver) {
            roundOverTimer -= dt
            drawFrame()
            if (roundOverTimer <= 0f) startNewRound()
            return
        }

        handleInput()
        cpuAi?.update(dt, p1)
        p2.facing = if (p1.x > p2.x) 1 else -1
        p1.facing = if (p2.x > p1.x) 1 else -1
        p1.update(dt, groundY, arenaLeft, arenaRight)
        p2.update(dt, groundY, arenaLeft, arenaRight)
        checkHits()
        updateDamageNumbers(dt)

        if (!roundOver) {
            when {
                p2.isDead -> { winner = "P1"; p1Wins++; roundOver = true; roundOverTimer = 2200f; game.audio.play("victory") }
                p1.isDead -> { winner = "P2"; p2Wins++; roundOver = true; roundOverTimer = 2200f }
            }
        }

        drawFrame()
    }

    private fun handleInput() {
        // P1 input
        if (input.isButtonPressed("p1_left"))  p1.moveLeft(16f)
        if (input.isButtonPressed("p1_right")) p1.moveRight(16f)
        if (!input.isButtonPressed("p1_left") && !input.isButtonPressed("p1_right")) p1.stopMoving()
        if (input.isButtonJustPressed("p1_jump"))    p1.jump()
        if (input.isButtonJustPressed("p1_light"))   p1.startAttack(SWORD_SLASH)
        if (input.isButtonJustPressed("p1_heavy"))   p1.startAttack(HEAVY_PUNCH)
        if (input.isButtonJustPressed("p1_special")) p1.startAttack(SPECIAL_MOVE)
        if (input.isButtonPressed("p1_block"))  p1.startBlock() else p1.stopBlock()

        // P2 input (only if human)
        if (!p2IsCpu) {
            if (input.isButtonPressed("p2_left"))  p2.moveLeft(16f)
            if (input.isButtonPressed("p2_right")) p2.moveRight(16f)
            if (!input.isButtonPressed("p2_left") && !input.isButtonPressed("p2_right")) p2.stopMoving()
            if (input.isButtonJustPressed("p2_jump"))    p2.jump()
            if (input.isButtonJustPressed("p2_light"))   p2.startAttack(SWORD_SLASH)
            if (input.isButtonJustPressed("p2_heavy"))   p2.startAttack(HEAVY_PUNCH)
            if (input.isButtonJustPressed("p2_special")) p2.startAttack(SPECIAL_MOVE)
            if (input.isButtonPressed("p2_block")) p2.startBlock() else p2.stopBlock()
        }
    }

    private fun checkHits() {
        val h1 = Systems.checkHit(p1, p2)
        if (h1 != null) {
            val dmg = p2.takeDamage(h1.damage * (p1.attack / 10f), h1.knockback, h1.hitstun, p1.x, h1.isCrit)
            if (dmg > 0) {
                hitPauseTimer = if (h1.isCrit) 90f else 35f
                r.shake(if (h1.isCrit) 7f else 3f)
                damageNumbers.add(mapOf("x" to p2.x, "y" to p2.y - 60f, "amount" to dmg.toInt(), "crit" to h1.isCrit, "timer" to 800f))
                game.audio.play(if (h1.isCrit) "heavySlash" else "slash")
            }
        }
        val h2 = Systems.checkHit(p2, p1)
        if (h2 != null) {
            val dmg = p1.takeDamage(h2.damage * (p2.attack / 10f), h2.knockback, h2.hitstun, p2.x, h2.isCrit)
            if (dmg > 0) { r.shake(3f); game.audio.play("hit"); input.vibrate(20) }
        }
    }

    private fun updateDamageNumbers(dt: Float) {
        for (i in damageNumbers.indices.reversed()) {
            val d = damageNumbers[i].toMutableMap()
            val t = (d["timer"] as Float) - dt
            if (t <= 0f) damageNumbers.removeAt(i)
            else { d["timer"] = t; d["y"] = (d["y"] as Float) - dt * 0.04f; damageNumbers[i] = d }
        }
    }

    private fun startNewRound() {
        if (p1Wins >= 2 || p2Wins >= 2) {
            // Match over
            val save = SaveManager.load()
            SaveManager.write(save.copy(
                totalFights = save.totalFights + 1,
                totalWins   = save.totalWins + (if (p1Wins > p2Wins) 1 else 0)
            ))
            game.changeScene("menu")
            return
        }
        roundNum++
        buildFighters()
    }

    // ── Drawing ────────────────────────────────────────────────────

    private fun drawSetup() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#050008", "#110015")
        r.drawText("VERSUS", W / 2f, H * 0.14f, TextOptions(size = 26f, color = "#ffffff", style = "bold", shadow = "#8800cc", shadowBlur = 14f))

        // CPU toggle
        val cpuBtnW = 200f; val cpuBtnH = 44f
        val cpuBtnX = W / 2f - cpuBtnW / 2f; val cpuBtnY = H * 0.30f
        val cpuHover = input.isMouseInRegion(cpuBtnX, cpuBtnY, cpuBtnW, cpuBtnH)
        r.drawRoundRect(cpuBtnX, cpuBtnY, cpuBtnW, cpuBtnH, 8f,
            if (p2IsCpu) "#1a0033" else "#001a00",
            if (p2IsCpu) "#cc44ff" else "#44cc44")
        r.drawText("P2: ${if (p2IsCpu) "CPU" else "HUMAN"}", W / 2f, cpuBtnY + 16f,
            TextOptions(size = 12f, color = if (p2IsCpu) "#dd88ff" else "#88ffaa", style = "bold"))
        if (input.consumeTapInRegion(cpuBtnX, cpuBtnY, cpuBtnW, cpuBtnH) != null) {
            p2IsCpu = !p2IsCpu
            game.audio.play("menuSelect")
        }

        // CPU difficulty (only when CPU)
        if (p2IsCpu) {
            r.drawText("CPU Difficulty", W / 2f, H * 0.46f, TextOptions(size = 9f, color = "#aaaaaa"))
            val diffLabels = listOf("EASY", "NOVICE", "NORMAL", "HARD", "LEGEND")
            val segW = 40f; val segH = 32f; val segGap = 6f
            val totalSegW = diffLabels.size * segW + (diffLabels.size - 1) * segGap
            val segStartX = W / 2f - totalSegW / 2f
            val segY = H * 0.50f
            diffLabels.forEachIndexed { i, lbl ->
                val sx = segStartX + i * (segW + segGap)
                val active = i == cpuDifficulty
                r.drawRoundRect(sx, segY, segW, segH, 5f,
                    if (active) "#330055" else "#1a1a1a",
                    if (active) "#cc44ff" else "#444444")
                r.drawText(lbl, sx + segW / 2f, segY + 12f, TextOptions(size = 6f, color = if (active) "#dd88ff" else "#666666", style = if (active) "bold" else "normal"))
                if (input.consumeTapInRegion(sx, segY, segW, segH) != null) {
                    cpuDifficulty = i
                    game.audio.play("menuSelect")
                }
            }
        }

        // Start fight button
        val startW = 220f; val startH = 48f
        val startX = W / 2f - startW / 2f; val startY = H * 0.70f
        val startHover = input.isMouseInRegion(startX, startY, startW, startH)
        r.drawRoundRect(startX, startY, startW, startH, 10f,
            if (startHover) "#220033" else "#110022", "#aa44ff")
        r.drawText("START FIGHT", W / 2f, startY + 18f, TextOptions(size = 14f, color = "#cc88ff", style = "bold"))
        if (input.consumeTapInRegion(startX, startY, startW, startH) != null) {
            game.audio.play("menuSelect")
            inSetup = false
            buildFighters()
            if (!p2IsCpu) registerButtons()   // re-register with P2 buttons
        }

        // Back button
        val backW = 120f; val backH = 36f
        val backX = W / 2f - backW / 2f; val backY = H * 0.86f
        val backHover = input.isMouseInRegion(backX, backY, backW, backH)
        r.drawRoundRect(backX, backY, backW, backH, 6f, if (backHover) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("BACK", W / 2f, backY + 13f, TextOptions(size = 10f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }
    }

    private fun drawFrame() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#050008", "#110018")
        r.drawRect(0f, groundY - 2f, W, 4f, "#8800cc", 0.6f)
        r.drawLine(W / 2f, 0f, W / 2f, H, "#ffffff", 1f, 0.08f)

        val save = SaveManager.load()
        val p1Skin = getSkinById(p1.skinId)
        val p2Skin = getSkinById(p2.skinId)

        // P1 HUD left
        r.drawText(p1Skin.name, W * 0.17f, 14f, TextOptions(size = 8f, color = "#88aaff"))
        r.drawHealthBar(16f, 18f, W * 0.38f, 13f, p1.hp, p1.maxHp)
        r.drawEnergyBar(16f, 34f, W * 0.38f, 5f,  p1.energy, p1.maxEnergy)

        // P2 HUD right
        r.drawText(p2Skin.name, W * 0.83f, 14f, TextOptions(size = 8f, color = "#ffaa88"))
        r.drawHealthBar(W - 16f - W * 0.38f, 18f, W * 0.38f, 13f, p2.hp, p2.maxHp)

        // Round / win counters
        r.drawText("R$roundNum", W / 2f, 20f, TextOptions(size = 10f, color = "#cccccc", style = "bold"))
        r.drawText("P1: $p1Wins  P2: $p2Wins", W / 2f, 34f, TextOptions(size = 8f, color = "#aaaaaa"))
        if (p2IsCpu) {
            val diffNames = listOf("EASY","NOVICE","NORMAL","HARD","LEGEND")
            r.drawText("CPU: ${diffNames.getOrElse(cpuDifficulty) { "?" }}", W - 20f, 14f,
                TextOptions(size = 7f, color = "#cc88ff", align = "right"))
        }

        r.drawSkeleton(p1.skeleton, p1.x, p1.y, p1.facing, p1Skin.color, p1Skin.weaponGlow)
        r.drawSkeleton(p2.skeleton, p2.x, p2.y, p2.facing, p2Skin.color, p2Skin.weaponGlow)

        damageNumbers.forEach { d ->
            r.drawDamageNumber(d["amount"] as Int, d["x"] as Float, d["y"] as Float, d["crit"] as Boolean)
        }

        drawVirtualButtons()

        if (roundOver) {
            r.drawRect(0f, 0f, W, H, "#000000", 0.52f)
            val msg = "$winner WINS!"
            val col = if (winner == "P1") "#88aaff" else if (p2IsCpu) "#ff4444" else "#ffaa88"
            r.drawText(msg, W / 2f, H / 2f,
                TextOptions(size = 28f, color = col, style = "bold", shadow = col, shadowBlur = 14f))
        }
    }

    private fun drawVirtualButtons() {
        val p1Btns = mapOf("p1_left" to "◄", "p1_right" to "►", "p1_jump" to "↑",
            "p1_light" to "ATK", "p1_heavy" to "HVY", "p1_special" to "SP", "p1_block" to "BLK")
        p1Btns.forEach { (name, label) ->
            val b = input.buttons[name] ?: return@forEach
            val pressed = input.isButtonPressed(name)
            r.drawRoundRect(b.x, b.y, b.w, b.h, 6f,
                if (pressed) "#224466" else "#0e1a33",
                if (pressed) "#6699ff" else "#224466")
            r.drawText(label, b.x + b.w / 2f, b.y + b.h / 2f + 5f,
                TextOptions(size = 7f, color = if (pressed) "#fff" else "#6688aa", style = "bold"))
        }
        if (!p2IsCpu) {
            val p2Btns = mapOf("p2_left" to "◄", "p2_right" to "►", "p2_jump" to "↑",
                "p2_light" to "ATK", "p2_heavy" to "HVY", "p2_special" to "SP", "p2_block" to "BLK")
            p2Btns.forEach { (name, label) ->
                val b = input.buttons[name] ?: return@forEach
                val pressed = input.isButtonPressed(name)
                r.drawRoundRect(b.x, b.y, b.w, b.h, 6f,
                    if (pressed) "#442200" else "#331100",
                    if (pressed) "#ff9944" else "#664422")
                r.drawText(label, b.x + b.w / 2f, b.y + b.h / 2f + 5f,
                    TextOptions(size = 7f, color = if (pressed) "#fff" else "#aa7755", style = "bold"))
            }
        }
    }

    override fun cleanup() {
        if (::p1.isInitialized) p1.destroy()
        if (::p2.isInitialized) p2.destroy()
    }
}

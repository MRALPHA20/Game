package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.*

/**
 * Training mode — player has infinite HP; dummy enemy shows damage numbers.
 */
class TrainingScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private lateinit var player: Fighter
    private lateinit var dummy: Fighter

    private val groundY get() = r.groundY
    private val arenaLeft = 0f
    private val arenaRight get() = r.W

    private val damageNumbers = mutableListOf<Map<String, Any>>()
    private var hitPauseTimer = 0f
    private var totalDamageDealt = 0f
    private var hitCount = 0
    private var highestHit = 0f
    private var combo = 0
    private var comboTimer = 0f
    private var resetTimer = 0f   // countdown to reset dummy HP

    private var sessionTime = 0f

    init {
        registerButtons()
        spawnFighters()
    }

    private fun registerButtons() {
        val W = r.W; val H = r.H
        val pad = 12f; val btnW = 70f; val btnH = 50f; val baseY = H - btnH - pad
        input.registerButton("left",    pad,                     baseY, btnW, btnH)
        input.registerButton("right",   pad + btnW + 8f,         baseY, btnW, btnH)
        input.registerButton("jump",    W - pad * 4 - btnW * 3,  baseY - btnH - 8f, btnW, btnH)
        input.registerButton("light",   W - pad * 3 - btnW * 2,  baseY, btnW, btnH)
        input.registerButton("heavy",   W - pad * 2 - btnW,      baseY, btnW, btnH)
        input.registerButton("special", W - pad,                  baseY - btnH - 8f, btnW, btnH)
        input.registerButton("block",   W / 2f - btnW / 2f,      baseY, btnW, btnH)
        input.registerButton("dodge",   W / 2f - btnW / 2f,      baseY - btnH - 8f, btnW, btnH)
    }

    private fun spawnFighters() {
        if (::player.isInitialized) player.destroy()
        if (::dummy.isInitialized)  dummy.destroy()

        val save = SaveManager.load()
        val skin = getSkinById(save.selectedSkin)

        player = Fighter(FighterConfig(
            x = r.W * 0.25f, facing = 1,
            maxHp = skin.stats.maxHp, attack = skin.stats.attack,
            defense = skin.stats.defense, speed = skin.stats.speed,
            critChance = skin.stats.critChance, energyRegen = skin.stats.energyRegen,
            weaponType = skin.weaponType, skinId = skin.id
        ))
        player.soundCallback = { game.audio.play(it) }

        val dummySkin = getSkinById("brawler")
        dummy = Fighter(FighterConfig(
            x = r.W * 0.72f, facing = -1,
            maxHp = 99999f, attack = 0f, defense = 2f, speed = 0f,
            weaponType = dummySkin.weaponType, skinId = dummySkin.id
        ))
    }

    override fun update(dt: Float) {
        sessionTime += dt

        // Infinite HP — always restore
        player.hp = player.maxHp
        player.energy = (player.energy + player.energyRegen * dt * 0.001f).coerceAtMost(player.maxEnergy)

        // Auto-reset dummy HP when it hits 0
        if (dummy.isDead || dummy.hp < 1f) {
            resetTimer -= dt
            if (resetTimer <= 0f) {
                dummy.hp = dummy.maxHp
                dummy.state = com.shadowronin.game.fighter.States.IDLE
                dummy.skeleton.play(IDLE)
                resetTimer = 0f
            }
        }

        if (hitPauseTimer > 0f) { hitPauseTimer -= dt; drawFrame(); return }

        handleInput()

        dummy.facing = if (player.x > dummy.x) 1 else -1
        player.facing = if (dummy.x > player.x) 1 else -1

        player.update(dt, groundY, arenaLeft, arenaRight)
        dummy.update(dt, groundY, arenaLeft, arenaRight)
        checkHits()
        updateDamageNumbers(dt)

        if (comboTimer > 0f) { comboTimer -= dt; if (comboTimer <= 0f) combo = 0 }

        drawFrame()
    }

    private fun handleInput() {
        if (input.isButtonPressed("left"))  player.moveLeft(16f)
        if (input.isButtonPressed("right")) player.moveRight(16f)
        if (!input.isButtonPressed("left") && !input.isButtonPressed("right")) player.stopMoving()
        if (input.isButtonJustPressed("jump"))    player.jump()
        if (input.isButtonJustPressed("light"))   player.startAttack(LIGHT_PUNCH)
        if (input.isButtonJustPressed("heavy"))   player.startAttack(HEAVY_PUNCH)
        if (input.isButtonJustPressed("special")) player.startAttack(SPECIAL_MOVE)
        if (input.isButtonPressed("block"))  player.startBlock() else player.stopBlock()
        if (input.isButtonJustPressed("dodge")) player.startDodge()
    }

    private fun checkHits() {
        val h = Systems.checkHit(player, dummy)
        if (h != null) {
            val rawDmg = h.damage * (player.attack / 10f)
            val dmg = (rawDmg - dummy.defense * 0.5f).coerceAtLeast(1f) * if (h.isCrit) 1.5f else 1f
            // Apply visual only — don't let dummy die, just show damage
            dummy.hitEffects.add(mapOf("x" to dummy.x, "y" to dummy.y - 50f, "damage" to dmg, "crit" to h.isCrit, "timer" to 800f))
            dummy.hp = (dummy.hp - dmg).coerceAtLeast(1f)
            if (dmg > 0) {
                hitPauseTimer = if (h.isCrit) 80f else 30f
                r.shake(if (h.isCrit) 5f else 2f)
                damageNumbers.add(mapOf("x" to dummy.x, "y" to dummy.y - 70f, "amount" to dmg.toInt(), "crit" to h.isCrit, "timer" to 900f))
                totalDamageDealt += dmg
                hitCount++
                if (dmg > highestHit) highestHit = dmg
                combo++; comboTimer = 1200f
                game.audio.play(if (h.isCrit) "heavySlash" else "slash")
                if (h.isCrit) input.vibrate(25)
            }
        }
    }

    private fun updateDamageNumbers(dt: Float) {
        for (i in damageNumbers.indices.reversed()) {
            val d = damageNumbers[i].toMutableMap()
            val t = (d["timer"] as Float) - dt
            if (t <= 0f) damageNumbers.removeAt(i)
            else { d["timer"] = t; d["y"] = (d["y"] as Float) - dt * 0.05f; damageNumbers[i] = d }
        }
    }

    private fun drawFrame() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#04080a", "#080f14")
        // Dojo floor markings
        for (i in 0..8) {
            r.drawLine(i * (W / 8f), groundY - 1f, i * (W / 8f), groundY + 2f, "#224433", 1f, 0.3f)
        }
        r.drawRect(0f, groundY - 1f, W, 3f, "#224433", 0.5f)

        val save = SaveManager.load()
        val pSkin = getSkinById(player.skinId)
        val dSkin = getSkinById(dummy.skinId)

        // Player HP/energy bar (infinite — always full, show "∞")
        r.drawText(pSkin.name, W * 0.17f, 14f, TextOptions(size = 8f, color = "#aaaaff"))
        r.drawHealthBar(16f, 18f, W * 0.34f, 12f, player.maxHp, player.maxHp)
        r.drawText("∞", 16f + W * 0.17f, 18f + 6f, TextOptions(size = 9f, color = "#00ff88", style = "bold"))
        r.drawEnergyBar(16f, 33f, W * 0.34f, 5f, player.energy, player.maxEnergy)

        // Dummy HP bar
        r.drawText("TRAINING DUMMY", W * 0.75f, 14f, TextOptions(size = 8f, color = "#888866"))
        r.drawHealthBar(W - 16f - W * 0.34f, 18f, W * 0.34f, 12f, dummy.hp, dummy.maxHp, "#888866", "#1a1a0a")

        // Training header
        r.drawText("TRAINING", W / 2f, 22f,
            TextOptions(size = 11f, color = "#66aacc", style = "bold"))

        // Fighters
        r.drawSkeleton(player.skeleton, player.x, player.y, player.facing, pSkin.color, pSkin.weaponGlow)
        r.drawSkeleton(dummy.skeleton,  dummy.x,  dummy.y,  dummy.facing,  "#555566", null)

        // Damage numbers
        damageNumbers.forEach { d ->
            r.drawDamageNumber(d["amount"] as Int, d["x"] as Float, d["y"] as Float, d["crit"] as Boolean)
        }

        // Stats panel
        val panelX = W - 145f; val panelY = 48f
        r.drawRoundRect(panelX, panelY, 130f, 80f, 5f, "#050810", "#334455", 0.8f)
        r.drawText("STATS", panelX + 65f, panelY + 13f, TextOptions(size = 7f, color = "#88aacc", style = "bold"))
        r.drawText("Hits: $hitCount",      panelX + 65f, panelY + 28f, TextOptions(size = 7f, color = "#ccccff"))
        r.drawText("Total: ${totalDamageDealt.toInt()}", panelX + 65f, panelY + 42f, TextOptions(size = 7f, color = "#ffcc66"))
        r.drawText("Best: ${highestHit.toInt()}", panelX + 65f, panelY + 56f, TextOptions(size = 7f, color = "#ff8866"))
        if (combo >= 2) r.drawText("${combo}x COMBO", panelX + 65f, panelY + 70f, TextOptions(size = 7f, color = "#ffaa00", style = "bold"))

        // Combo display
        if (combo >= 3) {
            r.drawText("${combo}x COMBO!", W * 0.25f, H * 0.35f,
                TextOptions(size = 18f, color = "#ffcc00", style = "bold", shadow = "#cc6600", shadowBlur = 8f))
        }

        drawVirtualButtons()

        // Back button
        val backW = 80f; val backH = 28f
        val backX = 14f; val backY = H * 0.60f
        r.drawRoundRect(backX, backY, backW, backH, 5f,
            if (input.isMouseInRegion(backX, backY, backW, backH)) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("◄ BACK", backX + backW / 2f, backY + 10f, TextOptions(size = 8f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }
    }

    private fun drawVirtualButtons() {
        val labels = mapOf("left" to "◄", "right" to "►", "jump" to "↑",
            "light" to "ATK", "heavy" to "HVY", "special" to "SP",
            "block" to "BLK", "dodge" to "DDG")
        labels.forEach { (name, label) ->
            val b = input.buttons[name] ?: return@forEach
            val pressed = input.isButtonPressed(name)
            r.drawRoundRect(b.x, b.y, b.w, b.h, 8f,
                if (pressed) "#224433" else "#0d1a11",
                if (pressed) "#44cc88" else "#224433")
            r.drawText(label, b.x + b.w / 2f, b.y + b.h / 2f + 5f,
                TextOptions(size = 8f, color = if (pressed) "#aaffcc" else "#446655", style = "bold"))
        }
    }

    override fun cleanup() {
        if (::player.isInitialized) player.destroy()
        if (::dummy.isInitialized)  dummy.destroy()
    }
}

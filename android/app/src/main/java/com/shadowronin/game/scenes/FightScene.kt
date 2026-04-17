package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.*
import kotlin.math.abs
import kotlin.random.Random

data class FightConfig(
    val playerSkinId: String = "ronin",
    val enemySkinId: String = "brawler",
    val enemyDifficulty: Float = 0.5f,
    val mode: String = "campaign",
    val chapter: Int = 1,
    val stage: Int = 1
)

/**
 * Core 1v1 fight scene — handles both campaign and standalone fights.
 */
class FightScene(private val game: Game, val config: FightConfig = FightConfig()) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private lateinit var player: Fighter
    private lateinit var enemy: Fighter
    private lateinit var ai: AI

    private var fightTimer = 90_000f  // 90 seconds
    private var roundOver = false
    private var winner: String? = null
    private var resultTimer = 0f

    private var hitPauseTimer = 0f
    private val damageNumbers = mutableListOf<Map<String, Any>>()
    private var comboDisplay = 0
    private var comboDisplayTimer = 0f
    private var paused = false

    private val arenaLeft = 0f
    private val arenaRight get() = r.W
    private val groundY get() = r.groundY
    private val cachedSave by lazy { SaveManager.load() }

    init {
        setupFight()
        registerButtons()
    }

    private fun setupFight() {
        val playerSkin = getSkinById(config.playerSkinId)
        val enemySkin = getSkinById(config.enemySkinId)

        player = Fighter(FighterConfig(
            x = r.W * 0.25f,
            facing = 1,
            maxHp = playerSkin.stats.maxHp,
            attack = playerSkin.stats.attack,
            defense = playerSkin.stats.defense,
            speed = playerSkin.stats.speed,
            critChance = playerSkin.stats.critChance,
            energyRegen = playerSkin.stats.energyRegen,
            weaponType = playerSkin.weaponType,
            skinId = playerSkin.id
        ))

        enemy = Fighter(FighterConfig(
            x = r.W * 0.75f,
            facing = -1,
            maxHp = enemySkin.stats.maxHp * (1f + config.enemyDifficulty * 0.5f),
            attack = enemySkin.stats.attack * (1f + config.enemyDifficulty * 0.3f),
            defense = enemySkin.stats.defense,
            speed = enemySkin.stats.speed,
            critChance = enemySkin.stats.critChance,
            energyRegen = enemySkin.stats.energyRegen,
            weaponType = enemySkin.weaponType,
            skinId = enemySkin.id
        ))

        enemy.facing = -1
        ai = AI(enemy, config.enemyDifficulty)

        player.soundCallback = { game.audio.play(it) }
        enemy.soundCallback = { game.audio.play(it) }
    }

    private fun registerButtons() {
        val W = r.W; val H = r.H
        val pad = 12f; val btnW = 70f; val btnH = 50f
        val baseY = H - btnH - pad

        input.registerButton("left",    pad,                  baseY, btnW, btnH)
        input.registerButton("right",   pad + btnW + 8f,      baseY, btnW, btnH)
        input.registerButton("jump",    W - pad * 4 - btnW * 3, baseY - btnH - 8f, btnW, btnH)
        input.registerButton("light",   W - pad * 3 - btnW * 2, baseY, btnW, btnH)
        input.registerButton("heavy",   W - pad * 2 - btnW,   baseY, btnW, btnH)
        input.registerButton("special", W - pad,              baseY - btnH - 8f, btnW, btnH)
        input.registerButton("block",   W / 2f - btnW / 2f,  baseY, btnW, btnH)
        input.registerButton("dodge",   W / 2f - btnW / 2f,  baseY - btnH - 8f, btnW, btnH)
    }

    override fun update(dt: Float) {
        // Pause overlay
        if (paused) { drawPauseOverlay(); return }

        if (hitPauseTimer > 0f) { hitPauseTimer -= dt; drawFrame(0f); return }
        if (roundOver) { handleRoundOver(dt); return }

        fightTimer -= dt
        if (fightTimer <= 0f) onTimeUp()

        handleInput()
        ai.update(dt, player)
        enemy.facing = if (player.x > enemy.x) 1 else -1
        player.facing = if (enemy.x > player.x) 1 else -1

        player.update(dt, groundY, arenaLeft, arenaRight)
        enemy.update(dt, groundY, arenaLeft, arenaRight)

        checkHits()
        updateDamageNumbers(dt)

        if (comboDisplayTimer > 0f) comboDisplayTimer -= dt

        if (!player.isDead && !enemy.isDead) {
            // Check for win conditions
        } else if (!roundOver) {
            roundOver = true
            winner = if (!enemy.isDead) "enemy" else "player"
            resultTimer = 2000f
        }

        drawFrame(dt)
    }

    private fun handleInput() {
        if (input.isButtonPressed("left"))  player.moveLeft(16f)
        if (input.isButtonPressed("right")) player.moveRight(16f)
        if (!input.isButtonPressed("left") && !input.isButtonPressed("right")) player.stopMoving()

        if (input.isButtonJustPressed("jump"))    player.jump()
        if (input.isButtonJustPressed("light"))   player.startAttack(SWORD_SLASH)
        if (input.isButtonJustPressed("heavy"))   player.startAttack(HEAVY_PUNCH)
        if (input.isButtonJustPressed("special")) player.startAttack(SPECIAL_MOVE)
        if (input.isButtonPressed("block"))       player.startBlock()
        else                                      player.stopBlock()
        if (input.isButtonJustPressed("dodge"))   player.startDodge()
    }

    private fun checkHits() {
        // Player attacks enemy
        val hit1 = Systems.checkHit(player, enemy)
        if (hit1 != null) {
            val dmg = enemy.takeDamage(hit1.damage * (player.attack / 10f), hit1.knockback, hit1.hitstun, player.x, hit1.isCrit)
            if (dmg > 0) {
                hitPauseTimer = if (hit1.isCrit) 100f else 40f
                r.shake(if (hit1.isCrit) 8f else 4f)
                damageNumbers.add(mapOf("x" to enemy.x, "y" to enemy.y - 60f, "amount" to dmg.toInt(), "crit" to hit1.isCrit, "timer" to 800f))
                player.comboCount++; comboDisplay = player.comboCount; comboDisplayTimer = 1500f
                game.audio.play(if (hit1.isCrit) "heavySlash" else "slash")
            }
        }

        // Enemy attacks player
        val hit2 = Systems.checkHit(enemy, player)
        if (hit2 != null) {
            val dmg = player.takeDamage(hit2.damage * (enemy.attack / 10f), hit2.knockback, hit2.hitstun, enemy.x, hit2.isCrit)
            if (dmg > 0) {
                hitPauseTimer = 30f
                r.shake(3f)
                damageNumbers.add(mapOf("x" to player.x, "y" to player.y - 60f, "amount" to dmg.toInt(), "crit" to hit2.isCrit, "timer" to 800f))
                game.audio.play("hit")
            }
        }
    }

    private fun updateDamageNumbers(dt: Float) {
        for (i in damageNumbers.indices.reversed()) {
            val dn = damageNumbers[i].toMutableMap()
            val t = (dn["timer"] as? Float ?: 0f) - dt
            if (t <= 0f) damageNumbers.removeAt(i)
            else { dn["timer"] = t; dn["y"] = (dn["y"] as Float) - dt * 0.04f; damageNumbers[i] = dn }
        }
    }

    private fun handleRoundOver(dt: Float) {
        resultTimer -= dt
        drawFrame(dt)
        if (resultTimer <= 0f) {
            game.endFight(winner == "player", combo = player.comboCount, kills = 1)
        }
    }

    private fun onTimeUp() {
        roundOver = true
        winner = if (player.hp >= enemy.hp) "player" else "enemy"
        resultTimer = 2000f
    }

    private fun drawFrame(dt: Float) {
        val W = r.W; val H = r.H

        // Arena background
        r.drawGradientRect(0f, 0f, W, H, "#0a0008", "#1a0010")
        r.drawRect(0f, r.groundY - 2f, W, 4f, "#4400aa", 0.6f)

        // Health bars
        val playerSkin = getSkinById(cachedSave.selectedSkin)
        val barY = 20f; val barW = W * 0.35f; val barH = 14f

        r.drawText(playerSkin.name, W * 0.18f, barY - 4f, TextOptions(size = 9f, color = "#aaaaff"))
        r.drawHealthBar(20f, barY, barW, barH, player.hp, player.maxHp)
        r.drawEnergyBar(20f, barY + 18f, barW, 6f, player.energy, player.maxEnergy)

        val enemySkin = getSkinById(config.enemySkinId)
        r.drawText(enemySkin.name, W * 0.82f, barY - 4f, TextOptions(size = 9f, color = "#ffaaaa"))
        r.drawHealthBar(W - 20f - barW, barY, barW, barH, enemy.hp, enemy.maxHp)

        // Timer
        val seconds = (fightTimer / 1000f).toInt().coerceAtLeast(0)
        r.drawText(seconds.toString(), W / 2f, 30f, TextOptions(size = 20f, color = if (seconds <= 10) "#ff4444" else "#ffffff", style = "bold"))

        // Combo counter
        if (comboDisplayTimer > 0f && comboDisplay >= 2) {
            r.drawText("${comboDisplay}x COMBO!", W * 0.22f, H * 0.3f,
                TextOptions(size = 16f, color = "#ffcc00", style = "bold", shadow = "#cc6600", shadowBlur = 8f))
        }

        // Draw fighters
        r.drawSkeleton(player.skeleton, player.x, player.y, player.facing,
            playerSkin.color, playerSkin.weaponGlow)
        r.drawSkeleton(enemy.skeleton, enemy.x, enemy.y, enemy.facing,
            enemySkin.color, enemySkin.weaponGlow)

        // Damage numbers
        damageNumbers.forEach { dn ->
            r.drawDamageNumber(dn["amount"] as Int, dn["x"] as Float, dn["y"] as Float, dn["crit"] as Boolean)
        }

        // Virtual buttons
        drawVirtualButtons()

        // Pause button (top center)
        if (!roundOver) drawPauseButton()

        // Round over overlay
        if (roundOver) {
            r.drawRect(0f, 0f, W, H, "#000000", 0.5f)
            val msg = if (winner == "player") "VICTORY" else "DEFEAT"
            val col = if (winner == "player") "#ffcc00" else "#ff4444"
            r.drawText(msg, W / 2f, H / 2f, TextOptions(size = 40f, color = col, style = "bold", shadow = col, shadowBlur = 20f))
        }
    }

    private fun drawVirtualButtons() {
        val btns = listOf("left","right","jump","light","heavy","special","block","dodge")
        val labels = mapOf("left" to "◄", "right" to "►", "jump" to "JUMP",
            "light" to "ATK", "heavy" to "HVY", "special" to "SP", "block" to "BLK", "dodge" to "DDG")

        btns.forEach { name ->
            val b = input.buttons[name] ?: return@forEach
            val pressed = input.isButtonPressed(name)
            r.drawRoundRect(b.x, b.y, b.w, b.h, 8f,
                if (pressed) "#334466" else "#111133",
                if (pressed) "#88aaff" else "#334466")
            r.drawText(labels[name] ?: name, b.x + b.w / 2f, b.y + b.h / 2f + 5f,
                TextOptions(size = 8f, color = if (pressed) "#ffffff" else "#8888aa", style = "bold"))
        }
    }

    private fun drawPauseButton() {
        val W = r.W
        val pw = 50f; val ph = 24f; val px = W / 2f - pw / 2f; val py = 4f
        r.drawRoundRect(px, py, pw, ph, 6f, "#000000", "#666688", 0.7f)
        r.drawText("❚❚", W / 2f, py + 12f, TextOptions(size = 9f, color = "#aaaacc"))
        if (input.consumeTapInRegion(px, py, pw, ph) != null) {
            paused = true
            game.audio.play("menuSelect")
        }
    }

    private fun drawPauseOverlay() {
        val W = r.W; val H = r.H
        drawFrame(0f)  // draw frozen frame behind
        r.drawRect(0f, 0f, W, H, "#000000", 0.7f)
        r.drawText("PAUSED", W / 2f, H * 0.35f,
            TextOptions(size = 32f, color = "#ffffff", style = "bold", shadow = "#4400aa", shadowBlur = 16f))

        // Resume button
        val btnW = 180f; val btnH = 42f
        val resumeX = W / 2f - btnW / 2f; val resumeY = H * 0.50f
        r.drawRoundRect(resumeX, resumeY, btnW, btnH, 8f, "#001a22", "#00aaff")
        r.drawText("RESUME", W / 2f, resumeY + 16f, TextOptions(size = 12f, color = "#44ccff", style = "bold"))
        if (input.consumeTapInRegion(resumeX, resumeY, btnW, btnH) != null) {
            paused = false
            game.audio.play("menuSelect")
        }

        // Quit button
        val quitY = H * 0.65f
        r.drawRoundRect(resumeX, quitY, btnW, btnH, 8f, "#1a0000", "#cc3333")
        r.drawText("QUIT TO MENU", W / 2f, quitY + 16f, TextOptions(size = 11f, color = "#ff6666", style = "bold"))
        if (input.consumeTapInRegion(resumeX, quitY, btnW, btnH) != null) {
            game.audio.play("menuSelect")
            game.changeScene("menu")
        }
    }

    override fun cleanup() {
        player.destroy()
        enemy.destroy()
    }
}

package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.SKINS
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.*
import kotlin.random.Random

/**
 * Endless Arena survival mode — fight waves of enemies, earn gold.
 */
class ArenaScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private lateinit var player: Fighter
    private lateinit var enemy: Fighter
    private lateinit var ai: AI

    private var wave = 0
    private var waveTimer = 0f
    private var score = 0
    private var kills = 0
    private var combo = 0
    private var comboTimer = 0f

    private var roundOver = false
    private var resultTimer = 0f
    private var spawningNext = false
    private var spawnTimer = 0f

    private val groundY get() = r.groundY
    private val arenaLeft = 0f
    private val arenaRight get() = r.W

    private val damageNumbers = mutableListOf<Map<String, Any>>()

    init {
        val save = SaveManager.load()
        spawnPlayer(save.selectedSkin)
        spawnNextEnemy()
        registerButtons()
    }

    private fun spawnPlayer(skinId: String) {
        val skin = getSkinById(skinId)
        player = Fighter(FighterConfig(
            x = r.W * 0.2f, facing = 1,
            maxHp = skin.stats.maxHp * 1.5f,
            attack = skin.stats.attack, defense = skin.stats.defense,
            speed = skin.stats.speed, critChance = skin.stats.critChance,
            energyRegen = skin.stats.energyRegen,
            weaponType = skin.weaponType, skinId = skin.id
        ))
        player.soundCallback = { game.audio.play(it) }
    }

    private fun spawnNextEnemy() {
        wave++
        val difficulty = (0.1f + wave * 0.08f).coerceAtMost(0.95f)
        val pool = SKINS.filter { !it.free || it.tier != "DEFAULT" }
        val enemySkin = pool.randomOrNull() ?: SKINS[1]
        val hpMult = 1f + wave * 0.15f
        enemy = Fighter(FighterConfig(
            x = r.W * 0.75f, facing = -1,
            maxHp = enemySkin.stats.maxHp * hpMult,
            attack = enemySkin.stats.attack * (1f + difficulty * 0.4f),
            defense = enemySkin.stats.defense,
            speed = enemySkin.stats.speed,
            critChance = enemySkin.stats.critChance,
            energyRegen = enemySkin.stats.energyRegen,
            weaponType = enemySkin.weaponType, skinId = enemySkin.id
        ))
        enemy.facing = -1
        enemy.soundCallback = { game.audio.play(it) }
        ai = AI(enemy, difficulty)
        roundOver = false
    }

    private fun registerButtons() {
        val W = r.W; val H = r.H
        val pad = 12f; val btnW = 70f; val btnH = 50f; val baseY = H - btnH - pad
        input.registerButton("left",    pad,                  baseY, btnW, btnH)
        input.registerButton("right",   pad + btnW + 8f,      baseY, btnW, btnH)
        input.registerButton("jump",    W - pad * 4 - btnW * 3, baseY - btnH - 8f, btnW, btnH)
        input.registerButton("light",   W - pad * 3 - btnW * 2, baseY, btnW, btnH)
        input.registerButton("heavy",   W - pad * 2 - btnW,   baseY, btnW, btnH)
        input.registerButton("special", W - pad,              baseY - btnH - 8f, btnW, btnH)
        input.registerButton("block",   W / 2f - btnW / 2f,  baseY, btnW, btnH)
    }

    override fun update(dt: Float) {
        if (spawningNext) {
            spawnTimer -= dt
            if (spawnTimer <= 0f) { spawningNext = false; enemy.destroy(); spawnNextEnemy() }
            drawArena()
            return
        }

        handleInput()
        ai.update(dt, player)
        enemy.facing = if (player.x > enemy.x) 1 else -1
        player.facing = if (enemy.x > player.x) 1 else -1

        player.update(dt, groundY, arenaLeft, arenaRight)
        enemy.update(dt, groundY, arenaLeft, arenaRight)
        checkHits()
        updateDamageNumbers(dt)
        if (comboTimer > 0f) { comboTimer -= dt; if (comboTimer <= 0f) combo = 0 }

        if (!roundOver) {
            if (enemy.isDead) {
                onEnemyKilled()
            } else if (player.isDead) {
                onPlayerDied()
            }
        } else {
            resultTimer -= dt
            if (playerDead) {
                deathTimer -= dt
                if (deathTimer <= 0f) game.changeScene("menu")
            }
        }

        drawArena()
    }

    private fun handleInput() {
        if (input.isButtonPressed("left"))  player.moveLeft(16f)
        if (input.isButtonPressed("right")) player.moveRight(16f)
        if (!input.isButtonPressed("left") && !input.isButtonPressed("right")) player.stopMoving()
        if (input.isButtonJustPressed("jump"))  player.jump()
        if (input.isButtonJustPressed("light")) player.startAttack(SWORD_SLASH)
        if (input.isButtonJustPressed("heavy")) player.startAttack(HEAVY_PUNCH)
        if (input.isButtonJustPressed("special")) player.startAttack(SPECIAL_MOVE)
        if (input.isButtonPressed("block")) player.startBlock() else player.stopBlock()
    }

    private fun checkHits() {
        val hit1 = Systems.checkHit(player, enemy)
        if (hit1 != null) {
            val dmg = enemy.takeDamage(hit1.damage * (player.attack / 10f), hit1.knockback, hit1.hitstun, player.x, hit1.isCrit)
            if (dmg > 0) {
                r.shake(4f); game.input.vibrate(20)
                damageNumbers.add(mapOf("x" to enemy.x, "y" to enemy.y - 60f, "amount" to dmg.toInt(), "crit" to hit1.isCrit, "timer" to 800f))
                combo++; comboTimer = 1000f
                score += (dmg * (1 + combo * 0.1f)).toInt()
            }
        }
        val hit2 = Systems.checkHit(enemy, player)
        if (hit2 != null) {
            val dmg = player.takeDamage(hit2.damage * (enemy.attack / 10f), hit2.knockback, hit2.hitstun, enemy.x)
            if (dmg > 0) { r.shake(3f); game.audio.play("hit") }
        }
    }

    private fun onEnemyKilled() {
        kills++
        roundOver = true
        game.audio.play("coin")
        val goldEarned = 50 + wave * 20 + combo * 5
        val save = SaveManager.load()
        save.gold += goldEarned
        save.totalFights += 1
        save.totalWins += 1
        save.arenaWins += 1
        if (score > save.arenaHighScore) save.arenaHighScore = score
        if (combo > save.highestCombo) save.highestCombo = combo
        save.totalKOs += 1
        SaveManager.write(save)
        game.playServices.submitScore("arena_score", score.toLong())
        spawningNext = true; spawnTimer = 1500f
    }

    private var deathTimer = 0f
    private var playerDead = false

    private fun onPlayerDied() {
        roundOver = true
        playerDead = true
        deathTimer = 3000f
        val save = SaveManager.load()
        save.totalFights += 1
        if (score > save.arenaHighScore) save.arenaHighScore = score
        if (combo > save.highestCombo) save.highestCombo = combo
        SaveManager.write(save)
    }

    private fun updateDamageNumbers(dt: Float) {
        for (i in damageNumbers.indices.reversed()) {
            val d = damageNumbers[i].toMutableMap()
            val t = (d["timer"] as Float) - dt
            if (t <= 0f) damageNumbers.removeAt(i)
            else { d["timer"] = t; d["y"] = (d["y"] as Float) - dt * 0.04f; damageNumbers[i] = d }
        }
    }

    private fun drawArena() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#0a0008", "#1a0010")
        r.drawRect(0f, groundY - 2f, W, 4f, "#aa4400", 0.6f)

        // UI
        val save = SaveManager.load()
        val pSkin = getSkinById(save.selectedSkin)
        r.drawHealthBar(20f, 20f, W * 0.35f, 14f, player.hp, player.maxHp)
        r.drawHealthBar(W - 20f - W * 0.35f, 20f, W * 0.35f, 14f, enemy.hp, enemy.maxHp)

        r.drawText("WAVE $wave", W / 2f, 20f, TextOptions(size = 12f, color = "#ffcc00", style = "bold"))
        r.drawText("SCORE: $score", W / 2f, 38f, TextOptions(size = 9f, color = "#88ccff"))
        if (combo >= 2) r.drawText("${combo}x COMBO", W * 0.2f, H * 0.3f, TextOptions(size = 14f, color = "#ffaa00", style = "bold"))

        // Enemy skin name
        val eSkin = getSkinById(enemy.skinId)
        r.drawText(eSkin.name, W * 0.75f, 16f, TextOptions(size = 8f, color = "#ffaaaa"))

        r.drawSkeleton(player.skeleton, player.x, player.y, player.facing, pSkin.color, pSkin.weaponGlow)
        r.drawSkeleton(enemy.skeleton, enemy.x, enemy.y, enemy.facing, eSkin.color, eSkin.weaponGlow)

        damageNumbers.forEach { d ->
            r.drawDamageNumber(d["amount"] as Int, d["x"] as Float, d["y"] as Float, d["crit"] as Boolean)
        }

        drawVirtualButtons()
    }

    private fun drawVirtualButtons() {
        val btns = mapOf("left" to "◄", "right" to "►", "jump" to "↑",
            "light" to "ATK", "heavy" to "HVY", "special" to "SP", "block" to "BLK")
        btns.forEach { (name, label) ->
            val b = input.buttons[name] ?: return@forEach
            val pressed = input.isButtonPressed(name)
            r.drawRoundRect(b.x, b.y, b.w, b.h, 8f,
                if (pressed) "#334466" else "#111133",
                if (pressed) "#88aaff" else "#334466")
            r.drawText(label, b.x + b.w / 2f, b.y + b.h / 2f + 5f,
                TextOptions(size = 8f, color = if (pressed) "#fff" else "#888"))
        }
    }

    override fun cleanup() {
        if (::player.isInitialized) player.destroy()
        if (::enemy.isInitialized) enemy.destroy()
    }
}

package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.SKINS
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.*
import kotlin.random.Random

/**
 * Tower climbing mode — 100 floors, progressively harder.
 * Saves best floor to save.towerProgress.bestFloor.
 * Requests in-app review after beating floor 10 for the first time.
 */
class TowerScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private enum class Phase { FIGHTING, BETWEEN_FLOORS, DEAD, VICTORY }
    private var phase = Phase.FIGHTING

    private var currentFloor = 1
    private var bestFloorAtStart = 0

    private lateinit var player: Fighter
    private lateinit var enemy: Fighter
    private lateinit var ai: AI

    private val groundY get() = r.groundY
    private val arenaLeft = 0f
    private val arenaRight get() = r.W

    private var hitPauseTimer = 0f
    private val damageNumbers = mutableListOf<Map<String, Any>>()
    private var roundOver = false
    private var roundOverTimer = 0f
    private var playerWon = false

    // Between-floor countdown
    private var betweenTimer = 0f

    init {
        val save = SaveManager.load()
        bestFloorAtStart = save.towerProgress.bestFloor
        registerButtons()
        spawnFloor()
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

    private fun spawnFloor() {
        phase = Phase.FIGHTING
        roundOver = false
        playerWon = false
        damageNumbers.clear()
        hitPauseTimer = 0f

        val save = SaveManager.load()
        val playerSkin = getSkinById(save.selectedSkin)
        val difficulty = ((currentFloor - 1) / 100f * 0.9f + 0.05f).coerceIn(0.05f, 0.95f)

        // Respawn player with full HP on first floor, carry HP on subsequent
        val prevHp = if (::player.isInitialized) player.hp else -1f
        val prevEn = if (::player.isInitialized) player.energy else -1f
        if (::player.isInitialized) player.destroy()

        player = Fighter(FighterConfig(
            x = r.W * 0.22f, facing = 1,
            maxHp       = playerSkin.stats.maxHp,
            attack      = playerSkin.stats.attack,
            defense     = playerSkin.stats.defense,
            speed       = playerSkin.stats.speed,
            critChance  = playerSkin.stats.critChance,
            energyRegen = playerSkin.stats.energyRegen,
            weaponType  = playerSkin.weaponType,
            skinId      = playerSkin.id
        ))
        if (prevHp > 0f) {
            player.hp     = (prevHp + playerSkin.stats.maxHp * 0.1f).coerceAtMost(playerSkin.stats.maxHp)
            player.energy = prevEn
        }
        player.soundCallback = { game.audio.play(it) }

        // Enemy — every 10th floor uses a legendary skin boss
        val isBoss = currentFloor % 10 == 0
        val pool = when {
            isBoss         -> SKINS.filter { it.tier == "LEGENDARY" }
            currentFloor > 70 -> SKINS.filter { it.tier in listOf("EPIC", "LEGENDARY") }
            currentFloor > 40 -> SKINS.filter { it.tier in listOf("RARE", "EPIC", "LEGENDARY") }
            else           -> SKINS
        }
        val enemySkin = pool.randomOrNull() ?: SKINS[1]

        if (::enemy.isInitialized) enemy.destroy()
        enemy = Fighter(FighterConfig(
            x = r.W * 0.78f, facing = -1,
            maxHp    = enemySkin.stats.maxHp * (1f + currentFloor * 0.04f),
            attack   = enemySkin.stats.attack  * (1f + difficulty * 0.6f),
            defense  = enemySkin.stats.defense * (1f + currentFloor * 0.015f),
            speed    = enemySkin.stats.speed,
            critChance   = enemySkin.stats.critChance,
            energyRegen  = enemySkin.stats.energyRegen,
            weaponType   = enemySkin.weaponType,
            skinId       = enemySkin.id
        ))
        enemy.facing = -1
        enemy.soundCallback = { game.audio.play(it) }
        ai = AI(enemy, difficulty)
    }

    // ── Update ─────────────────────────────────────────────────────

    override fun update(dt: Float) {
        when (phase) {
            Phase.FIGHTING       -> updateFight(dt)
            Phase.BETWEEN_FLOORS -> updateBetween(dt)
            Phase.DEAD, Phase.VICTORY -> updateEndScreen(dt)
        }
    }

    private fun updateFight(dt: Float) {
        if (hitPauseTimer > 0f) { hitPauseTimer -= dt; drawFrame(); return }

        if (roundOver) {
            roundOverTimer -= dt
            drawFrame()
            if (roundOverTimer <= 0f) {
                if (playerWon) {
                    onFloorCleared()
                } else {
                    onPlayerDied()
                }
            }
            return
        }

        handleInput()
        ai.update(dt, player)
        enemy.facing  = if (player.x > enemy.x) 1 else -1
        player.facing = if (enemy.x > player.x) 1 else -1
        player.update(dt, groundY, arenaLeft, arenaRight)
        enemy.update(dt, groundY, arenaLeft, arenaRight)
        checkHits()
        updateDamageNumbers(dt)

        if (enemy.isDead) {
            playerWon = true; roundOver = true; roundOverTimer = 1500f
        } else if (player.isDead) {
            playerWon = false; roundOver = true; roundOverTimer = 2200f
        }

        drawFrame()
    }

    private fun updateBetween(dt: Float) {
        betweenTimer -= dt
        drawBetween()
        if (betweenTimer <= 0f) spawnFloor()
    }

    private fun updateEndScreen(dt: Float) {
        drawEndScreen()
    }

    private fun handleInput() {
        if (input.isButtonPressed("left"))  player.moveLeft(16f)
        if (input.isButtonPressed("right")) player.moveRight(16f)
        if (!input.isButtonPressed("left") && !input.isButtonPressed("right")) player.stopMoving()
        if (input.isButtonJustPressed("jump"))    player.jump()
        if (input.isButtonJustPressed("light"))   player.startAttack(SWORD_SLASH)
        if (input.isButtonJustPressed("heavy"))   player.startAttack(HEAVY_PUNCH)
        if (input.isButtonJustPressed("special")) player.startAttack(SPECIAL_MOVE)
        if (input.isButtonPressed("block"))  player.startBlock() else player.stopBlock()
        if (input.isButtonJustPressed("dodge")) player.startDodge()
    }

    private fun checkHits() {
        val h1 = Systems.checkHit(player, enemy)
        if (h1 != null) {
            val dmg = enemy.takeDamage(h1.damage * (player.attack / 10f), h1.knockback, h1.hitstun, player.x, h1.isCrit)
            if (dmg > 0) {
                hitPauseTimer = if (h1.isCrit) 90f else 35f
                r.shake(if (h1.isCrit) 7f else 3f)
                damageNumbers.add(mapOf("x" to enemy.x, "y" to enemy.y - 60f, "amount" to dmg.toInt(), "crit" to h1.isCrit, "timer" to 800f))
                game.audio.play(if (h1.isCrit) "heavySlash" else "slash")
            }
        }
        val h2 = Systems.checkHit(enemy, player)
        if (h2 != null) {
            val dmg = player.takeDamage(h2.damage * (enemy.attack / 10f), h2.knockback, h2.hitstun, enemy.x)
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

    // ── Floor transitions ──────────────────────────────────────────

    private fun onFloorCleared() {
        val save = SaveManager.load()
        val newBest = if (currentFloor > save.towerProgress.bestFloor) currentFloor else save.towerProgress.bestFloor
        val updated = save.copy(
            gold = save.gold + 20 + currentFloor * 5,
            towerProgress = save.towerProgress.copy(bestFloor = newBest)
        )
        SaveManager.write(updated)

        // Request review after first time reaching floor 10
        if (currentFloor >= 10 && bestFloorAtStart < 10 && newBest >= 10) {
            game.appReview.requestReview("tower_new_best_floor")
        }

        if (currentFloor >= 100) {
            phase = Phase.VICTORY
        } else {
            currentFloor++
            phase = Phase.BETWEEN_FLOORS
            betweenTimer = 2000f
        }
    }

    private fun onPlayerDied() {
        val save = SaveManager.load()
        val newBest = if (currentFloor - 1 > save.towerProgress.bestFloor) currentFloor - 1 else save.towerProgress.bestFloor
        SaveManager.write(save.copy(towerProgress = save.towerProgress.copy(bestFloor = newBest)))
        phase = Phase.DEAD
    }

    // ── Drawing ────────────────────────────────────────────────────

    private fun drawFrame() {
        val W = r.W; val H = r.H
        val isBoss = currentFloor % 10 == 0
        r.drawGradientRect(0f, 0f, W, H, if (isBoss) "#1a0000" else "#050010", if (isBoss) "#2a0005" else "#0e001a")

        // Tower steps in background
        for (step in 0..4) {
            val sy = groundY - step * 18f
            r.drawRect(step * 20f, sy, W - step * 40f, 3f, "#332255", 0.3f)
        }
        r.drawRect(0f, groundY - 2f, W, 4f, if (isBoss) "#ff3300" else "#6600cc", 0.65f)

        val save = SaveManager.load()
        val pSkin = getSkinById(save.selectedSkin)
        val eSkin = getSkinById(enemy.skinId)

        r.drawText(pSkin.name, W * 0.18f, 14f, TextOptions(size = 8f, color = "#aaaaff"))
        r.drawHealthBar(20f, 18f, W * 0.34f, 13f, player.hp, player.maxHp)
        r.drawEnergyBar(20f, 34f, W * 0.34f, 5f,  player.energy, player.maxEnergy)

        r.drawText(eSkin.name, W * 0.82f, 14f, TextOptions(size = 8f, color = "#ffaaaa"))
        r.drawHealthBar(W - 20f - W * 0.34f, 18f, W * 0.34f, 13f, enemy.hp, enemy.maxHp)

        val floorStr = if (isBoss) "⚠  BOSS  FL.$currentFloor/100  ⚠" else "FLOOR  $currentFloor / 100"
        r.drawText(floorStr, W / 2f, 22f, TextOptions(size = 11f,
            color = if (isBoss) "#ff6600" else "#ffcc00", style = "bold"))

        r.drawSkeleton(player.skeleton, player.x, player.y, player.facing, pSkin.color, pSkin.weaponGlow)
        r.drawSkeleton(enemy.skeleton,  enemy.x,  enemy.y,  enemy.facing,  eSkin.color,  eSkin.weaponGlow)

        damageNumbers.forEach { d ->
            r.drawDamageNumber(d["amount"] as Int, d["x"] as Float, d["y"] as Float, d["crit"] as Boolean)
        }

        drawVirtualButtons()

        if (roundOver) {
            r.drawRect(0f, 0f, W, H, "#000000", 0.5f)
            val msg = if (playerWon) "FLOOR CLEARED!" else "DEFEATED"
            val col = if (playerWon) "#00ffcc" else "#ff3333"
            r.drawText(msg, W / 2f, H / 2f,
                TextOptions(size = 24f, color = col, style = "bold", shadow = col, shadowBlur = 12f))
        }
    }

    private fun drawBetween() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#050015", "#0a002a")
        r.drawText("ASCENDING THE TOWER", W / 2f, H * 0.38f,
            TextOptions(size = 18f, color = "#aa88ff", style = "bold"))
        r.drawText("Floor $currentFloor", W / 2f, H * 0.52f,
            TextOptions(size = 26f, color = "#ffffff", style = "bold"))
        // Animated dots
        val dots = ".".repeat(((betweenTimer % 1000f) / 333f).toInt() + 1)
        r.drawText(dots, W / 2f, H * 0.65f, TextOptions(size = 20f, color = "#8866ff"))
    }

    private fun drawEndScreen() {
        val W = r.W; val H = r.H
        val isVictory = phase == Phase.VICTORY
        r.drawGradientRect(0f, 0f, W, H, "#000010", "#000020")

        val title = if (isVictory) "TOWER CONQUERED!" else "TOWER RUN ENDED"
        val col   = if (isVictory) "#ffd700" else "#ff4444"
        r.drawText(title, W / 2f, H * 0.22f, TextOptions(size = 24f, color = col, style = "bold", shadow = col, shadowBlur = 14f))
        r.drawText("Highest Floor: ${if (isVictory) 100 else currentFloor - 1}", W / 2f, H * 0.42f,
            TextOptions(size = 14f, color = "#ccccff"))
        val save = SaveManager.load()
        r.drawText("Best Floor: ${save.towerProgress.bestFloor}", W / 2f, H * 0.54f,
            TextOptions(size = 12f, color = "#aaaaaa"))

        val btnW = 180f; val btnH = 40f
        val bx = W / 2f - btnW / 2f; val by = H * 0.72f
        val hover = input.isMouseInRegion(bx, by, btnW, btnH)
        r.drawRoundRect(bx, by, btnW, btnH, 8f, if (hover) "#220033" else "#110022", "#aa44ff")
        r.drawText("MAIN MENU", W / 2f, by + 14f, TextOptions(size = 11f, color = "#cc88ff", style = "bold"))

        if (input.consumeTapInRegion(bx, by, btnW, btnH) != null) {
            game.audio.play("menuSelect")
            game.changeScene("menu")
        }

        // Retry
        val r2x = W / 2f - btnW / 2f; val r2y = by + btnH + 12f
        val hover2 = input.isMouseInRegion(r2x, r2y, btnW, btnH)
        r.drawRoundRect(r2x, r2y, btnW, btnH, 8f, if (hover2) "#002211" else "#001108", "#008855")
        r.drawText("TRY AGAIN", W / 2f, r2y + 14f, TextOptions(size = 11f, color = "#00cc88", style = "bold"))
        if (input.consumeTapInRegion(r2x, r2y, btnW, btnH) != null) {
            game.audio.play("menuSelect")
            game.changeScene("tower")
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
                if (pressed) "#334466" else "#111133",
                if (pressed) "#88aaff" else "#334466")
            r.drawText(label, b.x + b.w / 2f, b.y + b.h / 2f + 5f,
                TextOptions(size = 8f, color = if (pressed) "#fff" else "#8888aa", style = "bold"))
        }
    }

    override fun cleanup() {
        if (::player.isInitialized) player.destroy()
        if (::enemy.isInitialized)  enemy.destroy()
    }
}

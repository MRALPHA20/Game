package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.SKINS
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.*

/**
 * Boss Rush — 5 sequential boss fights, each harder.
 * Boss HP is 3x normal; attack is 2x normal.
 * Tracks which bosses have been defeated this run.
 */
class BossRushScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private enum class Phase { INTRO, FIGHTING, BETWEEN, DEAD, VICTORY }
    private var phase = Phase.INTRO
    private var introTimer = 2000f

    // ── Boss roster ────────────────────────────────────────────────
    private data class BossEntry(val skinId: String, val title: String, val hpMult: Float, val atkMult: Float)

    private val bossList: List<BossEntry> by lazy {
        // Pick 5 distinct epic/legendary skins as bosses
        val pool = SKINS.filter { it.tier in listOf("EPIC", "LEGENDARY") }
        val chosen = pool.shuffled().take(5).ifEmpty { SKINS.take(5) }
        chosen.mapIndexed { i, skin ->
            BossEntry(
                skinId   = skin.id,
                title    = "BOSS ${i + 1}: ${skin.name.uppercase()}",
                hpMult   = 3f + i * 0.4f,
                atkMult  = 2f + i * 0.2f
            )
        }
    }

    private var currentBossIndex = 0
    private val defeatedBosses = mutableListOf<String>()

    // ── Combat ─────────────────────────────────────────────────────
    private lateinit var player: Fighter
    private lateinit var boss: Fighter
    private lateinit var ai: AI

    private val groundY get() = r.groundY
    private val arenaLeft = 0f
    private val arenaRight get() = r.W

    private var hitPauseTimer = 0f
    private val damageNumbers = mutableListOf<Map<String, Any>>()
    private var roundOver = false
    private var playerWon = false
    private var roundOverTimer = 0f
    private var betweenTimer = 0f

    init {
        registerButtons()
        spawnPlayer()
        spawnBoss()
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

    private fun spawnPlayer() {
        val save = SaveManager.load()
        val skin = getSkinById(save.selectedSkin)
        val prevHp = if (::player.isInitialized) player.hp else -1f
        val prevEn = if (::player.isInitialized) player.energy else -1f
        if (::player.isInitialized) player.destroy()

        player = Fighter(FighterConfig(
            x = r.W * 0.22f, facing = 1,
            maxHp = skin.stats.maxHp, attack = skin.stats.attack,
            defense = skin.stats.defense, speed = skin.stats.speed,
            critChance = skin.stats.critChance, energyRegen = skin.stats.energyRegen,
            weaponType = skin.weaponType, skinId = skin.id
        ))
        // Partial heal between bosses
        if (prevHp > 0f) {
            player.hp     = (prevHp + skin.stats.maxHp * 0.25f).coerceAtMost(skin.stats.maxHp)
            player.energy = prevEn
        }
        player.soundCallback = { game.audio.play(it) }
    }

    private fun spawnBoss() {
        if (currentBossIndex >= bossList.size) { phase = Phase.VICTORY; return }
        val entry = bossList[currentBossIndex]
        val baseSkin = getSkinById(entry.skinId)
        val difficulty = (0.5f + currentBossIndex * 0.12f).coerceAtMost(0.95f)

        if (::boss.isInitialized) boss.destroy()
        boss = Fighter(FighterConfig(
            x = r.W * 0.78f, facing = -1,
            maxHp    = baseSkin.stats.maxHp  * entry.hpMult,
            attack   = baseSkin.stats.attack  * entry.atkMult,
            defense  = baseSkin.stats.defense * 1.5f,
            speed    = baseSkin.stats.speed   * 1.1f,
            critChance   = baseSkin.stats.critChance + 0.05f,
            energyRegen  = baseSkin.stats.energyRegen * 1.5f,
            weaponType   = baseSkin.weaponType,
            skinId       = baseSkin.id
        ))
        boss.facing = -1
        boss.soundCallback = { game.audio.play(it) }
        ai = AI(boss, difficulty)

        roundOver = false; playerWon = false; damageNumbers.clear()
        phase = Phase.INTRO; introTimer = 2800f
    }

    // ── Update ─────────────────────────────────────────────────────

    override fun update(dt: Float) {
        when (phase) {
            Phase.INTRO   -> updateIntro(dt)
            Phase.FIGHTING -> updateFight(dt)
            Phase.BETWEEN  -> updateBetween(dt)
            Phase.DEAD, Phase.VICTORY -> updateEndScreen(dt)
        }
    }

    private fun updateIntro(dt: Float) {
        introTimer -= dt
        drawFrame()
        if (introTimer <= 0f) phase = Phase.FIGHTING
    }

    private fun updateFight(dt: Float) {
        if (hitPauseTimer > 0f) { hitPauseTimer -= dt; drawFrame(); return }

        if (roundOver) {
            roundOverTimer -= dt
            drawFrame()
            if (roundOverTimer <= 0f) {
                if (playerWon) {
                    defeatedBosses.add(bossList[currentBossIndex].skinId)
                    currentBossIndex++
                    if (currentBossIndex >= bossList.size) {
                        phase = Phase.VICTORY
                    } else {
                        phase = Phase.BETWEEN
                        betweenTimer = 2200f
                    }
                } else {
                    phase = Phase.DEAD
                }
            }
            return
        }

        handleInput()
        ai.update(dt, player)
        boss.facing  = if (player.x > boss.x) 1 else -1
        player.facing = if (boss.x > player.x) 1 else -1
        player.update(dt, groundY, arenaLeft, arenaRight)
        boss.update(dt, groundY, arenaLeft, arenaRight)
        checkHits()
        updateDamageNumbers(dt)

        when {
            boss.isDead   -> { playerWon = true;  roundOver = true; roundOverTimer = 2000f; game.audio.play("victory") }
            player.isDead -> { playerWon = false; roundOver = true; roundOverTimer = 2400f }
        }

        drawFrame()
    }

    private fun updateBetween(dt: Float) {
        betweenTimer -= dt
        drawBetween()
        if (betweenTimer <= 0f) {
            spawnPlayer()
            spawnBoss()
        }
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
        val h1 = Systems.checkHit(player, boss)
        if (h1 != null) {
            val dmg = boss.takeDamage(h1.damage * (player.attack / 10f), h1.knockback, h1.hitstun, player.x, h1.isCrit)
            if (dmg > 0) {
                hitPauseTimer = if (h1.isCrit) 100f else 40f
                r.shake(if (h1.isCrit) 9f else 4f)
                damageNumbers.add(mapOf("x" to boss.x, "y" to boss.y - 60f, "amount" to dmg.toInt(), "crit" to h1.isCrit, "timer" to 800f))
                game.audio.play(if (h1.isCrit) "heavySlash" else "slash")
            }
        }
        val h2 = Systems.checkHit(boss, player)
        if (h2 != null) {
            val dmg = player.takeDamage(h2.damage * (boss.attack / 10f), h2.knockback, h2.hitstun, boss.x, h2.isCrit)
            if (dmg > 0) { r.shake(5f); r.flash("#ff0000", 0.2f); game.audio.play("hit"); input.vibrate(30) }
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

    // ── Drawing ────────────────────────────────────────────────────

    private fun drawFrame() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#200000", "#400008")
        r.drawRect(0f, groundY - 2f, W, 4f, "#cc2200", 0.7f)

        val save = SaveManager.load()
        val pSkin = getSkinById(player.skinId)
        val bSkin = getSkinById(boss.skinId)

        r.drawText(pSkin.name, W * 0.17f, 13f, TextOptions(size = 8f, color = "#aaaaff"))
        r.drawHealthBar(16f, 17f, W * 0.32f, 13f, player.hp, player.maxHp)
        r.drawEnergyBar(16f, 33f, W * 0.32f, 5f,  player.energy, player.maxEnergy)

        // Boss HP bar — larger
        val bossBarW = W * 0.55f
        r.drawText(bossList[currentBossIndex.coerceAtMost(bossList.size - 1)].title,
            W / 2f, H * 0.06f, TextOptions(size = 9f, color = "#ff6633", style = "bold"))
        r.drawHealthBar(W / 2f - bossBarW / 2f, H * 0.09f, bossBarW, 16f, boss.hp, boss.maxHp, "#ff4400", "#330000")

        // Boss index tracker
        r.drawText("BOSS ${currentBossIndex + 1}/5", W - 20f, 22f,
            TextOptions(size = 9f, color = "#cc4444", align = "right"))
        // Skull icons for defeated bosses
        for (i in defeatedBosses.indices) {
            r.drawText("☠", W - 20f - (defeatedBosses.size - 1 - i) * 14f, 36f,
                TextOptions(size = 9f, color = "#ff4400", align = "right"))
        }

        r.drawSkeleton(player.skeleton, player.x, player.y, player.facing, pSkin.color, pSkin.weaponGlow)
        r.drawSkeleton(boss.skeleton, boss.x, boss.y, boss.facing, bSkin.color, bSkin.weaponGlow, 1.3f)

        damageNumbers.forEach { d ->
            r.drawDamageNumber(d["amount"] as Int, d["x"] as Float, d["y"] as Float, d["crit"] as Boolean)
        }

        drawVirtualButtons()

        // Intro countdown overlay
        if (phase == Phase.INTRO) {
            r.drawRect(0f, 0f, W, H, "#000000", 0.6f)
            val entry = bossList[currentBossIndex]
            r.drawText(entry.title, W / 2f, H * 0.35f,
                TextOptions(size = 20f, color = "#ff4400", style = "bold", shadow = "#aa2200", shadowBlur = 14f))
            r.drawText("3x HP  •  2x ATTACK", W / 2f, H * 0.50f,
                TextOptions(size = 11f, color = "#ff8866"))
            val countdown = (introTimer / 1000f).toInt().coerceAtLeast(1)
            r.drawText(countdown.toString(), W / 2f, H * 0.65f,
                TextOptions(size = 36f, color = "#ffffff", style = "bold", shadow = "#ff0000", shadowBlur = 18f))
        }

        // Round-over overlay
        if (roundOver) {
            r.drawRect(0f, 0f, W, H, "#000000", 0.55f)
            val msg = if (playerWon) "BOSS DEFEATED!" else "DEFEATED"
            val col = if (playerWon) "#ff6633" else "#ff3333"
            r.drawText(msg, W / 2f, H / 2f,
                TextOptions(size = 26f, color = col, style = "bold", shadow = col, shadowBlur = 16f))
        }
    }

    private fun drawBetween() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#1a0000", "#2a0008")
        r.drawText("BOSS DEFEATED!", W / 2f, H * 0.3f,
            TextOptions(size = 20f, color = "#ff6600", style = "bold", shadow = "#aa2200", shadowBlur = 12f))
        r.drawText("${currentBossIndex}/5 Bosses Cleared", W / 2f, H * 0.44f,
            TextOptions(size = 12f, color = "#ffaa66"))
        r.drawText("Prepare for the next boss...", W / 2f, H * 0.58f,
            TextOptions(size = 10f, color = "#888888"))
    }

    private var rewardsSaved = false

    private fun drawEndScreen() {
        val W = r.W; val H = r.H
        val isVictory = phase == Phase.VICTORY

        // Save rewards once
        if (!rewardsSaved) {
            rewardsSaved = true
            val save = SaveManager.load()
            val goldReward = defeatedBosses.size * 100 + (if (isVictory) 500 else 0)
            val gemsReward = if (isVictory) 50 else defeatedBosses.size * 5
            save.gold += goldReward
            save.gems += gemsReward
            save.totalFights += defeatedBosses.size
            save.totalWins += defeatedBosses.size
            save.totalKOs += defeatedBosses.size
            SaveManager.write(save)
        }

        r.drawGradientRect(0f, 0f, W, H, "#100000", "#200000")

        val title = if (isVictory) "BOSS RUSH COMPLETE!" else "RUN ENDED"
        val col   = if (isVictory) "#ffd700" else "#ff4444"
        r.drawText(title, W / 2f, H * 0.14f, TextOptions(size = 22f, color = col, style = "bold", shadow = col, shadowBlur = 14f))

        val goldEarned = defeatedBosses.size * 100 + (if (isVictory) 500 else 0)
        val gemsEarned = if (isVictory) 50 else defeatedBosses.size * 5
        r.drawText("Bosses Defeated: ${defeatedBosses.size}/5", W / 2f, H * 0.30f, TextOptions(size = 13f, color = "#ffcc88"))
        r.drawText("+${goldEarned}g  +${gemsEarned} Gems", W / 2f, H * 0.38f,
            TextOptions(size = 10f, color = "#88cc88", style = "bold"))

        defeatedBosses.forEachIndexed { i, id ->
            val skin = getSkinById(id)
            r.drawText("• ${skin.name}", W / 2f, H * 0.48f + i * 18f, TextOptions(size = 9f, color = "#ff8866"))
        }

        val btnW = 180f; val btnH = 40f
        val bx = W / 2f - btnW / 2f; val by = H * 0.78f
        r.drawRoundRect(bx, by, btnW, btnH, 8f,
            if (input.isMouseInRegion(bx, by, btnW, btnH)) "#220000" else "#110000", "#cc3300")
        r.drawText("MAIN MENU", W / 2f, by + 14f, TextOptions(size = 11f, color = "#ff7755", style = "bold"))
        if (input.consumeTapInRegion(bx, by, btnW, btnH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }

        val rx = W / 2f - btnW / 2f; val ry = by + btnH + 12f
        r.drawRoundRect(rx, ry, btnW, btnH, 8f,
            if (input.isMouseInRegion(rx, ry, btnW, btnH)) "#001a00" else "#000e00", "#007733")
        r.drawText("TRY AGAIN", W / 2f, ry + 14f, TextOptions(size = 11f, color = "#00bb66", style = "bold"))
        if (input.consumeTapInRegion(rx, ry, btnW, btnH) != null) {
            game.audio.play("menuSelect"); game.changeScene("bossrush")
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
                if (pressed) "#442200" else "#1a0800",
                if (pressed) "#ff6633" else "#663322")
            r.drawText(label, b.x + b.w / 2f, b.y + b.h / 2f + 5f,
                TextOptions(size = 8f, color = if (pressed) "#fff" else "#aa6644", style = "bold"))
        }
    }

    override fun cleanup() {
        if (::player.isInitialized) player.destroy()
        if (::boss.isInitialized)   boss.destroy()
    }
}

package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.SKINS
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.*

/**
 * Bracket tournament — 8 fighters, player advances through 3 rounds.
 * Tiers: regional (round 1) → national (round 2) → world (final).
 * Best tier saved to save.tournamentStats.
 */
class TournamentScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    // ── Tournament structure ───────────────────────────────────────

    private val tierNames = listOf("REGIONAL", "NATIONAL", "WORLD CHAMPION")
    private val tierColors = listOf("#44aaff", "#ff9900", "#ffd700")

    // 8 participants: index 0 = player, 1-7 = CPU
    private val participants = mutableListOf<String>()  // skin IDs
    // Bracket: 4 pairs in round 1 → 2 in semi → 1 final
    private var round = 0          // 0=Quarter 1=Semi 2=Final
    private val advancers = mutableListOf<String>()     // skin IDs advancing each round
    private var playerSkinId = ""

    private enum class Phase { BRACKET_VIEW, FIGHTING, ROUND_OVER, ELIMINATED, CHAMPION }
    private var phase = Phase.BRACKET_VIEW

    // ── Combat ─────────────────────────────────────────────────────
    private lateinit var player: Fighter
    private lateinit var enemy: Fighter
    private lateinit var ai: AI

    private val groundY get() = r.groundY
    private val arenaLeft = 0f
    private val arenaRight get() = r.W

    private var hitPauseTimer = 0f
    private val damageNumbers = mutableListOf<Map<String, Any>>()
    private var playerWon = false
    private var roundOverTimer = 0f
    private var currentOpponentId = ""

    // win streak per round
    private var matchesWon = 0

    init {
        setupBracket()
    }

    private fun setupBracket() {
        val save = SaveManager.load()
        playerSkinId = save.selectedSkin

        participants.clear()
        participants.add(playerSkinId)
        val cpuPool = SKINS.filter { it.id != playerSkinId }.shuffled().take(7)
        cpuPool.forEach { participants.add(it.id) }

        // Build initial 8-man bracket — player always at index 0, so their first match is vs index 1
        round = 0
        advancers.clear()
        advancers.addAll(participants)
        matchesWon = 0
        phase = Phase.BRACKET_VIEW
        registerButtons()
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

    private fun startNextMatch() {
        // Find player's opponent: pair up advancers, player is always index 0 in advancers
        val opponentIndex = 1.coerceAtMost(advancers.size - 1)
        if (advancers.size < 2) {
            // Player won everything
            onChampion(); return
        }
        currentOpponentId = advancers[opponentIndex]
        val save = SaveManager.load()
        val pSkin = getSkinById(save.selectedSkin)
        val eSkin = getSkinById(currentOpponentId)
        val difficulty = (0.4f + round * 0.2f).coerceAtMost(0.9f)

        if (::player.isInitialized) player.destroy()
        if (::enemy.isInitialized)  enemy.destroy()
        damageNumbers.clear()
        hitPauseTimer = 0f

        player = Fighter(FighterConfig(
            x = r.W * 0.25f, facing = 1,
            maxHp = pSkin.stats.maxHp, attack = pSkin.stats.attack,
            defense = pSkin.stats.defense, speed = pSkin.stats.speed,
            critChance = pSkin.stats.critChance, energyRegen = pSkin.stats.energyRegen,
            weaponType = pSkin.weaponType, skinId = pSkin.id
        ))
        player.soundCallback = { game.audio.play(it) }

        enemy = Fighter(FighterConfig(
            x = r.W * 0.75f, facing = -1,
            maxHp = eSkin.stats.maxHp * (1f + round * 0.3f),
            attack = eSkin.stats.attack * (1f + difficulty * 0.4f),
            defense = eSkin.stats.defense, speed = eSkin.stats.speed,
            critChance = eSkin.stats.critChance, energyRegen = eSkin.stats.energyRegen,
            weaponType = eSkin.weaponType, skinId = eSkin.id
        ))
        enemy.facing = -1
        enemy.soundCallback = { game.audio.play(it) }
        ai = AI(enemy, difficulty)

        phase = Phase.FIGHTING
    }

    // ── Update ─────────────────────────────────────────────────────

    override fun update(dt: Float) {
        when (phase) {
            Phase.BRACKET_VIEW -> updateBracket(dt)
            Phase.FIGHTING     -> updateFight(dt)
            Phase.ROUND_OVER   -> updateRoundOver(dt)
            Phase.ELIMINATED, Phase.CHAMPION -> updateEndScreen(dt)
        }
    }

    private fun updateBracket(dt: Float) {
        drawBracket()
    }

    private fun updateFight(dt: Float) {
        if (hitPauseTimer > 0f) { hitPauseTimer -= dt; drawFight(); return }

        handleInput()
        ai.update(dt, player)
        enemy.facing  = if (player.x > enemy.x) 1 else -1
        player.facing = if (enemy.x > player.x) 1 else -1
        player.update(dt, groundY, arenaLeft, arenaRight)
        enemy.update(dt, groundY, arenaLeft, arenaRight)
        checkHits()
        updateDamageNumbers(dt)

        if (enemy.isDead) {
            playerWon = true; roundOverTimer = 2000f; phase = Phase.ROUND_OVER
            matchesWon++; game.audio.play("victory")
        } else if (player.isDead) {
            playerWon = false; roundOverTimer = 2200f; phase = Phase.ROUND_OVER
        }

        drawFight()
    }

    private fun updateRoundOver(dt: Float) {
        roundOverTimer -= dt
        drawFight()
        if (roundOverTimer <= 0f) {
            if (!playerWon) {
                onEliminated(); return
            }
            // Advance bracket
            val opponentIdx = advancers.indexOf(currentOpponentId)
            if (opponentIdx != -1) advancers.removeAt(opponentIdx)
            // Simulate CPU matches for remaining pairs
            simulateCpuMatches()
            if (advancers.size <= 1 || !advancers.contains(playerSkinId)) {
                if (advancers.contains(playerSkinId)) onChampion() else onEliminated()
            } else {
                round++
                phase = Phase.BRACKET_VIEW
            }
        }
    }

    private fun updateEndScreen(dt: Float) {
        drawEndScreen()
    }

    /** CPU-vs-CPU matches for non-player pairs in this round */
    private fun simulateCpuMatches() {
        val next = mutableListOf<String>()
        // Player always advances (already removed opponent above)
        if (advancers.contains(playerSkinId)) next.add(playerSkinId)
        val others = advancers.filter { it != playerSkinId }.shuffled()
        // Pair them up and pick random winners
        var i = 0
        while (i + 1 < others.size) {
            next.add(if (Math.random() < 0.5) others[i] else others[i + 1])
            i += 2
        }
        if (i < others.size) next.add(others[i]) // bye
        advancers.clear(); advancers.addAll(next)
    }

    private fun onEliminated() {
        val tierReached = when {
            matchesWon >= 3 -> "world"
            matchesWon >= 2 -> "national"
            matchesWon >= 1 -> "regional"
            else            -> "none"
        }
        val save = SaveManager.load()
        val bestTiers = listOf("none","regional","national","world")
        val prevIdx = bestTiers.indexOf(save.tournamentStats.bestTier).coerceAtLeast(0)
        val newIdx  = bestTiers.indexOf(tierReached).coerceAtLeast(0)
        SaveManager.write(save.copy(
            tournamentStats = save.tournamentStats.copy(
                bestTier  = if (newIdx > prevIdx) tierReached else save.tournamentStats.bestTier,
                totalWins = save.tournamentStats.totalWins + matchesWon
            )
        ))
        phase = Phase.ELIMINATED
    }

    private fun onChampion() {
        val save = SaveManager.load()
        SaveManager.write(save.copy(
            tournamentStats = save.tournamentStats.copy(
                bestTier  = "world",
                totalWins = save.tournamentStats.totalWins + matchesWon
            )
        ))
        phase = Phase.CHAMPION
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
            if (dmg > 0) { r.shake(3f); game.audio.play("hit") }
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

    private fun drawBracket() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#050010", "#0a001a")
        val tierIdx = round.coerceAtMost(tierNames.size - 1)
        r.drawText("TOURNAMENT", W / 2f, H * 0.08f,
            TextOptions(size = 20f, color = "#ffd700", style = "bold", shadow = "#aa8800", shadowBlur = 10f))
        r.drawText(tierNames[tierIdx], W / 2f, H * 0.17f,
            TextOptions(size = 13f, color = tierColors[tierIdx], style = "bold"))

        // Show bracket entries
        val entryH = 36f; val entryW = 220f; val startX = W / 2f - entryW / 2f
        advancers.forEachIndexed { i, id ->
            val ey = H * 0.26f + i * (entryH + 6f)
            val isPlayer = id == playerSkinId
            val skin = getSkinById(id)
            r.drawRoundRect(startX, ey, entryW, entryH, 6f,
                if (isPlayer) "#0a0a33" else "#0a0a0a",
                if (isPlayer) "#4488ff" else "#333333")
            val label = if (isPlayer) "YOU — ${skin.name}" else skin.name
            r.drawText(label, W / 2f, ey + 14f,
                TextOptions(size = 9f, color = if (isPlayer) "#aaccff" else "#888888", style = if (isPlayer) "bold" else "normal"))
        }

        val fightBtnW = 200f; val fightBtnH = 44f
        val fbx = W / 2f - fightBtnW / 2f; val fby = H * 0.84f
        val fhov = input.isMouseInRegion(fbx, fby, fightBtnW, fightBtnH)
        r.drawRoundRect(fbx, fby, fightBtnW, fightBtnH, 10f, if (fhov) "#220033" else "#110022", "#9933ff")
        r.drawText("FIGHT!", W / 2f, fby + 17f, TextOptions(size = 14f, color = "#cc88ff", style = "bold"))
        if (input.consumeTapInRegion(fbx, fby, fightBtnW, fightBtnH) != null) {
            game.audio.play("menuSelect"); startNextMatch()
        }

        val backW = 120f; val backH = 34f
        val backX = W / 2f - backW / 2f; val backY = H * 0.93f
        val bHov = input.isMouseInRegion(backX, backY, backW, backH)
        r.drawRoundRect(backX, backY, backW, backH, 6f, if (bHov) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("EXIT", W / 2f, backY + 12f, TextOptions(size = 9f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }
    }

    private fun drawFight() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#050010", "#110025")
        r.drawRect(0f, groundY - 2f, W, 4f, "#8833cc", 0.65f)

        val pSkin = getSkinById(player.skinId)
        val eSkin = getSkinById(enemy.skinId)

        r.drawText(pSkin.name, W * 0.17f, 14f, TextOptions(size = 8f, color = "#88aaff"))
        r.drawHealthBar(16f, 18f, W * 0.34f, 13f, player.hp, player.maxHp)
        r.drawEnergyBar(16f, 34f, W * 0.34f, 5f,  player.energy, player.maxEnergy)

        r.drawText(eSkin.name, W * 0.83f, 14f, TextOptions(size = 8f, color = "#ffaaaa"))
        r.drawHealthBar(W - 16f - W * 0.34f, 18f, W * 0.34f, 13f, enemy.hp, enemy.maxHp)

        val tierIdx = round.coerceAtMost(tierNames.size - 1)
        r.drawText(tierNames[tierIdx], W / 2f, 22f,
            TextOptions(size = 10f, color = tierColors[tierIdx], style = "bold"))
        r.drawText("Match ${matchesWon + 1} / ${3 - round + matchesWon}", W / 2f, 36f,
            TextOptions(size = 8f, color = "#aaaaaa"))

        r.drawSkeleton(player.skeleton, player.x, player.y, player.facing, pSkin.color, pSkin.weaponGlow)
        r.drawSkeleton(enemy.skeleton,  enemy.x,  enemy.y,  enemy.facing,  eSkin.color, eSkin.weaponGlow)

        damageNumbers.forEach { d ->
            r.drawDamageNumber(d["amount"] as Int, d["x"] as Float, d["y"] as Float, d["crit"] as Boolean)
        }

        drawVirtualButtons()

        if (phase == Phase.ROUND_OVER) {
            r.drawRect(0f, 0f, W, H, "#000000", 0.52f)
            val msg = if (playerWon) "ROUND WON!" else "ELIMINATED"
            val col = if (playerWon) "#ffd700" else "#ff3333"
            r.drawText(msg, W / 2f, H / 2f,
                TextOptions(size = 26f, color = col, style = "bold", shadow = col, shadowBlur = 14f))
        }
    }

    private fun drawEndScreen() {
        val W = r.W; val H = r.H
        val isChamp = phase == Phase.CHAMPION
        r.drawGradientRect(0f, 0f, W, H, "#050010", "#0f001a")

        val title = if (isChamp) "WORLD CHAMPION!" else "TOURNAMENT OVER"
        val col   = if (isChamp) "#ffd700" else "#ff4444"
        r.drawText(title, W / 2f, H * 0.18f, TextOptions(size = 22f, color = col, style = "bold", shadow = col, shadowBlur = 14f))

        val tierReached = when {
            matchesWon >= 3 -> "WORLD"
            matchesWon >= 2 -> "NATIONAL"
            matchesWon >= 1 -> "REGIONAL"
            else            -> "NONE"
        }
        r.drawText("Best Tier: $tierReached", W / 2f, H * 0.36f, TextOptions(size = 13f, color = "#ccaaff"))
        r.drawText("Matches Won: $matchesWon", W / 2f, H * 0.47f, TextOptions(size = 12f, color = "#ccccff"))

        val save = SaveManager.load()
        r.drawText("Career Best: ${save.tournamentStats.bestTier.uppercase()}", W / 2f, H * 0.57f,
            TextOptions(size = 11f, color = "#888888"))

        val btnW = 180f; val btnH = 40f
        val bx = W / 2f - btnW / 2f; val by = H * 0.72f
        r.drawRoundRect(bx, by, btnW, btnH, 8f,
            if (input.isMouseInRegion(bx, by, btnW, btnH)) "#220033" else "#110022", "#aa44ff")
        r.drawText("MAIN MENU", W / 2f, by + 14f, TextOptions(size = 11f, color = "#cc88ff", style = "bold"))
        if (input.consumeTapInRegion(bx, by, btnW, btnH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }

        val rx = W / 2f - btnW / 2f; val ry = by + btnH + 12f
        r.drawRoundRect(rx, ry, btnW, btnH, 8f,
            if (input.isMouseInRegion(rx, ry, btnW, btnH)) "#001a00" else "#000e00", "#006633")
        r.drawText("PLAY AGAIN", W / 2f, ry + 14f, TextOptions(size = 11f, color = "#00cc66", style = "bold"))
        if (input.consumeTapInRegion(rx, ry, btnW, btnH) != null) {
            game.audio.play("menuSelect"); game.changeScene("tournament")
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

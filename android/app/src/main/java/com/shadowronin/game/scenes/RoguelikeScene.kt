package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.SKINS
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.*
import kotlin.random.Random

/**
 * Roguelike dungeon run: fight enemies floor by floor, harder each floor.
 * After each fight: a merchant offers 3 random buffs for gold.
 */
class RoguelikeScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    // ── State machine ──────────────────────────────────────────────
    private enum class Phase { FIGHTING, MERCHANT, RESULT }
    private var phase = Phase.FIGHTING

    // ── Run stats ──────────────────────────────────────────────────
    private var floor = 0
    private var kills = 0
    private var runGold = 0

    // ── Combat ─────────────────────────────────────────────────────
    private lateinit var player: Fighter
    private lateinit var enemy: Fighter
    private lateinit var ai: AI

    private val groundY get() = r.groundY
    private val arenaLeft = 0f
    private val arenaRight get() = r.W

    private var hitPauseTimer = 0f
    private val damageNumbers = mutableListOf<Map<String, Any>>()
    private var roundOver = false
    private var playerWon = false
    private var roundOverTimer = 0f

    // ── Player buffs accumulated this run ─────────────────────────
    private val activeBuffs = mutableListOf<String>()       // e.g. "atk+15", "def+10"
    private var bonusAttack = 0f
    private var bonusDefense = 0f
    private var bonusSpeed = 0f
    private var bonusMaxHp = 0f

    // ── Merchant shop ─────────────────────────────────────────────
    data class ShopBuff(val label: String, val desc: String, val cost: Int, val tag: String)

    private val combatBuffs = listOf(
        ShopBuff("Iron Fist",    "+15 Attack",       200, "atk+15"),
        ShopBuff("War Cry",      "+20 Attack",       200, "atk+20"),
        ShopBuff("Blade Dance",  "+10 Attack & Spd", 200, "atk+10_spd+20")
    )
    private val defenseBuffs = listOf(
        ShopBuff("Stone Skin",   "+15 Defense",      150, "def+15"),
        ShopBuff("Iron Will",    "+30 Max HP",       150, "hp+30"),
        ShopBuff("Battle Ward",  "+10 Def & HP",     150, "def+10_hp+15")
    )
    private val utilityBuffs = listOf(
        ShopBuff("Swift Steps",  "+25 Speed",        100, "spd+25"),
        ShopBuff("Focus",        "Energy Regen x1.5",100, "enrg+50"),
        ShopBuff("Lucky Strike", "+5% Crit Chance",  100, "crit+5")
    )

    private lateinit var merchantOffer: List<ShopBuff>
    private var merchantGold = 0   // gold player has during merchant phase

    init {
        registerButtons()
        nextFloor()
    }

    // ── Setup ──────────────────────────────────────────────────────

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

    private fun nextFloor() {
        floor++
        phase = Phase.FIGHTING
        roundOver = false
        playerWon = false
        damageNumbers.clear()

        val save = SaveManager.load()
        val playerSkin = getSkinById(save.selectedSkin)
        val difficulty = (0.1f + floor * 0.07f).coerceAtMost(0.95f)

        // Restore partial HP between floors (20% regen)
        val prevHp = if (::player.isInitialized) player.hp else -1f
        val prevEnergy = if (::player.isInitialized) player.energy else -1f

        if (::player.isInitialized) player.destroy()

        val baseHp = playerSkin.stats.maxHp + bonusMaxHp
        player = Fighter(FighterConfig(
            x = r.W * 0.22f, facing = 1,
            maxHp      = baseHp,
            attack     = playerSkin.stats.attack  + bonusAttack,
            defense    = playerSkin.stats.defense + bonusDefense,
            speed      = playerSkin.stats.speed   + bonusSpeed,
            critChance = playerSkin.stats.critChance,
            energyRegen = playerSkin.stats.energyRegen,
            weaponType = playerSkin.weaponType,
            skinId     = playerSkin.id
        ))

        // Carry HP/energy over (with partial regen)
        if (prevHp > 0f) {
            player.hp = (prevHp + baseHp * 0.2f).coerceAtMost(baseHp)
            player.energy = prevEnergy
        }

        player.soundCallback = { game.audio.play(it) }

        // Spawn enemy — harder each floor, boss skins every 5 floors
        val isBossFloor = floor % 5 == 0
        val pool = if (isBossFloor)
            SKINS.filter { it.tier in listOf("EPIC", "LEGENDARY") }
        else
            SKINS.filter { it.tier !in listOf("LEGENDARY") }
        val enemySkin = pool.randomOrNull() ?: SKINS[1]

        if (::enemy.isInitialized) enemy.destroy()
        enemy = Fighter(FighterConfig(
            x = r.W * 0.78f, facing = -1,
            maxHp   = enemySkin.stats.maxHp * (1f + floor * 0.18f),
            attack  = enemySkin.stats.attack  * (1f + difficulty * 0.45f),
            defense = enemySkin.stats.defense * (1f + floor * 0.05f),
            speed   = enemySkin.stats.speed,
            critChance   = enemySkin.stats.critChance,
            energyRegen  = enemySkin.stats.energyRegen,
            weaponType   = enemySkin.weaponType,
            skinId       = enemySkin.id
        ))
        enemy.facing = -1
        enemy.soundCallback = { game.audio.play(it) }
        ai = AI(enemy, difficulty)
    }

    private fun openMerchant() {
        phase = Phase.MERCHANT
        merchantGold = runGold
        // Pick one from each category randomly
        merchantOffer = listOf(
            combatBuffs.random(),
            defenseBuffs.random(),
            utilityBuffs.random()
        )
    }

    private fun applyBuff(buff: ShopBuff) {
        activeBuffs.add(buff.tag)
        val tag = buff.tag
        when {
            tag.contains("atk+15")  -> bonusAttack  += 15f
            tag.contains("atk+20")  -> bonusAttack  += 20f
            tag.contains("atk+10")  -> { bonusAttack += 10f; bonusSpeed += 20f }
            tag.contains("def+15")  -> bonusDefense += 15f
            tag.contains("hp+30")   -> bonusMaxHp   += 30f
            tag.contains("def+10_hp+15") -> { bonusDefense += 10f; bonusMaxHp += 15f }
            tag.contains("spd+25")  -> bonusSpeed   += 25f
            tag.contains("enrg+50") -> {}  // handled at player construction
            tag.contains("crit+5")  -> {}
        }
        // Apply to existing player instantly
        player.attack  += if (tag.contains("atk+15")) 15f else if (tag.contains("atk+20")) 20f else if (tag.contains("atk+10")) 10f else 0f
        player.defense += if (tag.contains("def+15")) 15f else if (tag.contains("def+10_hp+15")) 10f else 0f
        player.speed   += if (tag.contains("spd+25")) 25f else if (tag.contains("atk+10")) 20f else 0f
    }

    // ── Main update ────────────────────────────────────────────────

    override fun update(dt: Float) {
        when (phase) {
            Phase.FIGHTING -> updateFight(dt)
            Phase.MERCHANT -> updateMerchant(dt)
            Phase.RESULT   -> updateResult(dt)
        }
    }

    private fun updateFight(dt: Float) {
        if (hitPauseTimer > 0f) { hitPauseTimer -= dt; drawFight(); return }

        if (roundOver) {
            roundOverTimer -= dt
            drawFight()
            if (roundOverTimer <= 0f) {
                if (playerWon) openMerchant() else endRun(false)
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

        when {
            enemy.isDead  -> { playerWon = true;  roundOver = true; roundOverTimer = 1800f; kills++; val gold = 40 + floor * 15; runGold += gold; game.audio.play("coin") }
            player.isDead -> { playerWon = false; roundOver = true; roundOverTimer = 2200f }
        }

        drawFight()
    }

    private fun updateMerchant(dt: Float) {
        drawMerchant()
    }

    private fun updateResult(dt: Float) {
        drawResult()
    }

    // ── Input ──────────────────────────────────────────────────────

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

    // ── Hit detection ──────────────────────────────────────────────

    private fun checkHits() {
        val hit1 = Systems.checkHit(player, enemy)
        if (hit1 != null) {
            val dmg = enemy.takeDamage(hit1.damage * (player.attack / 10f), hit1.knockback, hit1.hitstun, player.x, hit1.isCrit)
            if (dmg > 0) {
                hitPauseTimer = if (hit1.isCrit) 90f else 35f
                r.shake(if (hit1.isCrit) 7f else 3f)
                damageNumbers.add(mapOf("x" to enemy.x, "y" to enemy.y - 60f, "amount" to dmg.toInt(), "crit" to hit1.isCrit, "timer" to 800f))
                game.audio.play(if (hit1.isCrit) "heavySlash" else "slash")
            }
        }
        val hit2 = Systems.checkHit(enemy, player)
        if (hit2 != null) {
            val dmg = player.takeDamage(hit2.damage * (enemy.attack / 10f), hit2.knockback, hit2.hitstun, enemy.x, hit2.isCrit)
            if (dmg > 0) { r.shake(3f); game.audio.play("hit"); input.vibrate(25) }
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

    // ── End of run ─────────────────────────────────────────────────

    private fun endRun(playerWon: Boolean) {
        phase = Phase.RESULT
        // Save best run
        val save = SaveManager.load()
        val prevBest = save.rogueStats.bestFloor
        val newBest = if (floor > prevBest) floor else prevBest
        val updated = save.copy(
            gold = save.gold + runGold,
            rogueStats = save.rogueStats.copy(
                bestFloor = newBest,
                totalRuns = save.rogueStats.totalRuns + 1,
                lastRun = com.shadowronin.game.core.LastRunData(
                    floor  = floor,
                    kills  = kills,
                    buffs  = activeBuffs.toMutableList(),
                    gold   = runGold
                )
            )
        )
        SaveManager.write(updated)
    }

    // ── Draw ───────────────────────────────────────────────────────

    private fun drawFight() {
        val W = r.W; val H = r.H
        // Background
        val bgDark = if (floor % 5 == 0) "#1a0000" else "#060010"
        val bgMid  = if (floor % 5 == 0) "#300010" else "#0e0022"
        r.drawGradientRect(0f, 0f, W, H, bgDark, bgMid)
        r.drawRect(0f, groundY - 2f, W, 4f, if (floor % 5 == 0) "#ff2200" else "#5500cc", 0.6f)

        // HUD
        val save = SaveManager.load()
        val pSkin = getSkinById(save.selectedSkin)
        val eSkin = getSkinById(enemy.skinId)

        r.drawText(pSkin.name, W * 0.18f, 14f, TextOptions(size = 8f, color = "#aaaaff"))
        r.drawHealthBar(20f, 18f, W * 0.34f, 13f, player.hp, player.maxHp)
        r.drawEnergyBar(20f, 34f, W * 0.34f, 5f,  player.energy, player.maxEnergy)

        r.drawText(eSkin.name, W * 0.82f, 14f, TextOptions(size = 8f, color = "#ffaaaa"))
        r.drawHealthBar(W - 20f - W * 0.34f, 18f, W * 0.34f, 13f, enemy.hp, enemy.maxHp)

        val floorLabel = if (floor % 5 == 0) "BOSS  FL.$floor" else "FLOOR $floor"
        r.drawText(floorLabel, W / 2f, 20f, TextOptions(size = 11f, color = if (floor % 5 == 0) "#ff6600" else "#ffcc00", style = "bold"))
        r.drawText("Gold: $runGold  Kills: $kills", W / 2f, 35f, TextOptions(size = 8f, color = "#88ccff"))

        // Fighters
        r.drawSkeleton(player.skeleton, player.x, player.y, player.facing, pSkin.color, pSkin.weaponGlow)
        r.drawSkeleton(enemy.skeleton,  enemy.x,  enemy.y,  enemy.facing,  eSkin.color,  eSkin.weaponGlow)

        damageNumbers.forEach { d ->
            r.drawDamageNumber(d["amount"] as Int, d["x"] as Float, d["y"] as Float, d["crit"] as Boolean)
        }

        drawVirtualButtons()

        // Round over overlay
        if (roundOver) {
            r.drawRect(0f, 0f, W, H, "#000000", 0.55f)
            val msg = if (playerWon) "FLOOR CLEARED!" else "YOU FELL"
            val col = if (playerWon) "#00ffcc" else "#ff3333"
            r.drawText(msg, W / 2f, H / 2f - 20f,
                TextOptions(size = 26f, color = col, style = "bold", shadow = col, shadowBlur = 14f))
            if (playerWon) {
                r.drawText("+${40 + floor * 15} Gold", W / 2f, H / 2f + 15f,
                    TextOptions(size = 14f, color = "#ffd700", style = "bold"))
            }
        }
    }

    private fun drawMerchant() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#0a0a00", "#1a1400")
        r.drawText("MERCHANT", W / 2f, H * 0.12f, TextOptions(size = 22f, color = "#ffcc44", style = "bold", shadow = "#996600", shadowBlur = 10f))
        r.drawText("Floor $floor complete  |  Gold: $merchantGold", W / 2f, H * 0.22f, TextOptions(size = 10f, color = "#ccaa44"))

        val cardW = 200f; val cardH = 100f
        val totalW = merchantOffer.size * cardW + (merchantOffer.size - 1) * 20f
        val startX = W / 2f - totalW / 2f
        val cardY = H / 2f - cardH / 2f

        merchantOffer.forEachIndexed { i, buff ->
            val cx = startX + i * (cardW + 20f)
            val canAfford = merchantGold >= buff.cost
            val hover = input.isMouseInRegion(cx, cardY, cardW, cardH)

            val bgColor = if (canAfford) (if (hover) "#2a1a00" else "#1a1200") else "#1a1a1a"
            val border  = if (canAfford) (if (hover) "#ffcc44" else "#886622") else "#444444"
            val textCol = if (canAfford) "#ffffff" else "#666666"

            r.drawRoundRect(cx, cardY, cardW, cardH, 8f, bgColor, border)
            r.drawText(buff.label, cx + cardW / 2f, cardY + 24f, TextOptions(size = 11f, color = if (canAfford) "#ffdd88" else "#555555", style = "bold"))
            r.drawText(buff.desc,  cx + cardW / 2f, cardY + 46f, TextOptions(size = 8f,  color = textCol))
            r.drawText("${buff.cost}g", cx + cardW / 2f, cardY + 66f, TextOptions(size = 9f, color = if (canAfford) "#ffd700" else "#555555", style = "bold"))

            if (canAfford && input.consumeTapInRegion(cx, cardY, cardW, cardH) != null) {
                merchantGold -= buff.cost
                runGold = merchantGold
                applyBuff(buff)
                game.audio.play("coin")
            }
        }

        // Continue button
        val contW = 180f; val contH = 40f
        val contX = W / 2f - contW / 2f; val contY = H * 0.82f
        val hover2 = input.isMouseInRegion(contX, contY, contW, contH)
        r.drawRoundRect(contX, contY, contW, contH, 8f, if (hover2) "#003322" else "#001a11", "#00cc88")
        r.drawText("CONTINUE →", W / 2f, contY + 15f, TextOptions(size = 11f, color = "#00ffcc", style = "bold"))

        if (input.consumeTapInRegion(contX, contY, contW, contH) != null) {
            game.audio.play("menuSelect")
            nextFloor()
        }

        // Acquired buffs
        if (activeBuffs.isNotEmpty()) {
            r.drawText("Buffs: ${activeBuffs.joinToString(" | ")}", W / 2f, H * 0.92f,
                TextOptions(size = 7f, color = "#888866"))
        }
    }

    private fun drawResult() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#000005", "#0a0005")
        r.drawText("RUN OVER", W / 2f, H * 0.18f, TextOptions(size = 28f, color = "#ff4444", style = "bold", shadow = "#cc0000", shadowBlur = 16f))

        r.drawText("Floors Cleared: $floor",     W / 2f, H * 0.38f, TextOptions(size = 13f, color = "#ccccff"))
        r.drawText("Enemies Slain: $kills",       W / 2f, H * 0.48f, TextOptions(size = 13f, color = "#ccccff"))
        r.drawText("Gold Earned: $runGold",       W / 2f, H * 0.58f, TextOptions(size = 13f, color = "#ffd700"))
        if (activeBuffs.isNotEmpty()) {
            r.drawText("Buffs Used: ${activeBuffs.size}", W / 2f, H * 0.68f, TextOptions(size = 10f, color = "#aaaaaa"))
        }

        val btnW = 180f; val btnH = 40f
        val btnX = W / 2f - btnW / 2f; val btnY = H * 0.80f
        val hover = input.isMouseInRegion(btnX, btnY, btnW, btnH)
        r.drawRoundRect(btnX, btnY, btnW, btnH, 8f, if (hover) "#220011" else "#110008", "#cc44ff")
        r.drawText("MAIN MENU", W / 2f, btnY + 14f, TextOptions(size = 11f, color = "#dd88ff", style = "bold"))

        if (input.consumeTapInRegion(btnX, btnY, btnW, btnH) != null) {
            game.audio.play("menuSelect")
            game.changeScene("menu")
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

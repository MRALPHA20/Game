package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.*

/**
 * Interactive tutorial — teaches basic controls step-by-step.
 * Arrows point to buttons; player must use the correct button to advance.
 */
class TutorialScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private data class TutorialStep(
        val title: String,
        val instruction: String,
        val targetButton: String,
        val actionToPerform: String,
        val completionMsg: String
    )

    private val steps = listOf(
        TutorialStep("MOVE RIGHT",   "Tap the RIGHT button to walk forward.",    "right",   "press", "Great! You're moving!"),
        TutorialStep("MOVE LEFT",    "Tap the LEFT button to walk backward.",    "left",    "press", "Nice footwork!"),
        TutorialStep("JUMP",         "Tap JUMP to leap into the air.",           "jump",    "press", "Into the air!"),
        TutorialStep("LIGHT ATTACK", "Tap ATK to perform a fast light attack.",  "light",   "press", "Quick slash!"),
        TutorialStep("HEAVY ATTACK", "Tap HVY for a powerful heavy strike.",     "heavy",   "press", "Powerful!"),
        TutorialStep("BLOCK",        "Hold BLK to defend against attacks.",      "block",   "hold",  "Strong defense!"),
        TutorialStep("DODGE",        "Tap DDG to dodge out of danger.",          "dodge",   "press", "Swift evasion!"),
        TutorialStep("SPECIAL",      "Tap SP to unleash your special move!",     "special", "press", "INCREDIBLE!")
    )

    private var stepIndex = 0
    private var stepComplete = false
    private var completeTimer = 0f
    private var time = 0f

    private lateinit var player: Fighter
    private lateinit var dummy: Fighter

    private val groundY get() = r.groundY
    private val arenaLeft = 0f
    private val arenaRight get() = r.W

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
            x = r.W * 0.28f, facing = 1,
            maxHp = skin.stats.maxHp, attack = skin.stats.attack,
            defense = skin.stats.defense, speed = skin.stats.speed,
            critChance = skin.stats.critChance, energyRegen = skin.stats.energyRegen,
            weaponType = skin.weaponType, skinId = skin.id
        ))
        player.soundCallback = { game.audio.play(it) }
        val dSkin = getSkinById("brawler")
        dummy = Fighter(FighterConfig(
            x = r.W * 0.72f, facing = -1,
            maxHp = 99999f, attack = 0f, defense = 0f, speed = 0f,
            weaponType = dSkin.weaponType, skinId = dSkin.id
        ))
    }

    override fun update(dt: Float) {
        time += dt
        player.hp = player.maxHp

        if (completeTimer > 0f) {
            completeTimer -= dt
            if (completeTimer <= 0f) {
                stepComplete = false
                if (stepIndex < steps.size - 1) {
                    stepIndex++
                } else {
                    val save = SaveManager.load()
                    SaveManager.write(save.copy(tutorialComplete = true))
                    game.changeScene("menu")
                    return
                }
            }
        }

        player.update(dt, groundY, arenaLeft, arenaRight)
        dummy.update(dt, groundY, arenaLeft, arenaRight)

        if (!stepComplete) checkStepCompletion()
        drawScene()
    }

    private fun checkStepCompletion() {
        val step = steps[stepIndex]
        val completed = when (step.actionToPerform) {
            "press" -> input.isButtonJustPressed(step.targetButton)
            "hold"  -> input.isButtonPressed(step.targetButton)
            else    -> false
        }
        if (completed) {
            triggerPlayerAction(step.targetButton)
            stepComplete = true; completeTimer = 1400f
            game.audio.play("chime"); input.vibrate(30)
        }
    }

    private fun triggerPlayerAction(btn: String) {
        when (btn) {
            "right"   -> player.moveRight(16f)
            "left"    -> player.moveLeft(16f)
            "jump"    -> player.jump()
            "light"   -> player.startAttack(LIGHT_PUNCH)
            "heavy"   -> player.startAttack(HEAVY_PUNCH)
            "special" -> player.startAttack(SPECIAL_MOVE)
            "block"   -> player.startBlock()
            "dodge"   -> player.startDodge()
        }
    }

    private fun drawScene() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#020610", "#060d1a")
        r.drawRect(0f, groundY - 2f, W, 3f, "#334466", 0.5f)

        val save = SaveManager.load()
        val pSkin = getSkinById(player.skinId)
        r.drawSkeleton(player.skeleton, player.x, player.y, player.facing, pSkin.color, pSkin.weaponGlow)
        r.drawSkeleton(dummy.skeleton, dummy.x, dummy.y, dummy.facing, "#555566", null)

        r.drawText("TUTORIAL ${stepIndex + 1}/${steps.size}", W / 2f, 22f,
            TextOptions(size = 10f, color = "#88aacc", style = "bold"))

        steps.forEachIndexed { i, _ ->
            val dotX = W / 2f - steps.size * 9f / 2f + i * 9f
            r.drawCircle(dotX, 34f, if (i == stepIndex) 5f else 4f,
                if (i < stepIndex) "#44cc88" else if (i == stepIndex) "#4488ff" else "#333355")
        }

        val step = steps[stepIndex]
        if (!stepComplete) {
            r.drawRoundRect(W * 0.08f, H * 0.10f, W * 0.84f, 52f, 8f, "#0a0f1a", "#4488ff", 0.9f)
            r.drawText(step.title, W / 2f, H * 0.10f + 16f,
                TextOptions(size = 12f, color = "#88aaff", style = "bold"))
            r.drawText(step.instruction, W / 2f, H * 0.10f + 34f,
                TextOptions(size = 8f, color = "#aaaacc"))

            val tb = input.buttons[step.targetButton]
            if (tb != null) {
                val bounce = kotlin.math.sin(time * 0.005f).toFloat() * 6f
                r.drawText("▼", tb.x + tb.w / 2f, tb.y - 18f + bounce,
                    TextOptions(size = 16f, color = "#ffd700", style = "bold", shadow = "#aa8800", shadowBlur = 6f))
                r.drawRoundRect(tb.x - 3f, tb.y - 3f, tb.w + 6f, tb.h + 6f, 10f, "#1a2200", "#ffd700", 0.5f)
            }
        } else {
            r.drawRoundRect(W * 0.15f, H * 0.12f, W * 0.7f, 50f, 10f, "#001a08", "#44cc88", 0.95f)
            r.drawText(step.completionMsg, W / 2f, H * 0.12f + 18f,
                TextOptions(size = 14f, color = "#44ff88", style = "bold", shadow = "#22aa44", shadowBlur = 8f))
            r.drawText("Keep going!", W / 2f, H * 0.12f + 36f, TextOptions(size = 8f, color = "#88ccaa"))
        }

        drawVirtualButtons(if (!stepComplete) step.targetButton else null)

        val skipW = 100f; val skipH = 28f; val skipX = W - skipW - 12f; val skipY = H * 0.56f
        r.drawRoundRect(skipX, skipY, skipW, skipH, 6f,
            if (input.isMouseInRegion(skipX, skipY, skipW, skipH)) "#111111" else "#080808", "#444444")
        r.drawText("SKIP", skipX + skipW / 2f, skipY + 10f, TextOptions(size = 8f, color = "#666666"))
        if (input.consumeTapInRegion(skipX, skipY, skipW, skipH) != null) {
            val s = SaveManager.load()
            SaveManager.write(s.copy(tutorialComplete = true))
            game.changeScene("menu")
        }
    }

    private fun drawVirtualButtons(highlightBtn: String?) {
        val labels = mapOf("left" to "◄", "right" to "►", "jump" to "↑",
            "light" to "ATK", "heavy" to "HVY", "special" to "SP",
            "block" to "BLK", "dodge" to "DDG")
        labels.forEach { (name, label) ->
            val b = input.buttons[name] ?: return@forEach
            val pressed = input.isButtonPressed(name)
            val isTarget = name == highlightBtn
            r.drawRoundRect(b.x, b.y, b.w, b.h, 8f,
                when { pressed -> "#224422"; isTarget -> "#1a2200"; else -> "#0d1108" },
                when { pressed -> "#44cc88"; isTarget -> "#ffd700"; else -> "#224433" })
            r.drawText(label, b.x + b.w / 2f, b.y + b.h / 2f + 5f,
                TextOptions(size = 8f,
                    color = when { pressed -> "#aaffcc"; isTarget -> "#ffd700"; else -> "#446655" },
                    style = "bold"))
        }
    }

    override fun cleanup() {
        if (::player.isInitialized) player.destroy()
        if (::dummy.isInitialized)  dummy.destroy()
    }
}

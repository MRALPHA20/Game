package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.getSkinById
import com.shadowronin.game.fighter.*

/**
 * Dojo practice mode: shows combo sequences to input with on-screen buttons.
 * Tracks progress through sequence and shows success/fail states.
 */
class DojoScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    // ── Combo lesson data ──────────────────────────────────────────
    private data class ComboLesson(
        val name: String,
        val desc: String,
        val sequence: List<String>,   // button names: "light","heavy","special","jump","dodge","block"
        val reward: String
    )

    private val lessons = listOf(
        ComboLesson("Basic Slash",    "A simple two-hit slice.",           listOf("light","light"),                          "Foundation combo"),
        ComboLesson("Quick Combo",    "Fast three-punch chain.",            listOf("light","light","heavy"),                  "Standard combo"),
        ComboLesson("Rising Strike",  "Jump then slam down hard.",          listOf("jump","heavy"),                           "Air strike"),
        ComboLesson("Dodge Counter",  "Evade and immediately counter.",     listOf("dodge","light","light"),                  "Counter attack"),
        ComboLesson("Energy Burst",   "Save energy then unleash special.",  listOf("block","block","special"),                "Special cancel"),
        ComboLesson("Full Chain",     "Complete five-hit finishing combo.",  listOf("light","light","heavy","light","special"),"Master combo")
    )

    private var currentLessonIndex = 0
    private var stepIndex = 0
    private var feedback = ""       // "success", "fail", ""
    private var feedbackTimer = 0f
    private var lessonComplete = false
    private var completedLessons = mutableSetOf<Int>()

    // ── Dummy fighter for visual ───────────────────────────────────
    private lateinit var player: Fighter
    private lateinit var dummy: Fighter

    private val groundY get() = r.groundY
    private val arenaLeft = 0f
    private val arenaRight get() = r.W

    // ── Input window ───────────────────────────────────────────────
    private var inputWindowTimer = 0f
    private val inputWindow = 1800f   // ms to complete entire combo

    init {
        registerButtons()
        spawnFighters()
    }

    private fun registerButtons() {
        val W = r.W; val H = r.H
        val pad = 12f; val btnW = 70f; val btnH = 50f; val baseY = H - btnH - pad
        input.registerButton("light",   W - pad * 3 - btnW * 2,  baseY, btnW, btnH)
        input.registerButton("heavy",   W - pad * 2 - btnW,      baseY, btnW, btnH)
        input.registerButton("special", W - pad,                  baseY - btnH - 8f, btnW, btnH)
        input.registerButton("jump",    W - pad * 4 - btnW * 3,  baseY - btnH - 8f, btnW, btnH)
        input.registerButton("block",   W / 2f - btnW / 2f,      baseY, btnW, btnH)
        input.registerButton("dodge",   W / 2f - btnW / 2f,      baseY - btnH - 8f, btnW, btnH)
    }

    private fun spawnFighters() {
        if (::player.isInitialized) player.destroy()
        if (::dummy.isInitialized)  dummy.destroy()

        val save = SaveManager.load()
        val skin = getSkinById(save.selectedSkin)
        player = Fighter(FighterConfig(
            x = r.W * 0.3f, facing = 1,
            maxHp = skin.stats.maxHp, attack = skin.stats.attack,
            defense = skin.stats.defense, speed = skin.stats.speed,
            critChance = skin.stats.critChance, energyRegen = skin.stats.energyRegen,
            weaponType = skin.weaponType, skinId = skin.id
        ))
        player.soundCallback = { game.audio.play(it) }

        val dummySkin = getSkinById("brawler")
        dummy = Fighter(FighterConfig(
            x = r.W * 0.7f, facing = -1,
            maxHp = 99999f, attack = 0f, defense = 0f, speed = 0f,
            weaponType = dummySkin.weaponType, skinId = dummySkin.id
        ))
        // Dummy never attacks
    }

    // ── Update ─────────────────────────────────────────────────────

    override fun update(dt: Float) {
        player.update(dt, groundY, arenaLeft, arenaRight)
        dummy.update(dt, groundY, arenaLeft, arenaRight)

        if (feedbackTimer > 0f) {
            feedbackTimer -= dt
            if (feedbackTimer <= 0f && !lessonComplete) {
                feedback = ""
                stepIndex = 0
                inputWindowTimer = 0f
            }
        }

        if (!lessonComplete && feedback.isEmpty()) {
            handleComboInput(dt)
        }

        drawScene()
    }

    private fun handleComboInput(dt: Float) {
        val lesson = lessons[currentLessonIndex]
        val expectedBtn = lesson.sequence.getOrNull(stepIndex) ?: return

        val actionButtons = listOf("light","heavy","special","jump","block","dodge")
        val anyPressed = actionButtons.firstOrNull { input.isButtonJustPressed(it) }

        if (anyPressed != null) {
            if (inputWindowTimer <= 0f) inputWindowTimer = inputWindow

            if (anyPressed == expectedBtn) {
                stepIndex++
                game.audio.play("menuSelect")
                triggerPlayerMove(expectedBtn)

                if (stepIndex >= lesson.sequence.size) {
                    // Combo complete!
                    lessonComplete = true
                    feedback = "success"
                    feedbackTimer = 2200f
                    completedLessons.add(currentLessonIndex)
                    game.audio.play("victory")
                    input.vibrate(40)
                }
            } else {
                // Wrong button
                feedback = "fail"
                feedbackTimer = 1200f
                stepIndex = 0
                inputWindowTimer = 0f
                game.audio.play("hit")
            }
        }

        // Input window expired
        if (inputWindowTimer > 0f) {
            inputWindowTimer -= dt
            if (inputWindowTimer <= 0f && stepIndex > 0) {
                feedback = "fail"
                feedbackTimer = 1000f
                stepIndex = 0
            }
        }
    }

    private fun triggerPlayerMove(btn: String) {
        when (btn) {
            "light"   -> player.startAttack(LIGHT_PUNCH)
            "heavy"   -> player.startAttack(HEAVY_PUNCH)
            "special" -> player.startAttack(SPECIAL_MOVE)
            "jump"    -> player.jump()
            "dodge"   -> player.startDodge()
            "block"   -> { player.startBlock(); player.stopBlock() }
        }
    }

    // ── Drawing ────────────────────────────────────────────────────

    private fun drawScene() {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#020510", "#080a18")
        r.drawRect(0f, groundY - 2f, W, 4f, "#224488", 0.5f)

        val save = SaveManager.load()
        val pSkin = getSkinById(player.skinId)
        val dSkin = getSkinById(dummy.skinId)

        r.drawSkeleton(player.skeleton, player.x, player.y, player.facing, pSkin.color, pSkin.weaponGlow)
        r.drawSkeleton(dummy.skeleton,  dummy.x,  dummy.y,  dummy.facing,  "#555566", null)

        // DOJO header
        r.drawText("DOJO", W / 2f, 24f, TextOptions(size = 18f, color = "#88ccff", style = "bold"))

        // Lesson tabs
        val tabW = (W - 20f - (lessons.size - 1) * 4f) / lessons.size
        lessons.forEachIndexed { i, lesson ->
            val tx = 10f + i * (tabW + 4f)
            val ty = 38f
            val active = i == currentLessonIndex
            val done   = i in completedLessons
            r.drawRoundRect(tx, ty, tabW, 22f, 4f,
                if (active) "#1a2244" else if (done) "#0a1a0a" else "#0a0a0a",
                if (active) "#4488ff" else if (done) "#44aa44" else "#333355")
            r.drawText(if (done) "✓" else "${i + 1}", tx + tabW / 2f, ty + 10f,
                TextOptions(size = 7f, color = if (active) "#88ccff" else if (done) "#44cc44" else "#555577"))
            if (input.consumeTapInRegion(tx, ty, tabW, 22f) != null) {
                currentLessonIndex = i
                resetLesson()
            }
        }

        // Lesson info
        val lesson = lessons[currentLessonIndex]
        r.drawText(lesson.name, W / 2f, H * 0.16f,
            TextOptions(size = 12f, color = "#ffffff", style = "bold"))
        r.drawText(lesson.desc, W / 2f, H * 0.22f,
            TextOptions(size = 8f, color = "#8888aa"))

        // Combo sequence display
        val seqY = H * 0.28f
        val btnLabels = mapOf("light" to "ATK", "heavy" to "HVY", "special" to "SP",
            "jump" to "↑", "block" to "BLK", "dodge" to "DDG")
        val btnColors = mapOf("light" to "#4488ff", "heavy" to "#ff6644", "special" to "#cc44ff",
            "jump" to "#44ffcc", "block" to "#ffcc44", "dodge" to "#aaaaff")

        val seqStepW = 44f; val seqGap = 10f
        val totalSeqW = lesson.sequence.size * seqStepW + (lesson.sequence.size - 1) * seqGap
        val seqStartX = W / 2f - totalSeqW / 2f

        lesson.sequence.forEachIndexed { i, btn ->
            val sx = seqStartX + i * (seqStepW + seqGap)
            val done = i < stepIndex
            val active = i == stepIndex
            val col = btnColors[btn] ?: "#ffffff"

            r.drawRoundRect(sx, seqY, seqStepW, seqStepW, 6f,
                if (done) "#0a1a0a" else if (active) "#1a0033" else "#0a0a0a",
                if (done) "#44cc44" else if (active) col else "#333333")
            r.drawText(btnLabels[btn] ?: btn, sx + seqStepW / 2f, seqY + 15f,
                TextOptions(size = 7f, color = if (done) "#44cc44" else if (active) col else "#555555", style = "bold"))

            // Arrow between steps
            if (i < lesson.sequence.size - 1) {
                r.drawText("→", sx + seqStepW + seqGap / 2f, seqY + 13f,
                    TextOptions(size = 8f, color = "#444466"))
            }
        }

        // Progress label
        r.drawText("Step ${stepIndex + 1} / ${lesson.sequence.size}", W / 2f, seqY + seqStepW + 14f,
            TextOptions(size = 8f, color = "#888899"))

        // Feedback
        when (feedback) {
            "success" -> {
                r.drawRoundRect(W / 2f - 110f, H * 0.46f, 220f, 50f, 8f, "#001a00", "#44cc44")
                r.drawText("PERFECT!", W / 2f, H * 0.46f + 18f,
                    TextOptions(size = 16f, color = "#44ff88", style = "bold", shadow = "#22aa44", shadowBlur = 8f))
                r.drawText(lesson.reward, W / 2f, H * 0.46f + 36f, TextOptions(size = 8f, color = "#88ccaa"))
            }
            "fail" -> {
                r.drawRoundRect(W / 2f - 100f, H * 0.46f, 200f, 44f, 8f, "#1a0000", "#cc4444")
                r.drawText("WRONG BUTTON!", W / 2f, H * 0.46f + 16f,
                    TextOptions(size = 12f, color = "#ff6666", style = "bold"))
            }
        }

        // Next lesson / retry buttons
        if (lessonComplete) {
            val nxtW = 160f; val nxtH = 38f
            val nxtX = W / 2f - nxtW / 2f; val nxtY = H * 0.60f
            val nxtHov = input.isMouseInRegion(nxtX, nxtY, nxtW, nxtH)
            r.drawRoundRect(nxtX, nxtY, nxtW, nxtH, 8f, if (nxtHov) "#002211" else "#001108", "#009955")
            r.drawText(if (currentLessonIndex < lessons.size - 1) "NEXT LESSON" else "COMPLETE!", W / 2f, nxtY + 14f,
                TextOptions(size = 10f, color = "#00dd77", style = "bold"))
            if (input.consumeTapInRegion(nxtX, nxtY, nxtW, nxtH) != null) {
                game.audio.play("menuSelect")
                if (currentLessonIndex < lessons.size - 1) {
                    currentLessonIndex++
                    resetLesson()
                } else {
                    game.changeScene("menu")
                }
            }
        }

        // Reset current lesson
        val resetW = 100f; val resetH = 30f
        val resetX = W - resetW - 14f; val resetY = H * 0.62f
        r.drawRoundRect(resetX, resetY, resetW, resetH, 6f,
            if (input.isMouseInRegion(resetX, resetY, resetW, resetH)) "#1a1a00" else "#0a0a00", "#888800")
        r.drawText("RETRY", resetX + resetW / 2f, resetY + 11f, TextOptions(size = 8f, color = "#cccc44"))
        if (input.consumeTapInRegion(resetX, resetY, resetW, resetH) != null) {
            game.audio.play("menuSelect"); resetLesson()
        }

        // Virtual buttons
        drawVirtualButtons(lesson.sequence.getOrNull(stepIndex))

        // Back
        val backW = 80f; val backH = 30f
        val backX = 14f; val backY = H * 0.62f
        r.drawRoundRect(backX, backY, backW, backH, 6f,
            if (input.isMouseInRegion(backX, backY, backW, backH)) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("◄ BACK", backX + backW / 2f, backY + 11f, TextOptions(size = 8f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }
    }

    private fun drawVirtualButtons(highlightBtn: String?) {
        val labels = mapOf("light" to "ATK", "heavy" to "HVY", "special" to "SP",
            "jump" to "↑", "block" to "BLK", "dodge" to "DDG")
        val highlight = mapOf("light" to "#4488ff", "heavy" to "#ff6644", "special" to "#cc44ff",
            "jump" to "#44ffcc", "block" to "#ffcc44", "dodge" to "#aaaaff")

        labels.forEach { (name, label) ->
            val b = input.buttons[name] ?: return@forEach
            val pressed = input.isButtonPressed(name)
            val isNext = name == highlightBtn
            val col = highlight[name] ?: "#88aaff"

            r.drawRoundRect(b.x, b.y, b.w, b.h, 8f,
                when { pressed -> "#334466"; isNext -> "#1a1a33"; else -> "#111133" },
                when { pressed -> "#88aaff"; isNext -> col; else -> "#334466" })
            if (isNext) r.drawCircle(b.x + b.w / 2f, b.y - 8f, 4f, col)
            r.drawText(label, b.x + b.w / 2f, b.y + b.h / 2f + 5f,
                TextOptions(size = 8f, color = if (pressed) "#fff" else if (isNext) col else "#8888aa", style = "bold"))
        }
    }

    private fun resetLesson() {
        stepIndex = 0; feedback = ""; feedbackTimer = 0f
        lessonComplete = false; inputWindowTimer = 0f
        spawnFighters()
    }

    override fun cleanup() {
        if (::player.isInitialized) player.destroy()
        if (::dummy.isInitialized)  dummy.destroy()
    }
}

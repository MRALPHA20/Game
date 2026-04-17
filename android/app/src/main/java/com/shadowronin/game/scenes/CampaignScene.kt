package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import com.shadowronin.game.data.SKINS
import com.shadowronin.game.data.getSkinById

/**
 * Chapter/stage-based campaign progression.
 * Reads from save.campaign and transitions to fight scene.
 */
class CampaignScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    // ── Campaign data ──────────────────────────────────────────────
    private data class StageInfo(
        val chapter: Int, val stage: Int, val title: String,
        val desc: String, val enemyId: String, val difficulty: Float,
        val goldReward: Int, val xpReward: Int
    )

    private val chapters: Map<Int, List<StageInfo>> = buildChapters()

    private fun buildChapters(): Map<Int, List<StageInfo>> {
        val pool = SKINS.map { it.id }
        val map = mutableMapOf<Int, List<StageInfo>>()
        for (ch in 1..8) {
            val stages = mutableListOf<StageInfo>()
            for (st in 1..5) {
                val enemyIdx = ((ch - 1) * 5 + st - 1) % pool.size
                stages.add(StageInfo(
                    chapter     = ch,
                    stage       = st,
                    title       = "Chapter $ch — Stage $st",
                    desc        = chapterDesc(ch, st),
                    enemyId     = pool[enemyIdx],
                    difficulty  = ((ch - 1) * 5 + st - 1) / 40f,
                    goldReward  = 50 + ch * 20 + st * 10,
                    xpReward    = 40 + ch * 15 + st * 8
                ))
            }
            map[ch] = stages
        }
        return map
    }

    private fun chapterDesc(ch: Int, st: Int): String {
        val chTitles = mapOf(
            1 to "The Awakening", 2 to "Valley of Shadows", 3 to "Iron Citadel",
            4 to "Void Shrine", 5 to "Dragon's Peak", 6 to "Phantom Realm",
            7 to "Ancient Ruin", 8 to "Shadow Throne"
        )
        return "${chTitles[ch] ?: "Unknown"} — Stage $st"
    }

    // ── State ──────────────────────────────────────────────────────
    private var scrollY = 0f
    private var selectedChapter = 1
    private var selectedStage = 1

    // Pending fight configuration — read by Game on scene switch
    var pendingFightConfig: FightConfig? = null

    init {
        val save = SaveManager.load()
        selectedChapter = save.campaign.currentChapter
        selectedStage   = save.campaign.currentStage
    }

    override fun update(dt: Float) {
        val save = SaveManager.load()
        drawScreen(save)
        handleScroll()
    }

    private fun handleScroll() {
        val dy = input.dragDeltaY
        if (kotlin.math.abs(dy) > 2f) {
            scrollY -= dy
            scrollY = scrollY.coerceIn(0f, ((chapters.size - 1) * 220f).coerceAtLeast(0f))
        }
    }

    private fun drawScreen(save: com.shadowronin.game.core.SaveData) {
        val W = r.W; val H = r.H

        // Background
        r.drawGradientRect(0f, 0f, W, H, "#050008", "#0a0018")

        // Header
        r.drawText("CAMPAIGN", W / 2f, 28f,
            TextOptions(size = 20f, color = "#ffffff", style = "bold", shadow = "#4400aa", shadowBlur = 12f))
        val pSkin = getSkinById(save.selectedSkin)
        r.drawText("Playing as: ${pSkin.name}", W / 2f, 46f, TextOptions(size = 8f, color = "#8888cc"))

        // Chapter list
        val chapterY = 65f
        val chapterH = 200f; val chapterGap = 20f
        val completed = save.campaign.stagesCompleted

        chapters.entries.sortedBy { it.key }.forEachIndexed { ci, (ch, stages) ->
            val cy = chapterY + ci * (chapterH + chapterGap) - scrollY
            if (cy + chapterH < 0f || cy > H) return@forEachIndexed

            val chTitle = "Chapter $ch — ${chapterDesc(ch, 1).substringBefore(" —")}"
            val chColor = if (ch < save.campaign.currentChapter) "#555577"
                          else if (ch == save.campaign.currentChapter) "#aaaaff"
                          else "#333355"
            r.drawRoundRect(10f, cy, W - 20f, chapterH, 8f, "#0a0015", chColor, 0.8f)
            r.drawText(chTitle, W / 2f, cy + 18f,
                TextOptions(size = 11f, color = if (ch == save.campaign.currentChapter) "#ffffff" else "#888899", style = "bold"))

            // Stages row
            val stageW = (W - 40f - 4 * 8f) / 5f
            stages.forEachIndexed { si, stageInfo ->
                val sx = 20f + si * (stageW + 8f)
                val sy = cy + 32f
                val stageKey = "${ch}_${si + 1}"
                val isCompleted = stageKey in completed
                val isCurrent = ch == save.campaign.currentChapter && (si + 1) == save.campaign.currentStage
                val isLocked = ch > save.campaign.currentChapter ||
                               (ch == save.campaign.currentChapter && (si + 1) > save.campaign.currentStage)

                val bg = when {
                    isCompleted -> "#0a1a00"
                    isCurrent   -> "#1a0033"
                    isLocked    -> "#0a0a0a"
                    else        -> "#0f0f1a"
                }
                val border = when {
                    isCompleted -> "#44cc44"
                    isCurrent   -> "#cc44ff"
                    isLocked    -> "#222222"
                    else        -> "#333366"
                }

                r.drawRoundRect(sx, sy, stageW, 110f, 6f, bg, border)
                r.drawText("ST.${si + 1}", sx + stageW / 2f, sy + 16f,
                    TextOptions(size = 8f, color = if (isLocked) "#444444" else "#ccccff", style = "bold"))
                r.drawText(if (isCompleted) "DONE" else if (isCurrent) "PLAY" else if (isLocked) "LOCK" else "...",
                    sx + stageW / 2f, sy + 34f,
                    TextOptions(size = 7f, color = border))
                if (!isLocked) {
                    r.drawText("+${stageInfo.goldReward}g", sx + stageW / 2f, sy + 52f,
                        TextOptions(size = 7f, color = "#ffd700"))
                    r.drawText("+${stageInfo.xpReward}xp", sx + stageW / 2f, sy + 66f,
                        TextOptions(size = 7f, color = "#88aaff"))
                }

                // Tap on available stage
                if (!isLocked && input.consumeTapInRegion(sx, sy, stageW, 110f) != null) {
                    selectedChapter = ch
                    selectedStage = si + 1
                    startStage(stageInfo)
                }
            }
        }

        // Back button
        val backW = 120f; val backH = 36f
        val backX = 20f; val backY = H - backH - 10f
        r.drawRoundRect(backX, backY, backW, backH, 6f,
            if (input.isMouseInRegion(backX, backY, backW, backH)) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("◄ BACK", backX + backW / 2f, backY + 13f, TextOptions(size = 9f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }
    }

    private fun startStage(stage: StageInfo) {
        // Write current stage to save, set up fight config via FightScene
        val save = SaveManager.load()
        SaveManager.write(save.copy(
            campaign = save.campaign.copy(
                currentChapter = stage.chapter,
                currentStage   = stage.stage
            )
        ))
        game.audio.play("menuSelect")
        // Store config for FightScene to pick up on next frame
        pendingFightConfig = FightConfig(
            playerSkinId    = save.selectedSkin,
            enemySkinId     = stage.enemyId,
            enemyDifficulty = stage.difficulty,
            mode    = "campaign",
            chapter = stage.chapter,
            stage   = stage.stage
        )
        game.changeScene("fight")
    }

    override fun cleanup() {}
}

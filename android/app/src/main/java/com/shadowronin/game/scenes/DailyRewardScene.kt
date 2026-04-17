package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Daily reward scene — login streak, 7-day calendar, claim button.
 */
class DailyRewardScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private val today: String
        get() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    // 7-day reward schedule (day → reward description + amount)
    private data class DayReward(val day: Int, val label: String, val amount: Int, val type: String)
    private val weekRewards = listOf(
        DayReward(1, "Gold",     100,  "gold"),
        DayReward(2, "Gems",     10,   "gems"),
        DayReward(3, "Gold",     200,  "gold"),
        DayReward(4, "Gems",     20,   "gems"),
        DayReward(5, "Gold",     350,  "gold"),
        DayReward(6, "Gems",     35,   "gems"),
        DayReward(7, "BIG GEMS", 100,  "gems")
    )

    private var claimedThisSession = false
    private var claimAnim = 0f

    override fun update(dt: Float) {
        if (claimAnim > 0f) claimAnim -= dt
        val save = SaveManager.load()
        drawScene(save)
    }

    private fun drawScene(save: com.shadowronin.game.core.SaveData) {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#060010", "#100020")

        // Stars background
        for (i in 0..19) {
            val sx = ((i * 167 + 43) % W.toInt()).toFloat()
            val sy = ((i * 113 + 27) % H.toInt()).toFloat()
            r.drawCircle(sx, sy, 1.5f, "#ffffff", 0.1f + (i % 5) * 0.04f)
        }

        r.drawText("DAILY REWARDS", W / 2f, 30f,
            TextOptions(size = 20f, color = "#ffd700", style = "bold", shadow = "#aa8800", shadowBlur = 12f))

        // Streak info
        val streak = save.loginStreak.currentStreak
        r.drawText("Login Streak: $streak day${if (streak != 1) "s" else ""}", W / 2f, 50f,
            TextOptions(size = 10f, color = "#ffcc44", style = "bold"))
        if (streak >= 7) {
            r.drawText("🔥 7-day streak bonus active!", W / 2f, 66f,
                TextOptions(size = 8f, color = "#ff6644"))
        }

        // 7-day calendar grid
        val colCount = 7
        val cellW = (W - 24f - (colCount - 1) * 6f) / colCount
        val cellH = 90f
        val gridX = 12f; val gridY = 80f

        val todayDay = ((streak - 1) % 7) + 1   // 1-indexed current day in week cycle
        val alreadyClaimed = save.loginStreak.lastLoginDate == today

        weekRewards.forEachIndexed { i, reward ->
            val cx = gridX + i * (cellW + 6f)
            val isToday  = reward.day == todayDay
            val isPast   = reward.day < todayDay
            val isFuture = reward.day > todayDay
            val claimed  = isPast || (isToday && alreadyClaimed)

            val bg = when {
                isToday && !alreadyClaimed -> "#1a1000"
                claimed   -> "#0a1a0a"
                else      -> "#0a0a0a"
            }
            val border = when {
                isToday && !alreadyClaimed -> "#ffd700"
                claimed   -> "#44cc44"
                else      -> "#333355"
            }

            r.drawRoundRect(cx, gridY, cellW, cellH, 6f, bg, border, if (isToday) 1f else 0.8f)

            // Day number
            r.drawText("DAY ${reward.day}", cx + cellW / 2f, gridY + 14f,
                TextOptions(size = 7f, color = when { claimed -> "#44cc44"; isToday -> "#ffd700"; else -> "#555577" }, style = "bold"))

            // Reward icon
            val iconText = if (reward.type == "gems") "💎" else "🪙"
            r.drawText(iconText, cx + cellW / 2f, gridY + 38f,
                TextOptions(size = 14f, color = if (claimed) "#888888" else if (isToday) "#ffd700" else "#555555"))

            // Amount
            r.drawText("${reward.amount}", cx + cellW / 2f, gridY + 60f,
                TextOptions(size = 8f, color = when { claimed -> "#44cc44"; isToday -> "#ffd700"; else -> "#555566" }, style = "bold"))

            r.drawText(reward.label, cx + cellW / 2f, gridY + 74f,
                TextOptions(size = 5.5f, color = when { claimed -> "#44aa44"; isToday -> "#ccaa00"; else -> "#444466" }))

            // Checkmark for claimed
            if (claimed) {
                r.drawText("✓", cx + cellW - 10f, gridY + 12f,
                    TextOptions(size = 9f, color = "#44cc44", style = "bold"))
            }

            // Glow for today
            if (isToday && !alreadyClaimed) {
                r.drawCircle(cx + cellW / 2f, gridY + 38f, cellW * 0.45f, "#ffd700", 0.06f)
            }
        }

        // Claim button
        val claimY = gridY + cellH + 20f
        val claimBtnW = 240f; val claimBtnH = 52f
        val claimBtnX = W / 2f - claimBtnW / 2f

        if (alreadyClaimed || claimedThisSession) {
            r.drawRoundRect(claimBtnX, claimY, claimBtnW, claimBtnH, 10f, "#111111", "#555555")
            r.drawText("CLAIMED TODAY", W / 2f, claimY + 20f,
                TextOptions(size = 12f, color = "#555555", style = "bold"))
            r.drawText("Come back tomorrow!", W / 2f, claimY + 36f,
                TextOptions(size = 8f, color = "#444444"))
        } else {
            val todayReward = weekRewards.find { it.day == todayDay } ?: weekRewards[0]
            val hover = input.isMouseInRegion(claimBtnX, claimY, claimBtnW, claimBtnH)
            r.drawRoundRect(claimBtnX, claimY, claimBtnW, claimBtnH, 10f,
                if (hover) "#221a00" else "#111000", "#ffd700")
            // Pulse glow
            r.drawRoundRect(claimBtnX - 2f, claimY - 2f, claimBtnW + 4f, claimBtnH + 4f, 12f,
                "#00000000", "#ffd700", 0.15f + kotlin.math.sin(System.currentTimeMillis() * 0.004f).toFloat() * 0.1f)
            r.drawText("CLAIM DAY $todayDay REWARD", W / 2f, claimY + 18f,
                TextOptions(size = 12f, color = "#ffd700", style = "bold"))
            r.drawText("+${todayReward.amount} ${todayReward.label}", W / 2f, claimY + 34f,
                TextOptions(size = 9f, color = "#ffcc44"))

            if (input.consumeTapInRegion(claimBtnX, claimY, claimBtnW, claimBtnH) != null) {
                claimReward(todayReward, save)
            }
        }

        // Streak bonus info
        val bonusY = claimY + claimBtnH + 16f
        r.drawRoundRect(W * 0.1f, bonusY, W * 0.8f, 38f, 6f, "#050008", "#332244", 0.8f)
        r.drawText("7-day streak bonus: +100 Gems  •  Streak resets if you miss a day",
            W / 2f, bonusY + 14f, TextOptions(size = 7f, color = "#888899"))

        // Back button
        val backW = 100f; val backH = 32f
        val backX = W / 2f - backW / 2f; val backY = H - backH - 8f
        r.drawRoundRect(backX, backY, backW, backH, 6f,
            if (input.isMouseInRegion(backX, backY, backW, backH)) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("◄ BACK", W / 2f, backY + 12f, TextOptions(size = 9f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }

        // Claim animation overlay
        if (claimAnim > 0f) {
            val alpha = (claimAnim / 800f).coerceIn(0f, 1f)
            r.drawRect(0f, 0f, W, H, "#ffd700", alpha * 0.2f)
            r.drawText("CLAIMED!", W / 2f, H * 0.45f,
                TextOptions(size = 30f, color = "#ffd700", style = "bold",
                    shadow = "#aa8800", shadowBlur = 20f, alpha = alpha))
        }
    }

    private fun claimReward(reward: DayReward, save: com.shadowronin.game.core.SaveData) {
        val newGold  = save.gold  + if (reward.type == "gold")  reward.amount else 0
        val newGems  = save.gems  + if (reward.type == "gems")  reward.amount else 0
        val newStreak = save.loginStreak.copy(
            currentStreak = save.loginStreak.currentStreak + 1,
            lastLoginDate = today
        )

        var updated = save.copy(gold = newGold, gems = newGems, loginStreak = newStreak)

        // 7-day streak bonus
        if (reward.day == 7) {
            updated = updated.copy(gems = updated.gems + 100)
        }

        SaveManager.write(updated)
        claimedThisSession = true
        claimAnim = 800f
        game.audio.play("chime")
        input.vibrate(30)
    }

    override fun cleanup() {}
}

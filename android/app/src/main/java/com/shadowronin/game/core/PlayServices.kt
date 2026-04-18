package com.shadowronin.game.core

import android.app.Activity
import com.google.android.gms.games.PlayGames
import com.google.android.gms.games.GamesSignInClient

/**
 * Google Play Games Services wrapper — direct Android SDK calls.
 * Replaces the Capacitor plugin bridge from PlayServices.ts.
 */
class PlayServices(private val activity: Activity) {

    // Set PLACEHOLDER_MODE = false and fill real IDs before release
    private val PLACEHOLDER_MODE = true

    private val ACHIEVEMENT_MAP = mapOf(
        "first_blood"        to "CgkI_REPLACE_first_blood",
        "warrior"            to "CgkI_REPLACE_warrior",
        "champion"           to "CgkI_REPLACE_champion",
        "legend"             to "CgkI_REPLACE_legend",
        "combo_3"            to "CgkI_REPLACE_combo_3",
        "combo_5"            to "CgkI_REPLACE_combo_5",
        "combo_10"           to "CgkI_REPLACE_combo_10",
        "arena_5"            to "CgkI_REPLACE_arena_5",
        "arena_10"           to "CgkI_REPLACE_arena_10",
        "arena_20"           to "CgkI_REPLACE_arena_20",
        "rich"               to "CgkI_REPLACE_rich",
        "collector"          to "CgkI_REPLACE_collector",
        "chapter1"           to "CgkI_REPLACE_chapter1",
        "chapter5"           to "CgkI_REPLACE_chapter5",
        "chapter10"          to "CgkI_REPLACE_chapter10",
        "level10"            to "CgkI_REPLACE_level10",
        "level25"            to "CgkI_REPLACE_level25",
        "tower_floor_25"     to "CgkI_REPLACE_tower_floor_25",
        "tower_floor_50"     to "CgkI_REPLACE_tower_floor_50",
        "tower_master"       to "CgkI_REPLACE_tower_master",
        "rogue_initiate"     to "CgkI_REPLACE_rogue_initiate",
        "rogue_hero"         to "CgkI_REPLACE_rogue_hero",
        "tournament_winner"  to "CgkI_REPLACE_tournament_winner",
        "all_chars_unlocked" to "CgkI_REPLACE_all_chars_unlocked",
        "skin_collector_50"  to "CgkI_REPLACE_skin_collector_50"
    )

    private val LEADERBOARD_MAP = mapOf(
        "arena_waves"    to "CgkI_REPLACE_arena_waves",
        "arena_score"    to "CgkI_REPLACE_arena_score",
        "tower_floor"    to "CgkI_REPLACE_tower_floor",
        "global_rankings" to "CgkI_REPLACE_global_rankings"
    )

    private var signedIn = false
    private val gamesClient by lazy { PlayGames.getGamesSignInClient(activity) }

    fun init() {
        if (PLACEHOLDER_MODE) {
            signedIn = false
            return
        }
        gamesClient.isAuthenticated.addOnCompleteListener { task ->
            signedIn = task.isSuccessful && task.result.isAuthenticated
            if (!signedIn) signIn()
        }
    }

    private fun signIn() {
        gamesClient.signIn().addOnCompleteListener { task ->
            signedIn = task.isSuccessful
        }
    }

    fun unlockAchievement(id: String) {
        if (PLACEHOLDER_MODE || !signedIn) return
        val realId = ACHIEVEMENT_MAP[id] ?: id
        PlayGames.getAchievementsClient(activity).unlock(realId)
    }

    fun submitScore(leaderboardKey: String, score: Long) {
        if (PLACEHOLDER_MODE || !signedIn) return
        val realId = LEADERBOARD_MAP[leaderboardKey] ?: leaderboardKey
        PlayGames.getLeaderboardsClient(activity).submitScore(realId, score)
    }

    fun showLeaderboard(leaderboardKey: String, onUnavailable: (() -> Unit)? = null) {
        if (PLACEHOLDER_MODE || !signedIn) { onUnavailable?.invoke(); return }
        val realId = LEADERBOARD_MAP[leaderboardKey] ?: leaderboardKey
        PlayGames.getLeaderboardsClient(activity)
            .getLeaderboardIntent(realId)
            .addOnSuccessListener { intent -> activity.startActivityForResult(intent, 9001) }
            .addOnFailureListener { onUnavailable?.invoke() }
    }

    fun showAchievements() {
        if (PLACEHOLDER_MODE || !signedIn) return
        PlayGames.getAchievementsClient(activity)
            .achievementsIntent
            .addOnSuccessListener { intent -> activity.startActivityForResult(intent, 9002) }
    }
}

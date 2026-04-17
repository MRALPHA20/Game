package com.shadowronin.game.core

import android.content.Context
import android.content.SharedPreferences
import com.google.gson.Gson
import com.google.gson.GsonBuilder

private const val PREFS_NAME = "shadow_ronin_save"
private const val SAVE_KEY   = "save_data"
private const val SAVE_VERSION = 4

// ── Nested data classes (mutable so scenes can modify in place) ──────────────

data class StatsData(
    var strength: Int = 1, var agility: Int = 1,
    var vitality: Int = 1, var chi: Int = 1
)

/** Which skin/weapon the player currently has equipped */
data class EquippedData(
    var fighter: String  = "ronin",
    var weapon: String?  = null,
    var armor: String?   = null,
    var helm: String?    = null,
    var accessory: String? = null,
    var pet: String?     = null
)

data class CampaignData(
    var currentChapter: Int = 1, var currentStage: Int = 1,
    var chaptersCompleted: MutableList<String> = mutableListOf(),
    var stagesCompleted:   MutableList<String> = mutableListOf()
)

data class SettingsData(
    var audioVolume: Float = 0.7f,
    var musicVolume: Float = 0.5f,
    var showDamageNumbers: Boolean = true,
    var vibration: Boolean = true,
    var controlLayout: String = "default"
)

data class SeasonPassData(
    var season: Int = 1,
    var tier: String = "free",           // "free" | "premium"
    var level: Int = 0,
    var xp: Int = 0,
    var claimedLevels: MutableList<Int> = mutableListOf(),
    var claimedTiersFree: MutableList<Int> = mutableListOf(),
    var claimedTiersPremium: MutableList<Int> = mutableListOf(),
    var currentTier: Int = 1
)

data class LoginStreakData(
    var currentStreak: Int = 0,
    var longestStreak: Int = 0,
    var lastClaimDate: String = "",
    var lastLoginDate: String = "",
    var repairedDays: Int = 0
)

data class TowerProgressData(
    var bestFloor: Int = 0,
    var checkpointFloor: Int = 0,
    var checkpointUsed: Boolean = false
)

data class RogueStatsData(
    var bestFloor: Int = 0, var totalRuns: Int = 0,
    var lastRun: LastRunData? = null
)

data class LastRunData(
    var floor: Int = 0, var kills: Int = 0,
    var buffs: MutableList<String> = mutableListOf(),
    var gold: Int = 0
)

data class TournamentStatsData(
    var bestTier: String = "none", var totalWins: Int = 0
)

data class ChallengeEntry(
    var id: String = "", var name: String = "", var desc: String = "",
    var goal: Int = 1, var progress: Int = 0, var reward: Int = 50,
    var type: String = "wins", var claimed: Boolean = false
)

data class ChallengesData(
    var daily: MutableList<ChallengeEntry> = mutableListOf(),
    var weekly: MutableList<ChallengeEntry> = mutableListOf(),
    var lastReset: String = "", var lastWeeklyReset: String = ""
)

// ── Main save data (all var + MutableList/MutableSet for in-place mutation) ──

data class SaveData(
    var version: Int = SAVE_VERSION,

    // Onboarding
    var tutorialComplete: Boolean = false,
    var tutorialDone: Boolean = false,          // alias used by TutorialScene
    var gdprConsentShown: Boolean = false,
    var adPersonalization: Boolean = false,

    // Identity
    var playerName: String = "Warrior",

    // Character / skins
    var selectedCharacter: String = "ronin",
    var selectedSkin: String = "ronin",
    var equipped: EquippedData = EquippedData(),
    var ownedSkins: MutableList<String> = mutableListOf("ronin","brawler","ninja","knight","monk","assassin"),
    var unlockedSkins: MutableList<String> = mutableListOf("ronin","brawler","ninja","knight","monk","assassin"),
    var newSkins: MutableList<String> = mutableListOf(),
    var assistSkin: String? = null,

    // Progression
    var level: Int = 1,
    var xp: Int = 0,
    var xpToNext: Int = 100,
    var gold: Int = 500,
    var gems: Int = 0,
    var keys: Int = 0,
    var skillPoints: Int = 0,

    // Skills
    var stats: StatsData = StatsData(),
    var inventory: MutableList<String> = mutableListOf(),
    var skills: MutableList<String> = mutableListOf(),
    var activeSkills: MutableList<String> = mutableListOf(),
    var equippedSkills: MutableSet<String> = mutableSetOf(),
    var skillEvolutions: MutableMap<String, Int> = mutableMapOf(),
    var completedTrials: MutableList<String> = mutableListOf(),

    // Game modes
    var campaign: CampaignData = CampaignData(),
    var towerProgress: TowerProgressData = TowerProgressData(),
    var rogueStats: RogueStatsData = RogueStatsData(),

    // Combat stats
    var totalFights: Int = 0,
    var totalWins: Int = 0,
    var totalKOs: Int = 0,
    var highestCombo: Int = 0,
    var arenaHighScore: Int = 0,
    var arenaWins: Int = 0,

    // Gacha
    var pityCount: Int = 0,
    var wishlistSkin: String? = null,
    var dailyFreePull: String = "",

    // Purchases / monetisation
    var purchases: MutableList<String> = mutableListOf(),
    var premiumUnlocked: Boolean = false,
    var noAds: Boolean = false,

    // Seasonal
    var seasonPass: SeasonPassData = SeasonPassData(),
    var passXp: Int = 0,

    // Login streak
    var loginStreak: LoginStreakData = LoginStreakData(),

    // Missions / challenges
    var missionProgress: MutableMap<String, Int> = mutableMapOf(),
    var missionClaimed: MutableList<String> = mutableListOf(),
    var challenges: ChallengesData = ChallengesData(),
    var challengesCompleted: MutableList<String> = mutableListOf(),

    // Tournament
    var tournamentStats: TournamentStatsData = TournamentStatsData(),

    // Cosmetics
    var titles: MutableList<String> = mutableListOf(),
    var activeTitle: String? = null,

    // Settings
    var settings: SettingsData = SettingsData(),

    // Cloud sync
    var lastSyncAt: Long = 0L,
    var cloudSyncPending: Boolean = false
)

// ── Save manager ─────────────────────────────────────────────────────────────

object SaveManager {
    private val gson: Gson = GsonBuilder().create()
    private lateinit var prefs: SharedPreferences

    fun init(context: Context) {
        prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    fun load(): SaveData {
        val json = prefs.getString(SAVE_KEY, null) ?: return SaveData()
        return try {
            val raw = gson.fromJson(json, SaveData::class.java) ?: return SaveData()
            raw.sanitize()
        } catch (e: Exception) {
            SaveData()
        }
    }

    /**
     * Gson uses Unsafe to create objects, bypassing Kotlin constructors.
     * Missing JSON keys produce null on non-nullable fields.
     * This replaces any null references with fresh defaults.
     */
    @Suppress("SENSELESS_COMPARISON")
    private fun SaveData.sanitize(): SaveData {
        val d = SaveData()
        if (equipped == null)            equipped = d.equipped
        if (ownedSkins == null)          ownedSkins = d.ownedSkins
        if (unlockedSkins == null)       unlockedSkins = d.unlockedSkins
        if (newSkins == null)            newSkins = d.newSkins
        if (inventory == null)           inventory = d.inventory
        if (skills == null)              skills = d.skills
        if (activeSkills == null)        activeSkills = d.activeSkills
        if (equippedSkills == null)      equippedSkills = d.equippedSkills
        if (skillEvolutions == null)     skillEvolutions = d.skillEvolutions
        if (completedTrials == null)     completedTrials = d.completedTrials
        if (stats == null)               stats = d.stats
        if (campaign == null)            campaign = d.campaign
        if (towerProgress == null)       towerProgress = d.towerProgress
        if (rogueStats == null)          rogueStats = d.rogueStats
        if (seasonPass == null)          seasonPass = d.seasonPass
        if (loginStreak == null)         loginStreak = d.loginStreak
        if (missionProgress == null)     missionProgress = d.missionProgress
        if (missionClaimed == null)      missionClaimed = d.missionClaimed
        if (challenges == null)          challenges = d.challenges
        if (challengesCompleted == null) challengesCompleted = d.challengesCompleted
        if (tournamentStats == null)     tournamentStats = d.tournamentStats
        if (titles == null)              titles = d.titles
        if (purchases == null)           purchases = d.purchases
        if (settings == null)            settings = d.settings
        if (playerName == null)          playerName = d.playerName
        if (selectedCharacter == null)   selectedCharacter = d.selectedCharacter
        if (selectedSkin == null)        selectedSkin = d.selectedSkin
        if (dailyFreePull == null)       dailyFreePull = d.dailyFreePull
        return this
    }

    fun write(save: SaveData) {
        // Keep ownedSkins and unlockedSkins in sync
        save.ownedSkins = (save.ownedSkins + save.unlockedSkins).distinct().toMutableList()
        save.unlockedSkins = save.ownedSkins
        prefs.edit().putString(SAVE_KEY, gson.toJson(save)).apply()
    }

    fun wipe() {
        prefs.edit().remove(SAVE_KEY).apply()
    }
}

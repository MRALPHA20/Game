package com.shadowronin.game

import android.content.Context
import android.graphics.Canvas
import com.shadowronin.game.core.*
import com.shadowronin.game.scenes.*

/**
 * Main game controller — equivalent to main.ts.
 * Owns all subsystems and handles scene routing.
 */
class Game(val context: Context) {

    private val activity = context as android.app.Activity

    val renderer = Renderer()
    val input = Input(context)
    val audio = Audio(context)
    val playServices = PlayServices(activity)
    val appReview = AppReview(activity)
    val iap = IAP(activity)

    private var currentScene: Scene? = null
    private var pendingScene: String? = null

    var onFightEnd: ((Boolean) -> Unit)? = null

    fun start() {
        SaveManager.init(context)
        audio.init()
        audio.playMusic("menu")
        playServices.init()

        iap.init { productId, success ->
            if (success) handlePurchase(productId)
        }

        changeScene("menu")
    }

    fun update(dt: Float, canvas: Canvas) {
        renderer.beginFrame(canvas)

        pendingScene?.let {
            pendingScene = null
            doChangeScene(it)
        }

        currentScene?.update(dt)

        renderer.endFrame()
        input.endFrame()
    }

    fun changeScene(name: String) {
        pendingScene = name
    }

    private fun doChangeScene(name: String) {
        currentScene?.cleanup()
        input.clearTransient()

        currentScene = when (name) {
            "menu"          -> MenuScene(this)
            "fight"         -> FightScene(this)
            "arena"         -> ArenaScene(this)
            "versus"        -> VersusScene(this)
            "roguelike"     -> RoguelikeScene(this)
            "tower"         -> TowerScene(this)
            "bossrush"      -> BossRushScene(this)
            "tournament"    -> TournamentScene(this)
            "campaign"      -> CampaignScene(this)
            "charselect"    -> CharSelectScene(this)
            "dojo"          -> DojoScene(this)
            "gacha"         -> GachaScene(this)
            "skinshop"      -> SkinShopScene(this)
            "training"      -> TrainingScene(this)
            "settings"      -> SettingsScene(this)
            "shop"          -> ShopScene(this)
            "store"         -> StoreScene(this)
            "skills"        -> SkillScene(this)
            "rewards"       -> DailyRewardScene(this)
            "seasonpass"    -> SeasonPassScene(this)
            "tutorial"      -> TutorialScene(this)
            "victory"       -> VictoryScene(this)
            "online_versus" -> OnlineVersusScene(this)
            else            -> MenuScene(this)
        }

        // Start appropriate music
        val mood = when (name) {
            "fight", "campaign", "training" -> "fight"
            "arena"                         -> "arena"
            "bossrush", "tower", "roguelike"-> "boss"
            "victory"                       -> "victory"
            else                            -> "menu"
        }
        audio.playMusic(mood)
    }

    fun startCharSelect(fromScene: String, callback: Any?) {
        doChangeScene("charselect")
        (currentScene as? CharSelectScene)?.fromScene = fromScene
    }

    // Stores last fight rewards for VictoryScene to display
    var lastFightXP = 0
    var lastFightGold = 0
    var lastFightCombo = 0

    fun endFight(won: Boolean, combo: Int = 0, kills: Int = 0) {
        val save = SaveManager.load()

        // ── Fight stats ────────────────────────────────────────
        save.totalFights += 1
        if (won) save.totalWins += 1
        save.totalKOs += kills.coerceAtLeast(if (won) 1 else 0)
        if (combo > save.highestCombo) save.highestCombo = combo

        // ── XP & Level Up ──────────────────────────────────────
        val xpEarned = 50 + (if (won) 50 else 10) + combo * 5
        save.xp += xpEarned
        while (save.xp >= save.xpToNext) {
            save.xp -= save.xpToNext
            save.level += 1
            save.xpToNext = 100 + save.level * 50  // scaling XP curve
            save.skillPoints += 1
            audio.play("levelUp")
        }

        // ── Gold ───────────────────────────────────────────────
        val goldEarned = if (won) 30 + save.level * 5 else 10
        save.gold += goldEarned

        // ── Season Pass XP ─────────────────────────────────────
        save.passXp += 50 + (if (won) 50 else 0)

        // ── Store last rewards for VictoryScene ────────────────
        lastFightXP = xpEarned
        lastFightGold = goldEarned
        lastFightCombo = combo

        // ── Mission Progress ───────────────────────────────────
        save.missionProgress["fights"] = (save.missionProgress["fights"] ?: 0) + 1
        if (won) save.missionProgress["wins"] = (save.missionProgress["wins"] ?: 0) + 1
        if (kills > 0) save.missionProgress["kills"] = (save.missionProgress["kills"] ?: 0) + kills
        if (combo >= 3) save.missionProgress["combo_3"] = (save.missionProgress["combo_3"] ?: 0) + 1
        if (combo >= 5) save.missionProgress["combo_5"] = (save.missionProgress["combo_5"] ?: 0) + 1
        if (combo >= 10) save.missionProgress["combo_10"] = (save.missionProgress["combo_10"] ?: 0) + 1

        // ── Achievement Checks ─────────────────────────────────
        checkAchievements(save)

        SaveManager.write(save)

        if (won) {
            doChangeScene("victory")
        } else {
            doChangeScene("menu")
        }

        onFightEnd?.invoke(won)
    }

    private fun checkAchievements(save: SaveData) {
        val ps = playServices
        if (save.totalWins >= 1) ps.unlockAchievement("first_blood")
        if (save.totalWins >= 50) ps.unlockAchievement("warrior")
        if (save.totalWins >= 200) ps.unlockAchievement("champion")
        if (save.totalWins >= 500) ps.unlockAchievement("legend")
        if (save.highestCombo >= 3) ps.unlockAchievement("combo_3")
        if (save.highestCombo >= 5) ps.unlockAchievement("combo_5")
        if (save.highestCombo >= 10) ps.unlockAchievement("combo_10")
        if (save.gold >= 10000) ps.unlockAchievement("rich")
        if (save.ownedSkins.size >= 50) ps.unlockAchievement("skin_collector_50")
        if (save.level >= 10) ps.unlockAchievement("level10")
        if (save.level >= 25) ps.unlockAchievement("level25")
        if (save.towerProgress.bestFloor >= 25) ps.unlockAchievement("tower_floor_25")
        if (save.towerProgress.bestFloor >= 50) ps.unlockAchievement("tower_floor_50")
        if (save.towerProgress.bestFloor >= 100) ps.unlockAchievement("tower_master")
        if (save.rogueStats.totalRuns >= 1) ps.unlockAchievement("rogue_initiate")
        if (save.rogueStats.bestFloor >= 20) ps.unlockAchievement("rogue_hero")
        if (save.arenaWins >= 5) ps.unlockAchievement("arena_5")
        if (save.arenaWins >= 10) ps.unlockAchievement("arena_10")
        if (save.arenaWins >= 20) ps.unlockAchievement("arena_20")
    }

    private fun handlePurchase(productId: String) {
        val save = SaveManager.load()
        val isFirst = save.purchases.isEmpty()
        val gemsMap = mapOf("gems_100" to 100, "gems_500" to 500, "gems_1200" to 1200)
        val gems = gemsMap[productId] ?: 0
        save.gems += if (isFirst && gems > 0) gems * 2 else gems
        if (productId == "no_ads") save.noAds = true
        if (productId == "premium_pack") save.premiumUnlocked = true
        if (productId !in save.purchases) save.purchases.add(productId)
        SaveManager.write(save)
    }

    fun showNotification(msg: String, color: String = "#00ffcc") {
        (currentScene as? MenuScene)?.showToast(msg)
    }

    fun destroy() {
        audio.destroy()
        iap.destroy()
    }
}

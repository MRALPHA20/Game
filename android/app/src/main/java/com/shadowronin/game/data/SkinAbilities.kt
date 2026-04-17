package com.shadowronin.game.data

/**
 * Skin special abilities — generated from SkinAbilities.ts logic.
 * Each skin gets a unique named ability derived from its passive/name.
 */
data class SkinAbility(
    val skinId: String,
    val name: String,
    val description: String,
    val damage: Int,
    val cooldown: Int,      // seconds
    val effectType: String, // projectile, aoe, buff, debuff, dash, summon
    val particleType: String, // spark, wave, explosion, beam, circle, trail
    val particleCount: Int,
    val soundKey: String,
    val screenShake: Boolean = false,
    val slowMoFrame: Boolean = false
)

private val TIER_DAMAGE = mapOf("DEFAULT" to 60, "COMMON" to 75, "RARE" to 100, "EPIC" to 130, "LEGENDARY" to 170)
private val TIER_COOLDOWN = mapOf("DEFAULT" to 8, "COMMON" to 10, "RARE" to 11, "EPIC" to 13, "LEGENDARY" to 16)
private val TIER_PARTICLES = mapOf("DEFAULT" to 20, "COMMON" to 24, "RARE" to 28, "EPIC" to 36, "LEGENDARY" to 48)

// Curated overrides for key characters
private val CURATED = mapOf(
    "ronin"          to Triple("Shadow Edge", "A silent blade draw that leaves a dark trail.", "dash"),
    "brawler"        to Triple("Iron Combo", "A four-punch iron-knuckled finisher.", "aoe"),
    "ninja"          to Triple("Wind Cyclone", "A spinning blade whirlwind that pulls enemies in.", "aoe"),
    "knight"         to Triple("Dragon Lance", "A skyward lance thrust powered by dragon fire.", "projectile"),
    "monk"           to Triple("Palm of the Void", "A chi-charged palm strike that ignores armor.", "projectile"),
    "assassin"       to Triple("Void Stab", "Teleports behind the target and lands a silent backstab.", "dash"),
    "zeus_avatar"    to Triple("Divine Thunder", "Calls a pillar of lightning from the heavens.", "aoe"),
    "dragon_warrior" to Triple("Dragon's Fury", "Unleashes a torrent of dragon fire in a wide cone.", "aoe"),
    "void_knight"    to Triple("Void Collapse", "Creates a singularity that pulls enemies in.", "summon")
)

private fun getAbilityForSkin(skin: Skin): SkinAbility {
    val curated = CURATED[skin.id]
    val dmg = TIER_DAMAGE[skin.tier] ?: 60
    val cd = TIER_COOLDOWN[skin.tier] ?: 8
    val pc = TIER_PARTICLES[skin.tier] ?: 20

    val passive = skin.passive.id.lowercase()
    val nameKey = skin.name.lowercase()
    val combined = "$passive $nameKey"

    val particleType = when {
        Regex("burn|fire|flame|heat|inferno|solar|magma|phoenix|pyre|blaze").containsMatchIn(combined) -> "explosion"
        Regex("ice|frost|freeze|slow|cryo|arctic|glac").containsMatchIn(combined) -> "beam"
        Regex("thunder|lightning|shock|bolt|divine|pulsar").containsMatchIn(combined) -> "beam"
        Regex("poison|venom|drain|bleed|soul|death|plague|toxin").containsMatchIn(combined) -> "trail"
        Regex("speed|dodge|blitz|dash|wind|flash|velocity").containsMatchIn(combined) -> "trail"
        Regex("heal|shield|armor|guard|aura|holy|bless|regen").containsMatchIn(combined) -> "circle"
        Regex("quake|slam|smash|titan|earthquake|crush|stomp").containsMatchIn(combined) -> "wave"
        else -> "spark"
    }

    val effectType = when {
        Regex("heal|armor|shield|revive|regen|aura|speed_boost|rage|frenzy").containsMatchIn(passive) -> "buff"
        Regex("poison|weaken|slow|fear|stun|drain|death_mark").containsMatchIn(passive) -> "debuff"
        Regex("clone|summon|nanite").containsMatchIn(passive) -> "summon"
        Regex("dash|dodge|phase|teleport").containsMatchIn(passive) -> "dash"
        Regex("aoe|quake|slam|smash|breath|thorns|chain").containsMatchIn(passive) -> "aoe"
        else -> "projectile"
    }

    val soundKey = mapOf("projectile" to "whoosh", "aoe" to "boom", "buff" to "chime",
        "debuff" to "drain", "dash" to "dash", "summon" to "chime")[effectType] ?: "slash"

    val verbs = listOf("Strike","Surge","Burst","Wave","Crash","Fury","Rend","Blitz","Storm","Arc")
    val hash = skin.id.hashCode().let { if (it < 0) -it else it }
    val defaultName = "${skin.name.split(" ").last()} ${verbs[hash % verbs.size]}"
    val defaultDesc = "Unleashes ${skin.name}'s power in a devastating ${effectType} attack."

    return SkinAbility(
        skinId = skin.id,
        name = curated?.first ?: defaultName,
        description = curated?.second ?: defaultDesc,
        damage = dmg,
        cooldown = cd,
        effectType = curated?.third ?: effectType,
        particleType = particleType,
        particleCount = pc,
        soundKey = soundKey,
        screenShake = skin.tier in listOf("EPIC", "LEGENDARY"),
        slowMoFrame = skin.tier == "LEGENDARY"
    )
}

// Lazy-generated ability map for all skins
val SKIN_ABILITIES: Map<String, SkinAbility> by lazy {
    SKINS.associate { skin -> skin.id to getAbilityForSkin(skin) }
}

fun getAbilityBySkinId(skinId: String): SkinAbility? = SKIN_ABILITIES[skinId]

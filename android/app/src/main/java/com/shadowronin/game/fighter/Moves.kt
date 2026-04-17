package com.shadowronin.game.fighter

import kotlin.math.PI

private val HALF = PI.toFloat() / 2f

// ── Data Types ─────────────────────────────────────────────────

data class Hitbox(val x: Float, val y: Float, val w: Float, val h: Float)

data class Frame(
    val pose: Map<String, Float> = emptyMap(),
    val duration: Int = 100,
    val easing: String = "ease-in-out",
    val hitbox: Hitbox? = null,
    val hitStart: Float = 0.3f,
    val hitEnd: Float = 0.8f,
    val damage: Int = 0,
    val knockback: Float = 0f,
    val hitstun: Int = 200,
    val offsetX: Float = 0f,
    val offsetY: Float = 0f
)

data class Move(
    val name: String,
    val type: String = "none",
    val sound: String = "slash",
    val loop: Boolean = false,
    val frames: List<Frame>
)

// ── Pose Helper ─────────────────────────────────────────────────
private fun pose(vararg pairs: Pair<String, Float>) = mapOf(*pairs)

// ── Idle / Movement ─────────────────────────────────────────────

val IDLE = Move("idle", loop = true, frames = listOf(
    Frame(pose("spine" to -HALF - 0.05f, "neck" to -HALF,
               "upperArmL" to -PI.toFloat() * 0.6f, "forearmL" to -0.4f,
               "upperArmR" to -PI.toFloat() * 0.35f, "forearmR" to -0.6f,
               "upperLegL" to HALF - 0.08f, "lowerLegL" to HALF + 0.03f,
               "upperLegR" to HALF + 0.08f, "lowerLegR" to HALF - 0.03f),
         duration = 800),
    Frame(pose("spine" to -HALF - 0.08f,
               "upperArmL" to -PI.toFloat() * 0.58f, "forearmL" to -0.35f,
               "upperArmR" to -PI.toFloat() * 0.37f, "forearmR" to -0.55f,
               "upperLegL" to HALF - 0.06f, "lowerLegL" to HALF + 0.05f,
               "upperLegR" to HALF + 0.06f, "lowerLegR" to HALF - 0.05f),
         duration = 800)
))

val WALK_FORWARD = Move("walkForward", loop = true, frames = listOf(
    Frame(pose("spine" to -HALF - 0.06f,
               "upperArmL" to -PI.toFloat() * 0.7f, "forearmL" to -0.3f,
               "upperArmR" to -PI.toFloat() * 0.2f, "forearmR" to -0.5f,
               "upperLegL" to HALF - 0.5f, "lowerLegL" to HALF + 0.4f,
               "upperLegR" to HALF + 0.4f, "lowerLegR" to HALF - 0.2f),
         duration = 250, offsetX = 3f),
    Frame(pose("upperArmL" to -PI.toFloat() * 0.3f, "forearmL" to -0.5f,
               "upperArmR" to -PI.toFloat() * 0.6f, "forearmR" to -0.3f,
               "upperLegL" to HALF + 0.4f, "lowerLegL" to HALF - 0.2f,
               "upperLegR" to HALF - 0.5f, "lowerLegR" to HALF + 0.4f),
         duration = 250, offsetX = 3f)
))

val WALK_BACKWARD = Move("walkBackward", loop = true, frames = listOf(
    Frame(pose("spine" to -HALF + 0.05f,
               "upperArmL" to -PI.toFloat() * 0.5f, "forearmL" to -0.4f,
               "upperArmR" to -PI.toFloat() * 0.4f, "forearmR" to -0.5f,
               "upperLegL" to HALF + 0.3f, "lowerLegL" to HALF - 0.15f,
               "upperLegR" to HALF - 0.35f, "lowerLegR" to HALF + 0.3f),
         duration = 300, offsetX = -2f),
    Frame(pose("upperLegL" to HALF - 0.35f, "lowerLegL" to HALF + 0.3f,
               "upperLegR" to HALF + 0.3f, "lowerLegR" to HALF - 0.15f),
         duration = 300, offsetX = -2f)
))

val JUMP = Move("jump", frames = listOf(
    Frame(pose("upperLegL" to HALF - 0.8f, "lowerLegL" to HALF + 0.6f,
               "upperLegR" to HALF - 0.8f, "lowerLegR" to HALF + 0.6f,
               "upperArmL" to -PI.toFloat() * 0.8f, "upperArmR" to -PI.toFloat() * 0.2f),
         duration = 150, offsetY = -8f),
    Frame(pose("upperLegL" to HALF - 0.3f, "lowerLegL" to HALF + 0.2f,
               "upperLegR" to HALF - 0.3f, "lowerLegR" to HALF + 0.2f),
         duration = 300)
))

val BLOCK = Move("block", loop = true, frames = listOf(
    Frame(pose("spine" to -HALF + 0.1f, "neck" to -HALF + 0.1f,
               "upperArmL" to -PI.toFloat() * 0.8f, "forearmL" to -PI.toFloat() * 0.6f,
               "upperArmR" to -PI.toFloat() * 0.6f, "forearmR" to -PI.toFloat() * 0.7f),
         duration = 100)
))

val DODGE = Move("dodge", frames = listOf(
    Frame(pose("spine" to -HALF - 0.3f,
               "upperArmL" to -PI.toFloat() * 0.4f, "upperArmR" to -PI.toFloat() * 0.6f),
         duration = 80, offsetX = -12f),
    Frame(pose("spine" to -HALF - 0.1f), duration = 120)
))

val HIT_STUN = Move("hitStun", frames = listOf(
    Frame(pose("spine" to -HALF + 0.25f,
               "upperArmL" to -PI.toFloat() * 0.2f, "upperArmR" to -PI.toFloat() * 0.2f),
         duration = 80),
    Frame(pose("spine" to -HALF - 0.05f), duration = 120)
))

val KNOCKDOWN = Move("knockdown", frames = listOf(
    Frame(pose("spine" to 0f, "upperArmL" to -PI.toFloat() * 0.2f, "upperArmR" to PI.toFloat() * 0.8f,
               "upperLegL" to HALF + 0.5f, "upperLegR" to HALF - 0.3f),
         duration = 200, offsetX = 8f, offsetY = 5f),
    Frame(pose("spine" to 0.2f, "upperLegL" to HALF + 0.8f), duration = 400)
))

val DEATH = Move("death", frames = listOf(
    Frame(pose("spine" to 0.1f, "upperArmL" to -PI.toFloat() * 0.1f, "upperArmR" to PI.toFloat() * 0.5f,
               "upperLegL" to HALF + 0.4f, "upperLegR" to HALF - 0.2f),
         duration = 300, offsetY = 8f),
    Frame(pose("spine" to 0.3f), duration = 600)
))

// ── Attack Animations ──────────────────────────────────────────

val LIGHT_PUNCH = Move("lightPunch", type = "attack", sound = "slash", frames = listOf(
    Frame(pose("spine" to -HALF - 0.15f,
               "upperArmR" to -PI.toFloat() * 0.1f, "forearmR" to -1.2f,
               "upperArmL" to -PI.toFloat() * 0.65f, "forearmL" to -0.5f),
         duration = 80, easing = "ease-out"),
    Frame(pose("spine" to -HALF + 0.1f,
               "upperArmR" to 0.1f, "forearmR" to 0.05f,
               "upperArmL" to -PI.toFloat() * 0.7f, "forearmL" to -0.3f),
         duration = 60, easing = "ease-out",
         hitbox = Hitbox(25f, -45f, 50f, 25f), hitStart = 0.1f, hitEnd = 0.9f,
         damage = 8, knockback = 3f, hitstun = 180),
    Frame(pose("spine" to -HALF - 0.05f, "upperArmR" to -PI.toFloat() * 0.3f, "forearmR" to -0.4f),
         duration = 100)
))

val HEAVY_PUNCH = Move("heavyPunch", type = "attack", sound = "heavySlash", frames = listOf(
    Frame(pose("spine" to -HALF - 0.3f,
               "upperArmR" to -PI.toFloat() * 0.8f, "forearmR" to -1.5f,
               "upperArmL" to -PI.toFloat() * 0.5f, "forearmL" to -0.6f),
         duration = 200),
    Frame(pose("spine" to -HALF + 0.2f, "upperArmR" to 0.3f, "forearmR" to 0.1f),
         duration = 80, easing = "ease-out",
         hitbox = Hitbox(30f, -50f, 65f, 30f), hitStart = 0.05f, hitEnd = 0.9f,
         damage = 18, knockback = 7f, hitstun = 300),
    Frame(pose("spine" to -HALF - 0.05f, "upperArmR" to -PI.toFloat() * 0.3f, "forearmR" to -0.4f),
         duration = 200)
))

val SWORD_SLASH = Move("swordSlash", type = "attack", sound = "slash", frames = listOf(
    Frame(pose("spine" to -HALF - 0.2f,
               "upperArmR" to -PI.toFloat() * 0.9f, "forearmR" to -0.8f,
               "upperArmL" to -PI.toFloat() * 0.6f, "forearmL" to -0.4f),
         duration = 100, easing = "ease-out"),
    Frame(pose("spine" to -HALF + 0.15f, "upperArmR" to 0.2f, "forearmR" to -0.1f,
               "upperArmL" to -PI.toFloat() * 0.7f, "forearmL" to -0.5f),
         duration = 80, easing = "ease-out",
         hitbox = Hitbox(20f, -70f, 75f, 55f), hitStart = 0.1f, hitEnd = 0.85f,
         damage = 14, knockback = 5f, hitstun = 240),
    Frame(pose("spine" to -HALF - 0.05f, "upperArmR" to -PI.toFloat() * 0.35f, "forearmR" to -0.5f),
         duration = 140)
))

val UPPER_SLASH = Move("upperSlash", type = "attack", sound = "slash", frames = listOf(
    Frame(pose("spine" to -HALF - 0.4f, "upperArmR" to -PI.toFloat() * 1.0f, "forearmR" to -0.6f),
         duration = 160, easing = "ease-out"),
    Frame(pose("spine" to -HALF - 0.05f, "upperArmR" to -PI.toFloat() * 0.1f, "forearmR" to -0.2f),
         duration = 120, offsetY = -12f,
         hitbox = Hitbox(20f, -90f, 55f, 60f), hitStart = 0.0f, hitEnd = 0.9f,
         damage = 16, knockback = 9f, hitstun = 350),
    Frame(pose("spine" to -HALF - 0.05f, "upperArmR" to -PI.toFloat() * 0.35f, "forearmR" to -0.5f),
         duration = 200)
))

val KICK = Move("kick", type = "attack", sound = "hit", frames = listOf(
    Frame(pose("spine" to -HALF - 0.1f,
               "upperLegR" to HALF - 0.2f, "lowerLegR" to HALF + 0.6f),
         duration = 100, easing = "ease-out"),
    Frame(pose("spine" to -HALF + 0.05f, "upperLegR" to HALF - 0.8f, "lowerLegR" to HALF - 0.1f),
         duration = 80, offsetX = 5f,
         hitbox = Hitbox(25f, -30f, 60f, 35f), hitStart = 0.15f, hitEnd = 0.85f,
         damage = 12, knockback = 6f, hitstun = 220),
    Frame(pose("upperLegR" to HALF + 0.1f, "lowerLegR" to HALF - 0.05f), duration = 150)
))

val COMBO_FINISH = Move("comboFinish", type = "attack", sound = "heavySlash", frames = listOf(
    Frame(pose("spine" to -HALF - 0.35f, "upperArmR" to -PI.toFloat() * 0.95f, "forearmR" to -1.2f),
         duration = 120, easing = "ease-out"),
    Frame(pose("spine" to -HALF + 0.3f, "upperArmR" to 0.4f, "forearmR" to 0.05f),
         duration = 100, easing = "ease-out", offsetX = 8f, offsetY = -5f,
         hitbox = Hitbox(30f, -55f, 80f, 55f), hitStart = 0.0f, hitEnd = 0.95f,
         damage = 24, knockback = 14f, hitstun = 450),
    Frame(pose("spine" to -HALF - 0.05f), duration = 250)
))

val DASH_STRIKE = Move("dashStrike", type = "attack", sound = "slash", frames = listOf(
    Frame(pose("spine" to -HALF - 0.1f, "upperArmR" to -PI.toFloat() * 0.6f, "forearmR" to -0.8f),
         duration = 60, offsetX = 8f),
    Frame(pose("spine" to -HALF + 0.05f, "upperArmR" to 0.15f, "forearmR" to -0.05f),
         duration = 80, offsetX = 16f,
         hitbox = Hitbox(30f, -55f, 70f, 50f), hitStart = 0.0f, hitEnd = 1.0f,
         damage = 20, knockback = 8f, hitstun = 300),
    Frame(pose(), duration = 200)
))

val SPECIAL_MOVE = Move("specialMove", type = "special", sound = "special", frames = listOf(
    Frame(pose("spine" to -HALF - 0.5f,
               "upperArmL" to -PI.toFloat() * 0.2f, "forearmL" to -PI.toFloat() * 0.6f,
               "upperArmR" to -PI.toFloat() * 0.8f, "forearmR" to -PI.toFloat() * 0.6f),
         duration = 300, easing = "ease-out"),
    Frame(pose("spine" to -HALF - 0.1f,
               "upperArmL" to -PI.toFloat() * 0.5f, "forearmL" to -0.1f,
               "upperArmR" to -PI.toFloat() * 0.5f, "forearmR" to -0.1f),
         duration = 150, offsetX = 20f,
         hitbox = Hitbox(40f, -60f, 140f, 65f), hitStart = 0.0f, hitEnd = 0.95f,
         damage = 45, knockback = 18f, hitstun = 500),
    Frame(pose(), duration = 350)
))

val PARRY = Move("parry", frames = listOf(
    Frame(pose("spine" to -HALF + 0.05f,
               "upperArmR" to -PI.toFloat() * 0.55f, "forearmR" to -PI.toFloat() * 0.8f),
         duration = 60, easing = "ease-out"),
    Frame(pose(), duration = 200)
))

val AIR_SLAM = Move("airSlam", type = "attack", sound = "heavySlash", frames = listOf(
    Frame(pose("spine" to -HALF - 0.6f,
               "upperArmR" to -PI.toFloat() * 1.0f, "forearmR" to -0.5f),
         duration = 100, offsetY = -10f),
    Frame(pose("spine" to -HALF + 0.4f, "upperArmR" to 0.5f, "forearmR" to 0.1f),
         duration = 120, offsetY = 10f,
         hitbox = Hitbox(25f, -40f, 70f, 60f), hitStart = 0.0f, hitEnd = 0.95f,
         damage = 28, knockback = 12f, hitstun = 400),
    Frame(pose(), duration = 180)
))

// ── KO Finisher Moves ──────────────────────────────────────────

val KO_SWORD_CLEAVE = Move("koSwordCleave", type = "ko", sound = "heavySlash", frames = listOf(
    Frame(pose("spine" to -HALF - 0.6f, "upperArmR" to -PI.toFloat() * 1.0f, "forearmR" to -0.4f,
               "upperArmL" to -PI.toFloat() * 0.9f, "forearmL" to -0.6f),
         duration = 500, easing = "ease-out", offsetX = -4f),
    Frame(pose("spine" to -HALF + 0.4f, "upperArmR" to 0.3f, "forearmR" to -0.1f,
               "upperArmL" to -PI.toFloat() * 0.4f, "forearmL" to -0.3f),
         duration = 180, easing = "ease-out", offsetX = 14f, offsetY = -8f,
         hitbox = Hitbox(25f, -80f, 70f, 90f), hitStart = 0.0f, hitEnd = 0.95f,
         damage = 999, knockback = 22f, hitstun = 800),
    Frame(pose(), duration = 400, offsetX = 14f)
))

val KO_FIST_COMBO = Move("koFistCombo", type = "ko", sound = "hit", frames = listOf(
    Frame(pose("upperArmR" to -PI.toFloat() * 0.15f, "forearmR" to -PI.toFloat() * 0.6f),
         duration = 80, offsetX = 5f,
         hitbox = Hitbox(22f, -50f, 50f, 30f), hitStart = 0.0f, hitEnd = 0.9f,
         damage = 80, knockback = 3f, hitstun = 120),
    Frame(pose("upperArmL" to -PI.toFloat() * 0.55f, "forearmL" to -0.15f),
         duration = 80, offsetX = 10f,
         hitbox = Hitbox(22f, -50f, 50f, 30f), hitStart = 0.0f, hitEnd = 0.9f,
         damage = 80, knockback = 3f, hitstun = 120),
    Frame(pose("spine" to -HALF + 0.3f, "upperArmR" to 0.35f, "forearmR" to 0.05f),
         duration = 120, offsetX = 20f, offsetY = -6f,
         hitbox = Hitbox(30f, -60f, 80f, 60f), hitStart = 0.0f, hitEnd = 1.0f,
         damage = 999, knockback = 30f, hitstun = 800),
    Frame(pose(), duration = 400)
))

val KO_KAMEHAMEHA = Move("koKamehameha", type = "ko", sound = "special", frames = listOf(
    Frame(pose("spine" to -HALF + 0.05f,
               "upperArmL" to -PI.toFloat() * 0.15f, "forearmL" to -PI.toFloat() * 0.7f,
               "upperArmR" to -PI.toFloat() * 0.85f, "forearmR" to -PI.toFloat() * 0.7f),
         duration = 780, easing = "ease-out", offsetX = -4f, offsetY = -2f),
    Frame(pose("spine" to -HALF - 0.08f,
               "upperArmL" to -PI.toFloat() * 0.5f, "forearmL" to -0.05f,
               "upperArmR" to -PI.toFloat() * 0.5f, "forearmR" to -0.05f),
         duration = 140, offsetX = 18f,
         hitbox = Hitbox(40f, -50f, 150f, 60f), hitStart = 0.0f, hitEnd = 0.95f,
         damage = 999, knockback = 32f, hitstun = 900),
    Frame(pose(), duration = 520, offsetX = 18f)
))

// ── Move Lookup ────────────────────────────────────────────────

val KO_FINISHERS = mapOf(
    "sword"      to KO_SWORD_CLEAVE,
    "fists"      to KO_FIST_COMBO,
    "staff"      to KO_SWORD_CLEAVE,
    "dagger"     to KO_SWORD_CLEAVE,
    "greatsword" to KO_SWORD_CLEAVE
)

val KO_OVERRIDES = mapOf(
    "kamehameha" to KO_KAMEHAMEHA,
    "onePunch"   to KO_FIST_COMBO
)

fun getMoveByName(name: String): Move? = when (name) {
    "idle"          -> IDLE
    "walkForward"   -> WALK_FORWARD
    "walkBackward"  -> WALK_BACKWARD
    "jump"          -> JUMP
    "block"         -> BLOCK
    "dodge"         -> DODGE
    "hitStun"       -> HIT_STUN
    "knockdown"     -> KNOCKDOWN
    "death"         -> DEATH
    "lightPunch"    -> LIGHT_PUNCH
    "heavyPunch"    -> HEAVY_PUNCH
    "swordSlash"    -> SWORD_SLASH
    "upperSlash"    -> UPPER_SLASH
    "kick"          -> KICK
    "comboFinish"   -> COMBO_FINISH
    "dashStrike"    -> DASH_STRIKE
    "specialMove"   -> SPECIAL_MOVE
    "parry"         -> PARRY
    "airSlam"       -> AIR_SLAM
    else            -> null
}

package com.shadowronin.game.fighter

import kotlin.math.abs
import kotlin.random.Random

data class DifficultyProfile(
    val name: String,
    val reactionTime: Float,
    val attackBias: Float,
    val blockBias: Float,
    val specialChance: Float,
    val comboChance: Float,
    val dodgeBias: Float = 0.2f,
    val jumpBias: Float = 0.2f
)

val DIFFICULTY_PROFILES = mapOf(
    0 to DifficultyProfile("Novice",     500f, 0.25f, 0.15f, 0.05f, 0.15f),
    1 to DifficultyProfile("Apprentice", 350f, 0.40f, 0.28f, 0.12f, 0.30f),
    2 to DifficultyProfile("Warrior",    220f, 0.55f, 0.48f, 0.22f, 0.50f),
    3 to DifficultyProfile("Master",     120f, 0.70f, 0.63f, 0.35f, 0.68f),
    4 to DifficultyProfile("Legend",      60f, 0.85f, 0.78f, 0.50f, 0.85f)
)

private val AI_STYLES = mapOf(
    "aggressive" to DifficultyProfile("aggressive", 400f, 0.8f, 0.1f, 0.3f, 0.5f, 0.1f, 0.2f),
    "defensive"  to DifficultyProfile("defensive",  200f, 0.3f, 0.6f, 0.15f, 0.2f, 0.3f, 0.1f),
    "balanced"   to DifficultyProfile("balanced",   300f, 0.5f, 0.3f, 0.2f, 0.35f, 0.3f, 0.2f),
    "berserker"  to DifficultyProfile("berserker",  500f, 0.95f, 0.01f, 0.4f, 0.7f, 0.04f, 0.3f),
    "ninja"      to DifficultyProfile("ninja",      150f, 0.5f, 0.1f, 0.35f, 0.5f, 0.6f, 0.5f),
    "boss"       to DifficultyProfile("boss",       100f, 0.7f, 0.3f, 0.5f, 0.6f, 0.3f, 0.4f)
)

/**
 * Enemy AI behavior tree — direct port of AI.ts.
 * Encapsulates all decision-making for CPU-controlled fighters.
 */
class AI(private val self: Fighter, difficulty: Float = 0.5f) {

    private val tier = (difficulty * 4).toInt().coerceIn(0, 4)
    private val profile = DIFFICULTY_PROFILES[tier] ?: DIFFICULTY_PROFILES[2]!!
    private var reactionTimer = 0f
    private var decisionTimer = 0f
    private var lastAction = ""
    private var comboPhase = 0

    fun update(dt: Float, target: Fighter) {
        if (self.isDead || target.isDead) return

        reactionTimer -= dt
        decisionTimer -= dt

        if (reactionTimer > 0f) return
        if (decisionTimer > 0f) return

        reactionTimer = profile.reactionTime + Random.nextFloat() * 100f
        decisionTimer = 50f

        decide(target)
    }

    private fun decide(target: Fighter) {
        val dist = abs(self.x - target.x)
        val hp = self.hp / self.maxHp
        val targetHp = target.hp / target.maxHp

        // Danger reactions
        if (hp < 0.2f && Random.nextFloat() < 0.5f) {
            if (dist < 80f && Random.nextFloat() < profile.dodgeBias) { self.startDodge(); return }
        }

        // Block when target is attacking nearby
        if (target.state == States.ATTACK && dist < 100f) {
            if (Random.nextFloat() < profile.blockBias) { self.startBlock(); return }
        } else if (self.isBlocking && target.state != States.ATTACK) {
            self.stopBlock()
        }

        // Dodge incoming attacks
        if (target.state == States.ATTACK && dist < 120f) {
            if (Random.nextFloat() < profile.dodgeBias) { self.startDodge(); return }
        }

        // Jump (occasionally)
        if (!self.isAirborne && Random.nextFloat() < profile.jumpBias * 0.01f) {
            self.jump(); return
        }

        // Chase or attack
        if (dist > 90f) {
            // Move toward target
            if (self.x < target.x) self.moveRight(16f) else self.moveLeft(16f)
        } else {
            self.stopMoving()
            if (!self.canAct()) return

            // Face target
            self.facing = if (target.x > self.x) 1 else -1

            // Special move
            if (self.energy >= 50f && Random.nextFloat() < profile.specialChance * 0.02f) {
                self.startAttack(SPECIAL_MOVE); return
            }

            // Combo or single attack
            val r = Random.nextFloat()
            when {
                r < profile.attackBias * 0.3f -> {
                    val moves = listOf(LIGHT_PUNCH, SWORD_SLASH, KICK)
                    self.startAttack(moves[Random.nextInt(moves.size)])
                }
                r < profile.attackBias * 0.6f -> self.startAttack(HEAVY_PUNCH)
                r < profile.comboChance * 0.5f -> {
                    self.startAttack(SWORD_SLASH)
                    self.skeleton.queue(COMBO_FINISH)
                }
                else -> {
                    // Back off
                    if (self.x < target.x) self.moveLeft(16f) else self.moveRight(16f)
                }
            }
        }
    }
}

package com.shadowronin.game.fighter

import kotlin.math.abs

/**
 * Physics and combat systems — port of Systems.ts.
 * Pure functions operating on Fighter instances.
 */
object Systems {

    const val GRAVITY = 900f
    const val GROUND_FRICTION = 0.85f

    // ── Physics ────────────────────────────────────────────────────

    fun updatePhysics(fighter: Fighter, dt: Float, groundY: Float,
                      arenaLeft: Float, arenaRight: Float) {
        if (fighter.isDead && !fighter.airborne) return

        val dtSec = dt * 0.001f

        // Gravity
        if (fighter.airborne) {
            fighter.velY += GRAVITY * dtSec
            fighter.airY += fighter.velY * dtSec
            val worldY = groundY + fighter.airY
            if (worldY >= groundY) {
                fighter.y = groundY
                fighter.airY = 0f
                fighter.velY = 0f
                fighter.airborne = false
                fighter.jumps = 2
                fighter.airDashes = 1
            } else {
                fighter.y = worldY
            }
        } else {
            fighter.y = groundY
        }

        // Horizontal
        fighter.x += fighter.velX * dtSec
        if (fighter.state != States.DODGE) {
            fighter.velX *= GROUND_FRICTION.pow(dtSec * 60f)
        }
        if (abs(fighter.velX) < 1f) fighter.velX = 0f

        // Bounds
        fighter.x = fighter.x.coerceIn(arenaLeft + 20f, arenaRight - 20f)
    }

    // ── Hit Detection ──────────────────────────────────────────────

    fun checkHit(attacker: Fighter, defender: Fighter): HitResult? {
        val hitbox = attacker.skeleton.activeHitbox ?: return null
        if (defender.isDead || defender.invincible > 0f) return null

        // Compute hitbox world position
        val hx = attacker.x + hitbox.x * attacker.facing
        val hy = attacker.y + hitbox.y
        val hw = hitbox.w
        val hh = hitbox.h

        // Defender collision box (approx body)
        val dx = defender.x - 25f
        val dy = defender.y - 150f
        val dw = 50f
        val dh = 150f

        if (hx + hw < dx || hx > dx + dw) return null
        if (hy + hh < dy || hy > dy + dh) return null

        val frame = attacker.skeleton.anim?.frames?.getOrNull(attacker.skeleton.animFrame)
        return HitResult(
            damage = frame?.damage?.toFloat() ?: 10f,
            knockback = frame?.knockback ?: 5f,
            hitstun = frame?.hitstun ?: 200,
            sourceX = attacker.x,
            isCrit = Math.random() < attacker.critChance
        )
    }

    data class HitResult(
        val damage: Float,
        val knockback: Float,
        val hitstun: Int,
        val sourceX: Float,
        val isCrit: Boolean = false
    )

    // ── Arena Boundary Collision ───────────────────────────────────

    fun applyArenaBounds(fighter: Fighter, left: Float, right: Float) {
        if (fighter.x < left + 20f) {
            fighter.x = left + 20f
            if (fighter.velX < 0f) fighter.velX = 0f
        }
        if (fighter.x > right - 20f) {
            fighter.x = right - 20f
            if (fighter.velX > 0f) fighter.velX = 0f
        }
    }

    // ── Wall Bounce ────────────────────────────────────────────────

    fun wallBounce(fighter: Fighter, left: Float, right: Float): Boolean {
        if (fighter.x <= left + 22f && fighter.velX < 0f) {
            fighter.velX = abs(fighter.velX) * 0.6f
            return true
        }
        if (fighter.x >= right - 22f && fighter.velX > 0f) {
            fighter.velX = -abs(fighter.velX) * 0.6f
            return true
        }
        return false
    }
}

private fun Float.pow(exp: Float): Float = Math.pow(this.toDouble(), exp.toDouble()).toFloat()

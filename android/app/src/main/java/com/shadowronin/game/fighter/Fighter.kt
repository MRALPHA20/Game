package com.shadowronin.game.fighter

import com.shadowronin.game.core.ecs
import com.shadowronin.game.core.EntityId

// Fighter state constants
object States {
    const val IDLE       = "idle"
    const val WALK_F     = "walkForward"
    const val WALK_B     = "walkBackward"
    const val ATTACK     = "attack"
    const val BLOCK      = "block"
    const val DODGE      = "dodge"
    const val HIT        = "hit"
    const val KNOCKDOWN  = "knockdown"
    const val SPECIAL    = "special"
    const val DEAD       = "dead"
    const val PARRY_STUN = "parryStun"
    const val CHARGE     = "charge"
    const val AIR_DASH   = "airDash"
}

data class FighterConfig(
    val x: Float = 0f,
    val facing: Int = 1,
    val maxHp: Float = 100f,
    val attack: Float = 10f,
    val defense: Float = 5f,
    val speed: Float = 150f,
    val critChance: Float = 0.05f,
    val energyRegen: Float = 8f,
    val maxEnergy: Float = 100f,
    val weaponType: String = "sword",
    val skinId: String = "ronin"
)

/**
 * Fighter entity — direct port of Fighter.ts using the Android ECS.
 */
class Fighter(config: FighterConfig) {

    val entityId: EntityId = ecs.createEntity()
    val skeleton = Skeleton()

    var x: Float = config.x
    var y: Float = 0f
    var velX: Float = 0f
    var velY: Float = 0f
    var facing: Int = config.facing
    var airborne: Boolean = false
    var airY: Float = 0f
    var jumps: Int = 2
    var airDashes: Int = 1

    var hp: Float = config.maxHp
    val maxHp: Float = config.maxHp
    var energy: Float = config.maxEnergy
    val maxEnergy: Float = config.maxEnergy
    val energyRegen: Float = config.energyRegen

    var attack: Float = config.attack
    var defense: Float = config.defense
    var speed: Float = config.speed
    val critChance: Float = config.critChance
    val weaponType: String = config.weaponType
    val skinId: String = config.skinId

    var state: String = States.IDLE
    var hitstunTimer: Float = 0f
    var knockdownTimer: Float = 0f
    var parryStunTimer: Float = 0f
    var blockTimer: Float = 0f
    var dodgeTimer: Float = 0f
    var dodgeCooldown: Float = 0f
    var invincible: Float = 0f

    var comboCount: Int = 0
    var comboTimer: Float = 0f
    var hitCount: Int = 0
    val hitEffects = mutableListOf<Map<String, Any>>()
    val slashTrails = mutableListOf<Map<String, Any>>()

    // Special ability state
    var specialCooldowns: FloatArray = FloatArray(3) { 0f }
    var chargeTime: Float = 0f

    // Passive state
    var passiveTriggers = mutableMapOf<String, Any>()

    var soundCallback: ((String) -> Unit)? = null
    var lastHitMeta: Map<String, Any>? = null

    init {
        skeleton.weapon = config.weaponType
        skeleton.play(IDLE)
    }

    val isDead get() = state == States.DEAD || hp <= 0f
    val isBlocking get() = state == States.BLOCK
    val isAirborne get() = airborne

    // ── State Transitions ────────────────────────────────────────

    fun canAct(): Boolean = state !in listOf(
        States.ATTACK, States.SPECIAL, States.HIT,
        States.KNOCKDOWN, States.DEAD, States.PARRY_STUN
    )

    fun startAttack(move: Move, onHit: ((Hitbox, Fighter) -> Unit)? = null) {
        if (!canAct()) return
        state = States.ATTACK
        comboCount++
        comboTimer = 800f
        skeleton.play(move, {
            state = States.IDLE
            skeleton.play(IDLE)
        }, { hitbox, dmg, kb, hs ->
            onHit?.invoke(hitbox, this)
        })
    }

    fun startBlock() {
        if (state == States.DEAD || state == States.KNOCKDOWN) return
        state = States.BLOCK
        blockTimer = 0f
        skeleton.play(BLOCK)
    }

    fun stopBlock() {
        if (state == States.BLOCK) {
            state = States.IDLE
            skeleton.play(IDLE)
        }
    }

    fun startDodge() {
        if (!canAct() || dodgeCooldown > 0f) return
        state = States.DODGE
        dodgeTimer = 300f
        dodgeCooldown = 600f
        invincible = 200f
        velX = if (facing > 0) -speed * 0.8f else speed * 0.8f
        skeleton.play(DODGE, { state = States.IDLE; skeleton.play(IDLE) })
    }

    fun jump() {
        if (jumps <= 0) return
        jumps--
        airborne = true
        velY = -450f
        if (!isPlaying()) skeleton.play(JUMP)
    }

    // ── Damage / Hit ─────────────────────────────────────────────

    fun takeDamage(rawDamage: Float, knockback: Float, hitstun: Int,
                   sourceX: Float, isCrit: Boolean = false): Float {
        if (isDead || invincible > 0f) return 0f

        val reduced = (rawDamage - defense * 0.5f).coerceAtLeast(1f)
        val damageDealt = if (isCrit) reduced * 1.5f else reduced

        if (isBlocking && knockback < 12f) {
            // Block absorbs most damage
            hp -= damageDealt * 0.1f
            soundCallback?.invoke("block")
            return damageDealt * 0.1f
        }

        hp -= damageDealt
        hp = hp.coerceAtLeast(0f)

        soundCallback?.invoke("hit")
        hitEffects.add(mapOf("x" to x, "y" to y - 50f, "damage" to damageDealt, "crit" to isCrit, "timer" to 800f))

        comboCount = 0

        if (hp <= 0f) {
            state = States.DEAD
            skeleton.play(DEATH)
            return damageDealt
        }

        val kbDir = if (x > sourceX) 1f else -1f
        velX = kbDir * knockback * 60f
        velY = -knockback * 30f

        hitstunTimer = hitstun.toFloat()
        state = States.HIT
        skeleton.play(HIT_STUN, {
            if (state == States.HIT) { state = States.IDLE; skeleton.play(IDLE) }
        })

        return damageDealt
    }

    fun knockdown(sourceX: Float) {
        if (isDead) return
        state = States.KNOCKDOWN
        knockdownTimer = 1200f
        velX = (if (x > sourceX) 1f else -1f) * 200f
        velY = -300f
        skeleton.play(KNOCKDOWN, {
            if (state == States.KNOCKDOWN) { state = States.IDLE; skeleton.play(IDLE) }
        })
    }

    fun tryParry(attackerX: Float): Boolean {
        if (state != States.BLOCK) return false
        // Parry window: first 100ms of block
        if (blockTimer < 100f) {
            parryStunTimer = 600f
            return true
        }
        return false
    }

    // ── Energy ───────────────────────────────────────────────────

    fun useEnergy(amount: Float): Boolean {
        if (energy < amount) return false
        energy -= amount
        return true
    }

    fun regenEnergy(dt: Float) {
        energy = (energy + energyRegen * dt * 0.001f).coerceAtMost(maxEnergy)
    }

    // ── Update ───────────────────────────────────────────────────

    fun update(dt: Float, groundY: Float, arenaLeft: Float, arenaRight: Float) {
        if (isDead) {
            skeleton.update(dt, x, groundY, facing)
            return
        }

        // Timers
        if (hitstunTimer > 0f) { hitstunTimer -= dt; if (hitstunTimer <= 0f && state == States.HIT) { state = States.IDLE; skeleton.play(IDLE) } }
        if (knockdownTimer > 0f) { knockdownTimer -= dt }
        if (parryStunTimer > 0f) { parryStunTimer -= dt; if (parryStunTimer <= 0f && state == States.PARRY_STUN) { state = States.IDLE } }
        if (dodgeTimer > 0f) { dodgeTimer -= dt; if (dodgeTimer <= 0f && state == States.DODGE) { state = States.IDLE; velX = 0f } }
        if (state == States.BLOCK) blockTimer += dt
        if (dodgeCooldown > 0f) dodgeCooldown -= dt
        if (invincible > 0f) invincible -= dt
        if (comboTimer > 0f) { comboTimer -= dt; if (comboTimer <= 0f) comboCount = 0 }
        specialCooldowns.forEachIndexed { i, v -> if (v > 0f) specialCooldowns[i] = v - dt }
        for (i in hitEffects.indices.reversed()) {
            val e = hitEffects[i].toMutableMap()
            val timer = (e["timer"] as? Float ?: 0f) - dt
            if (timer <= 0f) hitEffects.removeAt(i) else { e["timer"] = timer; hitEffects[i] = e }
        }

        // Physics
        if (airborne) {
            velY += 900f * dt * 0.001f // gravity
            airY += velY * dt * 0.001f
            y = groundY + airY
            if (y >= groundY) {
                y = groundY; airY = 0f; velY = 0f
                airborne = false; jumps = 2; airDashes = 1
            }
        } else {
            y = groundY
        }

        // Horizontal movement
        x += velX * dt * 0.001f
        if (state != States.DODGE) velX *= 0.8f.pow(dt * 0.001f * 60f)

        // Arena bounds
        x = x.coerceIn(arenaLeft + 20f, arenaRight - 20f)

        // Regen
        regenEnergy(dt)

        // Skeleton update
        skeleton.update(dt, x, y, facing)
    }

    // ── Movement helpers ─────────────────────────────────────────

    fun moveLeft(dt: Float) {
        if (!canAct()) return
        velX = -speed
        facing = -1
        if (state == States.IDLE) { state = States.WALK_B; skeleton.play(WALK_BACKWARD) }
    }

    fun moveRight(dt: Float) {
        if (!canAct()) return
        velX = speed
        facing = 1
        if (state == States.IDLE) { state = States.WALK_F; skeleton.play(WALK_FORWARD) }
    }

    fun stopMoving() {
        if (state == States.WALK_F || state == States.WALK_B) {
            state = States.IDLE
            skeleton.play(IDLE)
        }
    }

    private fun isPlaying() = skeleton.isPlaying()

    // ── Cleanup ──────────────────────────────────────────────────

    fun destroy() {
        ecs.destroyEntity(entityId)
    }
}

private fun Float.pow(exp: Float): Float =
    Math.pow(this.toDouble(), exp.toDouble()).toFloat()

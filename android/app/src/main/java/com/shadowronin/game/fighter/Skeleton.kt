package com.shadowronin.game.fighter

import android.graphics.PointF
import kotlin.math.*

// Bone lengths (relative units, scaled at render time)
object BoneLengths {
    const val SPINE = 22f
    const val NECK = 6f
    const val UPPER_ARM_L = 16f; const val FOREARM_L = 14f
    const val UPPER_ARM_R = 16f; const val FOREARM_R = 14f
    const val UPPER_LEG_L = 20f; const val LOWER_LEG_L = 19f
    const val UPPER_LEG_R = 20f; const val LOWER_LEG_R = 19f
}

val REST_POSE = mapOf(
    "spine"      to -PI.toFloat() / 2f - 0.05f,
    "neck"       to -PI.toFloat() / 2f,
    "upperArmL"  to -PI.toFloat() * 0.55f, "forearmL" to -PI.toFloat() * 0.3f,
    "upperArmR"  to -PI.toFloat() * 0.35f, "forearmR" to -0.5f,
    "upperLegL"  to PI.toFloat() / 2f - 0.1f, "lowerLegL" to PI.toFloat() / 2f + 0.05f,
    "upperLegR"  to PI.toFloat() / 2f + 0.1f, "lowerLegR" to PI.toFloat() / 2f - 0.05f
)

private fun lerpAngle(a: Float, b: Float, t: Float): Float {
    var diff = b - a
    while (diff > PI) diff -= (PI * 2).toFloat()
    while (diff < -PI) diff += (PI * 2).toFloat()
    return a + diff * t
}

private fun easeInOut(t: Float): Float = if (t < 0.5f) 2f * t * t else -1f + (4f - 2f * t) * t
private fun easeOut(t: Float): Float = 1f - (1f - t) * (1f - t)

data class SkeletonGhost(
    val positions: Map<String, PointF>,
    val x: Float, val y: Float, val facing: Int,
    var alpha: Float
)

/**
 * Skeletal animation system — direct port of Skeleton.ts.
 */
class Skeleton {

    val pose = REST_POSE.toMutableMap()
    var weapon: String? = null
    var anim: Move? = null
    var animFrame = 0
    var animTimer = 0f
    var animCallback: (() -> Unit)? = null
    var animHitCallback: ((Hitbox, Int, Float, Int) -> Unit)? = null
    var queuedAnim: Triple<Move, (() -> Unit)?, ((Hitbox, Int, Float, Int) -> Unit)?>? = null
    val fromPose = REST_POSE.toMutableMap()
    val toPose = REST_POSE.toMutableMap()
    var activeHitbox: Hitbox? = null
    var offsetX = 0f
    var offsetY = 0f
    private var time = 0f
    private var hitFiredThisFrame = false
    val ghosts = mutableListOf<SkeletonGhost>()
    var lastX = 0f
    var lastY = 0f

    fun play(animation: Move, onComplete: (() -> Unit)? = null,
             onHit: ((Hitbox, Int, Float, Int) -> Unit)? = null) {
        if (animation.frames.isEmpty()) return
        anim = animation
        animFrame = 0
        animTimer = 0f
        animCallback = onComplete
        animHitCallback = onHit
        fromPose.putAll(pose)
        toPose.putAll(pose)
        toPose.putAll(animation.frames[0].pose)
        activeHitbox = null
        hitFiredThisFrame = false
    }

    fun queue(animation: Move, onComplete: (() -> Unit)? = null,
              onHit: ((Hitbox, Int, Float, Int) -> Unit)? = null) {
        queuedAnim = Triple(animation, onComplete, onHit)
    }

    fun isPlaying(moveName: String? = null): Boolean {
        if (moveName != null) return anim?.name == moveName
        return anim != null
    }

    fun getCurrentAnimName() = anim?.name

    fun update(dt: Float, x: Float = 0f, y: Float = 0f, facing: Int = 1) {
        time += dt

        // Update ghosts
        for (i in ghosts.indices.reversed()) {
            ghosts[i].alpha -= dt * 0.005f
            if (ghosts[i].alpha <= 0) ghosts.removeAt(i)
        }

        val distMoved = sqrt((x - lastX).pow(2) + (y - lastY).pow(2))
        if (distMoved > 8f || (anim?.type == "attack" && time % 40 < dt)) {
            if (ghosts.size >= 8) ghosts.removeAt(0)
            ghosts.add(SkeletonGhost(getWorldPositions(), x, y, facing, 0.6f))
        }
        lastX = x; lastY = y

        if (anim == null) {
            // Return to rest pose
            for (key in REST_POSE.keys) {
                pose[key] = lerpAngle(pose[key] ?: 0f, REST_POSE[key] ?: 0f, dt * 0.005f)
            }
            val breath = sin(time * 0.002f) * 0.02f
            pose["spine"] = (pose["spine"] ?: 0f) + breath
            pose["upperArmL"] = (pose["upperArmL"] ?: 0f) - breath
            pose["upperArmR"] = (pose["upperArmR"] ?: 0f) - breath
            offsetX *= 0.9f; offsetY *= 0.9f
            return
        }

        val frame = anim!!.frames[animFrame]
        animTimer += dt
        val t = (animTimer / frame.duration).coerceIn(0f, 1f)
        val easedT = if (frame.easing == "ease-out") easeOut(t) else easeInOut(t)

        for (key in toPose.keys) {
            val from = fromPose[key] ?: 0f
            val to = toPose[key] ?: 0f
            pose[key] = lerpAngle(from, to, easedT)
        }

        if (frame.offsetX != 0f) offsetX = frame.offsetX * easedT
        if (frame.offsetY != 0f) offsetY = frame.offsetY * easedT

        if (frame.hitbox != null && t >= frame.hitStart && t <= frame.hitEnd) {
            activeHitbox = frame.hitbox
            if (!hitFiredThisFrame) {
                hitFiredThisFrame = true
                animHitCallback?.invoke(frame.hitbox, frame.damage, frame.knockback, frame.hitstun)
            }
        } else {
            activeHitbox = null
        }

        if (animTimer >= frame.duration) {
            animTimer = 0f
            animFrame++
            hitFiredThisFrame = false

            if (animFrame >= anim!!.frames.size) {
                val cb = animCallback
                anim = null; animFrame = 0; activeHitbox = null
                cb?.invoke()

                val q = queuedAnim
                if (q != null) {
                    queuedAnim = null
                    play(q.first, q.second, q.third)
                }
                return
            }

            fromPose.putAll(pose)
            toPose.putAll(pose)
            toPose.putAll(anim!!.frames[animFrame].pose)
        }
    }

    /** Returns world-space bone positions as PointF map (relative to hip at 0,0). */
    fun getWorldPositions(scale: Float = 1f): Map<String, PointF> {
        val p = pose
        val hip = PointF(0f, 0f)
        val spineA = p["spine"] ?: 0f

        val chest = PointF(
            hip.x + cos(spineA) * BoneLengths.SPINE * scale,
            hip.y + sin(spineA) * BoneLengths.SPINE * scale
        )
        val neck = PointF(
            chest.x + cos(p["neck"] ?: 0f) * BoneLengths.NECK * scale,
            chest.y + sin(p["neck"] ?: 0f) * BoneLengths.NECK * scale
        )
        val head = PointF(neck.x, neck.y - 10f * scale)
        val shoulderL = PointF(chest.x - 8f * scale, chest.y)
        val shoulderR = PointF(chest.x + 8f * scale, chest.y)

        val absArmL = spineA + PI.toFloat() + (p["upperArmL"] ?: 0f)
        val elbowL = PointF(
            shoulderL.x + cos(absArmL) * BoneLengths.UPPER_ARM_L * scale,
            shoulderL.y + sin(absArmL) * BoneLengths.UPPER_ARM_L * scale
        )
        val handL = PointF(
            elbowL.x + cos(absArmL + (p["forearmL"] ?: 0f)) * BoneLengths.FOREARM_L * scale,
            elbowL.y + sin(absArmL + (p["forearmL"] ?: 0f)) * BoneLengths.FOREARM_L * scale
        )

        val absArmR = spineA + (p["upperArmR"] ?: 0f)
        val elbowR = PointF(
            shoulderR.x + cos(absArmR) * BoneLengths.UPPER_ARM_R * scale,
            shoulderR.y + sin(absArmR) * BoneLengths.UPPER_ARM_R * scale
        )
        val handR = PointF(
            elbowR.x + cos(absArmR + (p["forearmR"] ?: 0f)) * BoneLengths.FOREARM_R * scale,
            elbowR.y + sin(absArmR + (p["forearmR"] ?: 0f)) * BoneLengths.FOREARM_R * scale
        )

        val hipL = PointF(hip.x - 5f * scale, hip.y)
        val hipR = PointF(hip.x + 5f * scale, hip.y)

        val upperLegLA = p["upperLegL"] ?: 0f
        val kneeL = PointF(
            hipL.x + cos(upperLegLA) * BoneLengths.UPPER_LEG_L * scale,
            hipL.y + sin(upperLegLA) * BoneLengths.UPPER_LEG_L * scale
        )
        val lowerLA = upperLegLA + ((p["lowerLegL"] ?: 0f) - PI.toFloat() / 2f)
        val footL = PointF(
            kneeL.x + cos(lowerLA) * BoneLengths.LOWER_LEG_L * scale,
            kneeL.y + sin(lowerLA) * BoneLengths.LOWER_LEG_L * scale
        )

        val upperLegRA = p["upperLegR"] ?: 0f
        val kneeR = PointF(
            hipR.x + cos(upperLegRA) * BoneLengths.UPPER_LEG_R * scale,
            hipR.y + sin(upperLegRA) * BoneLengths.UPPER_LEG_R * scale
        )
        val lowerRA = upperLegRA + ((p["lowerLegR"] ?: 0f) - PI.toFloat() / 2f)
        val footR = PointF(
            kneeR.x + cos(lowerRA) * BoneLengths.LOWER_LEG_R * scale,
            kneeR.y + sin(lowerRA) * BoneLengths.LOWER_LEG_R * scale
        )

        return mapOf(
            "hip" to hip, "chest" to chest, "neck" to neck, "head" to head,
            "shoulderL" to shoulderL, "shoulderR" to shoulderR,
            "elbowL" to elbowL, "handL" to handL,
            "elbowR" to elbowR, "handR" to handR,
            "hipL" to hipL, "hipR" to hipR,
            "kneeL" to kneeL, "footL" to footL,
            "kneeR" to kneeR, "footR" to footR
        )
    }
}

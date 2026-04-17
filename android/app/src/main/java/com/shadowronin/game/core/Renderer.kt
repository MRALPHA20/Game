package com.shadowronin.game.core

import android.graphics.*
import android.view.SurfaceHolder
import com.shadowronin.game.fighter.Skeleton

/**
 * Android Canvas rendering layer — mirrors the TypeScript Renderer API.
 * All draw calls operate on the Canvas provided each frame.
 * Coordinate space: logical 800×450 mapped to physical screen via `scale`.
 */
class Renderer {

    var surfaceHolder: SurfaceHolder? = null
    var canvas: Canvas? = null

    var W: Float = 800f
    var H: Float = 450f
    var scale: Float = 1f
    var groundY: Float = 0f

    // Paint objects reused each frame to avoid allocation
    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = Typeface.MONOSPACE
    }
    private val shadowPaint = Paint(Paint.ANTI_ALIAS_FLAG)

    private var shakeX = 0f
    private var shakeY = 0f
    private var shakeIntensity = 0f
    private var shakeBiasX = 0f
    private var shakeBiasY = 0f
    private var flashColor = 0x00000000
    private var flashAlpha = 0f
    private var invertTimer = 0f

    // ── Lifecycle ──────────────────────────────────────────────────

    fun resize(w: Int, h: Int) {
        W = w.toFloat()
        H = h.toFloat()
        scale = minOf(W / 800f, H / 450f)
        groundY = H * 0.85f
    }

    fun beginFrame(c: Canvas) {
        canvas = c
        if (shakeIntensity > 0) {
            shakeX = (Math.random() * shakeIntensity * 2 - shakeIntensity).toFloat() + shakeBiasX
            shakeY = (Math.random() * shakeIntensity * 2 - shakeIntensity).toFloat() + shakeBiasY
            shakeIntensity *= 0.85f
            if (shakeIntensity < 0.5f) { shakeIntensity = 0f; shakeX = 0f; shakeY = 0f }
            c.save(); c.translate(shakeX, shakeY)
        }
        if (invertTimer > 0) {
            // Color invert via ColorMatrix
            val cm = ColorMatrix(floatArrayOf(
                -1f,0f,0f,0f,255f,
                 0f,-1f,0f,0f,255f,
                 0f,0f,-1f,0f,255f,
                 0f,0f,0f,1f,0f
            ))
            val cmf = ColorMatrixColorFilter(cm)
            fillPaint.colorFilter = cmf
        }
    }

    fun endFrame() {
        val c = canvas ?: return
        if (flashAlpha > 0) {
            fillPaint.colorFilter = null
            fillPaint.color = (flashColor and 0x00FFFFFF) or ((flashAlpha * 255).toInt() shl 24)
            c.drawRect(0f, 0f, W, H, fillPaint)
            flashAlpha -= 0.05f
        }
        if (shakeIntensity > 0 || shakeX != 0f) c.restore()
        if (invertTimer > 0) { invertTimer -= 16f; fillPaint.colorFilter = null }
        canvas = null
    }

    // ── Effect Triggers ────────────────────────────────────────────

    fun shake(intensity: Float, biasX: Float = 0f, biasY: Float = 0f) {
        shakeIntensity = intensity
        shakeBiasX = biasX
        shakeBiasY = biasY
    }

    fun flash(color: String, alpha: Float = 0.4f) {
        flashColor = parseColor(color)
        flashAlpha = alpha
    }

    fun invertScreen(durationMs: Float = 200f) { invertTimer = durationMs }

    // ── Color Utilities ────────────────────────────────────────────

    private fun parseColor(hex: String, alpha: Float = 1f): Int {
        return try {
            val base = Color.parseColor(if (hex.startsWith("#")) hex else "#$hex")
            if (alpha >= 1f) base
            else (base and 0x00FFFFFF) or ((alpha * 255).toInt() shl 24)
        } catch (e: Exception) { Color.WHITE }
    }

    private fun hexAlpha(hex: String, alpha: Float): Int {
        return try {
            val base = Color.parseColor(if (hex.startsWith("#")) hex else "#$hex")
            (base and 0x00FFFFFF) or ((alpha * 255).toInt() shl 24)
        } catch (e: Exception) { Color.WHITE }
    }

    // ── Drawing Primitives ─────────────────────────────────────────

    fun drawRect(x: Float, y: Float, w: Float, h: Float, color: String, alpha: Float = 1f) {
        val c = canvas ?: return
        fillPaint.color = hexAlpha(color, alpha)
        fillPaint.shader = null
        c.drawRect(x, y, x + w, y + h, fillPaint)
    }

    fun drawCircle(x: Float, y: Float, r: Float, color: String, alpha: Float = 1f) {
        val c = canvas ?: return
        fillPaint.color = hexAlpha(color, alpha)
        fillPaint.shader = null
        c.drawCircle(x, y, r, fillPaint)
    }

    fun drawLine(x1: Float, y1: Float, x2: Float, y2: Float, color: String, width: Float = 1f, alpha: Float = 1f) {
        val c = canvas ?: return
        strokePaint.color = hexAlpha(color, alpha)
        strokePaint.strokeWidth = width
        c.drawLine(x1, y1, x2, y2, strokePaint)
    }

    fun drawRoundRect(x: Float, y: Float, w: Float, h: Float, r: Float,
                      fillColor: String, borderColor: String? = null, alpha: Float = 1f) {
        val c = canvas ?: return
        val rect = RectF(x, y, x + w, y + h)
        fillPaint.style = Paint.Style.FILL
        fillPaint.color = hexAlpha(fillColor, alpha)
        fillPaint.shader = null
        c.drawRoundRect(rect, r, r, fillPaint)
        if (borderColor != null) {
            strokePaint.color = hexAlpha(borderColor, alpha)
            strokePaint.strokeWidth = 1.5f
            c.drawRoundRect(rect, r, r, strokePaint)
        }
    }

    data class TextOptions(
        val size: Float = 14f,
        val color: String = "#ffffff",
        val style: String = "normal",
        val font: String = "monospace",
        val align: String = "center",
        val alpha: Float = 1f,
        val shadow: String? = null,
        val shadowBlur: Float = 0f,
        val stroke: String? = null,
        val strokeWidth: Float = 2f
    )

    fun drawText(text: String, x: Float, y: Float, opts: TextOptions = TextOptions()) {
        val c = canvas ?: return
        textPaint.textSize = opts.size * scale
        textPaint.typeface = if (opts.style == "bold") Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
                             else Typeface.MONOSPACE
        textPaint.textAlign = when (opts.align) {
            "left"  -> Paint.Align.LEFT
            "right" -> Paint.Align.RIGHT
            else    -> Paint.Align.CENTER
        }

        val drawX = x
        val drawY = y

        if (opts.shadow != null) {
            textPaint.setShadowLayer(opts.shadowBlur, 2f, 2f, hexAlpha(opts.shadow, 0.8f))
        } else {
            textPaint.clearShadowLayer()
        }

        if (opts.stroke != null) {
            textPaint.style = Paint.Style.STROKE
            textPaint.strokeWidth = opts.strokeWidth
            textPaint.color = hexAlpha(opts.stroke, opts.alpha)
            c.drawText(text, drawX, drawY, textPaint)
        }

        textPaint.style = Paint.Style.FILL
        textPaint.color = hexAlpha(opts.color, opts.alpha)
        c.drawText(text, drawX, drawY, textPaint)
        textPaint.clearShadowLayer()
    }

    fun measureText(text: String, size: Float): Float {
        textPaint.textSize = size * scale
        return textPaint.measureText(text)
    }

    // ── Gradient Backgrounds ───────────────────────────────────────

    fun drawGradientRect(x: Float, y: Float, w: Float, h: Float,
                         colorTop: String, colorBottom: String) {
        val c = canvas ?: return
        fillPaint.shader = LinearGradient(
            x, y, x, y + h,
            parseColor(colorTop), parseColor(colorBottom),
            Shader.TileMode.CLAMP
        )
        c.drawRect(x, y, x + w, y + h, fillPaint)
        fillPaint.shader = null
    }

    // ── Shadow Wisp Button (from MenuScene) ───────────────────────

    fun drawShadowWispButton(x: Float, y: Float, w: Float, h: Float,
                             label: String, bgColor: String, isHover: Boolean) {
        val c = canvas ?: return
        val alpha = if (isHover) 0.95f else 0.75f
        val borderColor = if (isHover) "#ffffff" else "#555566"

        // Background
        fillPaint.color = hexAlpha(bgColor, alpha)
        fillPaint.shader = null
        val rect = RectF(x, y, x + w, y + h)
        c.drawRoundRect(rect, 4f, 4f, fillPaint)

        // Border
        strokePaint.color = parseColor(borderColor)
        strokePaint.strokeWidth = if (isHover) 2f else 1f
        c.drawRoundRect(rect, 4f, 4f, strokePaint)

        // Label
        textPaint.textSize = 9f * scale
        textPaint.typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
        textPaint.textAlign = Paint.Align.CENTER
        textPaint.color = if (isHover) Color.WHITE else parseColor("#aaaacc")
        textPaint.style = Paint.Style.FILL
        c.drawText(label, x + w / 2f, y + h / 2f + textPaint.textSize * 0.35f, textPaint)
    }

    // ── Skeleton Renderer ─────────────────────────────────────────
    // Draws a procedural stick-figure silhouette from bone positions.

    fun drawSkeleton(
        skeleton: Skeleton,
        x: Float, y: Float,
        facing: Int,
        color: String,
        weaponGlow: String?,
        sizeScale: Float = 1f,
        features: Map<String, Any>? = null
    ) {
        val c = canvas ?: return
        val positions = skeleton.getWorldPositions(scale * sizeScale)
        val fx = facing.toFloat()

        val bodyColor = parseColor(color)
        val lineWidth = 3.5f * scale * sizeScale

        // Draw motion-blur ghosts
        for (ghost in skeleton.ghosts) {
            val ga = (ghost.alpha * 255).toInt().coerceIn(0, 255)
            val ghostColor = (bodyColor and 0x00FFFFFF) or (ga shl 24)
            strokePaint.color = ghostColor
            strokePaint.strokeWidth = lineWidth * 0.6f
            drawSkeletonLines(c, ghost.positions, x + (ghost.x - skeleton.lastX) * fx, y, fx, strokePaint)
        }

        strokePaint.color = bodyColor
        strokePaint.strokeWidth = lineWidth
        strokePaint.strokeCap = Paint.Cap.ROUND

        drawSkeletonLines(c, positions, x, y, fx, strokePaint)

        // Weapon
        if (skeleton.weapon != null && positions["handR"] != null) {
            val hr = positions["handR"]!!
            val wx = x + hr.x * fx
            val wy = y + hr.y
            drawWeapon(c, wx, wy, fx, skeleton.weapon!!, weaponGlow, sizeScale)
        }

        // Head circle
        positions["head"]?.let { head ->
            val hx = x + head.x * fx
            val hy = y + head.y
            val hr2 = 8f * scale * sizeScale
            fillPaint.color = bodyColor
            fillPaint.shader = null
            c.drawCircle(hx, hy, hr2, fillPaint)

            // Eyes
            val eyeX = hx + fx * hr2 * 0.4f
            val eyeY = hy - hr2 * 0.1f
            fillPaint.color = weaponGlow?.let { parseColor(it) } ?: Color.CYAN
            c.drawCircle(eyeX, eyeY, 2.5f * scale * sizeScale, fillPaint)
        }
    }

    private fun drawSkeletonLines(
        c: Canvas, positions: Map<String, PointF>,
        ox: Float, oy: Float, fx: Float, paint: Paint
    ) {
        val bones = listOf(
            "hip" to "chest", "chest" to "neck",
            "chest" to "shoulderL", "shoulderL" to "elbowL", "elbowL" to "handL",
            "chest" to "shoulderR", "shoulderR" to "elbowR", "elbowR" to "handR",
            "hip" to "hipL", "hipL" to "kneeL", "kneeL" to "footL",
            "hip" to "hipR", "hipR" to "kneeR", "kneeR" to "footR"
        )
        for ((a, b) in bones) {
            val pa = positions[a] ?: continue
            val pb = positions[b] ?: continue
            c.drawLine(
                ox + pa.x * fx, oy + pa.y,
                ox + pb.x * fx, oy + pb.y,
                paint
            )
        }
    }

    private fun drawWeapon(c: Canvas, x: Float, y: Float, facing: Float,
                           weaponType: String, glow: String?, sizeScale: Float) {
        val length = 40f * scale * sizeScale
        val width = 2.5f * scale * sizeScale
        val glowColor = glow ?: "#88aaff"

        strokePaint.color = parseColor(glowColor)
        strokePaint.strokeWidth = width + 2f
        strokePaint.strokeCap = Paint.Cap.ROUND

        when (weaponType) {
            "sword", "katana" -> {
                c.drawLine(x, y, x + facing * length, y - length * 0.3f, strokePaint)
                strokePaint.color = Color.WHITE
                strokePaint.strokeWidth = width
                c.drawLine(x, y, x + facing * length, y - length * 0.3f, strokePaint)
            }
            "staff", "spear" -> {
                c.drawLine(x - facing * length * 0.3f, y, x + facing * length * 0.7f, y, strokePaint)
            }
            "fist", "claw" -> {
                strokePaint.strokeWidth = width * 1.5f
                c.drawLine(x, y, x + facing * length * 0.5f, y - 5f * scale, strokePaint)
            }
            else -> {
                c.drawLine(x, y, x + facing * length, y, strokePaint)
            }
        }
    }

    // ── Hit Flash / Damage Numbers ────────────────────────────────

    fun drawDamageNumber(amount: Int, x: Float, y: Float, isCrit: Boolean = false) {
        val c = canvas ?: return
        textPaint.textSize = (if (isCrit) 18f else 13f) * scale
        textPaint.typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
        textPaint.textAlign = Paint.Align.CENTER
        textPaint.color = if (isCrit) parseColor("#ffcc00") else parseColor("#ff4444")
        textPaint.setShadowLayer(4f, 1f, 1f, Color.BLACK)
        c.drawText(if (isCrit) "!!$amount!!" else amount.toString(), x, y, textPaint)
        textPaint.clearShadowLayer()
    }

    // ── Health Bar ────────────────────────────────────────────────

    fun drawHealthBar(x: Float, y: Float, w: Float, h: Float,
                      current: Float, max: Float,
                      color: String = "#00ff66", bgColor: String = "#330000") {
        drawRect(x, y, w, h, bgColor)
        val pct = (current / max).coerceIn(0f, 1f)
        val barColor = when {
            pct > 0.5f -> color
            pct > 0.25f -> "#ffaa00"
            else -> "#ff2200"
        }
        if (pct > 0) drawRect(x, y, w * pct, h, barColor)
        strokePaint.color = parseColor("#ffffff", 0.3f)
        strokePaint.strokeWidth = 1f
        val r = RectF(x, y, x + w, y + h)
        canvas?.drawRect(r, strokePaint)
    }

    // ── Energy Bar ───────────────────────────────────────────────

    fun drawEnergyBar(x: Float, y: Float, w: Float, h: Float,
                      current: Float, max: Float) {
        drawRect(x, y, w, h, "#001133")
        val pct = (current / max).coerceIn(0f, 1f)
        if (pct > 0) drawRect(x, y, w * pct, h, "#0088ff")
    }
}

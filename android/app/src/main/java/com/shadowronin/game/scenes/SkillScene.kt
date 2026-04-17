package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager

/**
 * Skill tree — shows locked/unlocked skills, spend skill points to unlock.
 */
class SkillScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private data class Skill(
        val id: String, val name: String, val desc: String,
        val cost: Int, val tier: Int,   // 0=root, 1=mid, 2=advanced
        val prereq: String? = null,
        val color: String = "#4488ff"
    )

    private val skills = listOf(
        // Tier 0 — base
        Skill("power_strike",   "Power Strike",   "+15% attack damage",       1, 0, color = "#ff6644"),
        Skill("iron_body",      "Iron Body",      "+15% max HP",              1, 0, color = "#4488ff"),
        Skill("swift_feet",     "Swift Feet",     "+12% movement speed",      1, 0, color = "#44ffcc"),
        Skill("energy_flow",    "Energy Flow",    "+25% energy regen",        1, 0, color = "#ffcc44"),
        // Tier 1 — mid
        Skill("combo_master",   "Combo Master",   "Extend combo window 20%",  2, 1, prereq = "power_strike", color = "#ff9944"),
        Skill("berserker",      "Berserker",      "+20% atk when HP < 30%",   2, 1, prereq = "power_strike", color = "#ff4444"),
        Skill("fortress",       "Fortress",       "+20% defense",             2, 1, prereq = "iron_body",    color = "#6699ff"),
        Skill("second_wind",    "Second Wind",    "Heal 8% HP on kill",       2, 1, prereq = "iron_body",    color = "#44cc88"),
        Skill("blitz",          "Blitz",          "Dodge distance +40%",      2, 1, prereq = "swift_feet",   color = "#00ffcc"),
        Skill("phantom_step",   "Phantom Step",   "Invincibility +60ms dodge",2, 1, prereq = "swift_feet",   color = "#88ffee"),
        Skill("chi_surge",      "Chi Surge",      "Special move cost -20%",   2, 1, prereq = "energy_flow",  color = "#ffee44"),
        Skill("focus",          "Focus",          "+10% crit chance",         2, 1, prereq = "energy_flow",  color = "#ffcc00"),
        // Tier 2 — advanced
        Skill("dragon_fist",    "Dragon Fist",    "Heavy combo deals +30% dmg",3, 2, prereq = "combo_master", color = "#ff6600"),
        Skill("void_strike",    "Void Strike",    "Special ignores 50% def",  3, 2, prereq = "chi_surge",    color = "#cc44ff"),
        Skill("shadow_clone",   "Shadow Clone",   "10% chance to dodge hits", 3, 2, prereq = "phantom_step", color = "#8844ff"),
        Skill("titan_guard",    "Titan Guard",    "Block absorbs 95% damage", 3, 2, prereq = "fortress",     color = "#4466ff")
    )

    private var scrollY = 0f
    private var toastMsg = ""
    private var toastTimer = 0f

    override fun update(dt: Float) {
        if (toastTimer > 0f) toastTimer -= dt
        val save = SaveManager.load()
        drawSkillTree(save)
    }

    private fun drawSkillTree(save: com.shadowronin.game.core.SaveData) {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#030008", "#080018")

        r.drawText("SKILL TREE", W / 2f, 28f,
            TextOptions(size = 20f, color = "#cc88ff", style = "bold", shadow = "#660099", shadowBlur = 12f))
        r.drawText("Skill Points: ${save.skillPoints}", W / 2f, 46f,
            TextOptions(size = 10f, color = "#aaaaff", style = "bold"))

        val dy = input.dragDeltaY
        if (kotlin.math.abs(dy) > 2f) {
            scrollY -= dy
            scrollY = scrollY.coerceIn(0f, 300f)
        }

        // Draw tree in tiers
        val tierY = listOf(70f, 180f, 295f)
        val tierNames = listOf("FOUNDATION", "MASTERY", "LEGENDARY")
        val tierColors = listOf("#aaaaaa", "#4488ff", "#cc44ff")

        // Draw tier headers and connector lines
        for (t in 0..2) {
            val ty = tierY[t] - scrollY
            if (ty < -20f || ty > H + 20f) continue
            r.drawText("── ${tierNames[t]} ──", W / 2f, ty,
                TextOptions(size = 8f, color = tierColors[t], alpha = 0.6f))
        }

        // Skill cards
        val nodeW = 130f; val nodeH = 75f
        val tierSkills = skills.groupBy { it.tier }

        for (t in 0..2) {
            val tieredSkills = tierSkills[t] ?: continue
            val cols = tieredSkills.size
            val totalW = cols * nodeW + (cols - 1) * 10f
            val startX = W / 2f - totalW / 2f
            val ny = tierY[t] + 12f - scrollY

            tieredSkills.forEachIndexed { ci, skill ->
                val sx = startX + ci * (nodeW + 10f)
                if (ny + nodeH < 0f || ny > H) return@forEachIndexed

                val unlocked = skill.id in save.skills
                val prereqMet = skill.prereq == null || skill.prereq in save.skills
                val canAfford = save.skillPoints >= skill.cost && prereqMet && !unlocked

                val bg = when {
                    unlocked  -> "#080a1a"
                    prereqMet -> "#0a0820"
                    else      -> "#080808"
                }
                val border = when {
                    unlocked  -> skill.color
                    prereqMet -> if (input.isMouseInRegion(sx, ny, nodeW, nodeH)) skill.color else "#444466"
                    else      -> "#222222"
                }

                r.drawRoundRect(sx, ny, nodeW, nodeH, 7f, bg, border, if (unlocked) 1f else 0.75f)

                // Connector to prereq
                if (skill.prereq != null) {
                    val prereqSkill = skills.find { it.id == skill.prereq }
                    if (prereqSkill != null) {
                        val prereqTiered = tierSkills[prereqSkill.tier] ?: emptyList()
                        val prereqCol = prereqTiered.indexOf(prereqSkill)
                        val prereqTotal = prereqTiered.size
                        val prereqTotalW = prereqTotal * nodeW + (prereqTotal - 1) * 10f
                        val prereqStartX = W / 2f - prereqTotalW / 2f
                        val px = prereqStartX + prereqCol * (nodeW + 10f) + nodeW / 2f
                        val py = tierY[prereqSkill.tier] + 12f + nodeH - scrollY
                        r.drawLine(sx + nodeW / 2f, ny, px, py,
                            if (unlocked) skill.color else "#333355", 1f, 0.4f)
                    }
                }

                if (unlocked) {
                    r.drawCircle(sx + nodeW - 12f, ny + 12f, 6f, skill.color)
                    r.drawText("✓", sx + nodeW - 12f, ny + 16f,
                        TextOptions(size = 7f, color = "#000000", style = "bold"))
                }

                r.drawText(skill.name, sx + nodeW / 2f, ny + 18f,
                    TextOptions(size = 7f, color = if (unlocked) skill.color else if (prereqMet) "#ccccff" else "#444444", style = "bold"))
                r.drawText(skill.desc, sx + nodeW / 2f, ny + 32f,
                    TextOptions(size = 5.5f, color = if (unlocked) "#aaaacc" else "#555577"))

                // Unlock button
                if (!unlocked) {
                    val ubW = nodeW - 16f; val ubH = 18f
                    val ubX = sx + 8f; val ubY = ny + nodeH - ubH - 6f
                    r.drawRoundRect(ubX, ubY, ubW, ubH, 4f,
                        if (canAfford) "#110022" else "#0a0a0a",
                        if (canAfford) skill.color else "#333333")
                    val label = when {
                        !prereqMet -> "LOCKED"
                        canAfford  -> "${skill.cost} PT  UNLOCK"
                        else       -> "NEED ${skill.cost} PTS"
                    }
                    r.drawText(label, ubX + ubW / 2f, ubY + 9f,
                        TextOptions(size = 5.5f, color = if (canAfford) skill.color else "#555555", style = "bold"))
                    if (canAfford && input.consumeTapInRegion(ubX, ubY, ubW, ubH) != null) {
                        unlockSkill(skill, save)
                    }
                }
            }
        }

        // Toast
        if (toastTimer > 0f) {
            r.drawRoundRect(W / 2f - 130f, H - 52f, 260f, 32f, 6f, "#050008", "#9933ff")
            r.drawText(toastMsg, W / 2f, H - 36f, TextOptions(size = 9f, color = "#cc88ff"))
        }

        // Back
        val backW = 100f; val backH = 32f
        val backX = W / 2f - backW / 2f; val backY = H - backH - 8f
        r.drawRoundRect(backX, backY, backW, backH, 6f,
            if (input.isMouseInRegion(backX, backY, backW, backH)) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("◄ BACK", W / 2f, backY + 12f, TextOptions(size = 9f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }
    }

    private fun unlockSkill(skill: Skill, save: com.shadowronin.game.core.SaveData) {
        save.skillPoints -= skill.cost
        if (skill.id !in save.skills) save.skills.add(skill.id)
        if (save.activeSkills.size < 3 && skill.id !in save.activeSkills) save.activeSkills.add(skill.id)
        SaveManager.write(save)
        game.audio.play("chime")
        toastMsg = "${skill.name} unlocked!"
        toastTimer = 2000f
    }

    override fun cleanup() {}
}

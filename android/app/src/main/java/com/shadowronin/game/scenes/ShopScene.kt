package com.shadowronin.game.scenes

import com.shadowronin.game.Game
import com.shadowronin.game.core.Renderer.TextOptions
import com.shadowronin.game.core.SaveManager

/**
 * Gear shop — buy items with gold, shows equipped items and stats.
 */
class ShopScene(private val game: Game) : Scene {

    private val r get() = game.renderer
    private val input get() = game.input

    private data class GearItem(
        val id: String, val name: String, val desc: String,
        val slot: String, val cost: Int,
        val atkBonus: Int = 0, val defBonus: Int = 0, val hpBonus: Int = 0,
        val spdBonus: Int = 0
    )

    private val shopItems = listOf(
        GearItem("iron_sword",   "Iron Sword",     "+10 Attack",           "weapon",    300, atkBonus = 10),
        GearItem("shadow_blade", "Shadow Blade",   "+18 Attack, +5 Spd",   "weapon",    700, atkBonus = 18, spdBonus = 5),
        GearItem("void_katana",  "Void Katana",    "+28 Attack, +3% Crit", "weapon",   1500, atkBonus = 28),
        GearItem("leather_vest", "Leather Vest",   "+8 Defense",           "armor",     250, defBonus = 8),
        GearItem("chain_mail",   "Chain Mail",     "+16 Defense, +20 HP",  "armor",     600, defBonus = 16, hpBonus = 20),
        GearItem("shadow_coat",  "Shadow Coat",    "+24 Defense",          "armor",    1200, defBonus = 24),
        GearItem("iron_helm",    "Iron Helm",      "+6 Defense, +10 HP",   "helm",      200, defBonus = 6, hpBonus = 10),
        GearItem("wolf_helm",    "Wolf Helm",      "+12 Defense, +15 HP",  "helm",      550, defBonus = 12, hpBonus = 15),
        GearItem("speed_ring",   "Speed Ring",     "+15 Speed",            "accessory", 350, spdBonus = 15),
        GearItem("power_amulet", "Power Amulet",   "+12 Attack, +8 Def",   "accessory", 800, atkBonus = 12, defBonus = 8),
        GearItem("hp_pendant",   "HP Pendant",     "+50 Max HP",           "accessory", 450, hpBonus = 50),
        GearItem("spirit_fox",   "Spirit Fox",     "+5 Atk, +5 Def pet",   "pet",       900, atkBonus = 5, defBonus = 5)
    )

    private val slotColors = mapOf(
        "weapon" to "#ff8866", "armor" to "#4488ff",
        "helm" to "#88aaff", "accessory" to "#ffcc44", "pet" to "#ff88cc"
    )

    private var scrollY = 0f
    private var toastMsg = ""
    private var toastTimer = 0f
    private var activeTab = "all"   // all / weapon / armor / accessory

    override fun update(dt: Float) {
        if (toastTimer > 0f) toastTimer -= dt
        val save = SaveManager.load()
        drawShop(save)
    }

    private fun drawShop(save: com.shadowronin.game.core.SaveData) {
        val W = r.W; val H = r.H
        r.drawGradientRect(0f, 0f, W, H, "#040806", "#0a1208")

        r.drawText("GEAR SHOP", W / 2f, 26f,
            TextOptions(size = 20f, color = "#88ffaa", style = "bold", shadow = "#226633", shadowBlur = 12f))
        r.drawText("Gold: ${save.gold}g", W / 2f, 44f,
            TextOptions(size = 10f, color = "#ffd700", style = "bold"))

        // Equipped stats panel
        val panelW = W * 0.28f; val panelX = W - panelW - 10f; val panelY = 55f
        r.drawRoundRect(panelX, panelY, panelW, 160f, 6f, "#040a06", "#224433", 0.8f)
        r.drawText("EQUIPPED", panelX + panelW / 2f, panelY + 15f,
            TextOptions(size = 8f, color = "#44cc88", style = "bold"))

        val equipped = save.equipped
        val slots = listOf(
            "weapon" to (equipped.weapon ?: "—"),
            "armor"  to (equipped.armor  ?: "—"),
            "helm"   to (equipped.helm   ?: "—"),
            "access" to (equipped.accessory ?: "—"),
            "pet"    to (equipped.pet    ?: "—")
        )
        slots.forEachIndexed { i, (slot, id) ->
            val item = shopItems.find { it.id == id }
            val col = slotColors[if (slot == "access") "accessory" else slot] ?: "#888888"
            r.drawText("${slot.uppercase()}: ${item?.name ?: "—"}", panelX + panelW / 2f, panelY + 32f + i * 20f,
                TextOptions(size = 6f, color = if (id == "—") "#444444" else col))
        }

        // Computed bonus stats
        val totalAtk = shopItems.filter { isEquipped(it.id, save) }.sumOf { it.atkBonus }
        val totalDef = shopItems.filter { isEquipped(it.id, save) }.sumOf { it.defBonus }
        val totalHp  = shopItems.filter { isEquipped(it.id, save) }.sumOf { it.hpBonus }
        r.drawText("+ATK $totalAtk  +DEF $totalDef  +HP $totalHp", panelX + panelW / 2f, panelY + 148f,
            TextOptions(size = 6f, color = "#88ccaa"))

        // Filter tabs
        val tabs = listOf("all", "weapon", "armor", "accessory", "pet")
        val tabW = (W * 0.68f - (tabs.size - 1) * 6f) / tabs.size
        tabs.forEachIndexed { i, tab ->
            val tx = 10f + i * (tabW + 6f); val ty = 56f
            val active = tab == activeTab
            r.drawRoundRect(tx, ty, tabW, 24f, 4f,
                if (active) "#0a1a0a" else "#0a0a0a",
                if (active) "#44cc88" else "#334433")
            r.drawText(tab.uppercase(), tx + tabW / 2f, ty + 10f,
                TextOptions(size = 6f, color = if (active) "#88ffaa" else "#557755"))
            if (input.consumeTapInRegion(tx, ty, tabW, 24f) != null) {
                activeTab = tab; scrollY = 0f; game.audio.play("menuSelect")
            }
        }

        // Scroll
        val dy = input.dragDeltaY
        if (kotlin.math.abs(dy) > 2f) {
            scrollY -= dy
            scrollY = scrollY.coerceIn(0f, (shopItems.size * 90f).coerceAtLeast(0f))
        }

        val filtered = if (activeTab == "all") shopItems else shopItems.filter { it.slot == activeTab }
        val itemW = W * 0.68f - 20f; val itemH = 80f
        val itemX = 10f; val listStartY = 88f

        filtered.forEachIndexed { i, item ->
            val iy = listStartY + i * (itemH + 8f) - scrollY
            if (iy + itemH < 0f || iy > H) return@forEachIndexed

            val owned   = item.id in save.inventory
            val equipped = isEquipped(item.id, save)
            val slotCol = slotColors[item.slot] ?: "#888888"
            val canAfford = save.gold >= item.cost

            r.drawRoundRect(itemX, iy, itemW, itemH, 7f,
                if (equipped) "#0a1a0a" else if (owned) "#0a0a1a" else "#0a0a0a",
                if (equipped) "#44cc88" else if (owned) "#4466cc" else slotCol, 0.7f)
            r.drawRect(itemX, iy, 4f, itemH, slotCol)

            r.drawText(item.name, itemX + itemW * 0.35f, iy + 16f,
                TextOptions(size = 9f, color = "#ffffff", style = "bold", align = "center"))
            r.drawText(item.desc, itemX + itemW * 0.35f, iy + 30f,
                TextOptions(size = 7f, color = "#aaaacc", align = "center"))
            r.drawText(item.slot.uppercase(), itemX + 14f, iy + 55f,
                TextOptions(size = 6f, color = slotCol, align = "left"))

            // Price / action button
            val btnW2 = 80f; val btnH2 = 24f
            val btnX = itemX + itemW - btnW2 - 8f; val btnY = iy + itemH / 2f - btnH2 / 2f

            when {
                equipped -> {
                    r.drawRoundRect(btnX, btnY, btnW2, btnH2, 5f, "#003311", "#44cc88")
                    r.drawText("EQUIPPED", btnX + btnW2 / 2f, btnY + 9f,
                        TextOptions(size = 6f, color = "#88ffaa", style = "bold"))
                }
                owned -> {
                    r.drawRoundRect(btnX, btnY, btnW2, btnH2, 5f, "#0a0a33", "#4466cc")
                    r.drawText("EQUIP", btnX + btnW2 / 2f, btnY + 9f,
                        TextOptions(size = 7f, color = "#88aaff", style = "bold"))
                    if (input.consumeTapInRegion(btnX, btnY, btnW2, btnH2) != null) {
                        equipItem(item, save); game.audio.play("menuSelect")
                    }
                }
                else -> {
                    r.drawRoundRect(btnX, btnY, btnW2, btnH2, 5f,
                        if (canAfford) "#1a1200" else "#111111",
                        if (canAfford) "#ccaa00" else "#444444")
                    r.drawText("${item.cost}g", btnX + btnW2 / 2f, btnY + 9f,
                        TextOptions(size = 7f, color = if (canAfford) "#ffd700" else "#444444", style = "bold"))
                    if (canAfford && input.consumeTapInRegion(btnX, btnY, btnW2, btnH2) != null) {
                        buyItem(item, save)
                    }
                }
            }
        }

        // Toast
        if (toastTimer > 0f) {
            r.drawRoundRect(W / 2f - 130f, H - 50f, 260f, 32f, 6f, "#040806", "#44cc88")
            r.drawText(toastMsg, W / 2f, H - 36f, TextOptions(size = 9f, color = "#aaffcc"))
        }

        // Back
        val backW = 100f; val backH = 32f
        val backX = W - backW - 10f; val backY = H - backH - 8f
        r.drawRoundRect(backX, backY, backW, backH, 6f,
            if (input.isMouseInRegion(backX, backY, backW, backH)) "#1a0000" else "#0a0000", "#cc3333")
        r.drawText("◄ BACK", backX + backW / 2f, backY + 12f, TextOptions(size = 9f, color = "#ff6666"))
        if (input.consumeTapInRegion(backX, backY, backW, backH) != null) {
            game.audio.play("menuSelect"); game.changeScene("menu")
        }
    }

    private fun isEquipped(itemId: String, save: com.shadowronin.game.core.SaveData): Boolean {
        return itemId == save.equipped.weapon || itemId == save.equipped.armor ||
               itemId == save.equipped.helm   || itemId == save.equipped.accessory ||
               itemId == save.equipped.pet
    }

    private fun buyItem(item: GearItem, save: com.shadowronin.game.core.SaveData) {
        save.gold -= item.cost
        if (item.id !in save.inventory) save.inventory.add(item.id)
        SaveManager.write(save)
        game.audio.play("coin")
        toastMsg = "Bought ${item.name}!"
        toastTimer = 2000f
    }

    private fun equipItem(item: GearItem, save: com.shadowronin.game.core.SaveData) {
        val eq = save.equipped
        val newEq = when (item.slot) {
            "weapon"    -> eq.copy(weapon = item.id)
            "armor"     -> eq.copy(armor  = item.id)
            "helm"      -> eq.copy(helm   = item.id)
            "accessory" -> eq.copy(accessory = item.id)
            "pet"       -> eq.copy(pet = item.id)
            else        -> eq
        }
        SaveManager.write(save.copy(equipped = newEq))
        toastMsg = "Equipped ${item.name}!"
        toastTimer = 2000f
    }

    override fun cleanup() {}
}

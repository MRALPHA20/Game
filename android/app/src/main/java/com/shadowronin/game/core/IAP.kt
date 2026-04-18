package com.shadowronin.game.core

import android.app.Activity

/**
 * Temporary IAP shim for local/dev Android runs.
 * Keeps gameplay functional while real billing integration is finalized.
 */
class IAP(private val activity: Activity) {

    private var onPurchaseCallback: ((productId: String, success: Boolean) -> Unit)? = null

    val PRODUCTS = listOf(
        "gems_100", "gems_500", "gems_1200",
        "no_ads", "premium_pack", "season_pass_premium"
    )

    val GEM_REWARDS = mapOf(
        "gems_100"  to 100,
        "gems_500"  to 500,
        "gems_1200" to 1200
    )

    fun init(onPurchase: (productId: String, success: Boolean) -> Unit) {
        onPurchaseCallback = onPurchase
    }

    fun purchase(productId: String) {
        // Dev/local fallback: report purchase as unavailable instead of crashing.
        onPurchaseCallback?.invoke(productId, false)
    }

    fun destroy() {
        // No-op
    }
}

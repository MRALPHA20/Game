package com.shadowronin.game.core

import android.app.Activity
import com.android.billingclient.api.*

/**
 * Google Play Billing wrapper — replaces Capacitor IAP plugin.
 */
class IAP(private val activity: Activity) {

    private var billingClient: BillingClient? = null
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
        billingClient = BillingClient.newBuilder(activity)
            .setListener { result, purchases ->
                if (result.responseCode == BillingClient.BillingResponseCode.OK && purchases != null) {
                    for (purchase in purchases) {
                        handlePurchase(purchase)
                    }
                }
            }
            .enablePendingPurchases(
                PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()
            )
            .build()

        billingClient?.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                    handlePendingPurchases()
                }
            }
            override fun onBillingServiceDisconnected() { /* retry on next purchase attempt */ }
        })
    }

    fun purchase(productId: String) {
        val client = billingClient ?: return
        if (!client.isReady) return

        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(listOf(
                QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(productId)
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build()
            )).build()

        client.queryProductDetailsAsync(params) { result, productDetailsList ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) return@queryProductDetailsAsync
            val detail = productDetailsList.firstOrNull() ?: return@queryProductDetailsAsync
            val flowParams = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(listOf(
                    BillingFlowParams.ProductDetailsParams.newBuilder()
                        .setProductDetails(detail)
                        .build()
                )).build()
            activity.runOnUiThread {
                client.launchBillingFlow(activity, flowParams)
            }
        }
    }

    private fun handlePurchase(purchase: Purchase) {
        if (purchase.purchaseState != Purchase.PurchaseState.PURCHASED) return
        val productId = purchase.products.firstOrNull() ?: return

        // Acknowledge
        if (!purchase.isAcknowledged) {
            val ackParams = AcknowledgePurchaseParams.newBuilder()
                .setPurchaseToken(purchase.purchaseToken).build()
            billingClient?.acknowledgePurchase(ackParams) {}
        }

        onPurchaseCallback?.invoke(productId, true)
    }

    private fun handlePendingPurchases() {
        val params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP).build()
        billingClient?.queryPurchasesAsync(params) { _, purchases ->
            purchases.filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }
                .forEach { handlePurchase(it) }
        }
    }

    fun destroy() {
        billingClient?.endConnection()
        billingClient = null
    }
}

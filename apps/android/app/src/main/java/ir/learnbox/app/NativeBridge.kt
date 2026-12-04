package ir.learnbox.app

import android.webkit.JavascriptInterface

/**
 * M1/M2: the JS<->native bridge the web app uses for Myket/Bazaar IAB, one build flavor per
 * store (see app/build.gradle.kts "store" flavor dimension and ir.learnbox.app.billing).
 *
 * Response shape mirrors `ZarinpalRequestOutcome` (apps/website/lib/zarinpal.ts):
 * { status: "succeeded" | "rejected" | "error" | "unavailable" | "pending", ... }. A
 * `succeeded` result only means Myket returned a receipt; the website verifies its purchaseToken
 * server-side before granting access. The generic flavor (no billing bridge) and any flavor
 * before its real wiring lands keep answering "unavailable" — honest, never a faked success.
 */
object PurchaseBridgeLogic {
    fun unavailable(): String = """{"status":"unavailable","channel":"${BuildConfig.STORE_CHANNEL}"}"""
}

/** Exposed to the WebView as `window.LearnBoxNative`. Methods must stay pure JSON-in/JSON-out. */
class LearnBoxNativeBridge(private val activity: MainActivity) {
    private val billingBridge = ir.learnbox.app.billing.createBillingBridge(activity)

    @JavascriptInterface
    fun getPlatform(): String = "android"

    /** "android_myket" | "android_bazaar" | "none" — lets the web app pick the store's server route. */
    @JavascriptInterface
    fun getStoreChannel(): String = BuildConfig.STORE_CHANNEL

    /**
     * Returns immediately with "pending" (real store flavors) or "unavailable" (generic / no
     * bridge). The FINAL result arrives later via
     * window.LearnBoxNativeCallbacks.onPurchaseResult(jsonString) on the WebView's JS side —
     * this call can't be synchronous because the store purchase UI is a separate Activity the
     * user interacts with.
     */
    @JavascriptInterface
    fun requestPurchase(sku: String, developerPayload: String?): String {
        val bridge = billingBridge ?: return PurchaseBridgeLogic.unavailable()
        // A bound purchase never falls back to an unbound billing flow.
        if (developerPayload != null && !developerPayload.matches(Regex("[0-9a-f]{64}")))
            return """{"status":"error","reason":"invalid_payload"}"""
        activity.runOnUiThread {
            bridge.launchPurchase(sku, developerPayload, { resultJson -> activity.deliverPurchaseResult(resultJson) })
        }
        return """{"status":"pending","channel":"${BuildConfig.STORE_CHANNEL}"}"""
    }

    @JavascriptInterface
    fun requestPurchase(sku: String): String = requestPurchase(sku, null)

    @JavascriptInterface
    fun requestSubscriptionPurchase(sku: String, developerPayload: String): String {
        if (BuildConfig.STORE_CHANNEL != "android_bazaar" || !developerPayload.matches(Regex("[0-9a-f]{64}")))
            return PurchaseBridgeLogic.unavailable()
        val bridge = billingBridge ?: return PurchaseBridgeLogic.unavailable()
        activity.runOnUiThread {
            bridge.launchPurchase(sku, developerPayload, { result -> activity.deliverPurchaseResult(result) }, subscription = true)
        }
        return """{"status":"pending","channel":"${BuildConfig.STORE_CHANNEL}"}"""
    }

    @JavascriptInterface
    fun restorePurchases(): String {
        if (BuildConfig.STORE_CHANNEL != "android_bazaar") return PurchaseBridgeLogic.unavailable()
        val bridge = billingBridge ?: return PurchaseBridgeLogic.unavailable()
        activity.runOnUiThread {
            bridge.restorePurchases { result -> activity.deliverRestoreResult(result) }
        }
        return """{"status":"pending"}"""
    }

    fun onActivityResult(requestCode: Int, resultCode: Int, data: android.content.Intent?): Boolean =
        billingBridge?.onActivityResult(requestCode, resultCode, data) ?: false

    fun dispose() {
        billingBridge?.dispose()
    }
}

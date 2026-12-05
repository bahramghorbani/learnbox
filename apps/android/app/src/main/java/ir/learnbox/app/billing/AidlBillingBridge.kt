package ir.learnbox.app.billing

import android.app.Activity
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import com.android.vending.billing.IInAppBillingService

private const val API_VERSION = 3
private const val REQUEST_CODE = 4821

/** A store whose service is killed and not allowed to restart (MIUI Autostart off) accepts the bind
 * but never connects; without a deadline the purchase button would wait forever. */
private const val CONNECT_TIMEOUT_MS = 10_000L

/** One Iranian store's IAB v3 AIDL endpoint; each store flavor's BillingBridgeFactory picks one. */
data class StoreBilling(
    val servicePackage: String,
    val serviceAction: String,
    val channel: String,
    val tag: String,
    /** Bazaar: ask getPurchaseConfig for getBuyIntentV3/V2, which return a plain Intent our own
     * foreground activity starts. The legacy PendingIntent is started on the store's behalf and
     * MIUI's "background pop-up" permission silently cancels it. */
    val modernBuyIntent: Boolean = false,
)

/**
 * Real IAB v3 client for Myket and Cafe Bazaar — both speak Google Play's legacy AIDL protocol
 * and differ only in the bind target (Myket:
 * https://myket.ir/kb/pages/in-app-purchase-implementation-steps/, Bazaar:
 * https://developers.cafebazaar.ir/en/guidelines/in-app-billing/migrate-google-play). Launches the
 * purchase intent and hands back the purchase token. The website submits that token to its
 * server-side verifier before granting any entitlement.
 *
 * ponytail: deliberately does NOT verify the purchase signature client-side or call
 * consumePurchase. The server-side store verification endpoint is the entitlement boundary; only
 * it can grant access. Consumption belongs after that endpoint has an explicit store contract.
 */
class AidlBillingBridge(
    private val activity: Activity,
    private val store: StoreBilling,
) : BillingBridge {
    private var service: IInAppBillingService? = null
    private var bound = false
    private var pendingSku: String? = null
    private var pendingPayload: String? = null
    private var pendingCallback: ((String) -> Unit)? = null
    private var pendingRestore: ((String) -> Unit)? = null
    private var pendingAfterConnect: (() -> Unit)? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private val connectTimeout: Runnable = Runnable {
        if (service != null) return@Runnable
        Log.w(store.tag, "${store.servicePackage} billing service did not connect in time")
        pendingAfterConnect = null
        // Drop the dead bind so the next tap binds afresh (the store may be running by then).
        runCatching { activity.unbindService(connection) }
        bound = false
        failPending("store_connect_timeout")
    }

    private val connection: ServiceConnection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName, binder: IBinder) {
            mainHandler.removeCallbacks(connectTimeout)
            service = IInAppBillingService.Stub.asInterface(binder)
            Log.i(store.tag, "Connected to ${store.servicePackage} billing service")
            pendingAfterConnect?.invoke()
            pendingAfterConnect = null
        }

        override fun onServiceDisconnected(name: ComponentName) {
            service = null
        }
    }

    private fun ensureConnected(onReady: () -> Unit) {
        if (service != null) {
            onReady()
            return
        }
        pendingAfterConnect = onReady
        if (!bound) {
            val intent = Intent(store.serviceAction).apply { `package` = store.servicePackage }
            bound = runCatching {
                activity.bindService(intent, connection, Context.BIND_AUTO_CREATE)
            }.getOrDefault(false)
            if (!bound) {
                Log.w(store.tag, "${store.servicePackage} not installed or billing service unavailable")
                pendingAfterConnect = null
                failPending("store_unavailable")
                return
            }
        }
        mainHandler.removeCallbacks(connectTimeout)
        mainHandler.postDelayed(connectTimeout, CONNECT_TIMEOUT_MS)
    }

    override fun launchPurchase(sku: String, developerPayload: String?, onResult: (String) -> Unit, subscription: Boolean) {
        if (pendingCallback != null || pendingRestore != null) { onResult("""{"status":"error","reason":"busy"}"""); return }
        pendingSku = sku
        pendingPayload = developerPayload
        pendingCallback = onResult
        ensureConnected {
            val svc = service ?: return@ensureConnected failPending("store_unavailable")
            // Bazaar V3/V2 returns a foreground Intent. Use it for subscriptions too: MIUI
            // silently cancels the legacy PendingIntent path before Bazaar can show its sheet.
            if (store.modernBuyIntent && launchModernBuyIntent(svc, sku, developerPayload, subscription)) return@ensureConnected
            val buyIntentBundle = runCatching {
                svc.getBuyIntent(API_VERSION, activity.packageName, sku, if (subscription) "subs" else "inapp", developerPayload)
            }.getOrNull() ?: return@ensureConnected failPending("buy_intent_call_failed")

            val responseCode = buyIntentBundle.getInt("RESPONSE_CODE", -1)
            if (responseCode != 0) {
                failPending("buy_intent_response_$responseCode")
                return@ensureConnected
            }
            val pendingIntent = buyIntentBundle.getParcelable<PendingIntent>("BUY_INTENT")
            if (pendingIntent == null) {
                failPending("buy_intent_missing")
                return@ensureConnected
            }
            runCatching {
                activity.startIntentSenderForResult(
                    pendingIntent.intentSender, REQUEST_CODE, Intent(), 0, 0, 0,
                )
            }.onFailure { failPending("launch_intent_failed") }
        }
    }

    /** Bazaar's getBuyIntentV3/V2 path (same order as Poolakey). Returns false only when the store
     * offers neither, so the caller falls back to the legacy PendingIntent. */
    private fun launchModernBuyIntent(svc: IInAppBillingService, sku: String, developerPayload: String?, subscription: Boolean): Boolean {
        val config = runCatching { svc.getPurchaseConfig(API_VERSION) }.getOrNull()
        val bundle = when {
            config?.getBoolean("INTENT_V3_SUPPORT") == true -> runCatching {
                svc.getBuyIntentV3(API_VERSION, activity.packageName, sku, developerPayload, Bundle())
            }.getOrNull()
            config?.getBoolean("INTENT_V2_SUPPORT") == true -> runCatching {
                svc.getBuyIntentV2(API_VERSION, activity.packageName, sku, if (subscription) "subs" else "inapp", developerPayload)
            }.getOrNull()
            else -> return false
        } ?: run { failPending("buy_intent_call_failed"); return true }
        val responseCode = bundle.getInt("RESPONSE_CODE", -1)
        if (responseCode != 0) {
            failPending("buy_intent_response_$responseCode")
            return true
        }
        @Suppress("DEPRECATION")
        val intent = bundle.getParcelable<Intent>("BUY_INTENT")
            ?: run { failPending("buy_intent_missing"); return true }
        runCatching { activity.startActivityForResult(intent, REQUEST_CODE) }
            .onFailure { failPending("launch_intent_failed") }
        return true
    }

    override fun restorePurchases(onResult: (String) -> Unit) {
        if (pendingCallback != null || pendingRestore != null) { onResult("""{"status":"error"}"""); return }
        pendingRestore = onResult
        ensureConnected {
            val svc = service ?: run { pendingRestore = null; onResult("""{"status":"error"}"""); return@ensureConnected }
            val purchases = org.json.JSONArray()
            var cursor: String? = null
            val seen = mutableSetOf<String>()
            var valid = true
            do {
                val page = runCatching { svc.getPurchases(API_VERSION, activity.packageName, "subs", cursor) }.getOrNull()
                if (page?.getInt("RESPONSE_CODE", -1) != 0) { valid = false; break }
                val records = page.getStringArrayList("INAPP_PURCHASE_DATA_LIST")
                if (records == null) { valid = false; break }
                for (raw in records) {
                    val entry = runCatching { org.json.JSONObject(raw) }.getOrNull() ?: continue
                    val sku = entry.optString("productId")
                    val token = entry.optString("purchaseToken")
                    val payload = entry.optString("developerPayload")
                    if (sku.isNotBlank() && token.isNotBlank() && payload.matches(Regex("[0-9a-f]{64}")))
                        purchases.put(org.json.JSONObject().put("sku", sku).put("purchaseToken", token).put("developerPayload", payload))
                    if (purchases.length() > 50) { valid = false; break }
                }
                cursor = page.getString("INAPP_CONTINUATION_TOKEN")
                if (cursor != null && !seen.add(cursor)) valid = false
            } while (valid && !cursor.isNullOrEmpty())
            pendingRestore = null
            onResult(if (valid) """{"status":"ready","purchases":$purchases}""" else """{"status":"error"}""")
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?): Boolean {
        if (requestCode != REQUEST_CODE) return false
        val sku = pendingSku
        if (resultCode != Activity.RESULT_OK || data == null) {
            failPending("purchase_cancelled_or_failed")
            return true
        }
        val responseCode = data.getIntExtra("RESPONSE_CODE", -1)
        val purchaseData = data.getStringExtra("INAPP_PURCHASE_DATA")
        val signature = data.getStringExtra("INAPP_DATA_SIGNATURE")
        if (responseCode != 0 || purchaseData == null || signature == null) {
            failPending("purchase_response_$responseCode")
            return true
        }
        // The server verifies this token with the store before granting access.
        val purchaseToken = runCatching {
            org.json.JSONObject(purchaseData).optString("purchaseToken")
        }.getOrDefault("")
        if (purchaseToken.isBlank()) {
            failPending("purchase_token_missing")
            return true
        }
        resolvePending(
            org.json.JSONObject()
                .put("status", "succeeded")
                .put("channel", store.channel)
                .put("sku", sku.orEmpty())
                .put("purchaseToken", purchaseToken)
                .toString(),
        )
        return true
    }

    private fun failPending(reason: String) {
        pendingRestore?.invoke("""{"status":"error"}""")
        pendingRestore = null
        resolvePending(
            """{"status":"error","channel":"${store.channel}","reason":"$reason","sku":"${pendingSku.orEmpty()}"}""",
        )
    }

    private fun resolvePending(json: String) {
        val cb = pendingCallback
        pendingSku = null
        pendingCallback = null
        cb?.invoke(json)
    }

    override fun dispose() {
        mainHandler.removeCallbacks(connectTimeout)
        if (bound) {
            runCatching { activity.unbindService(connection) }
            bound = false
        }
        service = null
    }
}

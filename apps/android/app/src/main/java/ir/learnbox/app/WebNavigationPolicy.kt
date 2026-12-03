package ir.learnbox.app

import java.net.URI

internal object WebNavigationPolicy {
    private const val learnerHost = "app.learnboxapp.com"

    fun staysInLearnerWebView(url: String): Boolean {
        val uri = runCatching { URI(url) }.getOrNull() ?: return false
        if (uri.scheme.equals("about", ignoreCase = true)) return true
        return uri.scheme.equals("https", ignoreCase = true) &&
            uri.host?.equals(learnerHost, ignoreCase = true) == true &&
            uri.userInfo == null &&
            (uri.port == -1 || uri.port == 443)
    }
}

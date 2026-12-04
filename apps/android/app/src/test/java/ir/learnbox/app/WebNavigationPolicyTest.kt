package ir.learnbox.app

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WebNavigationPolicyTest {
    @Test
    fun `keeps only the learner origin and offline document in the web view`() {
        assertTrue(WebNavigationPolicy.staysInLearnerWebView("https://app.learnboxapp.com/store"))
        assertTrue(WebNavigationPolicy.staysInLearnerWebView("HTTPS://APP.LEARNBOXAPP.COM:443/store"))
        assertTrue(WebNavigationPolicy.staysInLearnerWebView("about:blank"))

        listOf(
            "https://checkout.learnboxapp.com",
            "https://app.learnboxapp.com:444",
            "https://evil.example",
            "https://evil@example.com",
            "not a url",
        ).forEach { url ->
            assertFalse(url, WebNavigationPolicy.staysInLearnerWebView(url))
        }
    }
}

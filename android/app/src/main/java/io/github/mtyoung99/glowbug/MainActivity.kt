package io.github.mtyoung99.glowbug

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader

/**
 * Runs Glowbug: the web app copied into assets/www at build time.
 * Everything is offline; settings, saved games and results are kept on the phone.
 * The GlowbugApp bridge gives the game vibration and keeps the screen on while you play.
 */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private val home = "https://appassets.androidplatform.net/assets/www/index.html"
    private val modes = setOf("classic", "wild", "daily", "blitz", "dark")
    private val night = Color.rgb(7, 12, 36)

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT)
        )
        super.onCreate(savedInstanceState)

        // Serve the game files from the app over https, so storage and audio behave like a normal site.
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web = WebView(this).apply {
            addJavascriptInterface(Bars(), "AppBars")
            setBackgroundColor(night)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            addJavascriptInterface(Bridge(), "GlowbugApp")
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(request.url)

                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (request.url.host == "appassets.androidplatform.net") return false
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, request.url)) } // other links open in the browser
                    return true
                }
            }
        }

        // Keep the game clear of the status bar, camera cut-out and navigation bar.
        val root = FrameLayout(this).apply { setBackgroundColor(night); addView(web) }
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val b = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            v.setPadding(b.left, b.top, b.right, b.bottom)
            WindowInsetsCompat.CONSUMED
        }
        setContentView(root)

        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else web.loadUrl(home + (modeFrom(intent)?.let { "#$it" } ?: ""))

        // Back pauses a game, closes menus and returns to the mode list; at the mode list it leaves the app.
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("(window.__back&&window.__back())||false") { handled ->
                    if (handled != "true") finish()
                }
            }
        })
    }

    /** Called from the page as window.GlowbugApp */
    inner class Bridge {
        @JavascriptInterface
        fun vibrate(ms: Int) {
            runCatching {
                val v = getSystemService(Vibrator::class.java)
                v?.vibrate(VibrationEffect.createOneShot(ms.coerceIn(1, 400).toLong(), VibrationEffect.DEFAULT_AMPLITUDE))
            }
        }

        @JavascriptInterface
        fun keepAwake(on: Boolean) = runOnUiThread {
            if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }

    // A mode shortcut, e.g. glowbug://daily
    private fun modeFrom(i: Intent?): String? = i?.data?.host?.takeIf { it in modes }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        modeFrom(intent)?.let { web.evaluateJavascript("location.hash='';location.hash='$it'", null) }
    }

    /** Called from the page as window.AppBars: colours the strips behind the status and navigation bars
     *  to match the chosen background, with light or dark bar icons to suit. */
    inner class Bars {
        @JavascriptInterface
        fun setBackground(r: Int, g: Int, b: Int) = runOnUiThread {
            val c = Color.rgb(r, g, b)
            web.setBackgroundColor(c); (web.parent as? FrameLayout)?.setBackgroundColor(c)
            val light = (0.299 * r + 0.587 * g + 0.114 * b) > 140
            WindowInsetsControllerCompat(window, window.decorView).apply {
                isAppearanceLightStatusBars = light
                isAppearanceLightNavigationBars = light
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    // Leaving the app pauses (and saves) a game in progress.
    override fun onPause() { web.evaluateJavascript("window.__pause&&window.__pause()", null); web.onPause(); super.onPause() }
    override fun onResume() { super.onResume(); web.onResume() }
}

package org.darkbrowse.android

import android.annotation.SuppressLint
import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.inputmethod.EditorInfo
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.webkit.ProxyConfig
import androidx.webkit.ProxyController
import androidx.webkit.WebViewFeature
import org.torproject.arti.ArtiProxy
import java.util.concurrent.Executor

class MainActivity : Activity() {
    private var tor: ArtiProxy? = null
    private lateinit var browser: WebView
    private lateinit var address: EditText
    private lateinit var status: TextView
    private lateinit var go: Button
    private var torStarted = false
    private val bg = Color.rgb(9, 13, 23)
    private val panel = Color.rgb(18, 26, 42)
    private val accent = Color.rgb(67, 220, 173)
    private val muted = Color.rgb(155, 170, 190)

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = bg
        window.navigationBarColor = bg
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(bg)
            setPadding(16, 12, 16, 8)
        }
        val brand = TextView(this).apply {
            text = "◈  DARKBROWSE"
            textSize = 21f
            setTextColor(Color.WHITE)
            letterSpacing = .12f
            setPadding(4, 8, 4, 3)
        }
        status = TextView(this).apply {
            text = "●  Duke nisur Tor…"
            textSize = 12f
            setTextColor(accent)
            setPadding(5, 2, 4, 12)
        }
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(panel)
            setPadding(10, 4, 6, 4)
        }
        address = EditText(this).apply {
            hint = "Kërko ose shkruaj adresën .onion"
            setHintTextColor(muted)
            setTextColor(Color.WHITE)
            textSize = 14f
            singleLine = true
            imeOptions = EditorInfo.IME_ACTION_GO
            setBackgroundColor(Color.TRANSPARENT)
            setSelectAllOnFocus(true)
            setOnEditorActionListener { _, action, _ ->
                if (action == EditorInfo.IME_ACTION_GO) { navigate(); true } else false
            }
        }
        go = Button(this).apply {
            text = "HAP"
            setTextColor(bg)
            setBackgroundColor(accent)
            setOnClickListener { navigate() }
        }
        bar.addView(address, LinearLayout.LayoutParams(0, 48, 1f))
        bar.addView(go, LinearLayout.LayoutParams(-2, 44))
        root.addView(brand)
        root.addView(status)
        root.addView(bar)

        val actions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 8, 0, 8)
        }
        val actionItems = listOf(
            "‹" to { browser.goBack() },
            "›" to { browser.goForward() },
            "↻" to { browser.reload() },
            "⌂" to { browser.loadUrl("https://duckduckgo.com") },
            "＋ Skedë" to { browser.loadUrl("about:blank") }
        )
        actionItems.forEach { item ->
            val b = Button(this).apply {
                text = item.first
                textSize = 13f
                setTextColor(Color.WHITE)
                setBackgroundColor(panel)
                setOnClickListener { item.second() }
            }
            actions.addView(b, LinearLayout.LayoutParams(0, 42, 1f).apply {
                setMargins(2, 0, 2, 0)
            })
        }
        root.addView(actions)

        browser = WebView(this).apply {
            setBackgroundColor(Color.WHITE)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.loadsImagesAutomatically = true
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                    val url = request?.url?.toString() ?: return true
                    return !(url.startsWith("https://") || url.startsWith("http://"))
                }
                override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                    address.setText(url ?: "")
                }
                override fun onPageFinished(view: WebView?, url: String?) {
                    status.text = if (torStarted) "●  Tor aktiv • WebView përmes proxy" else "●  Tor joaktiv"
                }
            }
        }
        root.addView(browser, LinearLayout.LayoutParams(-1, 0, 1f))
        setContentView(root)
        startTor()
    }

    private fun startTor() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE)) {
            status.text = "●  Proxy nuk mbështetet – shfletimi u bllokua"
            go.isEnabled = false
            return
        }
        try {
            tor = ArtiProxy.Builder(applicationContext)
                .setLogListener { line ->
                    runOnUiThread { status.text = "●  Tor: ${line?.take(90) ?: "duke u lidhur"}" }
                }
                .build()
            tor?.start()
            // No direct fallback rule: if Tor is unavailable, page loads fail closed.
            val proxy = ProxyConfig.Builder()
                .addProxyRule("socks://127.0.0.1:9150")
                .build()
            ProxyController.getInstance().setProxyOverride(proxy, Executor { it.run() }) {
                runOnUiThread {
                    torStarted = true
                    status.text = "●  Tor u nis • duke testuar lidhjen"
                    browser.loadUrl("https://check.torproject.org/")
                }
            }
        } catch (e: Exception) {
            status.text = "●  Tor nuk u nis: ${e.message ?: "gabim"}"
            go.isEnabled = false
        }
    }

    private fun navigate() {
        if (!torStarted) {
            Toast.makeText(this, "Prit derisa Tor të jetë gati.", Toast.LENGTH_SHORT).show()
            return
        }
        var target = address.text.toString().trim()
        if (target.isBlank()) return
        if (!target.contains("://")) {
            target = if (target.contains(".") && !target.contains(" ")) {
                "https://$target"
            } else {
                "https://duckduckgo.com/?q=" + java.net.URLEncoder.encode(target, "UTF-8")
            }
        }
        if (target.startsWith("http://") && !target.contains(".onion")) {
            Toast.makeText(this, "Përdor HTTPS për faqet normale.", Toast.LENGTH_SHORT).show()
            return
        }
        browser.loadUrl(target)
    }

    override fun onDestroy() {
        if (::browser.isInitialized) {
            browser.stopLoading()
            browser.destroy()
        }
        tor?.stop()
        super.onDestroy()
    }
}

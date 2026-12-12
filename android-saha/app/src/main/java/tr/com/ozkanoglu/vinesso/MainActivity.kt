package tr.com.ozkanoglu.vinesso

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.util.Base64
import android.view.View
import android.view.WindowInsets
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * Vinesso Saha — Özkanoğlu çizim ve teklif uygulaması (telefon / tablet).
 * Uygulama https://oie.ozkanoglu.com.tr/saha/ adresini tam ekran açar. Çizim motoru, fiyat hesabı, giriş ve yetki
 * tamamen sunucudaki ERP ile aynıdır (uygulama fiyat hesaplamaz, veri saklamaz); internetsiz çalışma sayfanın kendi
 * önbelleğiyle (service worker + IndexedDB) olur.
 * Yerel köprü (SahaNative) yalnız şunları yapar: yazdır / PDF, dosyayı İndirilenler'e kaydet. Yalnız kendi adresimizde çalışır.
 */
class MainActivity : Activity() {
    companion object {
        const val HOST = "oie.ozkanoglu.com.tr"
        const val START = "https://$HOST/saha/"
        const val UPDATE = "https://$HOST/android/saha.json"
        const val FILE_REQ = 41
    }

    private lateinit var web: WebView
    private var fileCb: ValueCallback<Array<Uri>>? = null
    private var currentUrl: String = START
    private var lastBack = 0L
    private val ui = Handler(Looper.getMainLooper())

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WebView.setWebContentsDebuggingEnabled(BuildConfigLite.debuggable(this))
        val root = FrameLayout(this)
        root.setBackgroundColor(Color.parseColor("#0F1F4B"))
        web = WebView(this)
        root.addView(web, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)
        applyInsets(root)

        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.databaseEnabled = true
        s.allowFileAccess = false
        s.allowContentAccess = false
        s.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        s.setSupportMultipleWindows(false)
        s.javaScriptCanOpenWindowsAutomatically = false
        s.textZoom = 100
        s.loadWithOverviewMode = true
        s.useWideViewPort = true
        s.userAgentString = s.userAgentString + " VinessoSaha/" + appVersion()
        CookieManager.getInstance().setAcceptCookie(true)

        web.addJavascriptInterface(Bridge(), "SahaNative")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                val u = req.url
                if (u.scheme == "https" && u.host == HOST && (u.path ?: "").startsWith("/saha")) return false
                openOutside(u)
                return true
            }
            override fun onPageStarted(view: WebView, url: String, favicon: android.graphics.Bitmap?) { currentUrl = url }
            override fun onReceivedError(view: WebView, req: WebResourceRequest, err: WebResourceError) {
                if (req.isForMainFrame) offlinePage()
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null)
                fileCb = cb
                return try { startActivityForResult(p.createIntent(), FILE_REQ); true } catch (e: ActivityNotFoundException) { fileCb = null; false }
            }
        }
        web.setDownloadListener { url, _, _, _, _ -> openOutside(Uri.parse(url)) }

        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(START)
        checkUpdate()
    }

    private fun applyInsets(root: View) {
        root.setOnApplyWindowInsetsListener { v, ins ->
            if (Build.VERSION.SDK_INT >= 30) {
                var t = WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout()
                if (Build.VERSION.SDK_INT >= 35) t = t or WindowInsets.Type.ime() // Android 15: kenardan kenara; klavye payı burada
                val b = ins.getInsets(t)
                v.setPadding(b.left, b.top, b.right, b.bottom)
            } else {
                @Suppress("DEPRECATION")
                v.setPadding(ins.systemWindowInsetLeft, ins.systemWindowInsetTop, ins.systemWindowInsetRight, ins.systemWindowInsetBottom)
            }
            ins
        }
    }

    private fun appVersion(): String = try { packageManager.getPackageInfo(packageName, 0).versionName ?: "1" } catch (e: Exception) { "1" }

    @Suppress("DEPRECATION")
    private fun appCode(): Long = try {
        val pi = packageManager.getPackageInfo(packageName, 0)
        if (Build.VERSION.SDK_INT >= 28) pi.longVersionCode else pi.versionCode.toLong()
    } catch (e: Exception) { 0 }

    private fun offlinePage() {
        val html = """<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f1f4b;color:#e8eefc;font:16px system-ui;text-align:center;padding:24px;box-sizing:border-box"><div><div style="font-size:42px">📡</div><h2 style="font-weight:600">İnternet bağlantısı yok</h2><p style="color:#a9b8dc">İlk açılış ve giriş için internet gerekli. Bir kez giriş yaptıktan sonra Vinesso Saha internetsiz de çalışır.</p><button onclick="location.replace('$START')" style="font:inherit;font-weight:600;border:0;border-radius:14px;padding:14px 26px;background:#2563eb;color:#fff">Tekrar dene</button></div></body>"""
        web.loadDataWithBaseURL("https://$HOST/saha-offline", html, "text/html", "utf-8", null)
    }

    private fun openOutside(u: Uri) {
        try {
            val i = if (u.scheme == "intent") Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME) else Intent(Intent.ACTION_VIEW, u)
            i.addCategory(Intent.CATEGORY_BROWSABLE)
            startActivity(i)
        } catch (e: Exception) {
            Toast.makeText(this, "Açılamadı: $u", Toast.LENGTH_SHORT).show()
        }
    }

    private fun ours(): Boolean = currentUrl.startsWith("https://$HOST/saha")

    inner class Bridge {
        @JavascriptInterface
        fun print(title: String?) {
            ui.post {
                if (!ours()) return@post
                val pm = getSystemService(PRINT_SERVICE) as PrintManager
                val name = (title ?: "Vinesso").replace(Regex("[\\\\/:*?\"<>|]"), " ").take(80).ifBlank { "Vinesso" }
                val attrs = PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build()
                pm.print(name, web.createPrintDocumentAdapter(name), attrs)
            }
        }

        @JavascriptInterface
        fun saveFile(name: String?, mime: String?, b64: String?) {
            ui.post {
                if (!ours() || b64 == null) return@post
                try {
                    val bytes = Base64.decode(b64, Base64.DEFAULT)
                    val fn = (name ?: "Vinesso").replace(Regex("[\\\\/:*?\"<>|]"), " ").take(120).ifBlank { "Vinesso" }
                    val type = mime?.takeIf { it.isNotBlank() } ?: "application/octet-stream"
                    if (Build.VERSION.SDK_INT >= 29) {
                        val cv = ContentValues().apply {
                            put(MediaStore.Downloads.DISPLAY_NAME, fn)
                            put(MediaStore.Downloads.MIME_TYPE, type)
                            put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Vinesso")
                        }
                        val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv) ?: throw Exception("kayıt yeri yok")
                        contentResolver.openOutputStream(uri)!!.use { it.write(bytes) }
                        Toast.makeText(this@MainActivity, "İndirilenler › Vinesso › $fn", Toast.LENGTH_LONG).show()
                        try {
                            startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
                        } catch (e: ActivityNotFoundException) { /* açacak uygulama yok: kayıt yeter */ }
                    } else {
                        val dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: filesDir
                        val f = File(dir, fn)
                        f.writeBytes(bytes)
                        Toast.makeText(this@MainActivity, "Kaydedildi: ${f.absolutePath}", Toast.LENGTH_LONG).show()
                    }
                } catch (e: Exception) {
                    Toast.makeText(this@MainActivity, "Dosya kaydedilemedi: ${e.message}", Toast.LENGTH_LONG).show()
                }
            }
        }

        @JavascriptInterface
        fun version(): String = appVersion()
    }

    @Deprecated("Activity API")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == FILE_REQ) {
            fileCb?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
            fileCb = null
            return
        }
        super.onActivityResult(requestCode, resultCode, data)
    }

    @Deprecated("Activity API")
    override fun onBackPressed() {
        web.evaluateJavascript("(function(){try{return !!(window.OZKV&&OZKV.saha&&OZKV.saha.back&&OZKV.saha.back())}catch(e){return false}})()") { r ->
            if (r == "true") return@evaluateJavascript
            val now = System.currentTimeMillis()
            if (now - lastBack < 2000) finish() else {
                lastBack = now
                Toast.makeText(this, "Çıkmak için tekrar bas", Toast.LENGTH_SHORT).show()
            }
        }
    }

    override fun onSaveInstanceState(out: Bundle) {
        super.onSaveInstanceState(out)
        web.saveState(out)
    }

    override fun onPause() { super.onPause(); CookieManager.getInstance().flush() }

    // Yeni sürüm: /android/saha.json {versionCode, versionName, apk, notes}
    private fun checkUpdate() {
        Thread {
            try {
                val c = URL(UPDATE).openConnection() as HttpURLConnection
                c.connectTimeout = 6000; c.readTimeout = 6000
                c.setRequestProperty("Cache-Control", "no-cache")
                if (c.responseCode != 200) return@Thread
                val j = JSONObject(c.inputStream.bufferedReader().readText())
                val code = j.optLong("versionCode", 0)
                if (code <= appCode()) return@Thread
                val apk = j.optString("apk", "/android/VinessoSaha.apk")
                val url = if (apk.startsWith("https://")) apk else "https://$HOST$apk"
                ui.post {
                    if (isFinishing) return@post
                    AlertDialog.Builder(this)
                        .setTitle("Vinesso Saha ${j.optString("versionName")} hazır")
                        .setMessage(j.optString("notes", "Yeni sürüm var.") + "\n\nİndirip kur; projelerin ve bekleyen kayıtların kaybolmaz.")
                        .setPositiveButton("İndir") { _, _ -> openOutside(Uri.parse(url)) }
                        .setNegativeButton("Sonra", null)
                        .show()
                }
            } catch (e: Exception) { /* internet yok: sessiz */ }
        }.start()
    }
}

/** BuildConfig üretmeden: uygulama hata ayıklama sürümü mü? (WebView incelemesi yalnız orada açık) */
object BuildConfigLite {
    fun debuggable(a: Activity): Boolean = (a.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0
}

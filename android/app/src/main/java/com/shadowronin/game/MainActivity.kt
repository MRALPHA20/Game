package com.shadowronin.game

import android.annotation.SuppressLint
import android.os.Bundle
import android.util.Log
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebResourceError
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader

class MainActivity : AppCompatActivity() {

	companion object {
		private const val TAG = "SRFlow"
	}

	private lateinit var webView: WebView
	private lateinit var assetLoader: WebViewAssetLoader

	@SuppressLint("SetJavaScriptEnabled")
	override fun onCreate(savedInstanceState: Bundle?) {
		super.onCreate(savedInstanceState)
		Log.i(TAG, "MainActivity.onCreate")

		assetLoader = WebViewAssetLoader.Builder()
			.addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
			.build()

		// Full-screen immersive mode
		window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
		WindowCompat.setDecorFitsSystemWindows(window, false)
		WindowInsetsControllerCompat(window, window.decorView).apply {
			hide(WindowInsetsCompat.Type.systemBars())
			systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
		}

		webView = WebView(this).apply {
			settings.javaScriptEnabled = true
			settings.domStorageEnabled = true
			settings.allowFileAccess = true
			settings.allowContentAccess = true
			settings.mediaPlaybackRequiresUserGesture = false
			settings.cacheMode = WebSettings.LOAD_DEFAULT
			settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
			WebView.setWebContentsDebuggingEnabled(true)
			isVerticalScrollBarEnabled = false
			isHorizontalScrollBarEnabled = false
			webChromeClient = object : WebChromeClient() {
				override fun onConsoleMessage(consoleMessage: ConsoleMessage): Boolean {
					Log.d(
						TAG,
						"JS ${consoleMessage.messageLevel()} @${consoleMessage.sourceId()}:${consoleMessage.lineNumber()} - ${consoleMessage.message()}"
					)
					return true
				}
			}
			webViewClient = object : WebViewClient() {
				override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
					val req = request ?: return super.shouldInterceptRequest(view, request)
					return assetLoader.shouldInterceptRequest(req.url)
				}

				override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
					super.onPageStarted(view, url, favicon)
					Log.i(TAG, "Page started: $url")
				}

				override fun onPageFinished(view: WebView?, url: String?) {
					super.onPageFinished(view, url)
					Log.i(TAG, "Page finished: $url")
					view?.postDelayed({
						view.evaluateJavascript(
							"(function(){return !!document.getElementById('gameCanvas');})()"
						) { result -> Log.i(TAG, "Canvas exists: $result") }
					}, 500)
				}

				override fun onReceivedError(
					view: WebView?,
					request: WebResourceRequest?,
					error: WebResourceError?
				) {
					super.onReceivedError(view, request, error)
					Log.e(TAG, "Web error: ${error?.errorCode} ${error?.description} on ${request?.url}")
				}
			}
			Log.i(TAG, "Loading bundled game from appassets/public/index.html")
			loadUrl("https://appassets.androidplatform.net/assets/public/index.html")
		}

		setContentView(webView)
	}

	@Deprecated("Deprecated in Java")
	override fun onBackPressed() {
		if (::webView.isInitialized && webView.canGoBack()) {
			webView.goBack()
		} else {
			super.onBackPressed()
		}
	}

	override fun onDestroy() {
		Log.i(TAG, "MainActivity.onDestroy")
		if (::webView.isInitialized) {
			webView.stopLoading()
			webView.destroy()
		}
		super.onDestroy()
	}
}

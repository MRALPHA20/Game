package com.shadowronin.game.core

import android.app.Activity
import android.content.SharedPreferences
import com.google.android.play.core.review.ReviewManagerFactory

private const val PREFS_KEY = "sr_review_prefs"
private const val KEY_LAST_REVIEW = "last_review_ms"
private const val MIN_INTERVAL_MS = 7L * 24 * 60 * 60 * 1000 // 7 days

/**
 * In-App Review API wrapper — replaces AppReview.ts Capacitor shim.
 * Throttled to once per 7 days; Google enforces further limits server-side.
 */
class AppReview(private val activity: Activity) {

    private val prefs: SharedPreferences by lazy {
        activity.getSharedPreferences(PREFS_KEY, android.content.Context.MODE_PRIVATE)
    }

    fun requestReview(reason: String = "") {
        val last = prefs.getLong(KEY_LAST_REVIEW, 0L)
        val now = System.currentTimeMillis()
        if (now - last < MIN_INTERVAL_MS) return

        val manager = ReviewManagerFactory.create(activity)
        manager.requestReviewFlow().addOnCompleteListener { task ->
            if (task.isSuccessful) {
                manager.launchReviewFlow(activity, task.result).addOnCompleteListener {
                    prefs.edit().putLong(KEY_LAST_REVIEW, now).apply()
                }
            }
        }
    }
}

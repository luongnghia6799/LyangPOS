package com.lyangpos.notify

import android.content.Context
import org.json.JSONArray
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object Prefs {
    private const val PREF_NAME = "lyang_notify_prefs"
    private const val KEY_URL = "webhook_url"
    private const val KEY_TOKEN = "webhook_token"
    private const val KEY_ENABLED = "enabled"
    private const val KEY_INCOMING_ONLY = "incoming_only"
    private const val KEY_LOGS = "sent_logs"

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)

    fun getWebhookUrl(ctx: Context): String = prefs(ctx).getString(KEY_URL, "") ?: ""
    fun setWebhookUrl(ctx: Context, url: String) = prefs(ctx).edit().putString(KEY_URL, url.trim()).apply()

    fun getToken(ctx: Context): String = prefs(ctx).getString(KEY_TOKEN, "") ?: ""
    fun setToken(ctx: Context, token: String) = prefs(ctx).edit().putString(KEY_TOKEN, token.trim()).apply()

    fun isEnabled(ctx: Context): Boolean = prefs(ctx).getBoolean(KEY_ENABLED, true)
    fun setEnabled(ctx: Context, value: Boolean) = prefs(ctx).edit().putBoolean(KEY_ENABLED, value).apply()

    fun isIncomingOnly(ctx: Context): Boolean = prefs(ctx).getBoolean(KEY_INCOMING_ONLY, false)
    fun setIncomingOnly(ctx: Context, value: Boolean) = prefs(ctx).edit().putBoolean(KEY_INCOMING_ONLY, value).apply()

    @Synchronized
    fun appendLog(ctx: Context, message: String) {
        val time = SimpleDateFormat("HH:mm:ss", Locale.getDefault()).format(Date())
        val line = "[$time] $message"
        val current = getLogs(ctx).toMutableList()
        current.add(0, line)
        val trimmed = current.take(30)
        val arr = JSONArray()
        trimmed.forEach { arr.put(it) }
        prefs(ctx).edit().putString(KEY_LOGS, arr.toString()).apply()
    }

    fun getLogs(ctx: Context): List<String> {
        val raw = prefs(ctx).getString(KEY_LOGS, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { arr.getString(it) }
        } catch (_: Exception) {
            emptyList()
        }
    }
}

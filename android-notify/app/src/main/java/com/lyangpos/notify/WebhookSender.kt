package com.lyangpos.notify

import android.content.Context
import android.os.Build
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

object WebhookSender {
    data class SendResult(val ok: Boolean, val code: Int, val message: String)

    suspend fun postNotification(
        ctx: Context,
        packageName: String,
        bankName: String,
        title: String,
        text: String,
        isTest: Boolean = false
    ): SendResult = withContext(Dispatchers.IO) {
        val urlStr = Prefs.getWebhookUrl(ctx)
        val token = Prefs.getToken(ctx)

        if (urlStr.isBlank() || token.isBlank()) {
            return@withContext SendResult(false, 0, "Chưa cấu hình URL hoặc Token")
        }

        val deviceName = "${Build.MANUFACTURER} ${Build.MODEL}".trim()
        val body = JSONObject().apply {
            put("token", token)
            put("package_name", packageName)
            put("bank_name", bankName)
            put("title", title)
            put("text", text)
            put("device_name", deviceName)
            put("is_test", isTest)
        }.toString()

        var lastError = "Lỗi kết nối"
        var lastCode = 0

        for (attempt in 1..3) {
            var conn: HttpURLConnection? = null
            try {
                conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 5000
                    readTimeout = 5000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                    setRequestProperty("X-Webhook-Token", token)
                }

                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(body)
                    writer.flush()
                }

                lastCode = conn.responseCode
                if (lastCode in 200..299) {
                    val summary = if (isTest) "TEST thành công ($bankName)" else "OK ($bankName): ${text.take(60)}"
                    Prefs.appendLog(ctx, summary)
                    return@withContext SendResult(true, lastCode, "Đã gửi thành công")
                } else {
                    lastError = "HTTP $lastCode"
                }
            } catch (e: Exception) {
                lastError = e.message ?: "Không kết nối được máy tính"
            } finally {
                conn?.disconnect()
            }

            if (attempt < 3) delay(800L * attempt)
        }

        Prefs.appendLog(ctx, "LỖI ($bankName): $lastError")
        SendResult(false, lastCode, lastError)
    }
}

package com.lyangpos.notify

import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.android.material.button.MaterialButton
import com.google.android.material.switchmaterial.SwitchMaterial
import com.google.android.material.textfield.TextInputEditText
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private val uiScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    private lateinit var tvPermissionStatus: TextView
    private lateinit var btnGrantPermission: MaterialButton
    private lateinit var btnBatteryOptimize: MaterialButton
    private lateinit var btnAppDetails: MaterialButton
    private lateinit var swEnabled: SwitchMaterial
    private lateinit var swIncomingOnly: SwitchMaterial
    private lateinit var btnScanQr: MaterialButton
    private lateinit var etWebhookUrl: TextInputEditText
    private lateinit var etToken: TextInputEditText
    private lateinit var btnSaveConfig: MaterialButton
    private lateinit var btnTestWebhook: MaterialButton
    private lateinit var btnRefreshLogs: MaterialButton
    private lateinit var tvLogs: TextView

    private val qrLauncher = registerForActivityResult(ScanContract()) { result ->
        val raw = result.contents ?: return@registerForActivityResult
        try {
            val json = JSONObject(raw)
            val url = json.optString("url", "")
            val token = json.optString("token", "")
            if (url.isNotBlank() && token.isNotBlank()) {
                Prefs.setWebhookUrl(this, url)
                Prefs.setToken(this, token)
                etWebhookUrl.setText(url)
                etToken.setText(token)
                Prefs.appendLog(this, "Đã ghép nối QR thành công!")
                refreshLogs()
                Toast.makeText(this, "Đã ghép nối LyangPOS thành công!", Toast.LENGTH_LONG).show()
            } else {
                Toast.makeText(this, "Mã QR không đúng định dạng LyangNotify", Toast.LENGTH_SHORT).show()
            }
        } catch (_: Exception) {
            Toast.makeText(this, "Không đọc được mã QR ghép nối", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        tvPermissionStatus = findViewById(R.id.tvPermissionStatus)
        btnGrantPermission = findViewById(R.id.btnGrantPermission)
        btnBatteryOptimize = findViewById(R.id.btnBatteryOptimize)
        btnAppDetails = findViewById(R.id.btnAppDetails)
        swEnabled = findViewById(R.id.swEnabled)
        swIncomingOnly = findViewById(R.id.swIncomingOnly)
        btnScanQr = findViewById(R.id.btnScanQr)
        etWebhookUrl = findViewById(R.id.etWebhookUrl)
        etToken = findViewById(R.id.etToken)
        btnSaveConfig = findViewById(R.id.btnSaveConfig)
        btnTestWebhook = findViewById(R.id.btnTestWebhook)
        btnRefreshLogs = findViewById(R.id.btnRefreshLogs)
        tvLogs = findViewById(R.id.tvLogs)

        etWebhookUrl.setText(Prefs.getWebhookUrl(this))
        etToken.setText(Prefs.getToken(this))
        swEnabled.isChecked = Prefs.isEnabled(this)
        swIncomingOnly.isChecked = Prefs.isIncomingOnly(this)

        swEnabled.setOnCheckedChangeListener { _, isChecked ->
            Prefs.setEnabled(this, isChecked)
        }
        swIncomingOnly.setOnCheckedChangeListener { _, isChecked ->
            Prefs.setIncomingOnly(this, isChecked)
        }

        btnGrantPermission.setOnClickListener {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }

        btnBatteryOptimize.setOnClickListener {
            requestIgnoreBatteryOptimization()
        }

        btnAppDetails.setOnClickListener {
            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.parse("package:$packageName")
            }
            startActivity(intent)
        }

        btnScanQr.setOnClickListener {
            val options = ScanOptions().apply {
                setDesiredBarcodeFormats(ScanOptions.QR_CODE)
                setPrompt("Quét mã QR ghép nối trong Cài đặt LyangPOS")
                setBeepEnabled(true)
                setOrientationLocked(true)
            }
            qrLauncher.launch(options)
        }

        btnSaveConfig.setOnClickListener {
            val url = etWebhookUrl.text?.toString()?.trim().orEmpty()
            val token = etToken.text?.toString()?.trim().orEmpty()
            Prefs.setWebhookUrl(this, url)
            Prefs.setToken(this, token)
            Toast.makeText(this, "Đã lưu cấu hình!", Toast.LENGTH_SHORT).show()
        }

        btnTestWebhook.setOnClickListener {
            val url = etWebhookUrl.text?.toString()?.trim().orEmpty()
            val token = etToken.text?.toString()?.trim().orEmpty()
            Prefs.setWebhookUrl(this, url)
            Prefs.setToken(this, token)

            btnTestWebhook.isEnabled = false
            uiScope.launch {
                val res = WebhookSender.postNotification(
                    ctx = this@MainActivity,
                    packageName = "vn.com.lpbank.mb",
                    bankName = "LPBank",
                    title = "Biến động số dư (Test từ điện thoại)",
                    text = "TK +350,000 VND luc 08:50 ND: TT HD 109",
                    isTest = true
                )
                withContext(Dispatchers.Main) {
                    btnTestWebhook.isEnabled = true
                    refreshLogs()
                    val msg = if (res.ok) "Gửi thử thành công! Kiểm tra máy tính POS." else "Lỗi gửi: ${res.message}"
                    Toast.makeText(this@MainActivity, msg, Toast.LENGTH_LONG).show()
                }
            }
        }

        btnRefreshLogs.setOnClickListener { refreshLogs() }
    }

    override fun onResume() {
        super.onResume()
        updatePermissionStatus()
        refreshLogs()
    }

    private fun isNotificationListenerEnabled(): Boolean {
        val cn = ComponentName(this, BankNotificationListenerService::class.java)
        val flat = Settings.Secure.getString(contentResolver, "enabled_notification_listeners") ?: return false
        return flat.contains(cn.flattenToString())
    }

    private fun updatePermissionStatus() {
        val granted = isNotificationListenerEnabled()
        if (granted) {
            tvPermissionStatus.text = "● Đã cấp quyền đọc thông báo ngân hàng (Sẵn sàng)"
            tvPermissionStatus.setTextColor(ContextCompat.getColor(this, R.color.accent))
        } else {
            tvPermissionStatus.text = "● Chưa cấp quyền đọc thông báo — Bấm nút bên dưới để bật"
            tvPermissionStatus.setTextColor(0xFFE11D48.toInt())
        }
    }

    private fun requestIgnoreBatteryOptimization() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val pm = getSystemService(POWER_SERVICE) as PowerManager
            if (!pm.isIgnoringBatteryOptimizations(packageName)) {
                val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                    data = Uri.parse("package:$packageName")
                }
                startActivity(intent)
            } else {
                Toast.makeText(this, "App đã được cho phép chạy nền không giới hạn!", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun refreshLogs() {
        val logs = Prefs.getLogs(this)
        tvLogs.text = if (logs.isEmpty()) {
            "Chưa có giao dịch nào được gửi."
        } else {
            logs.joinToString("\n")
        }
    }
}

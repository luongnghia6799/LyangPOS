package com.lyangpos.notify

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class BankNotificationListenerService : NotificationListenerService() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    companion object {
        // Known Vietnamese banking & e-wallet app package keywords -> display name
        private val BANK_PACKAGE_KEYWORDS: List<Pair<List<String>, String>> = listOf(
            listOf("lpbank", "lienviet", "lpb") to "LPBank",
            listOf("vietcombank", "vcbbank", "vcb") to "Vietcombank",
            listOf("vietinbank", "ipay") to "VietinBank",
            listOf("bidv", "smartbanking") to "BIDV",
            listOf("agribank") to "Agribank",
            listOf("mbbank", "mbmobile") to "MB Bank",
            listOf("techcombank") to "Techcombank",
            listOf("acb") to "ACB",
            listOf("vpbank", "vpbankneo") to "VPBank",
            listOf("tpbank", "tpb") to "TPBank",
            listOf("sacombank") to "Sacombank",
            listOf("hdbank") to "HDBank",
            listOf("vib", "myvib") to "VIB",
            listOf("shb") to "SHB",
            listOf("msb") to "MSB",
            listOf("ocb") to "OCB",
            listOf("seabank", "seamobile") to "SeABank",
            listOf("eximbank") to "Eximbank",
            listOf("namabank") to "Nam A Bank",
            listOf("bacabank") to "Bac A Bank",
            listOf("pvcombank") to "PVcomBank",
            listOf("abbank") to "ABBank",
            listOf("kienlongbank", "klb") to "KienlongBank",
            listOf("cake") to "CAKE",
            listOf("timo") to "Timo",
            listOf("momo") to "MoMo",
            listOf("zalopay") to "ZaloPay"
        )

        private val BALANCE_KEYWORDS = listOf(
            "vnd", "vnđ", "số dư", "so du", "biến động", "bien dong",
            "ghi có", "ghi co", "nhận được", "nhan duoc", "chuyển khoản",
            "chuyen khoan", "cộng ", "cong ", "tài khoản", "tai khoan", "+"
        )

        private val OUTGOING_KEYWORDS = listOf(
            "ghi nợ", "ghi no", "trừ ", "tru ", "rút ", "rut ", "thanh toán", "thanh toan"
        )
    }

    private fun resolveBankName(packageName: String): String? {
        val pkg = packageName.lowercase()
        for ((keys, displayName) in BANK_PACKAGE_KEYWORDS) {
            if (keys.any { pkg.contains(it) }) {
                return displayName
            }
        }
        return null
    }

    private fun looksLikeBalanceChange(title: String, text: String): Boolean {
        val combined = "$title $text".lowercase()
        val hasDigits = Regex("\\d{1,3}([.,]\\d{3})+").containsMatchIn(combined) ||
            Regex("[+-]\\s*\\d{4,}").containsMatchIn(combined)
        if (!hasDigits) return false
        return BALANCE_KEYWORDS.any { combined.contains(it) }
    }

    private fun isOutgoingOnly(title: String, text: String): Boolean {
        val combined = "$title $text".lowercase()
        if (Regex("\\+\\s*\\d").containsMatchIn(combined)) return false
        if (Regex("-\\s*\\d{1,3}([.,]\\d{3})+").containsMatchIn(combined)) return true
        return OUTGOING_KEYWORDS.any { combined.contains(it) }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        if (!Prefs.isEnabled(applicationContext)) return

        val pkg = sbn.packageName ?: return
        if (pkg == applicationContext.packageName) return

        val bankName = resolveBankName(pkg) ?: return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim().orEmpty()
        val normalText = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        val text = if (bigText.length >= normalText.length) bigText else normalText

        if (title.isBlank() && text.isBlank()) return
        if (!looksLikeBalanceChange(title, text)) return

        if (Prefs.isIncomingOnly(applicationContext) && isOutgoingOnly(title, text)) {
            return
        }

        serviceScope.launch {
            WebhookSender.postNotification(
                ctx = applicationContext,
                packageName = pkg,
                bankName = bankName,
                title = title,
                text = text,
                isTest = false
            )
        }
    }
}

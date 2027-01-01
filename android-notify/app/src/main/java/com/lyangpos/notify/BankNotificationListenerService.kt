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
    // Map dedupKey -> epochMillis with 60s TTL so legitimate repeat transactions later in the day aren't dropped
    private val recentlySentKeys = LinkedHashMap<String, Long>()
    private val dedupTtlMs = 60_000L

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

        // Hard structural signals that only appear in genuine bank balance notifications
        private val HARD_BALANCE_SIGNALS = listOf(
            "biến động số dư", "bien dong so du",
            "số dư:", "so du:",
            "số dư hiện tại", "so du hien tai",
            "số dư khả dụng", "so du kha dung",
            "số dư cuối", "so du cuoi",
            "số dư tk", "so du tk",
            "|sd:", " sd:", "sd hien tai", "sd tk",
            "ghi có", "ghi co", "ghi nợ", "ghi no",
            "số tiền gd", "so tien gd", "|gd:", " gd:"
        )

        // Soft transaction signals for e-wallets / banks that omit "Số dư"
        private val SOFT_TX_SIGNALS = listOf(
            "bạn vừa nhận", "ban vua nhan",
            "bạn đã nhận", "ban da nhan",
            "nhận được", "nhan duoc",
            "nhận tiền", "nhan tien",
            "chuyển khoản thành công", "chuyen khoan thanh cong",
            "chuyển tiền thành công", "chuyen tien thanh cong",
            "thanh toán thành công", "thanh toan thanh cong",
            "giao dịch thành công", "giao dich thanh cong",
            "thay đổi +", "thay doi +", "thay đổi -", "thay doi -"
        )

        // Promotional / marketing / credit-card / loan / OTP indicators
        private val PROMO_KEYWORDS = listOf(
            "ưu đãi", "uu dai",
            "khuyến mãi", "khuyen mai", "khuyến mại",
            "thẻ tín dụng", "the tin dung",
            "miễn phí thường niên", "mien phi thuong nien",
            "hoàn tới", "hoan toi",
            "hoàn tiền lên đến", "hoan tien len den",
            "hoàn lên đến", "hoan len den",
            "nhân đôi lợi ích", "nhan doi loi ich",
            "chi tiêu đạt điều kiện", "chi tieu dat dieu kien",
            "mở thẻ", "mo the",
            "hạn mức", "han muc",
            "tặng ngay", "tang ngay",
            "nhận ngay", "nhan ngay",
            "giảm ngay", "giam ngay",
            "giảm tới", "giam toi",
            "giảm đến", "giam den",
            "voucher", "mã giảm giá", "ma giam gia",
            "quà tặng", "qua tang",
            "cơ hội trúng", "co hoi trung",
            "mua sắm", "mua sam",
            "shopee xu", "shopeefood",
            "vay tiêu dùng", "vay tieu dung",
            "vay nhanh", "giải ngân", "giai ngan",
            "lãi suất ưu đãi", "lai suat uu dai",
            "gửi tiết kiệm", "gui tiet kiem",
            "đăng ký ngay", "dang ky ngay",
            "khám phá ngay", "kham pha ngay",
            "tìm hiểu ngay", "tim hieu ngay",
            "trải nghiệm ngay", "trai nghiem ngay",
            "săn deal", "san deal", "flash sale", "hot deal",
            "tích điểm", "tich diem", "đổi quà", "doi qua",
            "chương trình", "chuong trinh",
            "mã otp", "ma otp", "otp là", "otp la",
            "không chia sẻ mã", "khong chia se ma"
        )

        private val SIGNED_AMOUNT_REGEX = Regex("(?<![a-z0-9])[+-]\\s*(\\d{1,3}([.,]\\d{3})+|\\d{4,10})")

        private val INCOMING_KEYWORDS = listOf(
            "bạn vừa nhận", "ban vua nhan",
            "bạn đã nhận", "ban da nhan",
            "nhận được", "nhan duoc",
            "ghi có", "ghi co",
            "tiền vào", "tien vao"
        )

        private val OUTGOING_KEYWORDS = listOf(
            "ghi nợ", "ghi no", "trừ ", "tru ", "rút ", "rut ", "thanh toán", "thanh toan"
        )
    }

    private fun resolveBankName(packageName: String): String? {
        val pkg = packageName.lowercase()
        val segments = pkg.split('.')
        for ((keys, displayName) in BANK_PACKAGE_KEYWORDS) {
            val matched = keys.any { key ->
                // Short 3-4 letter codes (vib, acb, shb, tpb, vcb, lpb, klb, cake) must match a full package segment
                // so apps like com.viber.voip are never mistaken for VIB.
                if (key.length <= 4) {
                    segments.any { seg -> seg == key }
                } else {
                    pkg.contains(key)
                }
            }
            if (matched) {
                return displayName
            }
        }
        return null
    }

    private fun looksLikeBalanceChange(title: String, text: String): Boolean {
        val combined = "$title $text".lowercase()
        val hasDigits = Regex("\\d{1,3}([.,]\\d{3})+").containsMatchIn(combined) ||
            SIGNED_AMOUNT_REGEX.containsMatchIn(combined)
        if (!hasDigits) return false

        val hasHardBalance = HARD_BALANCE_SIGNALS.any { combined.contains(it) }
        val hasPromo = PROMO_KEYWORDS.any { combined.contains(it) }

        if (hasPromo && !hasHardBalance) return false
        if (hasHardBalance) return true

        return SOFT_TX_SIGNALS.any { combined.contains(it) } ||
            SIGNED_AMOUNT_REGEX.containsMatchIn(combined)
    }

    private fun isOutgoingOnly(title: String, text: String): Boolean {
        val combined = "$title $text".lowercase()
        if (Regex("(?<![a-z0-9])\\+\\s*\\d").containsMatchIn(combined)) return false
        if (INCOMING_KEYWORDS.any { combined.contains(it) }) return false
        if (Regex("(?<![a-z0-9])-\\s*\\d{1,3}([.,]\\d{3})+").containsMatchIn(combined)) return true
        return OUTGOING_KEYWORDS.any { combined.contains(it) }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        if (!Prefs.isEnabled(applicationContext)) return

        // Skip Android group summary notifications (prevents re-firing old notifications when a new one arrives)
        val flags = sbn.notification?.flags ?: 0
        if ((flags and Notification.FLAG_GROUP_SUMMARY) != 0) return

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

        // Local in-memory dedup with 60s TTL; remove entry on send failure so transient Wi-Fi drops can retry
        val dedupKey = "$pkg|$title|$text"
        val nowMs = System.currentTimeMillis()
        synchronized(recentlySentKeys) {
            val prevTs = recentlySentKeys[dedupKey]
            if (prevTs != null && (nowMs - prevTs) < dedupTtlMs) return
            recentlySentKeys[dedupKey] = nowMs
            val iter = recentlySentKeys.entries.iterator()
            while (iter.hasNext()) {
                val entry = iter.next()
                if ((nowMs - entry.value) >= dedupTtlMs || recentlySentKeys.size > 100) {
                    iter.remove()
                } else {
                    break
                }
            }
        }

        serviceScope.launch {
            val result = WebhookSender.postNotification(
                ctx = applicationContext,
                packageName = pkg,
                bankName = bankName,
                title = title,
                text = text,
                isTest = false
            )
            if (!result.ok) {
                synchronized(recentlySentKeys) {
                    recentlySentKeys.remove(dedupKey)
                }
            }
        }
    }
}

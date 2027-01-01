use axum::{
    extract::{Path, Query, State},
    http::HeaderMap,
    response::IntoResponse,
    Json,
};
use chrono::Local;
use serde::{Deserialize, Serialize};
use serde_json::json;
use sha2::{Digest, Sha256};
use sqlx::{Row, SqlitePool};

use crate::error::AppError;
use crate::routes::lan::{get_all_local_ips, get_local_ip};
use crate::routes::ws::broadcast_event;

async fn ensure_table(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS bank_notification_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            bank_name TEXT NOT NULL DEFAULT '',
            account_number TEXT,
            package_name TEXT NOT NULL DEFAULT '',
            amount REAL NOT NULL DEFAULT 0,
            direction TEXT NOT NULL DEFAULT 'IN',
            content TEXT NOT NULL DEFAULT '',
            raw_title TEXT NOT NULL DEFAULT '',
            raw_text TEXT NOT NULL DEFAULT '',
            matched_order_id TEXT,
            device_name TEXT NOT NULL DEFAULT '',
            is_test INTEGER NOT NULL DEFAULT 0,
            balance_after REAL,
            dedup_hash TEXT UNIQUE,
            created_at TEXT NOT NULL
        )
        "#,
    )
    .execute(pool)
    .await?;

    let migrations = [
        "ALTER TABLE bank_notification_log ADD COLUMN balance_after REAL",
        "ALTER TABLE bank_notification_log ADD COLUMN account_number TEXT",
    ];
    for sql in migrations {
        let _ = sqlx::query(sql).execute(pool).await;
    }
    Ok(())
}

fn generate_secret_token() -> String {
    let now = chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0);
    let pid = std::process::id();
    let mut hasher = Sha256::new();
    hasher.update(format!("lyang-bank-notify-{}-{}", now, pid));
    let hex_str = hex::encode(hasher.finalize());
    hex_str[..20].to_uppercase()
}

async fn get_or_create_secret(pool: &SqlitePool) -> Result<String, AppError> {
    let row = sqlx::query("SELECT setting_value FROM app_setting WHERE setting_key = 'bank_notify_secret'")
        .fetch_optional(pool)
        .await?;

    if let Some(r) = row {
        let val: String = r.get::<Option<String>, _>("setting_value").unwrap_or_default();
        let trimmed = val.trim().trim_matches('"').to_string();
        if !trimmed.is_empty() {
            return Ok(trimmed);
        }
    }

    let token = generate_secret_token();
    sqlx::query(
        "INSERT INTO app_setting (setting_key, setting_value) VALUES ('bank_notify_secret', ?) \
         ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value",
    )
    .bind(&token)
    .execute(pool)
    .await?;

    Ok(token)
}

fn get_server_port() -> u16 {
    std::env::var("PORT")
        .ok()
        .and_then(|v| v.parse::<u16>().ok())
        .unwrap_or(3579)
}

pub async fn get_bank_notify_config(
    State(pool): State<SqlitePool>,
) -> Result<impl IntoResponse, AppError> {
    let _ = ensure_table(&pool).await;
    let secret = get_or_create_secret(&pool).await?;
    let local_ip = get_local_ip();
    let all_ips = get_all_local_ips();
    let port = get_server_port();
    let webhook_url = format!("http://{}:{}/api/bank-notify/webhook", local_ip, port);

    let qr_payload = json!({
        "app": "LyangNotify",
        "v": 1,
        "url": webhook_url,
        "token": secret,
    })
    .to_string();

    Ok(Json(json!({
        "secret_token": secret,
        "local_ip": local_ip,
        "all_ips": all_ips,
        "port": port,
        "webhook_url": webhook_url,
        "qr_payload": qr_payload,
    })))
}

pub async fn regenerate_bank_notify_secret(
    State(pool): State<SqlitePool>,
) -> Result<impl IntoResponse, AppError> {
    let token = generate_secret_token();
    sqlx::query(
        "INSERT INTO app_setting (setting_key, setting_value) VALUES ('bank_notify_secret', ?) \
         ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value",
    )
    .bind(&token)
    .execute(&pool)
    .await?;

    let local_ip = get_local_ip();
    let port = get_server_port();
    let webhook_url = format!("http://{}:{}/api/bank-notify/webhook", local_ip, port);
    let qr_payload = json!({
        "app": "LyangNotify",
        "v": 1,
        "url": webhook_url,
        "token": token,
    })
    .to_string();

    Ok(Json(json!({
        "status": "success",
        "secret_token": token,
        "webhook_url": webhook_url,
        "qr_payload": qr_payload,
    })))
}

#[derive(Deserialize)]
pub struct LogQuery {
    pub limit: Option<i64>,
    pub date: Option<String>,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    #[serde(default, deserialize_with = "crate::utils::empty_string_as_none")]
    pub year: Option<i32>,
    #[serde(default, deserialize_with = "crate::utils::empty_string_as_none")]
    pub month: Option<u32>,
    #[serde(default, deserialize_with = "crate::utils::empty_string_as_none")]
    pub day: Option<u32>,
    pub direction: Option<String>,
}

#[derive(Serialize)]
pub struct BankNotifyLogItem {
    pub id: i64,
    pub bank_name: String,
    pub account_number: Option<String>,
    pub package_name: String,
    pub amount: f64,
    pub direction: String,
    pub balance_after: Option<f64>,
    pub content: String,
    pub raw_title: String,
    pub raw_text: String,
    pub matched_order_id: Option<String>,
    pub device_name: String,
    pub is_test: bool,
    pub created_at: String,
}

pub async fn get_bank_notify_logs(
    State(pool): State<SqlitePool>,
    Query(q): Query<LogQuery>,
) -> Result<impl IntoResponse, AppError> {
    ensure_table(&pool).await?;
    let limit = q.limit.unwrap_or(100).clamp(1, 1000);

    let mut sql = String::from(
        "SELECT id, bank_name, account_number, package_name, amount, direction, balance_after, \
         content, raw_title, raw_text, matched_order_id, device_name, is_test, created_at \
         FROM bank_notification_log WHERE 1=1",
    );

    let mut binds: Vec<String> = Vec::new();

    if let Some(ref date_str) = q.date {
        let clean = date_str.trim();
        if !clean.is_empty() {
            sql.push_str(" AND created_at LIKE ?");
            binds.push(format!("{}%", clean));
        }
    } else if q.year.is_some() || q.month.is_some() || q.day.is_some() {
        if let Some(y) = q.year {
            if let Some(m) = q.month {
                if let Some(d) = q.day {
                    sql.push_str(" AND created_at LIKE ?");
                    binds.push(format!("{:04}-{:02}-{:02}%", y, m, d));
                } else {
                    sql.push_str(" AND created_at LIKE ?");
                    binds.push(format!("{:04}-{:02}-%", y, m));
                }
            } else {
                sql.push_str(" AND created_at LIKE ?");
                binds.push(format!("{:04}-%", y));
            }
        }
    }

    if let Some(ref sd) = q.start_date {
        let s = sd.trim();
        if !s.is_empty() {
            sql.push_str(" AND created_at >= ?");
            binds.push(if s.len() <= 10 { format!("{} 00:00:00", s) } else { s.replace('T', " ") });
        }
    }
    if let Some(ref ed) = q.end_date {
        let e = ed.trim();
        if !e.is_empty() {
            sql.push_str(" AND created_at <= ?");
            binds.push(if e.len() <= 10 { format!("{} 23:59:59", e) } else { e.replace('T', " ") });
        }
    }
    if let Some(ref dir) = q.direction {
        let d = dir.trim().to_uppercase();
        if d == "IN" || d == "OUT" {
            sql.push_str(" AND direction = ?");
            binds.push(d);
        }
    }

    sql.push_str(" ORDER BY id DESC LIMIT ?");

    let mut query = sqlx::query(&sql);
    for b in &binds {
        query = query.bind(b);
    }
    query = query.bind(limit);

    let rows = query.fetch_all(&pool).await?;

    let items: Vec<BankNotifyLogItem> = rows
        .into_iter()
        .map(|r| {
            let raw_text: String = r.get("raw_text");
            let db_bal: Option<f64> = r.try_get("balance_after").ok().flatten();
            let balance_after = parse_balance_after(&raw_text).or(db_bal);
            let db_acc: Option<String> = r.try_get("account_number").ok().flatten();
            let account_number = db_acc
                .filter(|s| !s.trim().is_empty())
                .or_else(|| parse_account_number(&raw_text));
            BankNotifyLogItem {
                id: r.get("id"),
                bank_name: r.get("bank_name"),
                account_number,
                package_name: r.get("package_name"),
                amount: r.get("amount"),
                direction: r.get("direction"),
                balance_after,
                content: r.get("content"),
                raw_title: r.get("raw_title"),
                raw_text,
                matched_order_id: r.get("matched_order_id"),
                device_name: r.get("device_name"),
                is_test: r.get::<i64, _>("is_test") != 0,
                created_at: r.get("created_at"),
            }
        })
        .collect();

    Ok(Json(items))
}

#[derive(Deserialize)]
pub struct IncomingBankWebhook {
    pub token: Option<String>,
    pub package_name: Option<String>,
    pub bank_name: Option<String>,
    pub title: Option<String>,
    pub text: Option<String>,
    pub amount: Option<f64>,
    pub direction: Option<String>,
    pub content: Option<String>,
    pub device_name: Option<String>,
    pub is_test: Option<bool>,
}

fn detect_bank_from_package_or_text(pkg: &str, title: &str, text: &str) -> String {
    let p = pkg.to_lowercase();
    let combined = format!("{} {} {}", p, title.to_lowercase(), text.to_lowercase());

    let mappings: &[(&[&str], &str)] = &[
        (&["lpbank", "lienviet", "lpb"], "LPBank"),
        (&["vietcombank", "vcb", "vcbbank"], "Vietcombank"),
        (&["vietinbank", "ipay", "vietin"], "VietinBank"),
        (&["bidv", "smartbanking"], "BIDV"),
        (&["agribank", "agribankplus"], "Agribank"),
        (&["mbbank", "mbmobile", "mb bank"], "MB Bank"),
        (&["techcombank", "tcb"], "Techcombank"),
        (&["acb"], "ACB"),
        (&["vpbank", "vpbankneo"], "VPBank"),
        (&["tpbank", "tpb"], "TPBank"),
        (&["sacombank", "sacombankpay"], "Sacombank"),
        (&["hdbank"], "HDBank"),
        (&["vib", "myvib"], "VIB"),
        (&["shb"], "SHB"),
        (&["msb"], "MSB"),
        (&["ocb", "ocbomni"], "OCB"),
        (&["seabank", "seamobile"], "SeABank"),
        (&["eximbank"], "Eximbank"),
        (&["namabank", "openbanking"], "Nam A Bank"),
        (&["bacabank"], "Bac A Bank"),
        (&["pvcombank"], "PVcomBank"),
        (&["abbank"], "ABBank"),
        (&["kienlongbank", "klb"], "KienlongBank"),
        (&["cake"], "CAKE"),
        (&["timo"], "Timo"),
        (&["momo"], "MoMo"),
        (&["zalopay"], "ZaloPay"),
    ];

    for (keys, display) in mappings {
        for k in *keys {
            if combined.contains(k) {
                return (*display).to_string();
            }
        }
    }
    "Ngân hàng".to_string()
}

/// Returns true if the notification looks like a real bank balance-change / transaction alert,
/// and false for promotional, marketing, credit-card/loan offer, or OTP notifications.
fn is_valid_bank_transaction(title: &str, text: &str) -> bool {
    let combined = format!("{} {}", title, text).to_lowercase();

    // Must contain a realistic money amount (e.g. 10,000 / 10.000 / +50000)
    let (parsed_amount, _) = parse_amount_and_direction(&format!("{} {}", title, text));
    if parsed_amount < 1000.0 {
        return false;
    }

    // Hard structural signals that only appear in genuine bank balance notifications
    let hard_balance_signals = [
        "biến động số dư",
        "bien dong so du",
        "số dư:",
        "so du:",
        "số dư hiện tại",
        "so du hien tai",
        "số dư khả dụng",
        "so du kha dung",
        "số dư cuối",
        "so du cuoi",
        "số dư tk",
        "so du tk",
        "|sd:",
        " sd:",
        "sd hien tai",
        "sd tk",
        "ghi có",
        "ghi co",
        "ghi nợ",
        "ghi no",
        "số tiền gd",
        "so tien gd",
        "|gd:",
        " gd:",
    ];
    let has_hard_balance = hard_balance_signals.iter().any(|k| combined.contains(k));

    // Promotional / marketing / credit-card / loan / OTP indicators
    let promo_keywords = [
        "ưu đãi",
        "uu dai",
        "khuyến mãi",
        "khuyen mai",
        "khuyến mại",
        "thẻ tín dụng",
        "the tin dung",
        "miễn phí thường niên",
        "mien phi thuong nien",
        "hoàn tới",
        "hoan toi",
        "hoàn tiền lên đến",
        "hoan tien len den",
        "hoàn lên đến",
        "hoan len den",
        "nhân đôi lợi ích",
        "nhan doi loi ich",
        "chi tiêu đạt điều kiện",
        "chi tieu dat dieu kien",
        "mở thẻ",
        "mo the",
        "hạn mức",
        "han muc",
        "tặng ngay",
        "tang ngay",
        "nhận ngay",
        "nhan ngay",
        "giảm ngay",
        "giam ngay",
        "giảm tới",
        "giam toi",
        "giảm đến",
        "giam den",
        "voucher",
        "mã giảm giá",
        "ma giam gia",
        "quà tặng",
        "qua tang",
        "cơ hội trúng",
        "co hoi trung",
        "mua sắm",
        "mua sam",
        "shopee xu",
        "shopeefood",
        "vay tiêu dùng",
        "vay tieu dung",
        "vay nhanh",
        "giải ngân",
        "giai ngan",
        "lãi suất ưu đãi",
        "lai suat uu dai",
        "gửi tiết kiệm",
        "gui tiet kiem",
        "đăng ký ngay",
        "dang ky ngay",
        "khám phá ngay",
        "kham pha ngay",
        "tìm hiểu ngay",
        "tim hieu ngay",
        "trải nghiệm ngay",
        "trai nghiem ngay",
        "săn deal",
        "san deal",
        "flash sale",
        "hot deal",
        "tích điểm",
        "tich diem",
        "đổi quà",
        "doi qua",
        "chương trình",
        "chuong trinh",
        "mã otp",
        "ma otp",
        "otp là",
        "otp la",
        "không chia sẻ mã",
        "khong chia se ma",
    ];
    let has_promo = promo_keywords.iter().any(|k| combined.contains(k));

    // Reject promos/ads/OTPs unless the notification contains a hard balance-change structure
    // (which protects real transfers whose customer memo happens to mention e.g. "mua sam")
    if has_promo && !has_hard_balance {
        return false;
    }

    if has_hard_balance {
        return true;
    }

    // Soft transaction signals for e-wallets / banks that omit "Số dư"
    let soft_tx_signals = [
        "bạn vừa nhận",
        "ban vua nhan",
        "bạn đã nhận",
        "ban da nhan",
        "nhận được",
        "nhan duoc",
        "nhận tiền",
        "nhan tien",
        "chuyển khoản thành công",
        "chuyen khoan thanh cong",
        "chuyển tiền thành công",
        "chuyen tien thanh cong",
        "thanh toán thành công",
        "thanh toan thanh cong",
        "giao dịch thành công",
        "giao dich thanh cong",
        "thay đổi +",
        "thay doi +",
        "thay đổi -",
        "thay doi -",
    ];
    if soft_tx_signals.iter().any(|k| combined.contains(k)) {
        return true;
    }

    // Signed transaction amount (e.g. "+150,000", "-50.000", "+250000") not preceded by alphanumeric
    let bytes = combined.as_bytes();
    let len = bytes.len();
    let mut i = 0;
    while i < len {
        if bytes[i] == b'+' || bytes[i] == b'-' {
            let prev_ok = i == 0 || !bytes[i - 1].is_ascii_alphanumeric();
            if prev_ok {
                let mut j = i + 1;
                while j < len && bytes[j] == b' ' {
                    j += 1;
                }
                let mut digit_count = 0usize;
                let mut sep_count = 0usize;
                while j < len {
                    let c = bytes[j];
                    if c.is_ascii_digit() {
                        digit_count += 1;
                    } else if c == b',' || c == b'.' {
                        sep_count += 1;
                    } else {
                        break;
                    }
                    j += 1;
                }
                if digit_count >= 4 && (sep_count > 0 || digit_count <= 10) {
                    return true;
                }
            }
        }
        i += 1;
    }

    false
}

/// Parse Vietnamese currency string ("100,000.00", "100.000,00", "150.000", "500000") safely without multiplying decimals by 100
fn parse_vnd_number(raw: &str) -> Option<f64> {
    let trimmed = raw.trim().trim_matches(|c| c == '.' || c == ',');
    if trimmed.is_empty() {
        return None;
    }
    // Detect trailing 1-2 digit decimal fraction like ".00" or ",50" when preceded by digits
    let without_decimal = if let Some(sep_idx) = trimmed.rfind(|c| c == '.' || c == ',') {
        let after = &trimmed[sep_idx + 1..];
        let before = &trimmed[..sep_idx];
        if (after.len() == 1 || after.len() == 2) && after.chars().all(|c| c.is_ascii_digit()) && !before.is_empty() {
            before
        } else {
            trimmed
        }
    } else {
        trimmed
    };
    let digits: String = without_decimal.chars().filter(|c| c.is_ascii_digit()).collect();
    if digits.is_empty() {
        return None;
    }
    digits.parse::<f64>().ok()
}

/// Pure-Rust Vietnamese bank notification amount & direction parser
fn parse_amount_and_direction(text: &str) -> (f64, String) {
    let bytes = text.as_bytes();
    let len = bytes.len();

    let mut i = 0;
    while i < len {
        if bytes[i] == b'+' || bytes[i] == b'-' {
            // Require a non-alphanumeric boundary before +/- so dates ("27-12-2026"),
            // transaction codes ("FT-250123"), and hyphenated accounts ("1234-567890") are skipped
            if i > 0 && bytes[i - 1].is_ascii_alphanumeric() {
                i += 1;
                continue;
            }
            let sign = if bytes[i] == b'+' { "IN" } else { "OUT" };
            let mut j = i + 1;
            while j < len && bytes[j] == b' ' {
                j += 1;
            }
            let start = j;
            let mut raw_num = String::new();
            let mut sep_count = 0usize;
            while j < len {
                let c = bytes[j];
                if c.is_ascii_digit() {
                    raw_num.push(c as char);
                } else if c == b',' || c == b'.' {
                    raw_num.push(c as char);
                    sep_count += 1;
                } else {
                    break;
                }
                j += 1;
            }
            // Skip date/time fragments immediately followed by '/' or ':'
            if j < len && (bytes[j] == b'/' || bytes[j] == b':') {
                i = j;
                continue;
            }
            // Skip Vietnamese international phone numbers like +84901234567
            if bytes[i] == b'+' && sep_count == 0 && raw_num.starts_with("84") && raw_num.len() >= 10 && raw_num.len() <= 12 {
                i = j;
                continue;
            }
            if j > start {
                if let Some(val) = parse_vnd_number(&raw_num) {
                    if val >= 1000.0 && (sep_count > 0 || val < 10_000_000_000.0) {
                        return (val, sign.to_string());
                    }
                }
            }
        }
        i += 1;
    }

    let lower = text.to_lowercase();
    let has_explicit_in = lower.contains("bạn vừa nhận")
        || lower.contains("ban vua nhan")
        || lower.contains("bạn đã nhận")
        || lower.contains("ban da nhan")
        || lower.contains("nhận được")
        || lower.contains("nhan duoc")
        || lower.contains("ghi có")
        || lower.contains("ghi co")
        || lower.contains("tiền vào")
        || lower.contains("tien vao");

    let direction = if !has_explicit_in
        && (lower.contains("ghi no")
            || lower.contains("ghi nợ")
            || lower.contains("tru ")
            || lower.contains("trừ ")
            || lower.contains("rut ")
            || lower.contains("rút ")
            || lower.contains("thanh toan")
            || lower.contains("thanh toán"))
    {
        "OUT".to_string()
    } else {
        "IN".to_string()
    };

    for marker in ["vnd", "vnđ", " đ", "đ"] {
        for (pos, _) in lower.match_indices(marker) {
            let prefix = lower[..pos].trim_end();
            let mut raw_rev = String::new();
            for ch in prefix.chars().rev() {
                if ch.is_ascii_digit() || ch == ',' || ch == '.' {
                    raw_rev.push(ch);
                } else {
                    break;
                }
            }
            let raw_fwd: String = raw_rev.chars().rev().collect();
            if let Some(val) = parse_vnd_number(&raw_fwd) {
                if val >= 1000.0 {
                    return (val, direction);
                }
            }
        }
    }

    (0.0, direction)
}

/// Parse ending balance ("Số dư: 12,500,000", "So du: 45.200.000 VND", "SD: 10,000,000", etc.)
fn parse_balance_after(text: &str) -> Option<f64> {
    let lower = text.to_lowercase();
    let markers = [
        "số dư khả dụng",
        "so du kha dung",
        "số dư hiện tại",
        "so du hien tai",
        "số dư cuối",
        "so du cuoi",
        "số dư tk",
        "so du tk",
        "số dư:",
        "so du:",
        "số dư",
        "so du",
        "sd hien tai",
        "sd tk",
        "sd:",
        "sd ",
    ];

    for marker in markers {
        for (pos, _) in lower.match_indices(marker) {
            // Skip word-suffix false matches like "usd " for "sd "
            if pos > 0 {
                if let Some(prev_ch) = lower[..pos].chars().next_back() {
                    if prev_ch.is_alphanumeric() {
                        continue;
                    }
                }
            }

            // Skip notification title phrases like "Biến động số dư" / "Bien dong so du"
            let before = lower[..pos].trim_end();
            if before.ends_with("biến động") || before.ends_with("bien dong") {
                continue;
            }

            let after = &lower[pos + marker.len()..];
            let mut started = false;
            let mut raw_num = String::new();
            let mut next_char_after_digits: Option<char> = None;
            let mut skipped_alpha = 0usize;

            for ch in after.chars() {
                if !started {
                    if ch.is_ascii_digit() {
                        started = true;
                        raw_num.push(ch);
                    } else if ch == ':' || ch == ' ' || ch == '=' || ch == '-' || ch == '+' {
                        continue;
                    } else if ch.is_alphabetic() && skipped_alpha < 8 {
                        // Allow short prefixes like "VND", "TK", "la" before digits
                        skipped_alpha += 1;
                        continue;
                    } else {
                        break;
                    }
                } else if ch.is_ascii_digit() || ch == ',' || ch == '.' {
                    raw_num.push(ch);
                } else {
                    next_char_after_digits = Some(ch);
                    break;
                }
            }

            // Reject date/time tokens like "27/12/2026" or "15:52"
            if matches!(next_char_after_digits, Some('/') | Some(':')) {
                continue;
            }

            if let Some(val) = parse_vnd_number(&raw_num) {
                return Some(val);
            }
        }
    }
    None
}

/// Parse account number from Vietnamese bank notification text
pub fn parse_account_number(text: &str) -> Option<String> {
    let lower = text.to_lowercase();
    let markers = [
        "tài khoản thanh toán",
        "tai khoan thanh toan",
        "số tài khoản",
        "so tai khoan",
        "tài khoản",
        "tai khoan",
        "stk:",
        "stk ",
        "số tk",
        "so tk",
        "tk:",
        "tk ",
    ];

    for marker in markers {
        if let Some(pos) = lower.find(marker) {
            // Slice on `lower` (same string where `pos` came from) so Unicode case-folding length changes can never panic
            let after = &lower[pos + marker.len()..];
            let mut started = false;
            let mut acc = String::new();
            let mut digit_count = 0usize;
            for ch in after.chars() {
                if !started {
                    if ch.is_ascii_digit() || ch == '*' {
                        started = true;
                        acc.push(ch);
                        if ch.is_ascii_digit() {
                            digit_count += 1;
                        }
                    } else if ch == ':' || ch == ' ' || ch == '=' || ch == '-' || ch == '#' {
                        continue;
                    } else {
                        break;
                    }
                } else if ch.is_ascii_digit() || ch == '*' || ch == 'x' || ch == 'X' {
                    acc.push(ch);
                    if ch.is_ascii_digit() {
                        digit_count += 1;
                    }
                } else {
                    break;
                }
            }
            if acc.len() >= 6 && acc.len() <= 22 && digit_count >= 4 {
                return Some(acc);
            }
        }
    }
    None
}

/// Auto-register a bank account if an unmasked account number is detected from notifications or Settings.
pub async fn auto_register_bank_account(
    pool: &SqlitePool,
    bank_name: &str,
    account_number: &str,
    account_holder: Option<&str>,
    initial_balance: Option<f64>,
) {
    let clean_acc: String = account_number
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect();
    if clean_acc.len() < 6
        || clean_acc.len() > 22
        || account_number.contains('*')
        || account_number.contains('x')
        || account_number.contains('X')
    {
        return;
    }

    let existing = sqlx::query(
        "SELECT id FROM bank_account WHERE REPLACE(REPLACE(account_number, ' ', ''), '-', '') = ? LIMIT 1",
    )
    .bind(&clean_acc)
    .fetch_optional(pool)
    .await
    .ok()
    .flatten();

    if existing.is_some() {
        return;
    }

    let mut holder = account_holder
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    if holder.is_none() {
        let shop_acc_row = sqlx::query(
            "SELECT setting_value FROM app_setting WHERE setting_key = 'shop_bank_account'",
        )
        .fetch_optional(pool)
        .await
        .ok()
        .flatten();
        let shop_acc: String = shop_acc_row
            .and_then(|r| r.try_get::<Option<String>, _>("setting_value").ok().flatten())
            .unwrap_or_default()
            .chars()
            .filter(|c| c.is_ascii_alphanumeric())
            .collect();

        if !shop_acc.is_empty() && shop_acc == clean_acc {
            if let Ok(Some(urow)) = sqlx::query(
                "SELECT setting_value FROM app_setting WHERE setting_key = 'shop_bank_user'",
            )
            .fetch_optional(pool)
            .await
            {
                let u = urow
                    .try_get::<Option<String>, _>("setting_value")
                    .ok()
                    .flatten()
                    .unwrap_or_default()
                    .trim()
                    .trim_matches('"')
                    .to_string();
                if !u.is_empty() {
                    holder = Some(u);
                }
            }
        }
    }

    let display_bank = if bank_name.trim().is_empty() {
        "Ngân hàng"
    } else {
        bank_name.trim()
    };

    let _ = sqlx::query(
        "INSERT INTO bank_account (bank_name, account_number, account_holder, balance, created_at) \
         VALUES (?, ?, ?, ?, datetime('now', '+7 hours'))",
    )
    .bind(display_bank)
    .bind(&clean_acc)
    .bind(holder.as_deref())
    .bind(initial_balance.unwrap_or(0.0))
    .execute(pool)
    .await;
}

fn extract_matched_order_id(text: &str) -> Option<String> {
    let upper = text.to_uppercase();
    let bytes = upper.as_bytes();
    let len = bytes.len();

    let mut i = 0;
    while i + 2 < len {
        if bytes[i] == b'H' && bytes[i + 1] == b'D' {
            let prev_ok = i == 0 || !bytes[i - 1].is_ascii_alphanumeric();
            if prev_ok {
                let mut j = i + 2;
                while j < len && (bytes[j] == b' ' || bytes[j] == b'#' || bytes[j] == b':' || bytes[j] == b'-') {
                    j += 1;
                }
                let mut id = String::new();
                while j < len && bytes[j].is_ascii_digit() {
                    id.push(bytes[j] as char);
                    j += 1;
                }
                if !id.is_empty() && id.len() <= 10 {
                    return Some(id);
                }
            }
        }
        i += 1;
    }
    None
}

pub async fn receive_bank_webhook(
    State(pool): State<SqlitePool>,
    headers: HeaderMap,
    Json(payload): Json<IncomingBankWebhook>,
) -> Result<impl IntoResponse, AppError> {
    ensure_table(&pool).await?;
    let expected_secret = get_or_create_secret(&pool).await?;

    let header_token = headers
        .get("x-webhook-token")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.trim().to_string());

    let provided_token = header_token
        .or_else(|| payload.token.as_ref().map(|s| s.trim().to_string()))
        .unwrap_or_default();

    if provided_token != expected_secret {
        return Ok((
            axum::http::StatusCode::UNAUTHORIZED,
            Json(json!({
                "status": "error",
                "message": "Invalid webhook token"
            })),
        ));
    }

    let pkg = payload.package_name.unwrap_or_default().trim().to_string();
    let raw_title = payload.title.unwrap_or_default().trim().to_string();
    let raw_text = payload.text.unwrap_or_default().trim().to_string();
    let device_name = payload.device_name.unwrap_or_else(|| "Android".to_string());
    let is_test = payload.is_test.unwrap_or(false);

    if !is_test && payload.amount.is_none() && !is_valid_bank_transaction(&raw_title, &raw_text) {
        return Ok((
            axum::http::StatusCode::OK,
            Json(json!({
                "status": "filtered_ignored",
                "message": "Non-transaction or promotional notification ignored"
            })),
        ));
    }

    let (parsed_amount, parsed_dir) = parse_amount_and_direction(&format!("{} {}", raw_title, raw_text));
    let amount = payload.amount.filter(|a| *a > 0.0).unwrap_or(parsed_amount);
    if !is_test && amount <= 0.0 {
        return Ok((
            axum::http::StatusCode::OK,
            Json(json!({
                "status": "filtered_ignored",
                "message": "Zero-amount notification ignored"
            })),
        ));
    }
    let direction = payload
        .direction
        .map(|d| d.to_uppercase())
        .filter(|d| d == "IN" || d == "OUT")
        .unwrap_or(parsed_dir);

    let bank_name = payload
        .bank_name
        .map(|b| b.trim().to_string())
        .filter(|b| !b.is_empty())
        .unwrap_or_else(|| detect_bank_from_package_or_text(&pkg, &raw_title, &raw_text));

    let content = payload
        .content
        .map(|c| c.trim().to_string())
        .filter(|c| !c.is_empty())
        .unwrap_or_else(|| {
            if !raw_text.is_empty() {
                raw_text.clone()
            } else {
                raw_title.clone()
            }
        });

    let matched_order_id = extract_matched_order_id(&format!("{} {}", content, raw_text));
    let balance_after = parse_balance_after(&raw_text).or_else(|| parse_balance_after(&raw_title));
    let account_number = parse_account_number(&raw_text).or_else(|| parse_account_number(&raw_title));
    let vn_now = crate::utils::vn_now();
    let now_str = vn_now.format("%Y-%m-%d %H:%M:%S").to_string();

    if !is_test {
        if let Some(ref acc_no) = account_number {
            auto_register_bank_account(&pool, &bank_name, acc_no, None, balance_after).await;
        }
    }

    let day_bucket = vn_now.format("%Y-%m-%d").to_string();
    let dedup_hash = if is_test {
        format!("test-{}", chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0))
    } else {
        let mut h = Sha256::new();
        h.update(format!("{}|{}|{}|{}|{}", pkg, amount as i64, direction, raw_text, day_bucket));
        hex::encode(h.finalize())
    };

    let insert_res = sqlx::query(
        "INSERT OR IGNORE INTO bank_notification_log \
         (bank_name, account_number, package_name, amount, direction, balance_after, content, raw_title, raw_text, \
          matched_order_id, device_name, is_test, dedup_hash, created_at) \
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&bank_name)
    .bind(&account_number)
    .bind(&pkg)
    .bind(amount)
    .bind(&direction)
    .bind(&balance_after)
    .bind(&content)
    .bind(&raw_title)
    .bind(&raw_text)
    .bind(&matched_order_id)
    .bind(&device_name)
    .bind(if is_test { 1 } else { 0 })
    .bind(&dedup_hash)
    .bind(&now_str)
    .execute(&pool)
    .await?;

    if insert_res.rows_affected() == 0 {
        return Ok((
            axum::http::StatusCode::OK,
            Json(json!({
                "status": "duplicate_ignored",
                "message": "Duplicate notification ignored"
            })),
        ));
    }

    let log_id = insert_res.last_insert_rowid();
    let event_payload = json!({
        "id": log_id,
        "bank_name": bank_name,
        "account_number": account_number,
        "package_name": pkg,
        "amount": amount,
        "direction": direction,
        "balance_after": balance_after,
        "content": content,
        "raw_title": raw_title,
        "raw_text": raw_text,
        "matched_order_id": matched_order_id,
        "device_name": device_name,
        "is_test": is_test,
        "created_at": now_str,
    });

    broadcast_event("BANK_BALANCE_NOTIFY", event_payload.clone());

    Ok((
        axum::http::StatusCode::OK,
        Json(json!({
            "status": "ok",
            "data": event_payload
        })),
    ))
}

pub async fn trigger_test_bank_notify(
    State(pool): State<SqlitePool>,
) -> Result<impl IntoResponse, AppError> {
    ensure_table(&pool).await?;

    let bank_row = sqlx::query("SELECT setting_value FROM app_setting WHERE setting_key = 'shop_bank'")
        .fetch_optional(&pool)
        .await?;
    let bank_name = bank_row
        .and_then(|r| r.get::<Option<String>, _>("setting_value"))
        .map(|s| s.trim().trim_matches('"').to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "LPBank".to_string());

    let amount = 250000.0;
    let content = "TT HD 108 - Thử nghiệm thông báo biến động số dư".to_string();
    let now_str = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let dedup_hash = format!("local-test-{}", chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0));

    let res = sqlx::query(
        "INSERT INTO bank_notification_log \
         (bank_name, package_name, amount, direction, content, raw_title, raw_text, matched_order_id, device_name, is_test, dedup_hash, created_at) \
         VALUES (?, 'test.local', ?, 'IN', ?, 'Biến động số dư (Test)', ?, '108', 'LyangPOS PC', 1, ?, ?)",
    )
    .bind(&bank_name)
    .bind(amount)
    .bind(&content)
    .bind(&content)
    .bind(&dedup_hash)
    .bind(&now_str)
    .execute(&pool)
    .await?;

    let event_payload = json!({
        "id": res.last_insert_rowid(),
        "bank_name": bank_name,
        "package_name": "test.local",
        "amount": amount,
        "direction": "IN",
        "content": content,
        "raw_title": "Biến động số dư (Test)",
        "raw_text": content,
        "matched_order_id": "108",
        "device_name": "LyangPOS PC",
        "is_test": true,
        "created_at": now_str,
    });

    broadcast_event("BANK_BALANCE_NOTIFY", event_payload.clone());

    Ok(Json(json!({
        "status": "ok",
        "data": event_payload
    })))
}

#[derive(Deserialize)]
pub struct DeleteLogsQuery {
    pub only_test: Option<bool>,
}

pub async fn clear_bank_notify_logs(
    State(pool): State<SqlitePool>,
    Query(q): Query<DeleteLogsQuery>,
) -> Result<impl IntoResponse, AppError> {
    ensure_table(&pool).await?;
    let only_test = q.only_test.unwrap_or(true);
    let res = if only_test {
        sqlx::query("DELETE FROM bank_notification_log WHERE is_test = 1")
            .execute(&pool)
            .await?
    } else {
        sqlx::query("DELETE FROM bank_notification_log")
            .execute(&pool)
            .await?
    };

    Ok(Json(json!({
        "status": "ok",
        "deleted": res.rows_affected()
    })))
}

pub async fn delete_bank_notify_log_item(
    State(pool): State<SqlitePool>,
    Path(id): Path<i64>,
) -> Result<impl IntoResponse, AppError> {
    ensure_table(&pool).await?;
    let res = sqlx::query("DELETE FROM bank_notification_log WHERE id = ?")
        .bind(id)
        .execute(&pool)
        .await?;

    Ok(Json(json!({
        "status": "ok",
        "deleted": res.rows_affected()
    })))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_vpbank_credit_card_ad() {
        assert!(!is_valid_bank_transaction(
            "VPBank NEO - Hạn mức tới 85.000.000 đ",
            "Nhân đôi lợi ích cùng thẻ tín dụng MC S Rewards Credit với ưu đãi: Hoàn tới 12% bằng Shopee Xu khi mua sắm trên Shopee và ShopeeFood. Miễn phí thường niên năm đầu khi chi tiêu đạt điều kiện."
        ));
        assert!(!is_valid_bank_transaction(
            "Ưu đãi thẻ tín dụng 85.000.000 VND",
            "Nhân đôi lợi ích cùng thẻ tín dụng MC S Rewards Credit với ưu đãi: Hoàn tới 12% bằng Shopee Xu khi mua sắm trên Shopee và ShopeeFood."
        ));
    }

    #[test]
    fn rejects_other_promos_and_otp() {
        assert!(!is_valid_bank_transaction(
            "VPBank NEO",
            "Nhận ngay +500.000đ hoàn tiền khi mở thẻ tín dụng mới!"
        ));
        assert!(!is_valid_bank_transaction(
            "Ưu đãi gửi tiết kiệm",
            "Duy trì số dư 50.000.000đ để nhận ưu đãi lãi suất 6%/năm"
        ));
        assert!(!is_valid_bank_transaction(
            "Mã xác thực OTP",
            "Mã OTP của quý khách là 482910 VND. Không chia sẻ mã này cho bất kỳ ai."
        ));
        assert!(!is_valid_bank_transaction(
            "MoMo",
            "Nhận ngay voucher 100.000đ khi thanh toán hóa đơn điện nước"
        ));
    }

    #[test]
    fn accepts_real_bank_and_ewallet_transactions() {
        assert!(is_valid_bank_transaction(
            "Thông báo biến động số dư",
            "TK 123456789 +150,000 VND lúc 14:30 27/12/2026. Số dư: 10,500,000 VND. ND: NGUYEN VAN A chuyen tien"
        ));
        assert!(is_valid_bank_transaction(
            "MB Bank",
            "TK 0123456789|GD: +250,000VND 27/12/26 14:30 |SD: 5,000,000VND|ND: TT HD 108"
        ));
        // Real transfer whose memo happens to contain promo-like words
        assert!(is_valid_bank_transaction(
            "VPBank NEO",
            "TK 123456 +350,000 VND. So du: 12,350,000 VND. ND: mua sam qua tang uu dai"
        ));
        // MoMo / ZaloPay without "Số dư"
        assert!(is_valid_bank_transaction(
            "Nhận tiền thành công",
            "Bạn vừa nhận được 150.000đ từ NGUYEN VAN A. Lời nhắn: tra tien cafe"
        ));
    }

    #[test]
    fn parses_lpbank_ending_balance_ignoring_title_and_date() {
        let combined = "Thông báo biến động số dư 27/12/2026 | 15:52 | Tài khoản: 8866626666 | Số tiền GD: +180,000 | Số dư: 47,979,415 VND | Nội dung: LPBLOA033473";
        assert_eq!(parse_balance_after(combined), Some(47_979_415.0));

        let raw_text = "27/12/2026 | 15:26 | Tài khoản: 8866626666 | Số tiền GD: +1,730,000 | Số dư: 47,799,415 VND | Nội dung: QR - TT HOA DON";
        assert_eq!(parse_balance_after(raw_text), Some(47_799_415.0));

        let mb_text = "TK 0123456789|GD: +250,000VND 27/12/26 14:30 |SD: 5,000,000VND|ND: TT HD 108";
        assert_eq!(parse_balance_after(mb_text), Some(5_000_000.0));
    }
}

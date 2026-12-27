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
    // Auto-migrate older tables that were created before balance_after existed
    let _ = sqlx::query("ALTER TABLE bank_notification_log ADD COLUMN balance_after REAL")
        .execute(pool)
        .await;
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
}

#[derive(Serialize)]
pub struct BankNotifyLogItem {
    pub id: i64,
    pub bank_name: String,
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
    let limit = q.limit.unwrap_or(40).clamp(1, 500);

    let rows = if let Some(ref date_str) = q.date {
        let clean_date = date_str.trim();
        if !clean_date.is_empty() {
            let prefix = format!("{}%", clean_date);
            sqlx::query(
                "SELECT id, bank_name, package_name, amount, direction, balance_after, content, raw_title, raw_text, \
                 matched_order_id, device_name, is_test, created_at \
                 FROM bank_notification_log WHERE created_at LIKE ? ORDER BY id DESC LIMIT ?",
            )
            .bind(prefix)
            .bind(limit)
            .fetch_all(&pool)
            .await?
        } else {
            sqlx::query(
                "SELECT id, bank_name, package_name, amount, direction, balance_after, content, raw_title, raw_text, \
                 matched_order_id, device_name, is_test, created_at \
                 FROM bank_notification_log ORDER BY id DESC LIMIT ?",
            )
            .bind(limit)
            .fetch_all(&pool)
            .await?
        }
    } else {
        sqlx::query(
            "SELECT id, bank_name, package_name, amount, direction, balance_after, content, raw_title, raw_text, \
             matched_order_id, device_name, is_test, created_at \
             FROM bank_notification_log ORDER BY id DESC LIMIT ?",
        )
        .bind(limit)
        .fetch_all(&pool)
        .await?
    };

    let items: Vec<BankNotifyLogItem> = rows
        .into_iter()
        .map(|r| {
            let raw_text: String = r.get("raw_text");
            let db_bal: Option<f64> = r.try_get("balance_after").ok().flatten();
            let balance_after = db_bal.or_else(|| parse_balance_after(&raw_text));
            BankNotifyLogItem {
                id: r.get("id"),
                bank_name: r.get("bank_name"),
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

/// Pure-Rust Vietnamese bank notification amount & direction parser (handles +2,750,000 VND, +500.000đ, Ghi co 1,200,000, etc.)
fn parse_amount_and_direction(text: &str) -> (f64, String) {
    let bytes = text.as_bytes();
    let len = bytes.len();

    // 1. Prefer explicit signed number: +1,500,000 or -500.000
    let mut i = 0;
    while i < len {
        if bytes[i] == b'+' || bytes[i] == b'-' {
            let sign = if bytes[i] == b'+' { "IN" } else { "OUT" };
            let mut j = i + 1;
            while j < len && bytes[j] == b' ' {
                j += 1;
            }
            let start = j;
            let mut digits = String::new();
            let mut sep_count = 0usize;
            while j < len {
                let c = bytes[j];
                if c.is_ascii_digit() {
                    digits.push(c as char);
                } else if c == b',' || c == b'.' {
                    sep_count += 1;
                } else {
                    break;
                }
                j += 1;
            }
            if j > start && digits.len() >= 4 {
                if let Ok(val) = digits.parse::<f64>() {
                    if val >= 1000.0 && (sep_count > 0 || val < 10_000_000_000.0) {
                        return (val, sign.to_string());
                    }
                }
            }
        }
        i += 1;
    }

    // 2. Fallback: look for number right before "VND", "VNĐ", "đ", "d"
    let lower = text.to_lowercase();
    let direction = if lower.contains("ghi no")
        || lower.contains("ghi nợ")
        || lower.contains("tru ")
        || lower.contains("trừ ")
        || lower.contains("rut ")
        || lower.contains("rút ")
        || lower.contains("thanh toan")
        || lower.contains("thanh toán")
    {
        "OUT".to_string()
    } else {
        "IN".to_string()
    };

    for marker in ["vnd", "vnđ", " đ", "đ"] {
        if let Some(pos) = lower.find(marker) {
            let prefix = &text[..pos].trim_end();
            let mut digits = String::new();
            for ch in prefix.chars().rev() {
                if ch.is_ascii_digit() {
                    digits.push(ch);
                } else if ch == ',' || ch == '.' {
                    continue;
                } else {
                    break;
                }
            }
            let fwd: String = digits.chars().rev().collect();
            if fwd.len() >= 4 {
                if let Ok(val) = fwd.parse::<f64>() {
                    if val >= 1000.0 {
                        return (val, direction);
                    }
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
        "số dư",
        "so du",
        "sd hien tai",
        "sd tk",
        "sd:",
        "sd ",
    ];

    for marker in markers {
        if let Some(pos) = lower.find(marker) {
            let after = &text[pos + marker.len()..];
            let mut started = false;
            let mut digits = String::new();
            for ch in after.chars() {
                if !started {
                    if ch.is_ascii_digit() {
                        started = true;
                        digits.push(ch);
                    } else if ch == ':' || ch == ' ' || ch == '=' || ch == '-' || ch == '+' {
                        continue;
                    } else if ch.is_alphabetic() {
                        // Allow short label words like "TK" or "VND" before the number
                        continue;
                    } else {
                        break;
                    }
                } else if ch.is_ascii_digit() {
                    digits.push(ch);
                } else if ch == ',' || ch == '.' {
                    continue;
                } else {
                    break;
                }
            }
            if !digits.is_empty() {
                if let Ok(val) = digits.parse::<f64>() {
                    return Some(val);
                }
            }
        }
    }
    None
}

/// Extract invoice ID if the transfer note contains "HD 123", "HD#123", "TT HD 123", etc.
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
                while j < len && (bytes[j].is_ascii_digit()) {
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

    let (parsed_amount, parsed_dir) = parse_amount_and_direction(&format!("{} {}", raw_title, raw_text));
    let amount = payload.amount.filter(|a| *a > 0.0).unwrap_or(parsed_amount);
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
    let balance_after = parse_balance_after(&format!("{} {}", raw_title, raw_text));
    let now_str = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();

    // Deduplicate identical bank notifications across the entire day (since real bank notifications
    // include exact timestamp & ending balance in raw_text, Android re-posting an un-dismissed
    // notification 10 minutes later will produce the exact same raw_text and be ignored cleanly).
    let day_bucket = Local::now().format("%Y-%m-%d").to_string();
    let dedup_hash = if is_test {
        format!("test-{}", chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0))
    } else {
        let mut h = Sha256::new();
        h.update(format!("{}|{}|{}|{}|{}", pkg, amount as i64, direction, raw_text, day_bucket));
        hex::encode(h.finalize())
    };

    let insert_res = sqlx::query(
        "INSERT OR IGNORE INTO bank_notification_log \
         (bank_name, package_name, amount, direction, balance_after, content, raw_title, raw_text, matched_order_id, device_name, is_test, dedup_hash, created_at) \
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&bank_name)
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

    // Read configured shop_bank for a realistic test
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

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use chrono::{Datelike, Local};
use serde_json::json;
use sqlx::{Row, SqlitePool};
use std::collections::HashMap;

use crate::error::AppError;
use crate::models::bank::{
    BankAccount, BankAccountResponse, BankTransaction, BankTransactionQueryDto,
    BankTransactionResponse, CreateBankAccountDto, CreateBankTransactionDto, UpdateBankAccountDto,
};
use crate::models::partner::Partner;
use crate::routes::partner::recalculate_partner_debt_internal;

pub async fn get_bank_accounts(State(pool): State<SqlitePool>) -> Result<impl IntoResponse, AppError> {
    // 1. Auto-discover bank accounts from Settings (VietQR) & real bank notifications
    let shop_settings = sqlx::query(
        "SELECT setting_key, setting_value FROM app_setting \
         WHERE setting_key IN ('shop_bank', 'shop_bank_account', 'shop_bank_user')"
    )
    .fetch_all(&pool)
    .await
    .unwrap_or_default();

    let mut s_bank = String::new();
    let mut s_acc = String::new();
    let mut s_user = String::new();
    for r in shop_settings {
        let k: String = r.try_get("setting_key").unwrap_or_default();
        let v: String = r
            .try_get::<Option<String>, _>("setting_value")
            .ok()
            .flatten()
            .unwrap_or_default()
            .trim()
            .trim_matches('"')
            .to_string();
        match k.as_str() {
            "shop_bank" => s_bank = v,
            "shop_bank_account" => s_acc = v,
            "shop_bank_user" => s_user = v,
            _ => {}
        }
    }
    if !s_acc.is_empty() && !s_bank.is_empty() {
        crate::routes::bank_notify::auto_register_bank_account(
            &pool,
            &s_bank,
            &s_acc,
            if s_user.is_empty() { None } else { Some(s_user.as_str()) },
            None,
        )
        .await;
    }

    // Pull recent real bank notification logs (also used to auto-register newly seen accounts)
    let today_prefix = format!("{}%", Local::now().format("%Y-%m-%d"));
    let notify_rows = sqlx::query(
        "SELECT bank_name, raw_text, amount, direction, balance_after, created_at \
         FROM bank_notification_log WHERE is_test = 0 ORDER BY id DESC LIMIT 300"
    )
    .fetch_all(&pool)
    .await
    .unwrap_or_default();

    // Auto-register any unmasked account number found in recent real notifications
    let mut seen_acc_register: HashMap<String, bool> = HashMap::new();
    for r in &notify_rows {
        let raw_text: String = r.try_get("raw_text").unwrap_or_default();
        if let Some(acc_no) = crate::routes::bank_notify::parse_account_number(&raw_text) {
            if !seen_acc_register.contains_key(&acc_no) {
                seen_acc_register.insert(acc_no.clone(), true);
                let b_name: String = r.try_get("bank_name").unwrap_or_default();
                let bal: Option<f64> = r.try_get("balance_after").ok().flatten();
                crate::routes::bank_notify::auto_register_bank_account(
                    &pool,
                    &b_name,
                    &acc_no,
                    None,
                    bal,
                )
                .await;
            }
        }
    }

    let accounts: Vec<BankAccount> = sqlx::query_as(
        "SELECT id, bank_name, account_number, account_holder, \
         CAST(balance AS REAL) as balance, created_at FROM bank_account ORDER BY id ASC"
    )
    .fetch_all(&pool)
    .await?;

    let norm_bank = |s: &str| -> String {
        s.to_lowercase()
            .chars()
            .filter(|c| c.is_alphanumeric())
            .collect()
    };
    let norm_acc = |s: &str| -> String {
        s.chars().filter(|c| c.is_ascii_alphanumeric()).collect()
    };

    let response: Vec<BankAccountResponse> = accounts
        .into_iter()
        .map(|a| {
            let acc_norm = norm_bank(&a.bank_name);
            let acc_num_norm = norm_acc(&a.account_number);
            let mut latest_notify_balance: Option<f64> = None;
            let mut latest_notify_at: Option<String> = None;
            let mut today_notify_in = 0.0;
            let mut today_notify_out = 0.0;

            let today_date = &today_prefix[..today_prefix.len() - 1];
            for r in &notify_rows {
                let raw_text: String = r.try_get("raw_text").unwrap_or_default();
                let log_acc_opt = crate::routes::bank_notify::parse_account_number(&raw_text);
                let log_bank: String = r.try_get("bank_name").unwrap_or_default();
                let log_bank_norm = norm_bank(&log_bank);

                let matched = if let Some(ref log_acc) = log_acc_opt {
                    let log_acc_digits: String = log_acc.chars().filter(|c| c.is_ascii_digit()).collect();
                    if !acc_num_norm.is_empty() && !log_acc_digits.is_empty() {
                        acc_num_norm == log_acc_digits
                            || (log_acc_digits.len() >= 4 && acc_num_norm.ends_with(&log_acc_digits))
                    } else {
                        false
                    }
                } else {
                    !acc_norm.is_empty()
                        && !log_bank_norm.is_empty()
                        && (log_bank_norm.contains(&acc_norm) || acc_norm.contains(&log_bank_norm))
                };

                if !matched {
                    continue;
                }
                let created_at: String = r.try_get("created_at").unwrap_or_default();
                let bal: Option<f64> = r.try_get("balance_after").ok().flatten();
                if latest_notify_balance.is_none() && bal.is_some() {
                    latest_notify_balance = bal;
                    latest_notify_at = Some(created_at.clone());
                }
                if created_at.starts_with(today_date) {
                    let amt: f64 = r.try_get("amount").unwrap_or(0.0);
                    let dir: String = r.try_get("direction").unwrap_or_else(|_| "IN".into());
                    if dir == "OUT" {
                        today_notify_out += amt;
                    } else {
                        today_notify_in += amt;
                    }
                }
            }

            BankAccountResponse {
                id: a.id,
                bank_name: a.bank_name,
                account_number: a.account_number,
                account_holder: a.account_holder,
                balance: a.balance.unwrap_or(0.0),
                created_at: a.created_at.map(|dt| dt.format("%Y-%m-%dT%H:%M:%S").to_string()),
                latest_notify_balance,
                latest_notify_at,
                today_notify_in,
                today_notify_out,
            }
        })
        .collect();

    Ok(Json(response))
}

pub async fn create_bank_account(
    State(pool): State<SqlitePool>,
    Json(payload): Json<CreateBankAccountDto>,
) -> Result<impl IntoResponse, AppError> {
    if payload.bank_name.trim().is_empty() || payload.account_number.trim().is_empty() {
        return Err(AppError::BadRequest("Tên ngân hàng và số tài khoản là bắt buộc".into()));
    }

    let balance = payload.balance.unwrap_or(0.0);

    let res = sqlx::query(
        "INSERT INTO bank_account (bank_name, account_number, account_holder, balance, created_at) \
         VALUES (?, ?, ?, ?, datetime('now', '+7 hours'))"
    )
    .bind(payload.bank_name.trim())
    .bind(payload.account_number.trim())
    .bind(payload.account_holder.as_deref())
    .bind(balance)
    .execute(&pool)
    .await?;

    let new_id = res.last_insert_rowid();

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "id": new_id,
            "bank_name": payload.bank_name,
            "account_number": payload.account_number,
            "account_holder": payload.account_holder,
            "balance": balance
        })),
    ))
}

pub async fn update_bank_account(
    State(pool): State<SqlitePool>,
    Path(id): Path<i64>,
    Json(payload): Json<UpdateBankAccountDto>,
) -> Result<impl IntoResponse, AppError> {
    let existing = sqlx::query_as::<_, BankAccount>(
        "SELECT id, bank_name, account_number, account_holder, CAST(balance AS REAL) as balance, created_at \
         FROM bank_account WHERE id = ?"
    )
    .bind(id)
    .fetch_optional(&pool)
    .await?;

    let existing = existing.ok_or_else(|| AppError::NotFound("Tài khoản ngân hàng không tồn tại".into()))?;

    let bank_name = payload.bank_name.unwrap_or(existing.bank_name);
    let account_number = payload.account_number.unwrap_or(existing.account_number);
    let account_holder = payload.account_holder.or(existing.account_holder);
    let balance = payload.balance.or(existing.balance).unwrap_or(0.0);

    sqlx::query(
        "UPDATE bank_account SET bank_name = ?, account_number = ?, account_holder = ?, balance = ? WHERE id = ?"
    )
    .bind(bank_name.trim())
    .bind(account_number.trim())
    .bind(account_holder.as_deref())
    .bind(balance)
    .bind(id)
    .execute(&pool)
    .await?;

    Ok(Json(json!({
        "status": "success",
        "message": "Cập nhật tài khoản ngân hàng thành công"
    })))
}

pub async fn delete_bank_account(
    State(pool): State<SqlitePool>,
    Path(id): Path<i64>,
) -> Result<impl IntoResponse, AppError> {
    let mut tx = pool.begin().await?;

    let affected_partners: Vec<i64> = sqlx::query_scalar(
        "SELECT DISTINCT partner_id FROM bank_transaction WHERE account_id = ? AND partner_id IS NOT NULL"
    )
    .bind(id)
    .fetch_all(&mut *tx)
    .await?;

    let affected_orders: Vec<i64> = sqlx::query_scalar(
        "SELECT DISTINCT order_id FROM bank_transaction WHERE account_id = ? AND order_id IS NOT NULL"
    )
    .bind(id)
    .fetch_all(&mut *tx)
    .await?;

    sqlx::query("DELETE FROM bank_transaction WHERE account_id = ?")
        .bind(id)
        .execute(&mut *tx)
        .await?;

    let res = sqlx::query("DELETE FROM bank_account WHERE id = ?")
        .bind(id)
        .execute(&mut *tx)
        .await?;

    if res.rows_affected() == 0 {
        return Err(AppError::NotFound("Tài khoản ngân hàng không tồn tại".into()));
    }

    tx.commit().await?;

    for oid in affected_orders {
        let _ = crate::routes::order::sync_order_amount_paid(&pool, oid).await;
    }
    for pid in affected_partners {
        let _ = recalculate_partner_debt_internal(&pool, pid).await;
    }

    Ok(Json(json!({
        "message": "Deleted successfully"
    })))
}

pub async fn get_bank_transactions(
    State(pool): State<SqlitePool>,
    Query(params): Query<BankTransactionQueryDto>,
) -> Result<impl IntoResponse, AppError> {
    let accounts: Vec<BankAccount> = sqlx::query_as(
        "SELECT id, bank_name, account_number, account_holder, CAST(balance AS REAL) as balance, created_at \
         FROM bank_account"
    )
    .fetch_all(&pool)
    .await?;
    let account_map: HashMap<i64, String> = accounts.into_iter().map(|a| (a.id, a.bank_name)).collect();

    let partners: Vec<Partner> = sqlx::query_as(
        "SELECT id, name, type, CAST(is_customer AS BOOLEAN) as is_customer, \
         CAST(is_supplier AS BOOLEAN) as is_supplier, cccd, phone, address, \
         CAST(debt_balance AS REAL) as debt_balance FROM partner"
    )
    .fetch_all(&pool)
    .await?;
    let partner_map: HashMap<i64, String> = partners.into_iter().map(|p| (p.id, p.name)).collect();

    let txs: Vec<BankTransaction> = sqlx::query_as(
        "SELECT id, account_id, CAST(amount AS REAL) as amount, date, type, note, partner_id, order_id \
         FROM bank_transaction ORDER BY date DESC"
    )
    .fetch_all(&pool)
    .await?;

    // Map order_id -> display_id for linked orders
    let order_ids: Vec<i64> = txs.iter().filter_map(|t| t.order_id).collect();
    let mut order_display_map: HashMap<i64, String> = HashMap::new();
    if !order_ids.is_empty() {
        let rows = sqlx::query("SELECT id, display_id FROM \"order\" WHERE id IN (SELECT DISTINCT order_id FROM bank_transaction WHERE order_id IS NOT NULL)")
            .fetch_all(&pool)
            .await
            .unwrap_or_default();
        for r in rows {
            let oid: i64 = r.try_get("id").unwrap_or(0);
            let did: String = r.try_get::<Option<String>, _>("display_id").ok().flatten().unwrap_or_else(|| oid.to_string());
            if oid > 0 {
                order_display_map.insert(oid, did);
            }
        }
    }

    let mut response_list = Vec::new();
    for t in txs {
        if let Some(acc_id) = params.account_id {
            if t.account_id != acc_id {
                continue;
            }
        }
        if let Some(p_id) = params.partner_id {
            if t.partner_id != Some(p_id) {
                continue;
            }
        }

        // Filter date/time
        if let Some(ref dt) = t.date {
            let t_year = dt.date().year();
            let t_month = dt.date().month();
            let t_day = dt.date().day();

            if let Some(y) = params.year {
                if t_year != y {
                    continue;
                }
            }
            if let Some(m) = params.month {
                if t_month != m {
                    continue;
                }
            }
            if let Some(d) = params.day {
                if t_day != d {
                    continue;
                }
            }
            if let Some(q) = params.quarter {
                let in_q = match q {
                    1 => (1..=3).contains(&t_month),
                    2 => (4..=6).contains(&t_month),
                    3 => (7..=9).contains(&t_month),
                    4 => (10..=12).contains(&t_month),
                    _ => true,
                };
                if !in_q {
                    continue;
                }
            }

            if let Some(ref sd) = params.start_date {
                let sd_parsed = if sd.len() <= 10 {
                    chrono::NaiveDate::parse_from_str(sd, "%Y-%m-%d")
                        .ok()
                        .and_then(|d| d.and_hms_opt(0, 0, 0))
                } else {
                    chrono::NaiveDateTime::parse_from_str(sd, "%Y-%m-%dT%H:%M:%S").ok()
                };
                if let Some(sd_dt) = sd_parsed {
                    if *dt < sd_dt {
                        continue;
                    }
                }
            }

            if let Some(ref ed) = params.end_date {
                let ed_parsed = if ed.len() <= 10 {
                    chrono::NaiveDate::parse_from_str(ed, "%Y-%m-%d")
                        .ok()
                        .and_then(|d| d.and_hms_opt(23, 59, 59))
                } else {
                    chrono::NaiveDateTime::parse_from_str(ed, "%Y-%m-%dT%H:%M:%S").ok()
                };
                if let Some(ed_dt) = ed_parsed {
                    if *dt > ed_dt {
                        continue;
                    }
                }
            }
        } else if params.year.is_some() || params.month.is_some() || params.day.is_some() || params.quarter.is_some() || params.start_date.is_some() || params.end_date.is_some() {
            continue;
        }

        let b_name = account_map.get(&t.account_id).cloned().unwrap_or_else(|| "N/A".into());
        let p_name = t.partner_id.and_then(|pid| partner_map.get(&pid).cloned());
        let date_str = t.date
            .map(|dt| dt.format("%Y-%m-%dT%H:%M:%S").to_string())
            .unwrap_or_default();

        let order_display_id = t.order_id.map(|oid| {
            order_display_map
                .get(&oid)
                .cloned()
                .unwrap_or_else(|| oid.to_string())
        });

        response_list.push(BankTransactionResponse {
            id: t.id,
            account_id: t.account_id,
            bank_name: b_name,
            amount: t.amount,
            date: date_str,
            r#type: t.r#type.unwrap_or_else(|| "Deposit".into()),
            note: t.note,
            partner_id: t.partner_id,
            partner_name: p_name,
            order_id: t.order_id,
            order_display_id,
        });
    }

    Ok(Json(response_list))
}

pub async fn create_bank_transaction(
    State(pool): State<SqlitePool>,
    Json(payload): Json<CreateBankTransactionDto>,
) -> Result<impl IntoResponse, AppError> {
    if payload.amount <= 0.0 {
        return Err(AppError::BadRequest("Số tiền giao dịch phải lớn hơn 0".into()));
    }
    if payload.r#type != "Deposit" && payload.r#type != "Withdrawal" {
        return Err(AppError::BadRequest("Loại giao dịch ngân hàng không hợp lệ (chỉ chấp nhận Deposit hoặc Withdrawal)".into()));
    }

    let date_str = payload.date.as_deref().unwrap_or("");
    let formatted_date = if !date_str.is_empty() {
        if date_str.len() <= 10 {
            let now_time = crate::utils::vn_now().format("%H:%M:%S").to_string();
            format!("{} {}", date_str, now_time)
        } else {
            date_str.replace('T', " ")
        }
    } else {
        crate::utils::vn_now().format("%Y-%m-%d %H:%M:%S").to_string()
    };

    let mut tx = pool.begin().await?;

    let res = sqlx::query(
        "INSERT INTO bank_transaction (account_id, amount, type, note, partner_id, order_id, date) \
         VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(payload.account_id)
    .bind(payload.amount)
    .bind(&payload.r#type)
    .bind(payload.note.as_deref())
    .bind(payload.partner_id)
    .bind(payload.order_id)
    .bind(&formatted_date)
    .execute(&mut *tx)
    .await?;

    let new_id = res.last_insert_rowid();

    // Update bank balance
    if payload.r#type == "Deposit" {
        sqlx::query("UPDATE bank_account SET balance = balance + ? WHERE id = ?")
            .bind(payload.amount)
            .bind(payload.account_id)
            .execute(&mut *tx)
            .await?;
    } else {
        sqlx::query("UPDATE bank_account SET balance = balance - ? WHERE id = ?")
            .bind(payload.amount)
            .bind(payload.account_id)
            .execute(&mut *tx)
            .await?;
    }

    tx.commit().await?;

    if let Some(oid) = payload.order_id {
        crate::routes::order::sync_order_amount_paid(&pool, oid).await?;
    }

    if let Some(pid) = payload.partner_id {
        recalculate_partner_debt_internal(&pool, pid).await?;
    }

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "id": new_id,
            "status": "success",
            "message": "Tạo giao dịch ngân hàng thành công"
        })),
    ))
}

pub async fn delete_bank_transaction(
    State(pool): State<SqlitePool>,
    Path(id): Path<i64>,
) -> Result<impl IntoResponse, AppError> {
    let mut tx = pool.begin().await?;

    let existing = sqlx::query_as::<_, BankTransaction>(
        "SELECT id, account_id, CAST(amount AS REAL) as amount, date, type, note, partner_id, order_id \
         FROM bank_transaction WHERE id = ?"
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?;

    let existing = existing.ok_or_else(|| AppError::NotFound("Giao dịch không tồn tại".into()))?;

    // Revert bank account balance
    let t_type = existing.r#type.as_deref().unwrap_or("Deposit");
    if t_type == "Deposit" {
        sqlx::query("UPDATE bank_account SET balance = balance - ? WHERE id = ?")
            .bind(existing.amount)
            .bind(existing.account_id)
            .execute(&mut *tx)
            .await?;
    } else {
        sqlx::query("UPDATE bank_account SET balance = balance + ? WHERE id = ?")
            .bind(existing.amount)
            .bind(existing.account_id)
            .execute(&mut *tx)
            .await?;
    }

    sqlx::query("DELETE FROM bank_transaction WHERE id = ?")
        .bind(id)
        .execute(&mut *tx)
        .await?;

    tx.commit().await?;

    if let Some(oid) = existing.order_id {
        crate::routes::order::sync_order_amount_paid(&pool, oid).await?;
    }

    if let Some(pid) = existing.partner_id {
        recalculate_partner_debt_internal(&pool, pid).await?;
    }

    Ok(Json(json!({
        "message": "Deleted successfully"
    })))
}

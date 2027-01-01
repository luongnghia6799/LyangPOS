use axum::{
    body::Body,
    extract::{Multipart, State},
    http::{header, Response, StatusCode},
    response::IntoResponse,
    Json,
};
use chrono::Local;
use serde_json::json;
use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions};
use sqlx::{Row, SqlitePool};
use std::path::PathBuf;
use tokio::fs;

use crate::db::AppDb;
use crate::error::AppError;

fn get_base_dir() -> PathBuf {
    crate::utils::get_app_base_dir()
}

fn resolve_db_path() -> PathBuf {
    get_base_dir().join("easypos.db")
}

fn resolve_db_path_from_url(database_url: &str) -> PathBuf {
    let stripped = database_url
        .strip_prefix("sqlite://")
        .or_else(|| database_url.strip_prefix("sqlite:"))
        .unwrap_or(database_url);
    let clean = stripped.split('?').next().unwrap_or(stripped).trim();
    if clean.is_empty() || clean == ":memory:" {
        resolve_db_path()
    } else {
        PathBuf::from(clean)
    }
}

fn sidecar_paths(db_path: &std::path::Path) -> (PathBuf, PathBuf, PathBuf) {
    let base = db_path.to_string_lossy();
    (
        PathBuf::from(format!("{}-wal", base)),
        PathBuf::from(format!("{}-shm", base)),
        PathBuf::from(format!("{}-journal", base)),
    )
}

pub fn resolve_backup_dir() -> PathBuf {
    let dir = get_base_dir().join("backups");
    let _ = std::fs::create_dir_all(&dir);
    dir
}

pub fn start_auto_backup_task(db: AppDb) {
    // 1. Tự động checkpoint dồn và gộp sạch WAL vào file .db chính mỗi 30 giây
    let checkpoint_db = db.clone();
    tokio::spawn(async move {
        loop {
            tokio::time::sleep(tokio::time::Duration::from_secs(30)).await;
            if let Ok(_guard) = checkpoint_db.restore_lock.try_lock() {
                let pool = checkpoint_db.pool();
                let _ = sqlx::query("PRAGMA wal_checkpoint(TRUNCATE);")
                    .execute(&pool)
                    .await;
            }
        }
    });

    // 2. Tiến trình tự động sao lưu định kỳ mỗi 5 phút (chỉ giữ đúng 1 bản mới nhất)
    tokio::spawn(async move {
        let backup_dir = resolve_backup_dir();
        let db_path = resolve_db_path_from_url(&db.database_url);
        let mut last_mtime: Option<std::time::SystemTime> = None;

        if let Ok(meta) = std::fs::metadata(&db_path) {
            last_mtime = meta.modified().ok();
        }

        tracing::info!("Auto-backup background service started (5min interval, keep 1 latest). Backup dir: {:?}", backup_dir);

        loop {
            tokio::time::sleep(tokio::time::Duration::from_secs(300)).await; // Mỗi 5 phút

            if db_path.exists() {
                let current_mtime = std::fs::metadata(&db_path)
                    .ok()
                    .and_then(|m| m.modified().ok());

                if let Some(curr) = current_mtime {
                    let should_backup = match last_mtime {
                        Some(prev) => curr > prev,
                        None => true,
                    };

                    if should_backup {
                        let Ok(_guard) = db.restore_lock.try_lock() else {
                            continue;
                        };
                        let pool = db.pool();
                        let timestamp = crate::utils::vn_now().format("%Y%m%d_%H%M%S").to_string();
                        let backup_file = backup_dir.join(format!("lyangpos_backup_{}.db", timestamp));

                        // Use SQLite online VACUUM INTO for a 100% consistent standalone backup
                        let vacuum_ok = sqlx::query("VACUUM INTO ?")
                            .bind(backup_file.to_string_lossy().as_ref())
                            .execute(&pool)
                            .await
                            .is_ok();

                        let copied_ok = if vacuum_ok {
                            true
                        } else {
                            let _ = sqlx::query("PRAGMA wal_checkpoint(TRUNCATE);")
                                .execute(&pool)
                                .await;
                            tokio::fs::copy(&db_path, &backup_file).await.is_ok()
                        };

                        if copied_ok {
                            tracing::info!("Auto-backup created: {:?}", backup_file.file_name());
                            last_mtime = Some(curr);

                            // 3. Chỉ giữ lại đúng 1 bản sao lưu mới nhất, xóa các bản cũ hơn
                            if let Ok(mut entries) = tokio::fs::read_dir(&backup_dir).await {
                                let mut files = Vec::new();
                                while let Ok(Some(entry)) = entries.next_entry().await {
                                    let path = entry.path();
                                    if path.is_file() {
                                        if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                                            if name.starts_with("lyangpos_backup_") {
                                                if let Ok(meta) = entry.metadata().await {
                                                    if let Ok(mod_time) = meta.modified() {
                                                        files.push((path, mod_time));
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }

                                files.sort_by_key(|k| k.1);
                                if files.len() > 1 {
                                    let count_to_delete = files.len() - 1;
                                    for (old_file, _) in files.into_iter().take(count_to_delete) {
                                        let _ = tokio::fs::remove_file(&old_file).await;
                                        tracing::info!("Removed old auto-backup: {:?}", old_file.file_name());
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    });
}


pub async fn download_backup(State(db): State<AppDb>) -> Result<Response<Body>, AppError> {
    let pool = db.pool();
    let db_path = resolve_db_path_from_url(&db.database_url);
    if !db_path.exists() {
        return Err(AppError::NotFound("Không tìm thấy file database easypos.db".into()));
    }

    // Use atomic VACUUM INTO so the downloaded .db is always self-contained, WAL-free, and valid
    let temp_export_path = resolve_backup_dir().join(format!(
        "_export_snapshot_{}.db",
        chrono::Utc::now().timestamp_millis()
    ));
    let _ = fs::remove_file(&temp_export_path).await;

    let file_bytes = match sqlx::query("VACUUM INTO ?")
        .bind(temp_export_path.to_string_lossy().as_ref())
        .execute(&pool)
        .await
    {
        Ok(_) => {
            let bytes = fs::read(&temp_export_path)
                .await
                .map_err(|e| AppError::Internal(anyhow::anyhow!("Không thể đọc file snapshot: {}", e)))?;
            let _ = fs::remove_file(&temp_export_path).await;
            bytes
        }
        Err(e) => {
            tracing::warn!("VACUUM INTO fallback to checkpoint + copy: {:?}", e);
            let _ = fs::remove_file(&temp_export_path).await;
            let _ = sqlx::query("PRAGMA wal_checkpoint(TRUNCATE);")
                .execute(&pool)
                .await;
            fs::read(&db_path)
                .await
                .map_err(|e| AppError::Internal(anyhow::anyhow!("Không thể đọc file db: {}", e)))?
        }
    };

    let timestamp = crate::utils::vn_now().format("%Y%m%d_%H%M%S").to_string();
    let filename = format!("easypos_local_backup_{}.db", timestamp);

    let response = Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, "application/x-sqlite3")
        .header(
            header::CONTENT_DISPOSITION,
            format!("attachment; filename=\"{}\"", filename),
        )
        .body(Body::from(file_bytes))
        .map_err(|e| AppError::Internal(anyhow::anyhow!(e)))?;

    Ok(response)
}

pub async fn restore_backup(
    State(db): State<AppDb>,
    mut multipart: Multipart,
) -> Result<impl IntoResponse, AppError> {
    let mut file_data: Option<Vec<u8>> = None;

    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| AppError::BadRequest(format!("Lỗi multipart field: {}", e)))?
    {
        let name = field.name().unwrap_or("").to_string();
        if name == "file" {
            let data = field
                .bytes()
                .await
                .map_err(|e| AppError::BadRequest(format!("Lỗi đọc file bytes: {}", e)))?;
            file_data = Some(data.to_vec());
            break;
        }
    }

    let data = file_data.ok_or_else(|| AppError::BadRequest("Vui lòng chọn file .db để khôi phục".into()))?;
    if data.is_empty() {
        return Err(AppError::BadRequest("File khôi phục rỗng".into()));
    }
    if data.len() < 16 || &data[..16] != b"SQLite format 3\0" {
        return Err(AppError::BadRequest("File không đúng định dạng database SQLite (.db)!".into()));
    }

    let _restore_guard = db.restore_lock.lock().await;

    // 1. Lưu & kiểm tra toàn vẹn trên file tạm trước khi đụng vào database đang chạy
    let backup_dir = resolve_backup_dir();
    let temp_restore_path = backup_dir.join(format!(
        "_restore_temp_{}.db",
        chrono::Utc::now().timestamp_millis()
    ));
    fs::write(&temp_restore_path, &data)
        .await
        .map_err(|e| AppError::Internal(anyhow::anyhow!("Lỗi lưu file tạm: {}", e)))?;

    let cleanup_temp = |p: PathBuf| async move {
        let (w, s, j) = sidecar_paths(&p);
        let _ = fs::remove_file(&p).await;
        let _ = fs::remove_file(w).await;
        let _ = fs::remove_file(s).await;
        let _ = fs::remove_file(j).await;
    };

    // Validate uploaded DB using an isolated single-connection DELETE-mode pool
    let temp_opts = SqliteConnectOptions::new()
        .filename(&temp_restore_path)
        .journal_mode(SqliteJournalMode::Delete);

    let temp_pool = match SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(temp_opts)
        .await
    {
        Ok(p) => p,
        Err(e) => {
            cleanup_temp(temp_restore_path).await;
            return Err(AppError::BadRequest(format!("Không thể mở file SQLite đã tải lên: {}", e)));
        }
    };

    let integrity: String = match sqlx::query_scalar("PRAGMA integrity_check;")
        .fetch_one(&temp_pool)
        .await
    {
        Ok(res) => res,
        Err(e) => {
            temp_pool.close().await;
            cleanup_temp(temp_restore_path).await;
            return Err(AppError::BadRequest(format!(
                "File sao lưu bị hỏng hoặc không phải database hợp lệ: {}",
                e
            )));
        }
    };

    if integrity.trim().to_lowercase() != "ok" {
        temp_pool.close().await;
        cleanup_temp(temp_restore_path).await;
        return Err(AppError::BadRequest(format!(
            "File sao lưu bị lỗi cấu trúc SQLite (integrity_check: {}). Hãy xuất lại bản backup mới từ máy chính!",
            integrity
        )));
    }

    let has_user_table: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='user'",
    )
    .fetch_one(&temp_pool)
    .await
    .unwrap_or(0);

    if has_user_table == 0 {
        temp_pool.close().await;
        cleanup_temp(temp_restore_path).await;
        return Err(AppError::BadRequest(
            "File .db này thiếu bảng hệ thống (user) của LyangPOS!".into(),
        ));
    }

    // Migrate old backup schemas cleanly inside the temp DB while it's in DELETE mode
    if let Err(e) = crate::db::ensure_schema(&temp_pool).await {
        tracing::warn!("ensure_schema on restored temp db warning: {:?}", e);
    }
    let _ = sqlx::query("PRAGMA journal_mode = DELETE;").execute(&temp_pool).await;
    temp_pool.close().await;

    // 2. Chuẩn bị file staging cạnh easypos.db để rename nguyên tử (atomic)
    let db_path = resolve_db_path_from_url(&db.database_url);
    if let Some(parent) = db_path.parent() {
        let _ = fs::create_dir_all(parent).await;
    }
    let staging_path = db_path.with_extension("db.restoring");
    fs::copy(&temp_restore_path, &staging_path)
        .await
        .map_err(|e| {
            AppError::Internal(anyhow::anyhow!("Lỗi sao chép file staging: {}", e))
        })?;
    cleanup_temp(temp_restore_path).await;

    // 3. Đóng toàn bộ connection pool cũ trước khi đụng vào file trên đĩa (tránh lệch WAL/SHM fd -> code: 11 malformed!)
    let old_pool = db.pool();
    let _ = sqlx::query("PRAGMA wal_checkpoint(TRUNCATE);").execute(&old_pool).await;
    old_pool.close().await;

    // 4. Lưu bản dự phòng rollback trước khi thay thế file DB chính
    let (wal_path, shm_path, journal_path) = sidecar_paths(&db_path);
    let _ = fs::remove_file(&wal_path).await;
    let _ = fs::remove_file(&shm_path).await;
    let _ = fs::remove_file(&journal_path).await;

    let rollback_path = db_path.with_extension("db.pre_restore");
    let _ = fs::remove_file(&rollback_path).await;
    let has_rollback = if db_path.exists() {
        fs::rename(&db_path, &rollback_path).await.is_ok()
    } else {
        false
    };

    if let Err(rename_err) = fs::rename(&staging_path, &db_path).await {
        tracing::warn!("Atomic rename failed ({:?}), falling back to fs::copy", rename_err);
        if let Err(copy_err) = fs::copy(&staging_path, &db_path).await {
            let _ = fs::remove_file(&staging_path).await;
            if has_rollback {
                let _ = fs::rename(&rollback_path, &db_path).await;
                if let Ok(restored_old) = crate::db::create_pool(&db.database_url).await {
                    db.swap_pool(restored_old);
                }
            }
            return Err(AppError::Internal(anyhow::anyhow!(
                "Lỗi thay thế file database: {}",
                copy_err
            )));
        }
        let _ = fs::remove_file(&staging_path).await;
    }

    // 5. Mở lại SqlitePool hoàn toàn mới trên easypos.db vừa khôi phục và swap vào AppDb
    let new_pool = match crate::db::create_pool(&db.database_url).await {
        Ok(p) => p,
        Err(e) => {
            if has_rollback {
                let _ = fs::remove_file(&db_path).await;
                let _ = fs::rename(&rollback_path, &db_path).await;
                if let Ok(restored_old) = crate::db::create_pool(&db.database_url).await {
                    db.swap_pool(restored_old);
                }
            }
            return Err(AppError::Internal(anyhow::anyhow!(
                "Lỗi khởi tạo lại pool sau khi khôi phục: {}",
                e
            )));
        }
    };
    let _ = fs::remove_file(&rollback_path).await;
    let _ = sqlx::query("PRAGMA optimize;").execute(&new_pool).await;
    db.swap_pool(new_pool);

    tracing::info!("✅ Database restored safely without WAL/fd corruption at {:?}", db_path);

    Ok(Json(json!({
        "message": "Dữ liệu đã được khôi phục an toàn và đồng bộ lại kết nối thành công!"
    })))
}


#[derive(serde::Deserialize)]
pub struct ResetDatabaseDto {
    pub password: Option<String>,
}

pub async fn reset_database(
    State(db): State<AppDb>,
    Json(payload): Json<ResetDatabaseDto>,
) -> Result<impl IntoResponse, AppError> {
    if payload.password.as_deref() != Some("admin.reset") {
        return Err(AppError::Unauthorized("Sai mật khẩu xác nhận xóa!".into()));
    }

    let _guard = db.restore_lock.lock().await;
    let pool = db.pool();
    let mut tx = pool.begin().await?;

    // 1. Transactions, vouchers, bank logs & audits
    sqlx::query("DELETE FROM bank_transaction").execute(&mut *tx).await?;
    let _ = sqlx::query("DELETE FROM bank_notification_log").execute(&mut *tx).await;
    sqlx::query("DELETE FROM cash_voucher").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM event_log").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM inventory_audit_detail").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM inventory_audit").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM inventory_conversion").execute(&mut *tx).await?;

    // 2. Order details & Stock batches
    sqlx::query("DELETE FROM stock_batch").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM order_detail").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM \"order\"").execute(&mut *tx).await?;

    // 3. Product & accounting dependencies
    sqlx::query("DELETE FROM combo_item").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM customer_price").execute(&mut *tx).await?;
    let _ = sqlx::query("DELETE FROM accounting_mapping").execute(&mut *tx).await;
    let _ = sqlx::query("DELETE FROM accounting_template").execute(&mut *tx).await;

    // 4. Core Entities (keep print_template so custom invoice designs are preserved)
    sqlx::query("DELETE FROM product").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM category").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM partner").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM bank_account").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM event").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM reminder").execute(&mut *tx).await?;

    tx.commit().await?;

    let _ = sqlx::query("VACUUM;").execute(&pool).await;
    let _ = sqlx::query("PRAGMA wal_checkpoint(TRUNCATE);").execute(&pool).await;

    Ok(Json(json!({
        "message": "Đã xóa toàn bộ dữ liệu thành công!"
    })))
}

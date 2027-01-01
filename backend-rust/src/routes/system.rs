use axum::{
    extract::{Query, State},
    response::IntoResponse,
    Json,
};
use serde_json::json;
use sqlx::{Row, SqlitePool};

use crate::error::AppError;


pub async fn ping() -> impl IntoResponse {
    Json(json!({
        "status": "ok",
        "message": "pong",
        "engine": "rust-axum",
        "version": "0.1.0"
    }))
}

pub async fn heartbeat() -> impl IntoResponse {
    Json(json!({
        "status": "ok"
    }))
}

pub async fn db_stats(State(pool): State<SqlitePool>) -> Result<impl IntoResponse, AppError> {
    let orders_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM \"order\"")
        .fetch_one(&pool)
        .await
        .unwrap_or(0);

    let details_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM order_detail")
        .fetch_one(&pool)
        .await
        .unwrap_or(0);

    let products_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM product")
        .fetch_one(&pool)
        .await
        .unwrap_or(0);

    let vouchers_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM cash_voucher")
        .fetch_one(&pool)
        .await
        .unwrap_or(0);

    let partners_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM partner")
        .fetch_one(&pool)
        .await
        .unwrap_or(0);

    let db_path = super::backup::resolve_backup_dir().parent().unwrap_or(std::path::Path::new(".")).join("easypos.db");
    let db_size_mb = if db_path.exists() {
        let meta = std::fs::metadata(&db_path);
        match meta {
            Ok(m) => ((m.len() as f64) / (1024.0 * 1024.0) * 100.0).round() / 100.0,
            Err(_) => 0.0,
        }
    } else {
        0.0
    };

    Ok(Json(json!({
        "orders": orders_count,
        "order_details": details_count,
        "products": products_count,
        "vouchers": vouchers_count,
        "partners": partners_count,
        "db_size_mb": db_size_mb
    })))
}

pub async fn optimize_db(State(pool): State<SqlitePool>) -> Result<impl IntoResponse, AppError> {
    sqlx::query("PRAGMA wal_checkpoint(TRUNCATE);").execute(&pool).await?;
    sqlx::query("PRAGMA incremental_vacuum;").execute(&pool).await?;
    sqlx::query("VACUUM;").execute(&pool).await?;
    sqlx::query("PRAGMA optimize;").execute(&pool).await?;

    Ok(Json(json!({
        "message": "Tối ưu hóa dữ liệu thành công!"
    })))
}

pub async fn clean_ram(State(pool): State<SqlitePool>) -> Result<impl IntoResponse, AppError> {
    sqlx::query("PRAGMA shrink_memory;").execute(&pool).await?;

    #[cfg(target_os = "windows")]
    unsafe {
        use std::ffi::c_void;
        #[link(name = "kernel32")]
        extern "system" {
            fn GetCurrentProcess() -> *mut c_void;
            fn SetProcessWorkingSetSize(hProcess: *mut c_void, dwMinimumWorkingSetSize: usize, dwMaximumWorkingSetSize: usize) -> i32;
        }
        #[link(name = "psapi")]
        extern "system" {
            fn EmptyWorkingSet(hProcess: *mut c_void) -> i32;
        }
        let handle = GetCurrentProcess();
        EmptyWorkingSet(handle);
        SetProcessWorkingSetSize(handle, usize::MAX, usize::MAX);
    }

    Ok(Json(json!({
        "message": "Dọn dẹp RAM backend thành công!"
    })))
}

pub async fn open_zalo() -> Result<impl IntoResponse, AppError> {
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;

        let local_app_data = std::env::var("LOCALAPPDATA").unwrap_or_default();
        let user_profile = std::env::var("USERPROFILE").unwrap_or_default();
        let program_files = std::env::var("ProgramFiles").unwrap_or_default();

        let possible_paths = [
            std::path::PathBuf::from(&local_app_data).join("Programs").join("Zalo").join("Zalo.exe"),
            std::path::PathBuf::from(&user_profile).join("AppData").join("Local").join("Programs").join("Zalo").join("Zalo.exe"),
            std::path::PathBuf::from(&program_files).join("Zalo").join("Zalo.exe"),
        ];

        let mut launched = false;
        for path in possible_paths {
            if path.exists() {
                let _ = Command::new(&path)
                    .creation_flags(CREATE_NO_WINDOW)
                    .spawn();
                launched = true;
                break;
            }
        }

        if !launched {
            let _ = Command::new("cmd")
                .args(["/c", "start", "", "zalo:"])
                .creation_flags(CREATE_NO_WINDOW)
                .spawn();
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        use std::process::Command;
        let _ = Command::new("open").arg("zalo://").spawn();
    }

    Ok(Json(json!({
        "status": "ok",
        "message": "Đã mở Zalo PC"
    })))
}

pub async fn repair_backend(State(pool): State<SqlitePool>) -> Result<impl IntoResponse, AppError> {
    // 1. Link orphaned batches if any
    let _ = sqlx::query(
        "UPDATE stock_batch SET product_id = (SELECT id FROM product WHERE product.name = stock_batch.batch_code) WHERE product_id IS NULL"
    ).execute(&pool).await;

    // 2. Recalculate weighted average & latest cost prices for all products using authoritative FIFO batches (current_quantity)
    let products = sqlx::query("SELECT id FROM product").fetch_all(&pool).await?;
    for row in products {
        let pid: i64 = row.get("id");
        let _ = crate::routes::product::recalculate_product_cost_price(&pool, pid).await;
    }

    Ok(Json(json!({
        "message": "Sửa lỗi và vá dữ liệu kho thành công!"
    })))
}

pub async fn shutdown(State(pool): State<SqlitePool>) -> impl IntoResponse {
    tokio::spawn(async move {
        let _ = sqlx::query("PRAGMA wal_checkpoint(TRUNCATE);").execute(&pool).await;
        let _ = sqlx::query("PRAGMA optimize;").execute(&pool).await;
        tokio::time::sleep(tokio::time::Duration::from_millis(300)).await;
        std::process::exit(0);
    });

    Json(json!({
        "message": "Server is shutting down..."
    }))
}

// --- Weather Endpoint (/api/weather) ---
#[derive(Debug, serde::Deserialize)]
pub struct WeatherQuery {
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
    pub city: Option<String>,
}

fn map_weather_code_to_desc(code: i64, is_day: i64) -> &'static str {
    match code {
        0 => if is_day == 1 { "Trời quang, nắng" } else { "Đêm quang đãng" },
        1 => "Ít mây, nắng dịu",
        2 => "Mây rải rác",
        3 => "Nhiều mây",
        45 | 48 => "Có sương mù",
        51 | 53 | 55 => "Mưa phùn nhẹ",
        56 | 57 => "Mưa phùn lạnh",
        61 => "Mưa nhỏ",
        63 => "Mưa vừa",
        65 => "Mưa to",
        66 | 67 => "Mưa rào lạnh",
        71 | 73 | 75 | 77 => "Mưa tuyết / lạnh",
        80 => "Mưa rào nhẹ",
        81 => "Mưa rào vừa",
        82 => "Mưa rào rất to",
        95 => "Có dông sét",
        96 | 99 => "Dông kèm mưa đá",
        _ => "Nắng nhẹ",
    }
}

pub async fn get_weather(Query(q): Query<WeatherQuery>) -> impl IntoResponse {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(4))
        .build()
        .unwrap_or_default();

    let mut lat = q.latitude;
    let mut lon = q.longitude;
    let mut resolved_city = q.city.clone();

    // 1. Nếu có city và chưa có tọa độ: geocode city từ Open-Meteo Geocoding
    if (lat.is_none() || lon.is_none()) && resolved_city.as_ref().map(|c| !c.trim().is_empty() && c != "Vị trí của tôi" && c != "Vụ mùa").unwrap_or(false) {
        if let Some(ref city_name) = resolved_city {
            let geocode_url = format!(
                "https://geocoding-api.open-meteo.com/v1/search?name={}&count=1&language=vi&format=json",
                city_name.trim().replace(' ', "+")
            );
            if let Ok(resp) = client.get(&geocode_url).send().await 
            {
                if let Ok(geo_json) = resp.json::<serde_json::Value>().await {
                    if let Some(first_res) = geo_json.get("results").and_then(|r| r.get(0)) {
                        lat = first_res.get("latitude").and_then(|v| v.as_f64());
                        lon = first_res.get("longitude").and_then(|v| v.as_f64());
                        if let Some(matched_name) = first_res.get("name").and_then(|v| v.as_str()) {
                            resolved_city = Some(matched_name.to_string());
                        }
                    }
                }
            }
        }
    }

    // 2. Nếu vẫn chưa có tọa độ: fallback sang định vị qua IP
    if lat.is_none() || lon.is_none() {
        let ip_url = "http://ip-api.com/json/?fields=lat,lon,city,regionName,status";
        if let Ok(resp) = client.get(ip_url).send().await {
            if let Ok(ip_json) = resp.json::<serde_json::Value>().await {
                if ip_json.get("status").and_then(|s| s.as_str()) == Some("success") {
                    lat = ip_json.get("lat").and_then(|v| v.as_f64());
                    lon = ip_json.get("lon").and_then(|v| v.as_f64());
                    if resolved_city.is_none() || resolved_city.as_deref() == Some("Vị trí của tôi") {
                        if let Some(r_name) = ip_json.get("regionName").and_then(|v| v.as_str()) {
                            resolved_city = Some(r_name.to_string());
                        } else if let Some(c_name) = ip_json.get("city").and_then(|v| v.as_str()) {
                            resolved_city = Some(c_name.to_string());
                        }
                    }
                }
            }
        }
    }

    // Tọa độ mặc định (Việt Nam) nếu hoàn toàn không có mạng
    let final_lat = lat.unwrap_or(10.3667); // Miền Tây / Tiền Giang
    let final_lon = lon.unwrap_or(106.3667);

    // 3. Nếu city vẫn chưa có hoặc là "Vị trí của tôi": Reverse geocode để lấy tên địa phương thật
    if resolved_city.is_none() || resolved_city.as_deref() == Some("Vị trí của tôi") || resolved_city.as_deref() == Some("Vụ mùa") {
        let rev_url = format!(
            "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude={}&longitude={}&localityLanguage=vi",
            final_lat, final_lon
        );
        if let Ok(resp) = client.get(&rev_url).send().await 
        {
            if let Ok(rev_json) = resp.json::<serde_json::Value>().await {
                let locality = rev_json.get("locality").and_then(|v| v.as_str()).filter(|s| !s.is_empty());
                let city_val = rev_json.get("city").and_then(|v| v.as_str()).filter(|s| !s.is_empty());
                let sub_div = rev_json.get("principalSubdivision").and_then(|v| v.as_str()).filter(|s| !s.is_empty());

                let best_name = locality.or(city_val).or(sub_div);
                if let Some(name) = best_name {
                    let clean_name = name
                        .replace("Tỉnh ", "")
                        .replace("Thành phố ", "")
                        .replace("TP. ", "")
                        .trim()
                        .to_string();
                    if !clean_name.is_empty() {
                        resolved_city = Some(clean_name);
                    }
                }
            }
        }
    }

    let display_city = resolved_city.unwrap_or_else(|| "Việt Nam".to_string());

    // 4. Lấy thời tiết thực tế từ Open-Meteo API
    let weather_url = format!(
        "https://api.open-meteo.com/v1/forecast?latitude={}&longitude={}&current_weather=true&timezone=auto",
        final_lat, final_lon
    );
    if let Ok(resp) = client.get(&weather_url).send().await 
    {
        if let Ok(w_json) = resp.json::<serde_json::Value>().await {
            if let Some(cw) = w_json.get("current_weather") {
                let temp = cw.get("temperature").and_then(|v| v.as_f64()).unwrap_or(28.0).round() as i64;
                let wcode = cw.get("weathercode").and_then(|v| v.as_i64()).unwrap_or(0);
                let is_day = cw.get("is_day").and_then(|v| v.as_i64()).unwrap_or(1);
                let desc = map_weather_code_to_desc(wcode, is_day);

                return Json(json!({
                    "status": "success",
                    "latitude": final_lat,
                    "longitude": final_lon,
                    "city": display_city,
                    "temp": temp,
                    "desc": desc,
                    "weathercode": wcode,
                    "is_day": is_day
                }));
            }
        }
    }

    // Fallback an toàn
    Json(json!({
        "status": "success",
        "latitude": final_lat,
        "longitude": final_lon,
        "city": display_city,
        "temp": 28,
        "desc": "Trời quang",
        "weathercode": 0,
        "is_day": 1
    }))
}

// --- Fonts & Logos ---
pub async fn list_fonts() -> impl IntoResponse {
    let fonts_dir = std::path::Path::new("uploads/fonts");
    let mut fonts = Vec::new();
    if let Ok(entries) = std::fs::read_dir(fonts_dir) {
        for entry in entries.flatten() {
            if let Some(name) = entry.file_name().to_str() {
                if name.ends_with(".ttf") || name.ends_with(".otf") || name.ends_with(".woff") || name.ends_with(".woff2") {
                    fonts.push(name.to_string());
                }
            }
        }
    }
    Json(fonts)
}

pub async fn upload_logo(
    mut multipart: axum::extract::Multipart,
) -> Result<impl IntoResponse, AppError> {
    let logos_dir = std::path::Path::new("uploads/logos");
    let _ = tokio::fs::create_dir_all(logos_dir).await;

    let mut saved_filename = String::new();
    while let Some(field) = multipart.next_field().await.map_err(|e| AppError::Internal(anyhow::anyhow!(e.to_string())))? {
        let file_name = field.file_name().unwrap_or("logo.png").to_string();
        let timestamp = chrono::Utc::now().timestamp();
        saved_filename = format!("{}_{}", timestamp, file_name);
        let path = logos_dir.join(&saved_filename);
        let data = field.bytes().await.map_err(|e| AppError::Internal(anyhow::anyhow!(e.to_string())))?;
        tokio::fs::write(path, data).await.map_err(|e| AppError::Internal(anyhow::anyhow!(e.to_string())))?;
        break;
    }

    Ok(Json(json!({
        "url": format!("/uploads/logos/{}", saved_filename)
    })))
}

fn to_title_case_uom(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let mut chars = trimmed.chars();
    match chars.next() {
        None => String::new(),
        Some(first) => {
            let mut out = String::new();
            for c in first.to_uppercase() {
                out.push(c);
            }
            out.push_str(&chars.as_str().to_lowercase());
            out
        }
    }
}

pub async fn normalize_uom_endpoint(State(pool): State<SqlitePool>) -> Result<impl IntoResponse, AppError> {
    // Normalizes unit / secondary_unit to clean Unicode Title Case inside a transaction
    let rows = sqlx::query("SELECT id, unit, secondary_unit FROM product")
        .fetch_all(&pool)
        .await?;

    let mut tx = pool.begin().await?;
    for row in rows {
        let id: i64 = row.get("id");
        let unit: Option<String> = row.get("unit");
        let secondary_unit: Option<String> = row.get("secondary_unit");

        let new_unit = unit.as_deref().map(to_title_case_uom);
        let new_sec = secondary_unit.as_deref().map(to_title_case_uom).filter(|s| !s.is_empty());

        if new_unit != unit || new_sec != secondary_unit {
            sqlx::query("UPDATE product SET unit = ?, secondary_unit = ? WHERE id = ?")
                .bind(new_unit)
                .bind(new_sec)
                .bind(id)
                .execute(&mut *tx)
                .await?;
        }
    }
    tx.commit().await?;

    Ok(Json(json!({"message": "Chuẩn hóa đơn vị tính thành công!"})))
}

fn push_history_filter_conditions<'a>(
    qb: &mut sqlx::QueryBuilder<'a, sqlx::Sqlite>,
    order_type: &'a str,
    start_date: Option<String>,
    end_date: Option<String>,
    year: Option<String>,
    month: Option<String>,
    day: Option<String>,
) {
    qb.push(" WHERE o.type = ");
    qb.push_bind(order_type);
    qb.push(" AND COALESCE(o.status, '') != 'Draft' AND COALESCE(o.display_id, '') NOT IN ('#NODAU', 'NODAU') AND p.name IS NOT NULL AND p.name != ''");

    if let Some(s) = start_date {
        qb.push(" AND REPLACE(o.date, 'T', ' ') >= ");
        qb.push_bind(s);
    }
    if let Some(e) = end_date {
        qb.push(" AND REPLACE(o.date, 'T', ' ') <= ");
        qb.push_bind(e);
    }
    if let Some(y) = year {
        qb.push(" AND strftime('%Y', o.date) = ");
        qb.push_bind(y);
    }
    if let Some(m) = month {
        qb.push(" AND strftime('%m', o.date) = ");
        qb.push_bind(m);
    }
    if let Some(d) = day {
        qb.push(" AND strftime('%d', o.date) = ");
        qb.push_bind(d);
    }
}

pub async fn get_history_active_filters(
    State(pool): State<SqlitePool>,
    Query(params): Query<serde_json::Value>,
) -> Result<impl IntoResponse, AppError> {
    let order_type = params.get("type").and_then(|v| v.as_str()).unwrap_or("Sale").to_string();

    let year_str = params.get("year").and_then(|v| {
        if v.is_number() {
            Some(v.to_string())
        } else {
            v.as_str().map(|s| s.trim().to_string())
        }
    }).filter(|s| !s.is_empty() && s.chars().all(|c| c.is_ascii_digit()));

    let month_str = params.get("month").and_then(|v| {
        if v.is_number() {
            v.as_i64().map(|n| format!("{:02}", n))
        } else {
            v.as_str().and_then(|s| s.trim().parse::<i32>().ok()).map(|n| format!("{:02}", n))
        }
    });

    let day_str = params.get("day").and_then(|v| {
        if v.is_number() {
            v.as_i64().map(|n| format!("{:02}", n))
        } else {
            v.as_str().and_then(|s| s.trim().parse::<i32>().ok()).map(|n| format!("{:02}", n))
        }
    });

    let start_date_str = params
        .get("start_date")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().replace('T', " "))
        .filter(|s| !s.is_empty());

    let end_date_str = params
        .get("end_date")
        .and_then(|v| v.as_str())
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .map(|e| {
            let norm = e.replace('T', " ");
            if norm.len() <= 10 {
                format!("{norm} 23:59:59")
            } else {
                norm
            }
        });

    let mut partner_qb: sqlx::QueryBuilder<sqlx::Sqlite> = sqlx::QueryBuilder::new(
        "SELECT DISTINCT p.id, p.name, p.phone, p.address \
         FROM partner p \
         JOIN \"order\" o ON o.partner_id = p.id"
    );
    push_history_filter_conditions(
        &mut partner_qb,
        &order_type,
        start_date_str.clone(),
        end_date_str.clone(),
        year_str.clone(),
        month_str.clone(),
        day_str.clone(),
    );
    partner_qb.push(" ORDER BY p.name ASC");

    let partner_rows = partner_qb
        .build()
        .fetch_all(&pool)
        .await
        .unwrap_or_default();

    let mut partners = Vec::new();
    for row in partner_rows {
        partners.push(json!({
            "id": row.get::<i64, _>("id"),
            "name": row.get::<String, _>("name"),
            "phone": row.get::<Option<String>, _>("phone"),
            "address": row.get::<Option<String>, _>("address"),
        }));
    }

    let mut product_qb: sqlx::QueryBuilder<sqlx::Sqlite> = sqlx::QueryBuilder::new(
        "SELECT DISTINCT p.id, p.name, p.code, p.unit \
         FROM product p \
         JOIN order_detail od ON od.product_id = p.id \
         JOIN \"order\" o ON o.id = od.order_id"
    );
    push_history_filter_conditions(
        &mut product_qb,
        &order_type,
        start_date_str,
        end_date_str,
        year_str,
        month_str,
        day_str,
    );
    product_qb.push(" ORDER BY p.name ASC");

    let product_rows = product_qb
        .build()
        .fetch_all(&pool)
        .await
        .unwrap_or_default();

    let mut products = Vec::new();
    for row in product_rows {
        products.push(json!({
            "id": row.get::<i64, _>("id"),
            "name": row.get::<String, _>("name"),
            "code": row.get::<Option<String>, _>("code"),
            "unit": row.get::<Option<String>, _>("unit"),
        }));
    }

    Ok(Json(json!({
        "partners": partners,
        "products": products
    })))
}


pub async fn save_and_open_tauri(Json(data): Json<serde_json::Value>) -> impl IntoResponse {
    use base64::prelude::*;
    let filename = data.get("filename").and_then(|v| v.as_str()).unwrap_or("export.xlsx");
    let base64_data = data.get("base64_data").and_then(|v| v.as_str()).unwrap_or("");

    let bytes = match BASE64_STANDARD.decode(base64_data) {
        Ok(b) => b,
        Err(_) => return Json(json!({"success": false, "error": "Invalid base64 data"})).into_response(),
    };

    let mut dialog = rfd::AsyncFileDialog::new().set_file_name(filename);
    if filename.ends_with(".xlsx") || filename.ends_with(".xls") {
        dialog = dialog.add_filter("Excel Spreadsheet (*.xlsx, *.xls)", &["xlsx", "xls"]);
    } else if filename.ends_with(".pdf") {
        dialog = dialog.add_filter("PDF Document (*.pdf)", &["pdf"]);
    } else if filename.ends_with(".png") || filename.ends_with(".jpg") || filename.ends_with(".jpeg") {
        dialog = dialog.add_filter("Image (*.png; *.jpg)", &["png", "jpg", "jpeg"]);
    }
    dialog = dialog.add_filter("All Files (*.*)", &["*"]);

    let file_handle = dialog.save_file().await;
    if let Some(handle) = file_handle {
        let path = handle.path();
        if let Err(e) = tokio::fs::write(path, &bytes).await {
            return Json(json!({"success": false, "error": e.to_string()})).into_response();
        }
        let _ = open::that(path);
        Json(json!({"success": true, "path": path.to_string_lossy()})).into_response()
    } else {
        // User cancelled the file save dialog
        Json(json!({"success": false, "cancelled": true})).into_response()
    }
}


pub async fn open_external_chrome(Json(data): Json<serde_json::Value>) -> impl IntoResponse {
    let url = data.get("url").and_then(|v| v.as_str()).unwrap_or("http://localhost:5002");
    let _ = open::that(url);
    Json(json!({"success": true}))
}

pub async fn scan_purchase_invoice(
    State(pool): State<SqlitePool>,
    Json(data): Json<serde_json::Value>,
) -> Result<impl IntoResponse, AppError> {
    let include_meta = data.get("include_meta").and_then(|v| v.as_bool()).unwrap_or(false);

    let mut api_keys: Vec<String> = Vec::new();
    let client_key = data.get("api_key").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
    if !client_key.is_empty() {
        api_keys.push(client_key);
    }
    for s_key in ["gemini_api_key", "gemini_api_key_2", "gemini_api_key_3"] {
        if let Ok(row) = sqlx::query("SELECT setting_value FROM app_setting WHERE setting_key = ?")
            .bind(s_key)
            .fetch_optional(&pool)
            .await
        {
            if let Some(r) = row {
                if let Ok(val) = r.try_get::<String, _>("setting_value") {
                    let cleaned = val.trim_matches('"').trim();
                    if !cleaned.is_empty() && !api_keys.contains(&cleaned.to_string()) {
                        api_keys.push(cleaned.to_string());
                    }
                }
            }
        }
    }

    if api_keys.is_empty() {
        return Ok((
            axum::http::StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Chưa cấu hình Gemini API Key. Vui lòng nhập API Key trong Cài đặt hoặc khung quét AI." })),
        ).into_response());
    }

    let raw_images = match data.get("images").and_then(|v| v.as_array()) {
        Some(imgs) if !imgs.is_empty() => imgs,
        _ => {
            return Ok((
                axum::http::StatusCode::BAD_REQUEST,
                Json(json!({ "error": "Chưa có hình ảnh nào để quét." })),
            ).into_response());
        }
    };

    let mut parts: Vec<serde_json::Value> = Vec::new();
    let prompt = if include_meta {
        r#"Bạn là chuyên gia bóc tách hóa đơn bán lẻ, hóa đơn VAT, phiếu xuất kho và toa hàng tại Việt Nam.
Hãy quan sát kỹ từng dòng của bảng sản phẩm trong hình ảnh hóa đơn từ TRÊN XUỐNG DƯỚI (đúng 100% theo thứ tự xuất hiện trên hóa đơn) và bóc tách danh sách sản phẩm cùng tổng tiền thanh toán ghi trên hóa đơn.

QUY TẮC BẮT BUỘC:
1. GIỮ NGUYÊN THỨ TỰ: Các mặt hàng trong mảng "items" phải đúng theo thứ tự dòng từ trên xuống dưới của hóa đơn gốc.
2. PHÂN BIỆT RÕ CỘT SỐ LƯỢNG VÀ CÁC CỘT KHÁC:
   - "quantity" (Số lượng): Lấy chính xác số lượng hàng ghi ở cột "Số lượng" (SL / Qty / Số lượng xuất). Không được nhầm lẫn số thứ tự (STT), số lô/hạn dùng, quy cách đóng gói (ví dụ 10 vỉ/hộp thì không lấy 10 trừ khi khách mua 10 hộp), đơn giá hay mã sản phẩm sang số lượng.
   - Nếu có phép nhân hoặc số lượng là số lẻ (vd: 0.5, 1.5, 2.5), lấy đúng giá trị số thực.
3. CỘT ĐƠN VỊ TÍNH ("unit"): Lấy đúng tên đơn vị tính ghi trên hóa đơn (Hộp, Chai, Gói, Vỉ, Tuýp, Viên, Thùng, Kg, Lọ, Cái,...).
4. CỘT ĐƠN GIÁ ("price"): Lấy đơn giá của 1 đơn vị tính (trước hoặc sau thuế tùy hóa đơn).
5. CỘT THÀNH TIỀN ("total"): Thành tiền tương ứng của dòng đó (quantity * price).
6. TỔNG TIỀN HÓA ĐƠN ("invoice_total"): Đọc chính xác con số TỔNG CỘNG / TỔNG TIỀN THANH TOÁN cuối cùng in trên hóa đơn (dạng số thuần, ví dụ 92776000). Nếu hóa đơn có nhiều ảnh thì lấy tổng cộng cuối cùng, nếu không thấy ghi tổng tiền thì trả null.

Định dạng trả về DUY NHẤT một chuỗi JSON object, KHÔNG kèm bất kỳ markdown giải thích nào:
{
  "invoice_total": 210000,
  "items": [
    {"product_name": "Tên sản phẩm 1", "quantity": 2, "unit": "Hộp", "price": 45000, "total": 90000},
    {"product_name": "Tên sản phẩm 2", "quantity": 10, "unit": "Chai", "price": 12000, "total": 120000}
  ]
}

Nếu ảnh không có dòng sản phẩm nào hoặc không đọc được, trả về: {"invoice_total": null, "items": []}"#
    } else {
        r#"Bạn là chuyên gia bóc tách hóa đơn bán lẻ, hóa đơn VAT, phiếu xuất kho và toa hàng tại Việt Nam.
Hãy quan sát kỹ từng dòng của bảng sản phẩm trong hình ảnh hóa đơn từ TRÊN XUỐNG DƯỚI (đúng 100% theo thứ tự xuất hiện trên hóa đơn) và bóc tách danh sách sản phẩm.

QUY TẮC BẮT BUỘC:
1. GIỮ NGUYÊN THỨ TỰ: Các mặt hàng trong mảng JSON phải đúng theo thứ tự dòng từ trên xuống dưới của hóa đơn gốc.
2. PHÂN BIỆT RÕ CỘT SỐ LƯỢNG VÀ CÁC CỘT KHÁC:
   - "quantity" (Số lượng): Lấy chính xác số lượng hàng ghi ở cột "Số lượng" (SL / Qty / Số lượng xuất). Không được nhầm lẫn số thứ tự (STT), số lô/hạn dùng, quy cách đóng gói (ví dụ 10 vỉ/hộp thì không lấy 10 trừ khi khách mua 10 hộp), đơn giá hay mã sản phẩm sang số lượng.
   - Nếu có phép nhân hoặc số lượng là số lẻ (vd: 0.5, 1.5, 2.5), lấy đúng giá trị số thực.
3. CỘT ĐƠN VỊ TÍNH ("unit"): Lấy đúng tên đơn vị tính ghi trên hóa đơn (Hộp, Chai, Gói, Vỉ, Tuýp, Viên, Thùng, Kg, Lọ, Cái,...).
4. CỘT ĐƠN GIÁ ("price"): Lấy đơn giá của 1 đơn vị tính (trước hoặc sau thuế tùy hóa đơn).
5. CỘT THÀNH TIỀN ("total"): Thành tiền tương ứng của dòng đó (quantity * price).

Định dạng trả về DUY NHẤT một chuỗi JSON (mảng array of objects), KHÔNG kèm bất kỳ markdown giải thích nào:
[
  {"product_name": "Tên sản phẩm 1", "quantity": 2, "unit": "Hộp", "price": 45000, "total": 90000},
  {"product_name": "Tên sản phẩm 2", "quantity": 10, "unit": "Chai", "price": 12000, "total": 120000}
]

Nếu ảnh không có dòng sản phẩm nào hoặc không đọc được, trả về: []"#
    };

    parts.push(json!({
        "text": prompt
    }));

    for img_val in raw_images {
        if let Some(data_url) = img_val.as_str() {
            let (mime_type, base64_data) = if let Some(idx) = data_url.find(";base64,") {
                let mime = data_url[5..idx].to_string();
                let b64 = &data_url[idx + 8..];
                (mime, b64)
            } else {
                ("image/jpeg".to_string(), data_url)
            };

            parts.push(json!({
                "inline_data": {
                    "mime_type": mime_type,
                    "data": base64_data
                }
            }));
        }
    }

    let request_body = json!({
        "contents": [
            {
                "parts": parts
            }
        ],
        "generationConfig": {
            "temperature": 0.1
        }
    });

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(60))
        .build()
        .unwrap_or_else(|_| reqwest::Client::new());

    let mut models: Vec<String> = Vec::new();
    if let Ok(row) = sqlx::query("SELECT setting_value FROM app_setting WHERE setting_key = 'gemini_selected_model'")
        .fetch_optional(&pool)
        .await
    {
        if let Some(r) = row {
            if let Ok(val) = r.try_get::<String, _>("setting_value") {
                let m = val.trim_matches('"').trim();
                if !m.is_empty() && !models.contains(&m.to_string()) {
                    models.push(m.to_string());
                }
            }
        }
    }
    for fallback in ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash", "gemini-3.5-flash-lite"] {
        if !models.contains(&fallback.to_string()) {
            models.push(fallback.to_string());
        }
    }

    let mut response_text = String::new();
    let mut saw_quota = false;
    let mut saw_auth_error = false;
    let mut saw_network_error = false;
    let mut last_error_detail = String::new();

    'outer_scan: for api_key in &api_keys {
        for model in &models {
            let url = format!(
                "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent?key={}",
                model, api_key
            );

            let res = client
                .post(&url)
                .header("Content-Type", "application/json")
                .json(&request_body)
                .send()
                .await;

            match res {
                Ok(resp) => {
                    let status = resp.status();
                    if status.is_success() {
                        if let Ok(gemini_res) = resp.json::<serde_json::Value>().await {
                            if let Some(text) = gemini_res
                                .get("candidates")
                                .and_then(|c| c.get(0))
                                .and_then(|c0| c0.get("content"))
                                .and_then(|cnt| cnt.get("parts"))
                                .and_then(|p| p.get(0))
                                .and_then(|p0| p0.get("text"))
                                .and_then(|t| t.as_str())
                            {
                                response_text = text.trim().to_string();
                                break 'outer_scan;
                            }
                        }
                    } else {
                        let status_code = status.as_u16();
                        let err_body = resp.text().await.unwrap_or_default();
                        tracing::warn!("Gemini API error with model {}: status {} - {}", model, status, err_body);

                        if status_code == 429 || err_body.contains("RESOURCE_EXHAUSTED") {
                            saw_quota = true;
                        } else if status_code == 400 || status_code == 401 || status_code == 403 {
                            if err_body.contains("API_KEY_INVALID") || err_body.contains("API key not valid") || status_code == 401 || status_code == 403 {
                                saw_auth_error = true;
                            }
                        }
                        if last_error_detail.is_empty() {
                            last_error_detail = format!("HTTP {}", status_code);
                        }
                    }
                }
                Err(e) => {
                    tracing::warn!("Gemini network error with model {}: {}", model, e);
                    saw_network_error = true;
                    if last_error_detail.is_empty() {
                        last_error_detail = if e.is_timeout() {
                            "Quá thời gian phản hồi".to_string()
                        } else {
                            "Lỗi kết nối mạng".to_string()
                        };
                    }
                }
            }
        }
    }

    if response_text.is_empty() {
        let (status, msg) = if saw_auth_error && !saw_quota {
            (
                axum::http::StatusCode::UNAUTHORIZED,
                "Gemini API Key không hợp lệ hoặc đã hết quyền truy cập. Vui lòng kiểm tra lại API Key trong Cài đặt.".to_string(),
            )
        } else if saw_quota {
            (
                axum::http::StatusCode::TOO_MANY_REQUESTS,
                "Gemini API Key đã hết hạn mức (Quota/Rate Limit). Vui lòng đợi ít phút hoặc dùng API Key khác.".to_string(),
            )
        } else if saw_network_error {
            (
                axum::http::StatusCode::BAD_GATEWAY,
                "Không thể kết nối tới Gemini (mất mạng hoặc quá thời gian chờ). Vui lòng kiểm tra Internet rồi thử lại.".to_string(),
            )
        } else {
            (
                axum::http::StatusCode::BAD_GATEWAY,
                format!("Gemini không phản hồi kết quả đọc hóa đơn ({}). Vui lòng thử lại.", if last_error_detail.is_empty() { "không rõ nguyên nhân" } else { &last_error_detail }),
            )
        };
        return Ok((status, Json(json!({ "error": msg }))).into_response());
    }

    // Clean up markdown code fences if present
    let mut cleaned_json = response_text.trim();
    if cleaned_json.starts_with("```json") {
        cleaned_json = cleaned_json.strip_prefix("```json").unwrap_or(cleaned_json).trim();
    } else if cleaned_json.starts_with("```") {
        cleaned_json = cleaned_json.strip_prefix("```").unwrap_or(cleaned_json).trim();
    }
    if cleaned_json.ends_with("```") {
        cleaned_json = cleaned_json.strip_suffix("```").unwrap_or(cleaned_json).trim();
    }

    let parsed_val: Option<serde_json::Value> = serde_json::from_str::<serde_json::Value>(cleaned_json).ok().or_else(|| {
        // Fallback: extract first {...} or [...] block
        if let (Some(obj_start), Some(obj_end)) = (cleaned_json.find('{'), cleaned_json.rfind('}')) {
            if obj_end >= obj_start {
                if let Ok(v) = serde_json::from_str::<serde_json::Value>(&cleaned_json[obj_start..=obj_end]) {
                    return Some(v);
                }
            }
        }
        if let (Some(arr_start), Some(arr_end)) = (cleaned_json.find('['), cleaned_json.rfind(']')) {
            if arr_end >= arr_start {
                if let Ok(v) = serde_json::from_str::<serde_json::Value>(&cleaned_json[arr_start..=arr_end]) {
                    return Some(v);
                }
            }
        }
        None
    });

    let mut items_arr: serde_json::Value = json!([]);
    let mut invoice_total: serde_json::Value = serde_json::Value::Null;

    if let Some(parsed) = parsed_val {
        if parsed.is_array() {
            items_arr = parsed;
        } else if parsed.is_object() {
            if let Some(items) = parsed.get("items").or_else(|| parsed.get("products")) {
                if items.is_array() {
                    items_arr = items.clone();
                }
            }
            if let Some(tot) = parsed.get("invoice_total").or_else(|| parsed.get("total_amount")) {
                if tot.is_number() {
                    invoice_total = tot.clone();
                } else if let Some(s) = tot.as_str() {
                    let digits: String = s.chars().filter(|c| c.is_ascii_digit()).collect();
                    if let Ok(n) = digits.parse::<f64>() {
                        invoice_total = json!(n);
                    }
                }
            }
        }
    }

    if include_meta {
        Ok(Json(json!({
            "items": items_arr,
            "invoice_total": invoice_total
        })).into_response())
    } else {
        Ok(Json(items_arr).into_response())
    }
}



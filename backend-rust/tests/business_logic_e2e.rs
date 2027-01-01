use axum::{
    body::Body,
    http::{Method, Request, StatusCode},
    routing::{get, patch, post, put},
    Router,
};
use backend_rust::db::{create_pool, AppDb};
use backend_rust::routes;
use serde_json::{json, Value};
use sqlx::SqlitePool;
use std::path::PathBuf;
use tower::ServiceExt;

struct TestApp {
    router: Router,
    pool: SqlitePool,
    db: AppDb,
    test_dir: PathBuf,
}

impl TestApp {
    async fn new(name: &str) -> Self {
        let test_dir = std::env::temp_dir().join(format!(
            "lyangpos_e2e_{}_{}",
            name,
            chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0)
        ));
        std::fs::create_dir_all(&test_dir).unwrap();
        let db_path = test_dir.join("test.db");
        let db_url = format!("sqlite://{}", db_path.display());
        let pool = create_pool(&db_url).await.unwrap();
        let db = AppDb::new(pool.clone(), db_url);

        let router = Router::new()
            // Products & Combos
            .route("/api/products", get(routes::product::get_products).post(routes::product::create_product))
            .route("/api/products/:id", put(routes::product::update_product).delete(routes::product::delete_product))
            .route("/api/products/:id/history", get(routes::product::get_product_history))
            .route("/api/products/summary", get(routes::product::get_product_summary))
            .route("/api/combos/:id/items", get(routes::product::get_combo_items).post(routes::product::set_combo_items))
            // Partners & Debt
            .route("/api/partners", get(routes::partner::get_partners).post(routes::partner::create_partner))
            .route("/api/partners/:id", put(routes::partner::update_partner).delete(routes::partner::delete_partner))
            .route("/api/partners/:id/quick-debt", post(routes::partner::quick_debt))
            .route("/api/partners/:id/recalculate-debt", post(routes::partner::recalculate_partner_debt))
            .route("/api/partners/:id/ledger", get(routes::partner::get_partner_ledger))
            .route("/api/partners/:id/debt-cycles", get(routes::partner::get_partner_debt_cycles))
            // Orders
            .route("/api/orders", get(routes::order::get_orders).post(routes::order::create_order))
            .route("/api/orders/:id", get(routes::order::get_order).put(routes::order::update_order).delete(routes::order::delete_order))
            .route("/api/orders/:id/status", patch(routes::order::update_order_status))
            .route("/api/orders/:id/shipping-status", patch(routes::order::update_shipping_status))
            .route("/api/orders/:id/import-consignment", post(routes::order::import_consignment))
            // Cash Vouchers & Fund
            .route("/api/vouchers", get(routes::voucher::get_vouchers).post(routes::voucher::create_voucher))
            .route("/api/vouchers/:id", put(routes::voucher::update_voucher).delete(routes::voucher::delete_voucher))
            .route("/api/vouchers/balance", get(routes::voucher::get_fund_summary))
            .route("/api/vouchers/reconcile", post(routes::voucher::reconcile_fund))
            // Bank Accounts & Transactions
            .route("/api/bank-accounts", get(routes::bank::get_bank_accounts).post(routes::bank::create_bank_account))
            .route("/api/bank-accounts/:id", put(routes::bank::update_bank_account).delete(routes::bank::delete_bank_account))
            .route("/api/bank-transactions", get(routes::bank::get_bank_transactions).post(routes::bank::create_bank_transaction))
            .route("/api/bank-transactions/:id", axum::routing::delete(routes::bank::delete_bank_transaction))
            // Inventory Audits & Conversions
            .route("/api/inventory/audit", post(routes::inventory::create_inventory_audit))
            .route("/api/inventory/audits", get(routes::inventory::get_inventory_audits))
            .route("/api/inventory/convert", post(routes::inventory::convert_inventory))
            .route("/api/inventory/conversions", get(routes::inventory::get_conversions))
            .route("/api/inventory/conversions/:id", put(routes::inventory::update_conversion).delete(routes::inventory::delete_conversion))
            // Accounting Daily Invoices
            .route("/api/accounting/daily-invoices", get(routes::accounting::get_daily_invoices))
            .route("/api/accounting/orders/:id/invoice-status", post(routes::accounting::update_order_invoice_status))
            .route("/api/accounting/order-details/:id/invoice-status", post(routes::accounting::update_order_detail_invoice_status))
            .route("/api/accounting/partners/:id/batch-invoice", post(routes::accounting::batch_invoice_partner))
            // Reports & Dashboard
            .route("/api/dashboard-stats", get(routes::report::get_dashboard_stats))
            .route("/api/reports/kpis", get(routes::report::get_report_kpis))
            .route("/api/reports/product-sales", get(routes::report::get_report_product_sales))
            .route("/api/reports/partner-sales", get(routes::report::get_report_partner_sales))
            .route("/api/reports/inventory-flow", get(routes::report::get_report_inventory_flow))
            .route("/api/reports/synthesis", get(routes::report::report_synthesis))
            .route("/api/reports/flattened-products", get(routes::report::report_flattened_products))
            // Year-end Archive
            .route("/api/archive-preview", get(routes::archive::preview_archive))
            .route("/api/archive-year", post(routes::archive::execute_archive))
            .with_state(db.clone());

        Self {
            router,
            pool,
            db,
            test_dir,
        }
    }

    async fn req(&self, method: Method, uri: &str, body: Option<Value>) -> (StatusCode, Value) {
        let mut builder = Request::builder().method(method).uri(uri);
        let req_body = if let Some(json_val) = body {
            builder = builder.header("content-type", "application/json");
            Body::from(serde_json::to_vec(&json_val).unwrap())
        } else {
            Body::empty()
        };
        let request = builder.body(req_body).unwrap();
        let response = self.router.clone().oneshot(request).await.unwrap();
        let status = response.status();
        let bytes = axum::body::to_bytes(response.into_body(), usize::MAX).await.unwrap();
        let val = if bytes.is_empty() {
            Value::Null
        } else {
            serde_json::from_slice(&bytes).unwrap_or_else(|_| json!({ "raw": String::from_utf8_lossy(&bytes) }))
        };
        (status, val)
    }

    async fn get(&self, uri: &str) -> (StatusCode, Value) {
        self.req(Method::GET, uri, None).await
    }

    async fn post(&self, uri: &str, body: Value) -> (StatusCode, Value) {
        self.req(Method::POST, uri, Some(body)).await
    }

    async fn put(&self, uri: &str, body: Value) -> (StatusCode, Value) {
        self.req(Method::PUT, uri, Some(body)).await
    }

    async fn delete(&self, uri: &str) -> (StatusCode, Value) {
        self.req(Method::DELETE, uri, None).await
    }

    async fn cleanup(self) {
        self.db.pool().close().await;
        self.pool.close().await;
        let _ = std::fs::remove_dir_all(&self.test_dir);
    }
}

fn assert_approx(actual: f64, expected: f64, label: &str) {
    assert!(
        (actual - expected).abs() < 0.01,
        "[{}] expected {}, got {} (diff = {})",
        label,
        expected,
        actual,
        actual - expected
    );
}

async fn get_product_stock(pool: &SqlitePool, id: i64) -> f64 {
    sqlx::query_scalar("SELECT CAST(stock AS REAL) FROM product WHERE id = ?")
        .bind(id)
        .fetch_one(pool)
        .await
        .unwrap()
}

async fn get_product_cost(pool: &SqlitePool, id: i64) -> f64 {
    sqlx::query_scalar("SELECT CAST(cost_price AS REAL) FROM product WHERE id = ?")
        .bind(id)
        .fetch_one(pool)
        .await
        .unwrap()
}

async fn get_partner_debt(pool: &SqlitePool, id: i64) -> f64 {
    sqlx::query_scalar("SELECT CAST(debt_balance AS REAL) FROM partner WHERE id = ?")
        .bind(id)
        .fetch_one(pool)
        .await
        .unwrap()
}

async fn get_bank_balance(pool: &SqlitePool, id: i64) -> f64 {
    sqlx::query_scalar("SELECT CAST(balance AS REAL) FROM bank_account WHERE id = ?")
        .bind(id)
        .fetch_one(pool)
        .await
        .unwrap()
}

// ============================================================================
// TEST 1: Toàn bộ luồng Bán/Nhập/Trả hàng/Nháp -> Sổ quỹ, Ngân hàng, Công nợ
// ============================================================================
#[tokio::test]
async fn test_01_cash_fund_bank_debt_all_order_types() {
    let app = TestApp::new("01_orders_fund_bank").await;

    // 1. Tạo tài khoản ngân hàng (số dư đầu 10,000,000)
    let (st, bank) = app.post("/api/bank-accounts", json!({
        "bank_name": "MB Bank",
        "account_number": "0123456789",
        "account_holder": "LYANG STORE",
        "balance": 10_000_000.0
    })).await;
    assert_eq!(st, StatusCode::CREATED, "create bank: {:?}", bank);
    let bank_id = bank["id"].as_i64().unwrap();

    // 2. Tạo khách hàng & nhà cung cấp
    let (st, cust) = app.post("/api/partners", json!({
        "name": "Anh Minh",
        "is_customer": true,
        "is_supplier": false,
        "debt_balance": 0.0
    })).await;
    assert_eq!(st, StatusCode::CREATED);
    let cust_id = cust["id"].as_i64().unwrap();

    let (st, supp) = app.post("/api/partners", json!({
        "name": "NCC Hoa Sen",
        "is_customer": false,
        "is_supplier": true,
        "debt_balance": 0.0
    })).await;
    assert_eq!(st, StatusCode::CREATED);
    let supp_id = supp["id"].as_i64().unwrap();

    // 3. Tạo sản phẩm (stock ban đầu 0)
    let (st, prod) = app.post("/api/products", json!({
        "name": "Phân NPK 16-16-8",
        "code": "NPK16",
        "unit": "Bao",
        "sale_price": 200_000.0,
        "cost_price": 100_000.0,
        "stock": 0.0
    })).await;
    assert_eq!(st, StatusCode::CREATED);
    let prod_id = prod["id"].as_i64().unwrap();

    // 4. Nhập hàng Tiền mặt: 10 bao @ 100k = 1,000,000 -> Quỹ -1,000,000; Nợ NCC 0; Tồn 10
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": supp_id,
        "type": "Purchase",
        "payment_method": "Cash",
        "date": "2026-05-01 08:00:00",
        "amount_paid": 1_000_000.0,
        "details": [{ "product_id": prod_id, "quantity": 10.0, "price": 100_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // 5. Nhập hàng Chuyển khoản: 20 bao @ 100k = 2,000,000 -> NH 10M - 2M = 8M; Quỹ giữ nguyên; Nợ NCC 0; Tồn 30
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": supp_id,
        "type": "Purchase",
        "payment_method": "Transfer",
        "bank_account_id": bank_id,
        "date": "2026-05-01 09:00:00",
        "amount_paid": 2_000_000.0,
        "details": [{ "product_id": prod_id, "quantity": 20.0, "price": 100_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // 6. Nhập hàng Ghi nợ: 30 bao @ 100k = 3,000,000, trả trước 500,000 tiền mặt -> Quỹ -500k (tổng chi 1.5M); Nợ NCC -2,500,000; Tồn 60
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": supp_id,
        "type": "Purchase",
        "payment_method": "Debt",
        "date": "2026-05-01 10:00:00",
        "amount_paid": 500_000.0,
        "details": [{ "product_id": prod_id, "quantity": 30.0, "price": 100_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // 7. Bán lẻ Tiền mặt: 2 bao @ 200k = 400,000 -> Quỹ +400k; Tồn 58
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": null,
        "type": "Sale",
        "payment_method": "Cash",
        "date": "2026-05-01 11:00:00",
        "amount_paid": 400_000.0,
        "details": [{ "product_id": prod_id, "quantity": 2.0, "price": 200_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // 8. Bán khách Chuyển khoản: 3 bao @ 200k = 600,000 -> NH 8M + 600k = 8.6M; Nợ KH 0; Tồn 55
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": cust_id,
        "type": "Sale",
        "payment_method": "Transfer",
        "bank_account_id": bank_id,
        "date": "2026-05-01 12:00:00",
        "amount_paid": 600_000.0,
        "details": [{ "product_id": prod_id, "quantity": 3.0, "price": 200_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // 9. Bán khách Ghi nợ: 5 bao @ 200k = 1,000,000, trả 300k tiền mặt -> Quỹ +300k; Nợ KH +700k; Tồn 50
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": cust_id,
        "type": "Sale",
        "payment_method": "Debt",
        "date": "2026-05-01 13:00:00",
        "amount_paid": 300_000.0,
        "details": [{ "product_id": prod_id, "quantity": 5.0, "price": 200_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // 10. Trả hàng bán Tiền mặt: -1 bao @ 200k = -200,000 -> Quỹ chi 200k; Nợ KH giữ nguyên +700k; Tồn 51
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": cust_id,
        "type": "Sale",
        "payment_method": "Cash",
        "date": "2026-05-01 14:00:00",
        "amount_paid": -200_000.0,
        "details": [{ "product_id": prod_id, "quantity": -1.0, "price": 200_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // 11. Trả hàng bán Chuyển khoản: -1 bao @ 200k = -200,000 -> NH 8.6M - 200k = 8.4M; Nợ KH giữ nguyên +700k; Tồn 52
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": cust_id,
        "type": "Sale",
        "payment_method": "Transfer",
        "bank_account_id": bank_id,
        "date": "2026-05-01 15:00:00",
        "amount_paid": -200_000.0,
        "details": [{ "product_id": prod_id, "quantity": -1.0, "price": 200_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // 12. Trả hàng bán trừ Công nợ: -1 bao @ 200k = -200,000, paid 0 -> Nợ KH 700k - 200k = 500k; Tồn 53
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": cust_id,
        "type": "Sale",
        "payment_method": "Debt",
        "date": "2026-05-01 16:00:00",
        "amount_paid": 0.0,
        "details": [{ "product_id": prod_id, "quantity": -1.0, "price": 200_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // 13. Đơn nháp (Draft): 10 bao @ 200k = 2,000,000 -> KHÔNG ảnh hưởng Tồn, Quỹ, Ngân hàng, Công nợ!
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": cust_id,
        "type": "Sale",
        "payment_method": "Debt",
        "status": "Draft",
        "date": "2026-05-01 17:00:00",
        "amount_paid": 0.0,
        "details": [{ "product_id": prod_id, "quantity": 10.0, "price": 200_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // === KIỂM TRA CHÉO TOÀN HỆ THỐNG ===
    // A. Tồn kho: 10 + 20 + 30 - 2 - 3 - 5 + 1 + 1 + 1 = 53
    assert_approx(get_product_stock(&app.pool, prod_id).await, 53.0, "product stock");

    // B. Sổ quỹ tiền mặt:
    // Thu: 400k (bán lẻ) + 300k (trả 1 phần đơn nợ) = 700,000
    // Chi: 1,000k (nhập TM) + 500k (trả trước nhập nợ) + 200k (trả hàng bán TM) = 1,700,000
    // Tồn quỹ = 700,000 - 1,700,000 = -1,000,000
    let (st, fund) = app.get("/api/vouchers/balance").await;
    assert_eq!(st, StatusCode::OK);
    assert_approx(fund["total_receipts"].as_f64().unwrap(), 700_000.0, "fund total_receipts");
    assert_approx(fund["total_payments"].as_f64().unwrap(), 1_700_000.0, "fund total_payments");
    assert_approx(fund["net_cash"].as_f64().unwrap(), -1_000_000.0, "fund net_cash");

    // C. Số dư ngân hàng: 10,000,000 - 2,000,000 + 600,000 - 200,000 = 8,400,000
    assert_approx(get_bank_balance(&app.pool, bank_id).await, 8_400_000.0, "bank balance");

    // D. Công nợ Khách hàng = 500,000 & khớp sổ chi tiết + vòng nợ
    assert_approx(get_partner_debt(&app.pool, cust_id).await, 500_000.0, "customer debt_balance");
    let (st, cust_ledger) = app.get(&format!("/api/partners/{}/ledger", cust_id)).await;
    assert_eq!(st, StatusCode::OK);
    assert_approx(cust_ledger["current_balance"].as_f64().unwrap(), 500_000.0, "customer ledger current_balance");

    let (st, cust_cycles) = app.get(&format!("/api/partners/{}/debt-cycles", cust_id)).await;
    assert_eq!(st, StatusCode::OK);
    let cycles_arr = cust_cycles.as_array().unwrap();
    assert!(!cycles_arr.is_empty(), "customer should have active debt cycle");
    assert_eq!(cycles_arr[0]["status"].as_str().unwrap(), "Đang nợ");

    // E. Công nợ NCC = -2,500,000 & khớp sổ chi tiết
    assert_approx(get_partner_debt(&app.pool, supp_id).await, -2_500_000.0, "supplier debt_balance");
    let (st, supp_ledger) = app.get(&format!("/api/partners/{}/ledger", supp_id)).await;
    assert_eq!(st, StatusCode::OK);
    assert_approx(supp_ledger["current_balance"].as_f64().unwrap(), -2_500_000.0, "supplier ledger current_balance");

    app.cleanup().await;
}

// ============================================================================
// TEST 2: Phiếu thu/chi thủ công, Ghi nợ nhanh, Chuyển khoản nhanh, Đối soát quỹ
// ============================================================================
#[tokio::test]
async fn test_02_quick_debt_manual_vouchers_bank_tx_and_reconcile() {
    let app = TestApp::new("02_vouchers_quick_debt").await;

    let (_, bank) = app.post("/api/bank-accounts", json!({
        "bank_name": "Vietcombank",
        "account_number": "99998888",
        "balance": 5_000_000.0
    })).await;
    let bank_id = bank["id"].as_i64().unwrap();

    let (_, cust) = app.post("/api/partners", json!({
        "name": "Chị Lan",
        "is_customer": true,
        "debt_balance": 0.0
    })).await;
    let cust_id = cust["id"].as_i64().unwrap();

    let (_, prod) = app.post("/api/products", json!({
        "name": "Thuốc trừ cỏ",
        "unit": "Chai",
        "sale_price": 100_000.0,
        "cost_price": 60_000.0,
        "stock": 50.0
    })).await;
    let prod_id = prod["id"].as_i64().unwrap();

    // Tạo 1 đơn bán tiền mặt 100k (sinh phiếu source='auto') -> Quỹ +100k, Nợ +0
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": cust_id,
        "type": "Sale",
        "payment_method": "Cash",
        "date": "2026-05-02 07:30:00",
        "amount_paid": 100_000.0,
        "details": [{ "product_id": prod_id, "quantity": 1.0, "price": 100_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // Chặn sửa/xóa trực tiếp phiếu tự động từ đơn hàng tiền mặt (source = 'auto')
    let auto_voucher_id: i64 = sqlx::query_scalar("SELECT id FROM cash_voucher WHERE source = 'auto' LIMIT 1")
        .fetch_one(&app.pool)
        .await
        .unwrap();
    let (st_del_auto, _) = app.delete(&format!("/api/vouchers/{}", auto_voucher_id)).await;
    assert_eq!(st_del_auto, StatusCode::BAD_REQUEST, "Deleting auto voucher MUST be rejected");
    let (st_upd_auto, _) = app.put(&format!("/api/vouchers/{}", auto_voucher_id), json!({
        "amount": 999_000.0,
        "type": "Receipt"
    })).await;
    assert_eq!(st_upd_auto, StatusCode::BAD_REQUEST, "Updating auto voucher MUST be rejected");

    // Tạo 1 đơn bán nợ 1,000,000 trả trước 200k tiền mặt -> Quỹ +200k (tổng 300k), Nợ +800k
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": cust_id,
        "type": "Sale",
        "payment_method": "Debt",
        "date": "2026-05-02 08:00:00",
        "amount_paid": 200_000.0,
        "details": [{ "product_id": prod_id, "quantity": 10.0, "price": 100_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // Ghi nợ nhanh (+400k -> DebtIncrease) & Giảm nợ nhanh (-150k -> DebtDecrease)
    // Phải KHÔNG đụng quỹ tiền mặt!
    let (st, _) = app.post(&format!("/api/partners/{}/quick-debt", cust_id), json!({
        "amount": 400_000.0,
        "date": "2026-05-02 09:00:00",
        "note": "Ghi nợ bổ sung"
    })).await;
    assert_eq!(st, StatusCode::OK);

    let (st, _) = app.post(&format!("/api/partners/{}/quick-debt", cust_id), json!({
        "amount": -150_000.0,
        "date": "2026-05-02 09:30:00",
        "note": "Chiết khấu giảm nợ"
    })).await;
    assert_eq!(st, StatusCode::OK);

    // Kiểm tra quỹ tiền mặt VẪN CHỈ LÀ 300,000 (không bị cộng/trừ DebtIncrease/DebtDecrease!)
    let (_, fund_after_qd) = app.get("/api/vouchers/balance").await;
    assert_approx(fund_after_qd["net_cash"].as_f64().unwrap(), 300_000.0, "fund unaffected by quick_debt");
    // Nợ khách: 800k + 400k - 150k = 1,050,000
    assert_approx(get_partner_debt(&app.pool, cust_id).await, 1_050_000.0, "debt after quick_debt");

    // Lập phiếu thu tiền mặt thủ công 300k & phiếu chi tiền mặt thủ công 50k
    let (st, _) = app.post("/api/vouchers", json!({
        "partner_id": cust_id,
        "amount": 300_000.0,
        "type": "Receipt",
        "date": "2026-05-02 10:00:00",
        "note": "Thu nợ tiền mặt"
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    let (st, _) = app.post("/api/vouchers", json!({
        "partner_id": cust_id,
        "amount": 50_000.0,
        "type": "Payment",
        "date": "2026-05-02 10:30:00",
        "note": "Chi hoàn tiền thừa"
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // Lập phiếu thu CHUYỂN KHOẢN (Deposit 250k) & chi CHUYỂN KHOẢN (Withdrawal 50k) qua /api/bank-transactions
    let (st, _) = app.post("/api/bank-transactions", json!({
        "account_id": bank_id,
        "partner_id": cust_id,
        "amount": 250_000.0,
        "type": "Deposit",
        "date": "2026-05-02 11:00:00",
        "note": "Khách chuyển khoản trả nợ"
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    let (st, _) = app.post("/api/bank-transactions", json!({
        "account_id": bank_id,
        "partner_id": cust_id,
        "amount": 50_000.0,
        "type": "Withdrawal",
        "date": "2026-05-02 11:30:00",
        "note": "Chuyển khoản trả lại khách"
    })).await;
    assert_eq!(st, StatusCode::CREATED);

    // Kiểm tra tổng hợp:
    // - Quỹ tiền mặt: 100k (cash sale) + 200k (debt upfront) + 300k - 50k = 550,000
    // - Ngân hàng: 5,000k + 250k - 50k = 5,200,000
    // - Nợ khách: 1,050k - 300k + 50k - 250k + 50k = 600,000
    let (_, fund) = app.get("/api/vouchers/balance").await;
    assert_approx(fund["net_cash"].as_f64().unwrap(), 550_000.0, "fund balance before reconcile");
    assert_approx(get_bank_balance(&app.pool, bank_id).await, 5_200_000.0, "bank balance after manual bank tx");
    assert_approx(get_partner_debt(&app.pool, cust_id).await, 600_000.0, "customer debt after cash + bank + quick_debt");

    // Kiểm tra sổ chi tiết khớp 600,000 và vòng nợ đang ở trạng thái "Đang nợ"
    let (_, ledger) = app.get(&format!("/api/partners/{}/ledger", cust_id)).await;
    assert_approx(ledger["current_balance"].as_f64().unwrap(), 600_000.0, "ledger balance");
    let (_, cycles) = app.get(&format!("/api/partners/{}/debt-cycles", cust_id)).await;
    assert_eq!(cycles.as_array().unwrap()[0]["status"].as_str().unwrap(), "Đang nợ");

    // Khách chuyển khoản trả nốt 600,000 -> Nợ về 0 & vòng nợ phải tự động đóng thành "Đã tất toán"!
    let (st, _) = app.post("/api/bank-transactions", json!({
        "account_id": bank_id,
        "partner_id": cust_id,
        "amount": 600_000.0,
        "type": "Deposit",
        "date": "2026-05-02 12:00:00",
        "note": "Chuyển khoản tất toán toàn bộ nợ"
    })).await;
    assert_eq!(st, StatusCode::CREATED);
    assert_approx(get_partner_debt(&app.pool, cust_id).await, 0.0, "customer debt settled via bank");
    let (_, cycles_settled) = app.get(&format!("/api/partners/{}/debt-cycles", cust_id)).await;
    assert_eq!(cycles_settled.as_array().unwrap()[0]["status"].as_str().unwrap(), "Đã tất toán", "debt cycle closes when bank tx settles debt");

    // Đối soát quỹ tiền mặt: thực tế trong két là 600,000 (lệch thừa +50k so với 550k)
    let (st, _) = app.post("/api/vouchers/reconcile", json!({
        "actual_balance": 600_000.0,
        "note": "Kiểm quỹ cuối ngày"
    })).await;
    assert_eq!(st, StatusCode::OK);
    let (_, fund_reconciled) = app.get("/api/vouchers/balance").await;
    assert_approx(fund_reconciled["net_cash"].as_f64().unwrap(), 600_000.0, "fund balance after reconcile");

    app.cleanup().await;
}

// ============================================================================
// TEST 3: Sửa đơn (đổi phương thức TT, giữ phiếu thủ công & hóa đơn) & Xóa đơn
// ============================================================================
#[tokio::test]
async fn test_03_order_update_payment_switch_and_delete_rollback() {
    let app = TestApp::new("03_order_update_delete").await;

    let (_, bank) = app.post("/api/bank-accounts", json!({
        "bank_name": "Techcombank",
        "account_number": "11112222",
        "balance": 1_000_000.0
    })).await;
    let bank_id = bank["id"].as_i64().unwrap();

    let (_, cust) = app.post("/api/partners", json!({
        "name": "Chú Tư",
        "is_customer": true
    })).await;
    let cust_id = cust["id"].as_i64().unwrap();

    let (_, prod) = app.post("/api/products", json!({
        "name": "Giống lúa OM18",
        "unit": "Bao",
        "sale_price": 500_000.0,
        "cost_price": 350_000.0,
        "stock": 20.0
    })).await;
    let prod_id = prod["id"].as_i64().unwrap();

    // Tạo đơn bán Debt 2 bao = 1,000,000, trả trước 200k cash
    let (st, order_res) = app.post("/api/orders", json!({
        "partner_id": cust_id,
        "type": "Sale",
        "payment_method": "Debt",
        "date": "2026-05-03 08:00:00",
        "amount_paid": 200_000.0,
        "details": [{ "product_id": prod_id, "quantity": 2.0, "price": 500_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);
    let order_id = order_res["id"].as_i64().unwrap();

    // Đánh dấu đã xuất hóa đơn cho đơn
    let (st, _) = app.post(&format!("/api/accounting/orders/{}/invoice-status", order_id), json!({
        "is_invoiced": true,
        "invoice_no": "HD0001"
    })).await;
    assert_eq!(st, StatusCode::OK);

    // Lập thêm 1 phiếu thu thủ công gắn trực tiếp order_id (300k) -> order.amount_paid phải tự đồng bộ = 500k!
    let (st, manual_v) = app.post("/api/vouchers", json!({
        "partner_id": cust_id,
        "order_id": order_id,
        "amount": 300_000.0,
        "type": "Receipt",
        "date": "2026-05-03 09:00:00",
        "note": "Trả thêm đợt 2"
    })).await;
    assert_eq!(st, StatusCode::CREATED);
    let manual_v_id = manual_v["id"].as_i64().unwrap();

    let (_, ord_check) = app.get(&format!("/api/orders/{}", order_id)).await;
    assert_approx(ord_check["amount_paid"].as_f64().unwrap(), 500_000.0, "order amount_paid synced after manual voucher");
    assert_approx(get_partner_debt(&app.pool, cust_id).await, 500_000.0, "debt after manual voucher");

    // Sửa đơn: đổi từ Debt -> Transfer (vào bank_id), giữ 2 bao = 1,000,000
    // Phiếu thu thủ công 300k vẫn phải còn; hóa đơn is_invoiced vẫn phải được bảo toàn!
    let (st, _) = app.put(&format!("/api/orders/{}", order_id), json!({
        "partner_id": cust_id,
        "type": "Sale",
        "payment_method": "Transfer",
        "bank_account_id": bank_id,
        "date": "2026-05-03 08:00:00",
        "amount_paid": 1_000_000.0,
        "details": [{ "product_id": prod_id, "quantity": 2.0, "price": 500_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::OK);

    let (_, ord_after_upd) = app.get(&format!("/api/orders/{}", order_id)).await;
    assert_eq!(ord_after_upd["is_invoiced"].as_bool().unwrap(), true, "is_invoiced preserved on update");
    assert_eq!(ord_after_upd["bank_account_id"].as_i64(), Some(bank_id), "bank_account_id returned on get_order");
    // Phiếu thủ công không bị xóa bởi update_order
    let manual_exists: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM cash_voucher WHERE id = ?")
        .bind(manual_v_id)
        .fetch_one(&app.pool)
        .await
        .unwrap();
    assert_eq!(manual_exists, 1, "manual voucher preserved on order update");
    // Ngân hàng tăng +1,000,000 -> 2,000,000
    assert_approx(get_bank_balance(&app.pool, bank_id).await, 2_000_000.0, "bank balance after switch to Transfer");

    // Xóa phiếu thủ công trước, rồi xóa đơn -> Tồn kho về 20, Ngân hàng về 1,000,000, Quỹ về 0, Nợ về 0!
    let (st, _) = app.delete(&format!("/api/vouchers/{}", manual_v_id)).await;
    assert_eq!(st, StatusCode::OK);
    let (st, _) = app.delete(&format!("/api/orders/{}", order_id)).await;
    assert_eq!(st, StatusCode::OK);

    assert_approx(get_product_stock(&app.pool, prod_id).await, 20.0, "stock restored after order delete");
    assert_approx(get_bank_balance(&app.pool, bank_id).await, 1_000_000.0, "bank restored after order delete");
    let (_, fund_end) = app.get("/api/vouchers/balance").await;
    assert_approx(fund_end["net_cash"].as_f64().unwrap(), 0.0, "fund back to 0 after delete");
    assert_approx(get_partner_debt(&app.pool, cust_id).await, 0.0, "partner debt back to 0 after delete");

    app.cleanup().await;
}

// ============================================================================
// TEST 4: FIFO nhiều lô, Combo (bán + trả hàng), Trả hàng nhập, Ký gửi nhập
// ============================================================================
#[tokio::test]
async fn test_04_fifo_combo_returns_and_consignment() {
    let app = TestApp::new("04_fifo_combo_consignment").await;

    let (_, supp) = app.post("/api/partners", json!({ "name": "NCC Miền Tây", "is_supplier": true })).await;
    let supp_id = supp["id"].as_i64().unwrap();

    let (_, prod_a) = app.post("/api/products", json!({
        "name": "Thuốc A", "unit": "Chai", "sale_price": 100_000.0, "cost_price": 0.0, "stock": 0.0
    })).await;
    let id_a = prod_a["id"].as_i64().unwrap();

    let (_, prod_b) = app.post("/api/products", json!({
        "name": "Thuốc B", "unit": "Gói", "sale_price": 50_000.0, "cost_price": 0.0, "stock": 0.0
    })).await;
    let id_b = prod_b["id"].as_i64().unwrap();

    let (_, combo) = app.post("/api/products", json!({
        "name": "Bộ Đôi A+B", "unit": "Bộ", "sale_price": 230_000.0, "cost_price": 0.0, "stock": 0.0, "is_combo": true
    })).await;
    let combo_id = combo["id"].as_i64().unwrap();

    // Cấu hình Combo = 2*A + 1*B
    let (st, _) = app.post(&format!("/api/combos/{}/items", combo_id), json!({
        "items": [
            { "product_id": id_a, "quantity": 2.0 },
            { "product_id": id_b, "quantity": 1.0 }
        ]
    })).await;
    assert_eq!(st, StatusCode::OK);

    // Nhập Lô 1 của A: 10 chai @ 50k; Lô 2 của A: 10 chai @ 70k; Nhập B: 20 gói @ 30k
    app.post("/api/orders", json!({
        "partner_id": supp_id, "type": "Purchase", "payment_method": "Cash", "date": "2026-05-01 08:00:00",
        "amount_paid": 500_000.0,
        "details": [{ "product_id": id_a, "quantity": 10.0, "price": 50_000.0 }]
    })).await;
    app.post("/api/orders", json!({
        "partner_id": supp_id, "type": "Purchase", "payment_method": "Cash", "date": "2026-05-01 09:00:00",
        "amount_paid": 1_300_000.0,
        "details": [
            { "product_id": id_a, "quantity": 10.0, "price": 70_000.0 },
            { "product_id": id_b, "quantity": 20.0, "price": 30_000.0 }
        ]
    })).await;

    assert_approx(get_product_stock(&app.pool, id_a).await, 20.0, "A stock after 2 batches");
    assert_approx(get_product_cost(&app.pool, id_a).await, 60_000.0, "A weighted avg cost");

    // Bán 6 Combo -> trừ 12*A (10 từ lô 50k + 2 từ lô 70k = 640k) + 6*B (6*30k = 180k) => tổng vốn 820k / 6
    let (st, sale_combo) = app.post("/api/orders", json!({
        "type": "Sale", "payment_method": "Cash", "date": "2026-05-02 08:00:00",
        "amount_paid": 1_380_000.0,
        "details": [{ "product_id": combo_id, "quantity": 6.0, "price": 230_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);
    assert_approx(get_product_stock(&app.pool, id_a).await, 8.0, "A stock after selling 6 combos");
    assert_approx(get_product_stock(&app.pool, id_b).await, 14.0, "B stock after selling 6 combos");
    // Kiểm tra giá vốn FIFO của dòng combo = 820,000 / 6
    let combo_order_id = sale_combo["id"].as_i64().unwrap();
    let recorded_combo_cost: f64 = sqlx::query_scalar("SELECT CAST(cost_price AS REAL) FROM order_detail WHERE order_id = ?")
        .bind(combo_order_id)
        .fetch_one(&app.pool)
        .await
        .unwrap();
    assert_approx(recorded_combo_cost * 6.0, 820_000.0, "FIFO total cost for 6 combos");

    // Trả hàng Combo (-1 bộ) -> hoàn 2*A và 1*B!
    let (st, _) = app.post("/api/orders", json!({
        "type": "Sale", "payment_method": "Cash", "date": "2026-05-02 09:00:00",
        "amount_paid": -230_000.0,
        "details": [{ "product_id": combo_id, "quantity": -1.0, "price": 230_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);
    assert_approx(get_product_stock(&app.pool, id_a).await, 10.0, "A stock restored after combo return");
    assert_approx(get_product_stock(&app.pool, id_b).await, 15.0, "B stock restored after combo return");

    // Trả hàng NCC (-3 chai A) -> trừ tồn A còn 7 & KHÔNG có batch âm!
    let (st, _) = app.post("/api/orders", json!({
        "partner_id": supp_id, "type": "Purchase", "payment_method": "Cash", "date": "2026-05-02 10:00:00",
        "amount_paid": -210_000.0,
        "details": [{ "product_id": id_a, "quantity": -3.0, "price": 70_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);
    assert_approx(get_product_stock(&app.pool, id_a).await, 7.0, "A stock after purchase return");
    let neg_batches: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM stock_batch WHERE current_quantity < 0")
        .fetch_one(&app.pool)
        .await
        .unwrap();
    assert_eq!(neg_batches, 0, "No negative stock batches allowed");

    // Đơn nhập Ký gửi (is_consignment = true): tạo đơn CHƯA cộng kho -> import-consignment MỚI cộng kho!
    let (st, cons_ord) = app.post("/api/orders", json!({
        "partner_id": supp_id, "type": "Purchase", "payment_method": "Debt", "is_consignment": true,
        "date": "2026-05-03 08:00:00", "amount_paid": 0.0,
        "details": [{ "product_id": id_b, "quantity": 10.0, "price": 35_000.0 }]
    })).await;
    assert_eq!(st, StatusCode::CREATED);
    let cons_id = cons_ord["id"].as_i64().unwrap();
    assert_approx(get_product_stock(&app.pool, id_b).await, 15.0, "Consignment must NOT add stock before import");

    let (st, _) = app.post(&format!("/api/orders/{}/import-consignment", cons_id), json!({
        "details": [{ "product_id": id_b, "quantity": 4.0 }]
    })).await;
    assert_eq!(st, StatusCode::OK);
    assert_approx(get_product_stock(&app.pool, id_b).await, 19.0, "Stock added after import-consignment");

    app.cleanup().await;
}

// ============================================================================
// TEST 5: Kiểm kho (Audit) & Quy đổi xẻ lẻ (Convert / Update / Delete)
// ============================================================================
#[tokio::test]
async fn test_05_inventory_audit_and_conversion_lifecycle() {
    let app = TestApp::new("05_audit_conversion").await;

    let (_, box_p) = app.post("/api/products", json!({
        "name": "Thùng thuốc 20 chai", "unit": "Thùng", "sale_price": 600_000.0, "cost_price": 500_000.0, "stock": 10.0
    })).await;
    let box_id = box_p["id"].as_i64().unwrap();

    let (_, bottle_p) = app.post("/api/products", json!({
        "name": "Chai thuốc lẻ", "unit": "Chai", "sale_price": 35_000.0, "cost_price": 0.0, "stock": 0.0
    })).await;
    let bottle_id = bottle_p["id"].as_i64().unwrap();

    // Quy đổi 2 thùng -> 40 chai (giá vốn mỗi chai = 2*500k / 40 = 25,000)
    let (st, conv) = app.post("/api/inventory/convert", json!({
        "source_product_id": box_id,
        "dest_product_id": bottle_id,
        "source_qty": 2.0,
        "multiplier": 20.0,
        "dest_qty_actual": 40.0,
        "note": "Xẻ lẻ bán"
    })).await;
    assert_eq!(st, StatusCode::OK, "convert failed: {:?}", conv);
    let conv_id = conv["conversion"]["id"].as_i64().unwrap();
    assert_approx(get_product_stock(&app.pool, box_id).await, 8.0, "box stock after convert");
    assert_approx(get_product_stock(&app.pool, bottle_id).await, 40.0, "bottle stock after convert");
    assert_approx(get_product_cost(&app.pool, bottle_id).await, 25_000.0, "bottle cost after convert");

    // Sửa phiếu quy đổi thành 3 thùng -> 50 chai (hao hụt 10 chai => giá vốn = 1,500k / 50 = 30,000)
    let (st, upd) = app.put(&format!("/api/inventory/conversions/{}", conv_id), json!({
        "source_qty": 3.0,
        "multiplier": 20.0,
        "dest_qty_actual": 50.0,
        "note": "Sửa số thực nhận"
    })).await;
    assert_eq!(st, StatusCode::OK, "update conversion failed: {:?}", upd);
    assert_approx(get_product_stock(&app.pool, box_id).await, 7.0, "box stock after update conversion");
    assert_approx(get_product_stock(&app.pool, bottle_id).await, 50.0, "bottle stock after update conversion");
    assert_approx(get_product_cost(&app.pool, bottle_id).await, 30_000.0, "bottle cost after update conversion");

    // Xóa phiếu quy đổi -> Hoàn tồn về 10 thùng & 0 chai
    let (st, _) = app.delete(&format!("/api/inventory/conversions/{}", conv_id)).await;
    assert_eq!(st, StatusCode::OK);
    assert_approx(get_product_stock(&app.pool, box_id).await, 10.0, "box stock restored after delete conversion");
    assert_approx(get_product_stock(&app.pool, bottle_id).await, 0.0, "bottle stock restored after delete conversion");

    // Kiểm kho gửi system_stock sai từ client (999), server phải dùng tồn thật (10) -> thực tế 8 (chênh -2)
    let (st, audit) = app.post("/api/inventory/audit", json!({
        "note": "Kiểm kho cuối tuần",
        "items": [{ "product_id": box_id, "system_stock": 999.0, "actual_stock": 8.0 }]
    })).await;
    assert_eq!(st, StatusCode::OK, "audit failed: {:?}", audit);
    assert_approx(get_product_stock(&app.pool, box_id).await, 8.0, "box stock after audit");
    let recorded_disc: f64 = sqlx::query_scalar("SELECT CAST(discrepancy AS REAL) FROM inventory_audit_detail WHERE product_id = ?")
        .bind(box_id)
        .fetch_one(&app.pool)
        .await
        .unwrap();
    assert_approx(recorded_disc, -2.0, "audit discrepancy uses authoritative DB stock");

    app.cleanup().await;
}

// ============================================================================
// TEST 6: Hóa đơn hàng ngày (Daily Invoices) & Xuất hàng loạt (kể cả Khách lẻ)
// ============================================================================
#[tokio::test]
async fn test_06_daily_invoices_and_batch_sync() {
    let app = TestApp::new("06_daily_invoices").await;

    let (_, cust) = app.post("/api/partners", json!({ "name": "Anh Bình", "is_customer": true })).await;
    let cust_id = cust["id"].as_i64().unwrap();
    let (_, prod) = app.post("/api/products", json!({
        "name": "Hạt giống bắp", "unit": "Gói", "sale_price": 80_000.0, "cost_price": 50_000.0, "stock": 100.0
    })).await;
    let prod_id = prod["id"].as_i64().unwrap();

    // Đơn bán lẻ ngày 2026-05-05
    let (_, retail_ord) = app.post("/api/orders", json!({
        "partner_id": null, "type": "Sale", "payment_method": "Cash", "date": "2026-05-05 09:00:00",
        "amount_paid": 160_000.0,
        "details": [{ "product_id": prod_id, "quantity": 2.0, "price": 80_000.0 }]
    })).await;
    let retail_ord_id = retail_ord["id"].as_i64().unwrap();

    // Đơn khách có tên ngày 2026-05-05 & ngày 2026-05-06
    let (_, cust_ord_d1) = app.post("/api/orders", json!({
        "partner_id": cust_id, "type": "Sale", "payment_method": "Cash", "date": "2026-05-05 10:00:00",
        "amount_paid": 240_000.0,
        "details": [{ "product_id": prod_id, "quantity": 3.0, "price": 80_000.0 }]
    })).await;
    let cust_ord_d1_id = cust_ord_d1["id"].as_i64().unwrap();

    let (_, cust_ord_d2) = app.post("/api/orders", json!({
        "partner_id": cust_id, "type": "Sale", "payment_method": "Cash", "date": "2026-05-06 10:00:00",
        "amount_paid": 80_000.0,
        "details": [{ "product_id": prod_id, "quantity": 1.0, "price": 80_000.0 }]
    })).await;
    let cust_ord_d2_id = cust_ord_d2["id"].as_i64().unwrap();

    // Đơn nháp ngày 2026-05-05 (phải bị loại khỏi daily-invoices!)
    app.post("/api/orders", json!({
        "partner_id": cust_id, "type": "Sale", "payment_method": "Cash", "status": "Draft",
        "date": "2026-05-05 11:00:00", "amount_paid": 0.0,
        "details": [{ "product_id": prod_id, "quantity": 5.0, "price": 80_000.0 }]
    })).await;

    let (st, daily) = app.get("/api/accounting/daily-invoices?date=2026-05-05").await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(daily["summary"]["total_orders_count"].as_i64().unwrap(), 2, "Draft must be excluded from daily invoices");
    assert_approx(daily["summary"]["total_sales_amount"].as_f64().unwrap(), 400_000.0, "daily invoice total amount");

    // Xuất hóa đơn hàng loạt cho KHÁCH LẺ (partner_id = 0) ngày 2026-05-05
    let (st, _) = app.post("/api/accounting/partners/0/batch-invoice", json!({
        "date": "2026-05-05",
        "is_invoiced": true
    })).await;
    assert_eq!(st, StatusCode::OK, "Batch invoice for walk-in partner_id=0 must succeed");
    let (_, retail_check) = app.get(&format!("/api/orders/{}", retail_ord_id)).await;
    assert_eq!(retail_check["is_invoiced"].as_bool().unwrap(), true, "Retail order marked invoiced");

    // Xuất hóa đơn ngày 05 và ngày 06 cho Anh Bình, rồi HỦY riêng ngày 05 -> ngày 06 vẫn phải còn is_invoiced = true!
    app.post(&format!("/api/accounting/partners/{}/batch-invoice", cust_id), json!({ "date": "2026-05-05", "is_invoiced": true })).await;
    app.post(&format!("/api/accounting/partners/{}/batch-invoice", cust_id), json!({ "date": "2026-05-06", "is_invoiced": true })).await;
    app.post(&format!("/api/accounting/partners/{}/batch-invoice", cust_id), json!({ "date": "2026-05-05", "is_invoiced": false })).await;

    let (_, d1_check) = app.get(&format!("/api/orders/{}", cust_ord_d1_id)).await;
    let (_, d2_check) = app.get(&format!("/api/orders/{}", cust_ord_d2_id)).await;
    assert_eq!(d1_check["is_invoiced"].as_bool().unwrap(), false, "Day 1 unmarked");
    assert_eq!(d2_check["is_invoiced"].as_bool().unwrap(), true, "Day 2 must remain invoiced");

    app.cleanup().await;
}

// ============================================================================
// TEST 7: Báo cáo (KPIs, Product Sales, Partner Sales, Inventory Flow, Synthesis)
// ============================================================================
#[tokio::test]
async fn test_07_reports_kpis_profit_and_inventory_flow() {
    let app = TestApp::new("07_reports_accuracy").await;

    let (_, cust) = app.post("/api/partners", json!({ "name": "Anh Hùng", "is_customer": true })).await;
    let cust_id = cust["id"].as_i64().unwrap();
    let (_, supp) = app.post("/api/partners", json!({ "name": "NCC ABC", "is_supplier": true })).await;
    let supp_id = supp["id"].as_i64().unwrap();

    let (_, prod) = app.post("/api/products", json!({
        "name": "Phân Urê Cà Mau", "code": "URE", "unit": "Bao",
        "sale_price": 500_000.0, "cost_price": 0.0, "stock": 0.0
    })).await;
    let prod_id = prod["id"].as_i64().unwrap();

    // --- KỲ 1: Tháng 03/2026 ---
    // 1. Nhập 20 bao @ 400,000 = 8,000,000 (2026-03-05)
    app.post("/api/orders", json!({
        "partner_id": supp_id, "type": "Purchase", "payment_method": "Cash", "date": "2026-03-05 08:00:00",
        "amount_paid": 8_000_000.0,
        "details": [{ "product_id": prod_id, "quantity": 20.0, "price": 400_000.0 }]
    })).await;

    // 2. Bán khách Anh Hùng: 5 bao @ 500k = 2,500,000 (vốn 2,000,000, lãi 500,000) ngày 2026-03-10
    app.post("/api/orders", json!({
        "partner_id": cust_id, "type": "Sale", "payment_method": "Debt", "date": "2026-03-10 10:00:00",
        "amount_paid": 1_000_000.0,
        "details": [{ "product_id": prod_id, "quantity": 5.0, "price": 500_000.0 }]
    })).await;

    // 3. Bán khách lẻ: 2 bao @ 500k = 1,000,000 + 1 dịch vụ tùy biến (product_id=null) 100k (lãi 0) ngày cuối tháng 2026-03-31 20:30:00!
    app.post("/api/orders", json!({
        "partner_id": null, "type": "Sale", "payment_method": "Cash", "date": "2026-03-31 20:30:00",
        "amount_paid": 1_100_000.0,
        "details": [
            { "product_id": prod_id, "quantity": 2.0, "price": 500_000.0 },
            { "product_id": null, "product_name": "Phí giao hàng", "quantity": 1.0, "price": 100_000.0 }
        ]
    })).await;

    // 4. Khách Anh Hùng trả hàng 1 bao @ 500k = -500,000 (vốn -400,000, lãi -100,000) ngày 2026-03-20
    app.post("/api/orders", json!({
        "partner_id": cust_id, "type": "Sale", "payment_method": "Debt", "date": "2026-03-20 14:00:00",
        "amount_paid": 0.0,
        "details": [{ "product_id": prod_id, "quantity": -1.0, "price": 500_000.0 }]
    })).await;

    // 5. Đơn Nháp tháng 3 (5,000,000) -> PHẢI BỊ LOẠI KHỎI MỌI BÁO CÁO!
    app.post("/api/orders", json!({
        "partner_id": cust_id, "type": "Sale", "payment_method": "Cash", "status": "Draft",
        "date": "2026-03-25 14:00:00", "amount_paid": 0.0,
        "details": [{ "product_id": prod_id, "quantity": 10.0, "price": 500_000.0 }]
    })).await;

    // --- KỲ 2: Tháng 04/2026 (sau end_date tháng 3!) ---
    // Bán thêm 4 bao ngày 2026-04-05 -> Tồn thực tế hiện tại = 20 - 5 - 2 + 1 - 4 = 10; nhưng tồn cuối tháng 3 PHẢI LÀ 14!
    app.post("/api/orders", json!({
        "partner_id": null, "type": "Sale", "payment_method": "Cash", "date": "2026-04-05 09:00:00",
        "amount_paid": 2_000_000.0,
        "details": [{ "product_id": prod_id, "quantity": 4.0, "price": 500_000.0 }]
    })).await;

    // === ĐỐI CHIẾU BÁO CÁO THÁNG 03/2026 ===
    // Doanh thu ròng T3: 2,500k + 1,100k - 500k = 3,100,000
    // Giá vốn ròng T3: 2,000k + (800k + 100k) - 400k = 2,500,000
    // Lợi nhuận ròng T3: 3,100k - 2,500k = 600,000
    let (st, kpis) = app.get("/api/reports/kpis?start_date=2026-03-01&end_date=2026-03-31").await;
    assert_eq!(st, StatusCode::OK, "kpis: {:?}", kpis);
    assert_approx(kpis["total_revenue"].as_f64().unwrap(), 3_100_000.0, "T3 KPI total_revenue");
    assert_approx(kpis["total_profit"].as_f64().unwrap(), 600_000.0, "T3 KPI total_profit");
    assert_eq!(kpis["order_count"].as_i64().unwrap(), 3, "T3 KPI valid order count (excl Draft)");

    // Báo cáo đối tác T3: phải có cả Anh Hùng (2,000,000) và Khách lẻ (1,100,000)!
    let (st, p_sales) = app.get("/api/reports/partner-sales?start_date=2026-03-01&end_date=2026-03-31").await;
    assert_eq!(st, StatusCode::OK);
    let partners_arr = p_sales.as_array().unwrap();
    let total_partner_rev: f64 = partners_arr.iter().map(|p| p["total_revenue"].as_f64().unwrap_or(0.0)).sum();
    assert_approx(total_partner_rev, 3_100_000.0, "T3 partner-sales total revenue matches KPI (incl retail)");
    let retail_entry = partners_arr.iter().find(|p| p["id"].as_i64() == Some(0));
    assert!(retail_entry.is_some(), "Walk-in retail customer (partner_id=0) must appear in partner-sales");
    assert_approx(retail_entry.unwrap()["total_revenue"].as_f64().unwrap(), 1_100_000.0, "Retail revenue in partner-sales");

    // Báo cáo Xuất-Nhập-Tồn T3: opening = 0, import = 20, export = 6 (5 + 2 - 1), closing = 14 (truy ngược bỏ qua 4 bao bán ở T4!)
    let (st, inv_flow) = app.get("/api/reports/inventory-flow?start_date=2026-03-01&end_date=2026-03-31").await;
    assert_eq!(st, StatusCode::OK, "inv_flow: {:?}", inv_flow);
    let items = inv_flow.as_array().unwrap();
    let ure_flow = items.iter().find(|i| i["id"].as_i64() == Some(prod_id)).unwrap();
    let opening = ure_flow["openingStock"].as_f64().unwrap();
    let imp = ure_flow["importQty"].as_f64().unwrap();
    let exp = ure_flow["exportQty"].as_f64().unwrap();
    let closing = ure_flow["currentStock"].as_f64().unwrap();
    assert_approx(opening, 0.0, "T3 opening stock");
    assert_approx(imp, 20.0, "T3 import qty");
    assert_approx(exp, 6.0, "T3 export qty (net after return)");
    assert_approx(closing, 14.0, "T3 closing stock back-calculated (ignoring T4 sale)");
    assert_approx(opening + imp - exp, closing, "Inventory flow conservation equation");

    // Báo cáo Tổng hợp (Synthesis) T3 phải bao gồm đơn 20:30 ngày 2026-03-31 VÀ cả món tùy biến (Phí giao hàng 100k)!
    let (st, synth) = app.get("/api/reports/synthesis?start_date=2026-03-01&end_date=2026-03-31").await;
    assert_eq!(st, StatusCode::OK);
    let synth_total_sales: f64 = synth.as_array().unwrap().iter().map(|r| r["revenue"].as_f64().unwrap_or(0.0)).sum();
    assert_approx(synth_total_sales, 3_100_000.0, "T3 synthesis total sales matches KPI (incl evening & custom item)");

    // Dashboard stats không lỗi / panic
    let (st, dash) = app.get("/api/dashboard-stats").await;
    assert_eq!(st, StatusCode::OK, "dashboard-stats: {:?}", dash);

    app.cleanup().await;
}

// ============================================================================
// TEST 8: Khóa sổ năm (Year-End Archive) — Bất biến Công nợ, Quỹ, Ngân hàng
// ============================================================================
#[tokio::test]
async fn test_08_year_end_archive_preserves_debt_cash_and_bank() {
    let app = TestApp::new("08_year_end_archive").await;

    let (_, bank) = app.post("/api/bank-accounts", json!({
        "bank_name": "ACB", "account_number": "77776666", "balance": 2_000_000.0
    })).await;
    let bank_id = bank["id"].as_i64().unwrap();

    let (_, cust) = app.post("/api/partners", json!({ "name": "Bác Năm", "is_customer": true })).await;
    let cust_id = cust["id"].as_i64().unwrap();

    let (_, prod) = app.post("/api/products", json!({
        "name": "Thuốc sâu X", "unit": "Chai", "sale_price": 100_000.0, "cost_price": 70_000.0, "stock": 100.0
    })).await;
    let prod_id = prod["id"].as_i64().unwrap();

    // --- Giao dịch TRƯỚC mốc khóa sổ (2025-12-31) ---
    // 1. Bán nợ 1,000,000 (trả 200k cash) -> Quỹ +200k, Nợ +800k
    app.post("/api/orders", json!({
        "partner_id": cust_id, "type": "Sale", "payment_method": "Debt", "date": "2025-11-15 10:00:00",
        "amount_paid": 200_000.0,
        "details": [{ "product_id": prod_id, "quantity": 10.0, "price": 100_000.0 }]
    })).await;
    // 2. Ghi nợ nhanh +300k & Giảm nợ nhanh -100k -> Quỹ giữ nguyên 200k, Nợ +1,000k
    app.post(&format!("/api/partners/{}/quick-debt", cust_id), json!({
        "amount": 300_000.0, "date": "2025-12-01 10:00:00", "note": "Phụ phí 2025"
    })).await;
    app.post(&format!("/api/partners/{}/quick-debt", cust_id), json!({
        "amount": -100_000.0, "date": "2025-12-10 10:00:00", "note": "Giảm giá 2025"
    })).await;
    // 3. Khách chuyển khoản 250k trước cutoff -> NH 2,250k, Nợ 750k
    app.post("/api/bank-transactions", json!({
        "account_id": bank_id, "partner_id": cust_id, "amount": 250_000.0,
        "type": "Deposit", "date": "2025-12-20 10:00:00", "note": "CK 2025"
    })).await;

    // --- Giao dịch SAU mốc khóa sổ (2026-01-10) ---
    // 4. Bán nợ 500k (trả 100k cash) -> Quỹ tổng 300k, Nợ tổng 750k + 400k = 1,150k
    app.post("/api/orders", json!({
        "partner_id": cust_id, "type": "Sale", "payment_method": "Debt", "date": "2026-01-10 10:00:00",
        "amount_paid": 100_000.0,
        "details": [{ "product_id": prod_id, "quantity": 5.0, "price": 100_000.0 }]
    })).await;
    // 5. Khách chuyển khoản 150k sau cutoff -> NH tổng 2,400k, Nợ tổng 1,000k
    app.post("/api/bank-transactions", json!({
        "account_id": bank_id, "partner_id": cust_id, "amount": 150_000.0,
        "type": "Deposit", "date": "2026-01-15 10:00:00", "note": "CK 2026"
    })).await;

    // Ghi nhận số dư TRƯỚC khóa sổ
    let debt_before = get_partner_debt(&app.pool, cust_id).await;
    let (_, fund_before_v) = app.get("/api/vouchers/balance").await;
    let fund_before = fund_before_v["net_cash"].as_f64().unwrap();
    let bank_before = get_bank_balance(&app.pool, bank_id).await;

    assert_approx(debt_before, 1_000_000.0, "total debt before archive");
    assert_approx(fund_before, 300_000.0, "total cash fund before archive");
    assert_approx(bank_before, 2_400_000.0, "total bank balance before archive");

    // Xem trước khóa sổ năm 2025 -> PHẢI CHỈ TÍNH ĐẾN 2025-12-31 (Nợ = 750k, Quỹ = 200k)!
    let (st, preview) = app.get("/api/archive-preview?year=2025").await;
    assert_eq!(st, StatusCode::OK, "archive preview: {:?}", preview);
    assert_approx(preview["calculated_cash_balance"].as_f64().unwrap(), 200_000.0, "preview cash_balance as of cutoff");
    assert_approx(preview["total_receivable"].as_f64().unwrap(), 750_000.0, "preview total_receivable strictly as of cutoff");
    assert_eq!(preview["partners_with_debt"].as_i64().unwrap(), 1, "preview partners_with_debt");

    // Thực thi khóa sổ năm 2025
    let (st, exec_res) = app.post("/api/archive-year", json!({
        "year": 2025
    })).await;
    assert_eq!(st, StatusCode::OK, "archive execute: {:?}", exec_res);

    // === KIỂM TRA BẤT BIẾN SAU KHÓA SỔ ===
    let debt_after = get_partner_debt(&app.pool, cust_id).await;
    let (_, fund_after_v) = app.get("/api/vouchers/balance").await;
    let fund_after = fund_after_v["net_cash"].as_f64().unwrap();
    let bank_after = get_bank_balance(&app.pool, bank_id).await;

    assert_approx(debt_after, debt_before, "partner debt invariant after archive");
    assert_approx(fund_after, fund_before, "cash fund invariant after archive");
    assert_approx(bank_after, bank_before, "bank balance invariant after archive");

    // Kiểm tra sổ chi tiết đối tác sau khóa sổ cũng khớp 1,000,000
    let (_, ledger_after) = app.get(&format!("/api/partners/{}/ledger", cust_id)).await;
    assert_approx(ledger_after["current_balance"].as_f64().unwrap(), debt_before, "ledger invariant after archive");

    app.cleanup().await;
}

// ============================================================================
// TEST 9: Bank Notify Parser (số thập phân .00, từ khóa, UTF-8 tiếng Việt)
// ============================================================================
#[test]
fn test_09_bank_notify_parser_edge_cases() {
    use backend_rust::routes::bank_notify::parse_account_number;

    // Đảm bảo không panic UTF-8 khi có ký tự tiếng Việt có dấu trước chữ "tk"
    let acc1 = parse_account_number("Thông báo biến động số dư tài khoản TK 0987654321 +1,500,000.00 VND lúc 28-12-2026");
    assert_eq!(acc1.as_deref(), Some("0987654321"));

    let acc2 = parse_account_number("Số dư mới tài khoản ĐỒNG THÁP STK: 190388889999 +250,000 VND");
    assert_eq!(acc2.as_deref(), Some("190388889999"));
}

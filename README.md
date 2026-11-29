<div align="center">

# 🌿 LyangPOS

**Hệ thống Quản lý Bán hàng (POS) & ERP Vật tư Nông nghiệp hiệu năng cao**

[![Rust](https://img.shields.io/badge/Backend-Rust%20%2B%20SQLite%20WAL-orange?style=for-the-badge&logo=rust)](backend-rust)
[![React](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-61DAFB?style=for-the-badge&logo=react)](frontend)
[![TailwindCSS](https://img.shields.io/badge/UI-Tailwind%20CSS%20%2B%20Framer%20Motion-38B2AC?style=for-the-badge&logo=tailwind-css)](frontend)
[![Platform](https://img.shields.io/badge/Platform-Windows-0078D6?style=for-the-badge&logo=windows)](#cài-đặt--chạy-ứng-dụng)

</div>

---

## ✨ Tính năng nổi bật

- **🛒 Bán hàng (POS) & Nhập hàng tốc độ cao**:
  - Hỗ trợ phím tắt thao tác nhanh (`F1`, chuyển đơn, xem nhanh đơn trước/sau).
  - Thanh toán linh hoạt: **Tiền mặt**, **Ghi nợ**, tự động tính công nợ trước/sau đơn.
  - **Nhắc chở phân** tự động khi đơn có mặt hàng phân bón, xem nhanh **lợi nhuận đơn** ngay trên màn hình bán.
  - Soạn hàng, in hóa đơn tùy chỉnh mẫu (`PrintTemplate`, `InvoiceDesigner`) và xuất phiếu.
- **📦 Kho hàng & Sản phẩm**:
  - Quản lý danh mục sản phẩm, tra cứu **Hoạt chất / Thành phần**, quy đổi đơn vị (`StockConversion`).
  - Kiểm kho nhanh (`InventoryAudit`), tạo & in mã vạch (`BarcodeGenerator`).
- **🤝 Đối tác & Công nợ**:
  - Quản lý Khách hàng / Nhà cung cấp, lịch sử giao dịch, sổ công nợ chi tiết, phiếu thu/chi (`CashVoucher`) và chăm sóc khách hàng.
- **📊 Báo cáo & Dashboard**:
  - Thống kê doanh thu, lợi nhuận theo ngày/tháng/năm, lịch sử hóa đơn trực quan.
- **🎨 Giao diện & Trải nghiệm (UI/UX)**:
  - Hỗ trợ **Light / Dark mode**, chế độ **Anime / Manga (Sakuga VFX)** với 9 kiểu nền giấy, tùy chỉnh màu & độ dày viền, Mascot tương tác và màn hình chờ (`Screensaver`).

---

## 🛠️ Công nghệ sử dụng

- **Backend**: Rust (`backend-rust/`), SQLite (WAL mode)
- **Frontend**: React, Vite, Tailwind CSS, Framer Motion, Lucide Icons, Chart.js
- **Hệ điều hành hỗ trợ**: Windows

---

## 🚀 Cài đặt & Chạy ứng dụng

### Yêu cầu
- **Node.js** 18+
- **Rust & Cargo** (stable)

### 1. Chạy Backend (Rust)

```bash
cd backend-rust
cargo run --release
```

### 2. Chạy Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

- Giao diện dev chạy tại `http://localhost:5173`.
- Build production cho Windows:

```bash
cd frontend
npm run build
```

---

## 📁 Cấu trúc thư mục

```text
LyangPOS_final/
├── backend-rust/          # API Server viết bằng Rust + SQLite WAL
│   └── src/routes/        # Các route xử lý POS, kho, đối tác, sự kiện
├── frontend/              # Ứng dụng React + Vite + Tailwind CSS
│   └── src/
│       ├── components/    # Modal, POS/Purchase bubbles, Mascot, SakugaVFX
│       ├── pages/         # Dashboard, POSnew, Purchase, Products, Reports...
│       └── lib/           # Tiện ích, cấu hình icon, hiệu ứng SakugaVFX
└── README.md
```

# LyangNotify (Android App báo biến động số dư về LyangPOS)

Ứng dụng Android gọn nhẹ (~2–3MB), hoàn toàn **0đ**, lắng nghe thông báo biến động số dư từ app ngân hàng Việt Nam (LPBank, Vietcombank, MB Bank, BIDV, Agribank, Techcombank, VietinBank, ACB, VPBank, TPBank, Sacombank, MoMo, ZaloPay...) và tự động gửi `HTTP POST` về máy tính chạy **LyangPOS** qua mạng Wi-Fi nội bộ.

## Cách tải file `.apk` tự động qua GitHub Actions
1. Push mã nguồn lên GitHub.
2. Vào tab **Actions** → chọn workflow **Build LyangNotify Android APK** (có thể bấm **Run workflow** để build bất cứ lúc nào).
3. Đợi ~2 phút build xong → tải artifact **LyangNotify-Android-APK** → giải nén lấy `app-debug.apk` và cài lên điện thoại Android.

## Cách ghép nối với LyangPOS (chỉ 30 giây)
1. Điện thoại Android và máy tính LyangPOS kết nối **cùng mạng Wi-Fi**.
2. Trên máy tính mở **LyangPOS → Cài đặt → Báo Biến Động Số Dư Tự Động (App LyangNotify)**.
3. Trên điện thoại mở **LyangNotify**:
   - Bấm **Cấp quyền đọc TB** → bật cho **LyangNotify**.
   - Bấm **Chạy nền 24/7** → chọn Cho phép (để Android không tự tắt app khi khóa màn hình).
   - Bấm **Quét mã QR ghép nối từ LyangPOS** và quét mã QR trên màn hình máy tính.
4. Bấm **Gửi thử (Test)** — máy tính LyangPOS sẽ kêu *"Ting-ting"* và đọc giọng nói số tiền ngay!

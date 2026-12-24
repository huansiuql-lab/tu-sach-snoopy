# Tủ Sách Nhà Snoopy (Shared Bookshelf)

Hệ thống quản lý tủ sách dùng chung cho 2 người trở lên, kết hợp **Google Sheets** làm kho dữ liệu đồng bộ 2 chiều và **Web App tĩnh** chủ đề Snoopy (Peanuts).

## Cấu trúc thư mục

```text
Tu sach/
├── index.html                  # Giao diện chính Web App
├── css/style.css               # Thiết kế Peanuts Comic Theme
├── js/
│   ├── config.js               # Cấu hình trạng thái & 6 cuốn sách mẫu
│   ├── api.js                  # Lớp đồng bộ Local Demo / Google Sheets 2 chiều
│   └── app.js                  # Logic kệ sách, mượn-trả, review, ngân sách, thành viên
├── google-sheets/
│   ├── Code.gs                 # Mã Google Apps Script (tự tạo 4 sheet + API)
│   └── books_sample.csv        # Dữ liệu mẫu định dạng CSV
└── README.md                   # Hướng dẫn thiết lập nhanh
```

## Thiết lập nhanh (5 phút)

### Bước 1: Dùng thử ngay trên máy
Mở trực tiếp file `index.html` bằng trình duyệt (Chrome/Edge/Safari). Ứng dụng chạy ngay ở **Chế độ Demo (Local)** với 6 cuốn sách mẫu đủ 3 trạng thái (*Đang đọc*, *Đã đọc*, *Sắp mua*) và đủ 3 định dạng (*Sách giấy*, *Ebook*, *Truyện tranh*).

### Bước 2: Kết nối Google Sheets để 2+ người đồng bộ thực tế
1. Tạo một file **Google Sheets** trống trên Google Drive.
2. Vào menu **Tiện ích mở rộng (Extensions)** → **Apps Script**.
3. Xóa mã mặc định, dán toàn bộ nội dung file `google-sheets/Code.gs` vào và nhấn **Lưu (Ctrl+S)**.
   - Nếu muốn bảo vệ quyền ghi bằng mật khẩu chung, điền chuỗi vào biến `SHARED_PIN` ở đầu file `Code.gs`.
4. Trên thanh công cụ Apps Script, chọn hàm **`setupSheets`** và nhấn **Chạy (Run)** (cấp quyền cho tài khoản Google ở lần chạy đầu tiên). Hệ thống sẽ tự tạo 4 sheet chuẩn: `Dashboard`, `Books`, `Reading_Log`, `Members`.
5. Nhấn **Triển khai (Deploy)** → **Triển khai mới (New deployment)** → chọn loại **Ứng dụng web (Web app)**:
   - Thực thi với tư cách: **Tôi (Me)**
   - Ai có quyền truy cập: **Bất kỳ ai (Anyone)**
6. Sao chép **URL ứng dụng web** (`https://script.google.com/macros/s/.../exec`).
7. Mở Web App `index.html` → nhấn **⚙ Cài đặt** → dán URL (và mã PIN nếu có) → nhấn **Lưu & Kết nối**.

### Bước 3: Đưa lên GitHub Pages & Mời thành viên 1 chạm
1. Tạo repository mới trên GitHub và tải toàn bộ thư mục `Tu sach` lên nhánh `main`.
2. Vào **Settings** → **Pages** → chọn **Deploy from a branch** → nhánh `main` (`/root`) → **Save**.
3. Mở link GitHub Pages → vào **⚙ Cài đặt** → nhập URL Apps Script (và mã PIN) → bấm **🔗 Sao chép Link mời** gửi cho thành viên khác. Người nhận chỉ cần bấm link là tự kết nối ngay với Google Sheets.

## Tính năng V2 nổi bật
- **Tìm sách tự động (Auto-Fill):** Gõ tên sách hoặc mã vạch ISBN trong cửa sổ *Thêm sách* → tự điền Tên, Tác giả, Ảnh bìa thật và Thể loại chuẩn qua Google Books API.
- **Cập nhật tiến độ 1 chạm:** Thanh kéo tiến độ & nút `+10% / +25%` ngay trong chi tiết sách, kèm dải trạng thái đọc riêng từng thành viên.
- **Trích dẫn mỗi ngày & Nhật ký nhóm:** Tự hiển thị trích dẫn từ kho sách đã đọc và tab **📜 Nhật ký nhóm** theo dõi toàn bộ hoạt động mượn–trả, đánh giá.
- **Kiểm soát Ngân sách:** Tab **💰 Ngân sách** theo dõi hạn mức chi tiêu, phân bổ chi theo từng thành viên / *Sách Chung*, và giỏ Wishlist ưu tiên Cao.
- **Chống trùng ID & Bảo mật PIN:** Mã sách duy nhất theo thời gian (`BK-YYMMDD-XXXX`), gửi PIN trong body `POST` thay vì URL, và xác nhận ghi Google Sheets trước khi chốt dữ liệu cục bộ.

## Tùy biến & Mở rộng
- **Thêm thành viên thứ 3, 4...:** Vào **⚙ Cài đặt** → mục **Thành viên tủ sách** → gõ tên và nhấn **Thêm** (tự đồng bộ sang sheet `Members`).
- **Chèn ảnh Snoopy cá nhân:** Vào **⚙ Cài đặt** → dán URL ảnh hoặc đường dẫn ảnh nội bộ (VD: `assets/snoopy.png`) vào ô **URL ảnh Snoopy cá nhân**.
- **Sao lưu định kỳ:** Nhấn **Xuất JSON** hoặc **Xuất CSV** trong mục **⚙ Cài đặt**, hoặc tải bản sao trực tiếp từ Google Sheets.

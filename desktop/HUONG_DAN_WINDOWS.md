# Hướng dẫn đóng gói và cài đặt Lịch Việt & Chấm Công trên Windows

## 1. Dành cho người dùng cuối (Không cần biết kỹ thuật hay cài Node.js)

- **Cách A (File cài đặt `.exe`):** Chạy file `Lich-Viet-Cham-Cong-Setup-1.0.0.exe` -> bấm Next -> Install, hoặc mở thẳng file `Lich-Viet-Cham-Cong-Portable.exe` không cần cài đặt.
- **Cách B (Cài qua Edge/Chrome trong 10 giây):** Mở link web của ứng dụng bằng Microsoft Edge hoặc Google Chrome -> bấm **Cài đặt ứng dụng lên máy**. Để tự khởi chạy cùng Windows, mở `edge://apps` -> Chi tiết ứng dụng -> bật **Tự động khởi động khi bạn đăng nhập vào thiết bị**.

## 2. Dành cho người đóng gói ra file `.exe` từ mã nguồn

Chạy file **`desktop/Dong_Goi_Windows.bat`** (đặt tại thư mục gốc của mã nguồn) hoặc chạy lệnh sau trong PowerShell / CMD:

```bat
npm install --legacy-peer-deps
npm run build
cd desktop
npm install --legacy-peer-deps
npm run build:win
```

Sau khi chạy xong, mở thư mục **`desktop\release\`** sẽ có 2 file để gửi cho mọi người:
1. `Lich-Viet-Cham-Cong-Setup-1.0.0.exe` — Bộ cài đặt chuẩn Windows (tự tạo shortcut Desktop, Start Menu, tự chạy ngầm cùng Windows).
2. `Lich-Viet-Cham-Cong-Portable.exe` — File chạy trực tiếp 1-click không cần cài đặt.

## 3. Đóng gói tự động miễn phí bằng GitHub Actions

Nếu đẩy mã nguồn lên GitHub, workflow `.github/workflows/build-windows.yml` đã được cấu hình sẵn để tự động build ra 2 file `.exe` trên máy chủ Windows của GitHub, bạn chỉ việc vào tab **Actions** tải về gửi cho người dùng khác.

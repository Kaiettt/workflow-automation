# Kết quả kiểm thử tràn ngang

Chạy `node scripts/check-responsive-layout.mjs` từ `frontend`. Có thể đặt biến `CHROME_BIN` nếu Chrome được cài ngoài đường dẫn mặc định.

| Kịch bản | Trước khi sửa | Sau khi sửa |
| --- | --- | --- |
| RESP-LOGIN | Không tái hiện lỗi cũ. Hộp thoại và nút gửi vừa khung ở cả ba kích thước. | Kiểm tra hồi quy đạt ở 360, 768 và 1280 px. |
| RESP-HISTORY | Ở 360 px, nội dung rộng 371 px trong vùng hiển thị 345 px. Nút lịch sử có mã UUID dài bị tràn. | Giới hạn chiều rộng hàng và cho mã xuống dòng. Ở 360 px, nội dung vừa 345/345 px. Nút vừa khung ở cả ba kích thước. |

Ca Chrome dùng trang frontend thật với lịch sử thực thi giả lập và không cần PostgreSQL hay Redis. Ba bộ Vitest liên quan đạt 11/11 ca. Lỗi tái hiện được ghi ở [GitHub Issue #137](https://github.com/Kaiettt/workflow-automation/issues/137).

`npm run lint` và `npm run build` đạt. Build bao gồm `tsc -b`. Lint ghi nhận ba cảnh báo từ thư mục báo cáo coverage và Vite ghi nhận cảnh báo kích thước bundle.

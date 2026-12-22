# Sửa lỗi kiểm thử nghiệm thu

Phạm vi đã xác nhận gồm GitHub Issues #105–#110. Giữ hành vi hiện tại khi người dùng không áp dụng bộ lọc lịch sử.

| Kịch bản | Given | When | Then |
| --- | --- | --- | --- |
| AC-105 | Có phiên đăng nhập hợp lệ | Người dùng đăng xuất | Phiên trên trình duyệt được xóa và máy chủ từ chối làm mới phiên đã đăng xuất. |
| AC-106 | Bản nháp mở trong trình thiết kế | Người dùng di chuyển hoặc thu phóng canvas, rồi mở lại hoặc khôi phục bản đã lưu | Bản nháp lưu đúng viewport và trình thiết kế hiển thị viewport đã lưu. Bản cũ thiếu viewport vẫn mở được. |
| AC-107 | Catalog có nhóm Điều kiện | Người dùng tìm `Điều kiện` | Sidebar trả các nút hiển thị trong nhóm, gồm Bộ lọc. |
| AC-108 | Schema có trường bắt buộc và trường tùy chọn | Người dùng mở bảng thuộc tính | Trường bắt buộc có dấu `*` và thông tin trợ năng. Trường tùy chọn giữ nhãn hiện tại. |
| AC-109 | Lịch sử workflow chứa nhiều trạng thái | Người dùng lọc `FAILED` | API lọc dữ liệu của chủ sở hữu trước khi phân trang và giao diện chỉ hiển thị lượt `FAILED`. |
| AC-110 | Lịch sử workflow có lượt chạy trong và ngoài khoảng thời gian | Người dùng đặt mốc lọc | API lọc theo thời điểm vào hàng đợi với cận đầu bao gồm, cận cuối loại trừ. Khoảng sai thứ tự bị từ chối. |

Kiểm thử hồi quy qua API đăng xuất và lịch sử. Dùng kiểm thử thành phần hoặc hook cho thư viện nút, bảng thuộc tính, lưu bản nháp và bộ lọc giao diện.

[Thiết kế](design.md) mô tả ranh giới lưu trữ và hợp đồng API.

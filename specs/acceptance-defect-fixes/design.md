# Thiết kế

## Phiên đăng nhập

`POST /api/auth/logout` dùng `JwtAuthGuard` và trả HTTP 204. Backend tăng phiên bản phiên và ghi yêu cầu dọn refresh token trong cùng giao dịch PostgreSQL. Điều kiện cập nhật dựa trên phiên bản đã xác thực. Máy chủ từ chối phiên cũ ngay sau giao dịch, kể cả trong lúc hàng đợi dọn dữ liệu Redis chưa xử lý xong.

Thao tác xoay refresh token dùng cập nhật có điều kiện trong Redis để một yêu cầu đến muộn không ghi đè phiên mới. Trình duyệt xóa phiên cục bộ khi yêu cầu đăng xuất kết thúc và thông báo nếu máy chủ chưa xác nhận thu hồi. Nếu một phiên khác đã bắt đầu trong lúc chờ, phản hồi đăng xuất cũ không xóa phiên đó.

## Trình thiết kế

Trình thiết kế lưu viewport khi dừng thao tác pan hoặc zoom, dùng viewport của bản nháp khi khởi tạo canvas và đặt lại vị trí ngay khi khôi phục. Bản nháp cũ thiếu viewport tiếp tục dùng chế độ fit view khi mở. Hook lưu bản nháp tuần tự hóa cả nút, cạnh và viewport trong cùng snapshot.

## Lịch sử thực thi

`GET /api/executions` nhận thêm ba tham số tùy chọn `status`, `from`, `to`. Hai mốc so sánh với `queuedAt`. Frontend gửi mốc ISO theo UTC và dùng bộ lọc trong khóa bộ nhớ đệm. API áp dụng các điều kiện trong truy vấn theo chủ sở hữu trước khi phân trang và giữ cấu trúc phản hồi hiện tại.

# Thiết kế

## Xuất bản

Repository tạo snapshot phiên bản và cập nhật con trỏ phiên bản hiện hành trong cùng giao dịch. Ràng buộc số phiên bản duy nhất của PostgreSQL vẫn là điểm quyết định. Lỗi tranh số được chuyển thành HTTP 409, các lỗi lưu trữ khác tiếp tục đi qua đường xử lý lỗi hiện có. Handler chỉ phát sự kiện sau khi giao dịch hoàn thành.

## Lưu bản nháp

Autosave ghi nhận snapshot đã lưu và giữ lại chỉnh sửa trên canvas khi máy chủ trả lỗi. Khi phát hành hoặc điều hướng trong trình thiết kế, màn hình chờ thao tác lưu cần thiết và báo lỗi nếu không xác nhận được bản đã lưu. Trong lúc chờ, trình thiết kế tạm khóa thao tác sửa để snapshot dùng cho hành động không bị thay thế giữa chừng.

## Hiển thị trạng thái

Thông báo thành công sao chép gắn với mã lượt thực thi. Luồng theo dõi chỉ hiện trạng thái kết nối khi đã chọn lượt chạy. Màn hình phân biệt kết quả rỗng hợp lệ với lỗi truy vấn và dùng trạng thái kích hoạt thực tế để gắn nhãn cho phiên bản.

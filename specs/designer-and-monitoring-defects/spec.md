# Sửa lỗi trình thiết kế và giám sát

Phạm vi đã xác nhận gồm GitHub Issues #111–#122. Sửa lỗi xuất bản và lưu bản nháp trước các lỗi hiển thị.

| Kịch bản | Given | When | Then |
| --- | --- | --- | --- |
| AC-111 | Hai yêu cầu chọn cùng số phiên bản | Cả hai cố xuất bản | Một yêu cầu thành công, yêu cầu tranh chấp nhận HTTP 409. Chỉ phiên bản đã lưu mới trở thành phiên bản hiện hành. |
| AC-112 | Canvas có bản nháp đang chỉnh sửa | Lưu bản nháp thất bại khi bấm Phát hành | Không gửi yêu cầu xuất bản. Canvas giữ nội dung và báo lỗi lưu. |
| AC-113 | Canvas có thay đổi đang chờ | Bấm Quay lại hoặc Xem và chạy phiên bản | Chỉ chuyển trang sau khi lưu thành công. Nếu lưu lỗi, giữ canvas để thử lại. |
| AC-114 | Trình duyệt từ chối clipboard | Sao chép mã lượt chạy | Hiển thị lỗi và không hiện dấu thành công. |
| AC-115 | Lượt A vừa được sao chép | Chuyển sang lượt B | Không hiện xác nhận đã sao chép cho mã B. |
| AC-116 | Lượt đã hủy trước lúc bắt đầu | Xem kết quả lượt chạy | Hiển thị lượt đã hủy và chưa bắt đầu. Thời lượng chưa có hiển thị dấu gạch ngang. |
| AC-117 | Truy vấn lịch sử phiên bản lỗi | Mở lịch sử | Hiển thị lỗi tải và nút thử lại. |
| AC-118 | Truy vấn URL webhook lỗi | Xem thuộc tính nút | Hiển thị lỗi tải URL và cho thử lại. |
| AC-119 | Truy vấn trạng thái kích hoạt lỗi | Xem thông tin trigger | Hiển thị trạng thái chưa xác định do lỗi tải. |
| AC-120 | Chưa chọn lượt chạy | Mở chi tiết phiên bản | Không hiện thông báo mất kết nối theo dõi. |
| AC-121 | Truy vấn lịch sử lượt chạy lỗi | Mở chi tiết phiên bản hoặc áp dụng bộ lọc | Hiển thị lỗi tải lịch sử và cho thử lại. |
| AC-122 | Có phiên bản phát hành hiện hành | Workflow đang tắt hoặc bản khác đang lắng nghe | Chỉ dùng nhãn Đang hoạt động khi phiên bản đang hoạt động thực sự. |

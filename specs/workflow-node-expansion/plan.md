# Kế hoạch triển khai

[Phạm vi](spec.md) · [Thiết kế](design.md) · [Công việc](task.md)

Đã thống nhất chia ba đợt. Chỉ bắt đầu viết mã sau khi duyệt hiểu biết chung theo docs/workflow-coding.md. Mỗi lát cắt gồm schema, thực thi, giao diện, bản mẫu và kiểm thử tương ứng. Làm Red → Green → Refactor cho từng hành vi.

## Đợt 1 — Hai node mới và mở rộng Google Sheets

1. Ghi nhận hành vi bản cũ bằng fixture workflow đã xuất bản. Chạy lại với dữ liệu rỗng và hai hàng. Kiểm tra seed lặp, vòng lưu cấu hình, khả năng resolver theo từng mục và cách lưu tiến độ khi bước thất bại.
2. Tách mảng rồi Loại trùng. Xác nhận nguồn qua lịch sử và biểu thức ở bước kế tiếp. Chạy mẫu webhook chỉ tới bước xem dữ liệu trước khi mở ghi.
3. Thêm bộ chọn thao tác và Tìm hàng với quyền đọc hiện tại. Dùng IF kiểm chứng trường hợp không khớp vẫn có đầu ra. Bắt buộc chọn khóa duy nhất khi trùng.
4. Hoàn thành cấp quyền ghi và cơ chế đối soát kết quả từng mục, sau đó mở Thêm hàng rồi Cập nhật hàng. Chạy trên tệp thử riêng, kiểm tra ô không ánh xạ và trường hợp mất kết nối. Nếu quyền ghi chưa sẵn sàng chỉ phát hành chức năng đọc và biến đổi đã kiểm chứng.
5. Kiểm tra U02 và U03 bằng dịch vụ giả, sau đó smoke có kiểm soát với tài khoản thử. Chỉ mở ghi khi lịch sử phân biệt thành công, chưa rõ và chưa chạy. Đối soát thủ công trước khi chạy lại. Theo dõi số lần lỗi quyền, trùng khóa và ghi chưa rõ, không gắn giá trị khách vào nhãn đo lường.

## Đợt 2 — Hợp nhất

Chốt hợp đồng cổng đích và nguồn kép trước. Làm lát cắt lưu hai dây → ghép trái → ghép chỉ giữ khớp → lịch sử. Chạy hồi quy IF, Switch và đồ thị nhiều cạnh cũ. Điều kiện phát hành là kết quả không phụ thuộc thứ tự nối dây hoặc thứ tự duyệt hai nhánh.

## Đợt 3 — Chờ

Chốt giới hạn, thời gian giữ dữ liệu, hủy, quota và webhook trước migration. Triển khai đọc trạng thái mới ở mọi consumer trước khi cho phép tạo Wait. Kiểm thử restart với PostgreSQL và Redis thật ở môi trường thử. Bật thử sau khi chứng minh phục hồi được khi mất job, job trùng và hủy cạnh tranh.

## Rút lại và mở rộng sau

Ẩn lựa chọn mới và chặn xuất bản mới trước khi gỡ hỗ trợ runtime. Giữ khả năng chạy phiên bản đã lưu. Không đổi thao tác không nhận diện thành đọc. Với sự cố ghi, ngừng nhận ghi mới, thống kê mục cần kiểm tra và đối soát trên bảng thử. Không tự xóa hàng. Với Wait, ngừng tạo checkpoint mới và xử lý hết lượt tồn trước khi hạ phiên bản.

Thử lại theo bước, nhánh lỗi, chia lô, quy trình con, phê duyệt, trigger Gmail, Telegram và Slack thuộc danh sách khảo sát tiếp. Cần spec riêng trước triển khai. Ưu tiên thử lại cho thao tác đọc có giới hạn và xử lý 429 trước khi cân nhắc tác vụ có tác dụng phụ.

# Khảo sát mở rộng danh mục bước FlowPilot

## Khoảng trống trong danh mục

FlowPilot có kích hoạt thủ công, theo lịch, webhook và Messenger. Danh mục hiện có các bước lọc, IF, Switch, sửa trường, gom dữ liệu, HTTP Request, đọc hàng Google Sheets, gửi Gmail, LLM, bộ nhớ hội thoại và tác vụ Messenger. Khoảng trống dễ thấy là ghi lại kết quả, xử lý mảng lồng, kết hợp dữ liệu theo khóa và phục hồi khi dịch vụ ngoài trả lỗi. [Danh mục mặc định](../../monolith-backend/prisma/seed-mvp.ts), [gói HTTP](../../monolith-backend/libs/apps/src/http/http.package.ts), [gói Messenger](../../monolith-backend/libs/apps/src/messenger/messenger.package.ts).

## Đối chiếu và tín hiệu từ người dùng

- Zapier hướng dẫn tìm bản ghi theo giá trị rồi cập nhật, cho phép tạo hàng nếu chưa tồn tại. Make có mô-đun thêm, tìm và cập nhật hàng. Một người dùng Zapier mô tả trường hợp cần cập nhật theo email hoặc tạo mới nếu chưa tìm thấy. [Zapier](https://help.zapier.com/hc/en-us/articles/8495978803213-Find-and-update-spreadsheet-rows-in-Google-Sheets-on-Zapier), [Make](https://apps.make.com/rows), [Zapier Community](https://community.zapier.com/how-do-i-3/add-or-update-row-in-google-sheets-18283).
- n8n làm rõ khác biệt giữa tách mảng thành mục và xử lý có kiểm soát theo lô. Người dùng đã xây luồng đọc Google Sheets, gọi API, chờ để tránh giới hạn tốc độ rồi cập nhật hàng, nhưng gặp khó khăn khi tham chiếu mục hiện tại. [Ví dụ chính thức n8n](https://n8n.io/workflows/2896-n8n-for-beginners-looping-over-items/), [n8n Community](https://community.n8n.io/t/loop-over-items-repeats-the-first-item-many-times/265286).
- Make có Retry để lưu trạng thái của lượt chạy chưa hoàn tất và thử lại. Trong một trao đổi trên n8n Community, người dùng hỏi về cách tiếp tục xử lý một lô sau lỗi HTTP 429, và phản hồi mô tả cách lưu trạng thái từng hàng để chạy lại có chọn lọc. [Make Retry](https://help.make.com/retry-error-handler), [n8n Community](https://community.n8n.io/t/question-on-loop-over-item-node/309860).
- Một người dùng Make báo trường hợp Tìm hàng → Iterator → Cập nhật hàng bị thiếu số hàng. Bước Tìm hàng của FlowPilot nên trả định danh để truyền thẳng vào bước Cập nhật, kèm ví dụ đi dây. [Make Community](https://community.make.com/t/update-a-row-after-search-rows-iterator-throws-missing-rownumber-error/104127).

Đây là các trường hợp công khai minh họa nhu cầu, chưa phải số liệu nhu cầu hay phản hồi từ khách hàng FlowPilot.

## Thứ tự đề xuất

| Ưu tiên | Bước hoặc khả năng | Bài toán mở thêm | Điều kiện triển khai |
|---|---|---|---|
| 1 | Google Sheets — Tìm hàng, Thêm hàng, Cập nhật hàng | Lưu khách hàng từ Messenger, ghi tiến độ gửi email, đồng bộ đơn theo mã | Kiểm tra quyền Google Sheets cần cấp thêm. Tra cứu theo cột và giá trị cụ thể. Xác định cách báo không tìm thấy và khi có nhiều hàng trùng. Sau đó mới cân nhắc thao tác thêm hoặc cập nhật gộp. |
| 2 | Tách mảng và loại trùng trong một lượt chạy | Tách các sản phẩm trong webhook thành từng mục, loại sự kiện trùng theo mã trước khi ghi | Xây trên mô hình mục hiện có. Giữ thứ tự và dữ liệu nguồn, có hành vi rõ ràng với khóa trống. Loại trùng qua nhiều lượt cần lưu trạng thái riêng. |
| 3 | Hợp nhất theo khóa | Ghép danh sách đơn với khách hàng hoặc ghép kết quả từ hai nguồn | Bắt đầu với hai đầu vào, ghép theo đúng khóa, định nghĩa rõ khóa trùng, hàng không khớp và thời điểm mỗi nhánh được coi là hoàn tất. |
| 4 | Cấu hình thử lại, nhánh lỗi và dừng có thông báo | Xử lý 429/5xx, ghi lỗi vào bảng, thông báo đội vận hành | Tách lỗi tạm thời khỏi lỗi dữ liệu, giới hạn số lần thử. Gửi email và thêm hàng cần cơ chế chống lặp trước khi thử lại. |
| 5 | Chờ bền vững, xử lý theo lô | Nhắc lại sau một ngày, đồng bộ hàng loạt có giới hạn tốc độ | Dùng hàng đợi và lưu trạng thái để tiếp tục sau khi ứng dụng khởi động lại. Cần chính sách hủy, giới hạn song song và quản lý phiên bản đang chạy. |
| 6 | Chạy quy trình con, trigger Gmail, Slack hoặc Telegram, bước phê duyệt | Tái sử dụng quy trình, nhận email đầu vào, tiếp nhận cảnh báo và duyệt ngoại lệ | Chọn bộ kết nối tiếp theo dựa trên ca sử dụng FlowPilot. Quy trình con cần định nghĩa đầu vào/đầu ra và kiểm soát đệ quy. |

Đợt đầu nên đi kèm hai mẫu có thể chạy từ đầu đến cuối: **Messenger → phân loại khách → tìm/thêm/cập nhật Google Sheets**, và **Webhook đơn hàng → tách sản phẩm → loại trùng → ghi Sheets → gửi Gmail**. Theo dõi tỷ lệ cấu hình thành công và chạy thành công trên các mẫu để xác nhận ưu tiên trước khi mở rộng danh mục.

OAuth hiện xin quyền Sheets chỉ đọc. Kết nối hiện có cần luồng cấp lại quyền khi người dùng chọn thao tác ghi. [Cấu hình Google OAuth](../../monolith-backend/libs/integrations/src/infrastructure/services/google-oauth.service.ts).

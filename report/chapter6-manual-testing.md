# Kiểm thử thủ công CrabFlowPilot

## Phạm vi và môi trường

Tài liệu tổng hợp các kịch bản kiểm thử thủ công có kết quả ghi nhận. Các ca MT-01 đến MT-09 được đối chiếu từ báo cáo tuần 7 và tuần 8. Các ca MT-10 đến MT-23 được thực hiện bổ sung trên bản mã nguồn local tại commit `534e359`, với PostgreSQL và Redis tạm thời và tài khoản mẫu. Thời điểm lần chạy bổ sung theo log máy chủ là ngày 20/12/2026 UTC.

Các ca bổ sung được thực hiện bằng cách gửi từng yêu cầu qua PowerShell và trực tiếp đối chiếu phản hồi với kết quả mong đợi. PowerShell được dùng làm HTTP client. Các ca này không thuộc bộ test chạy tự động. Công cụ điều khiển trình duyệt không khởi tạo được trong phiên này. Minh chứng giao diện trực tiếp của các ca MT-01 đến MT-06 lấy từ báo cáo tuần 7.

## Bảng kết quả

| Nhóm | Số ca có kết quả | Đạt | Không đạt | Tự động hóa |
| --- | ---: | ---: | ---: | ---: |
| Nghiệm thu ghi nhận trong báo cáo tuần 7–8 | 9 | 9 | 0 | 0% |
| Kiểm thử thủ công bổ sung qua HTTP local | 14 | 13 | 1 | 0% |
| **Tổng cộng** | **23** | **22** | **1** | **0%** |

## Các ca đã ghi nhận trong báo cáo tuần

| Mã | Yêu cầu liên quan | Các bước thực hiện và kết quả mong đợi | Kết quả ghi nhận |
| --- | --- | --- | --- |
| MT-01 | US-12, BR-05 | Thêm một nút xử lý mà không có nút kích hoạt rồi bấm xuất bản. Hệ thống phải chặn xuất bản và chỉ ra lỗi thiếu trigger. | **Đạt.** Giao diện báo quy trình phải có ít nhất một trigger. |
| MT-02 | US-12, BR-05 | Tạo quy trình chỉ có Manual Trigger rồi bấm xuất bản. Hệ thống phải báo thiếu bước xử lý. | **Đạt.** Giao diện báo quy trình phải có ít nhất một action. |
| MT-03 | US-12, BR-05 | Thêm các nút đọc bảng tính và gửi email. Bỏ trống Spreadsheet ID và địa chỉ người nhận rồi yêu cầu xuất bản. Hệ thống phải chỉ ra các trường còn thiếu. | **Đạt.** Hộp thoại nhóm lỗi theo hai nút và xác định đúng hai trường. |
| MT-04 | US-12, BR-05 | Tạo một chuỗi có trigger, thêm một nút LLM đứng riêng rồi bấm xuất bản. Hệ thống phải chặn nút không nối với trigger. | **Đạt.** Nút LLM được đánh dấu lỗi và hiển thị nguyên nhân. |
| MT-05 | US-12 | Trong hộp thoại kiểm tra xuất bản, chọn lỗi của nút Google Sheets. Giao diện phải chuyển đến đúng nút và mở cấu hình liên quan. | **Đạt.** Canvas chuyển đến nút và mở trường Spreadsheet ID. |
| MT-06 | US-12, BR-06 | Bổ sung cấu hình bắt buộc và kết nối đầy đủ các nút. Xuất bản quy trình và kiểm tra phiên bản hiện hành. | **Đạt.** Hệ thống tạo phiên bản mới, cập nhật phiên bản hiện hành và xóa lỗi trên bản nháp. |
| MT-07 | US-16, US-17 | Kết nối Fanpage thử. Gửi câu hỏi đầu tiên và câu hỏi tiếp nối cho chatbot. Bot phải phản hồi và giữ ngữ cảnh giữa hai lượt. | **Đạt theo báo cáo tuần.** Bot trả lời, cung cấp nút trả lời nhanh và dùng đúng ngữ cảnh câu hỏi trước. |
| MT-08 | US-14, US-16 | Gửi webhook đơn hàng có khóa định danh vào workflow dùng Switch. Kiểm tra trạng thái các nhánh. | **Đạt theo báo cáo tuần.** Webhook trả 202, nhánh phù hợp chạy và nhánh còn lại hiển thị SKIPPED. |
| MT-09 | NFR-05 | Cấu hình HTTP Request với các địa chỉ nội bộ trong kịch bản phòng vệ của báo cáo tuần. Hệ thống phải từ chối yêu cầu theo chính sách. | **Đạt theo báo cáo tuần.** Các yêu cầu thử bị chặn và trả thông báo bảo mật. |

*Nguồn.* [Báo cáo tuần 7, Mục 4.3](week7.md#43-kết-quả-nghiệm-thu-thực-tế-trên-giao-diện) · [Báo cáo tuần 8, Mục 4.3](week8.md#43-kết-quả-kịch-bản-nghiệm-thu-thực-tế)

## Các ca kiểm thử bổ sung trên bản local

Dữ liệu chuẩn bị gồm một tài khoản Client được cấp gói Free, một tài khoản Admin, và một workflow thử nghiệm gồm Schedule Trigger nối với Aggregate. Các yêu cầu dưới đây được gửi đến địa chỉ loopback. ID được ghi để đối chiếu các phản hồi trong cùng lượt kiểm tra.

| Mã | Yêu cầu liên quan | Các bước thực hiện và kết quả mong đợi | Kết quả thực tế |
| --- | --- | --- | --- |
| MT-10 | US-28, TC-BL-01 | Đăng nhập bằng Client mẫu và gửi `GET /api/billing/subscription/me`. Kiểm tra tên gói, trạng thái, chu kỳ và hạn mức ban đầu. | **Đạt.** HTTP 200, gói FREE, trạng thái ACTIVE, hạn mức 100, đã dùng 0. API trả thời điểm bắt đầu và kết thúc chu kỳ. |
| MT-11 | US-34, NFR-04 | Gọi `GET /api/notifications` trước khi đăng nhập, sau đó gọi lại bằng phiên Client hợp lệ. | **Đạt.** Yêu cầu ẩn danh trả 401. Client trả 200 và số thông báo chưa đọc là 0 trên dữ liệu mẫu. |
| MT-12 | US-22, TC-AD-01 | Dùng Admin tìm kiếm tài khoản mẫu qua `GET /api/admin/users?q=<email>&page=1`. Kiểm tra số kết quả và các trường trả về. | **Đạt.** HTTP 200, trả đúng một tài khoản Client, có thông tin phân trang và metadata. Phản hồi quan sát được không có mật khẩu hoặc token. |
| MT-13 | US-12, US-16, BR-05 | Tạo workflow Schedule → Aggregate, đặt `intervalValue=0`, lưu bản nháp rồi xuất bản. Sau đó đọc danh sách phiên bản. | **Đạt.** Lưu trả 200. Xuất bản trả 400 với `INVALID_SCHEDULE_INTERVAL`, chỉ rõ trường `intervalValue`. Danh sách phiên bản rỗng. |
| MT-14 | US-21, kiểm tra biên API lịch sử | Gọi `GET /api/executions?workflow_id=<id>&limit=101`. Hệ thống phải từ chối giới hạn vượt quá 100. | **Đạt.** HTTP 400 với thông báo `limit must not be greater than 100`. Ca này kiểm tra giới hạn phân trang. |
| MT-15 | US-16, BR-08, TC-EX-07 | Sửa lịch thành 1 phút, xuất bản và kích hoạt workflow. Đọc trạng thái kích hoạt và tra lịch sử để tìm lượt theo lịch. | **Đạt.** Xuất bản trả 201, kích hoạt trả 200, trạng thái `active=true`. Lịch sử có một lượt `SCHEDULE` thành công gắn đúng phiên bản. |
| MT-16 | US-16, BR-08 | Tắt workflow đã kích hoạt rồi đọc lại trạng thái. Quan sát thêm số lượt theo lịch giữa hai lần đọc quota sau khi tắt. | **Đạt trong khoảng quan sát.** Tắt trả 200, trạng thái `active=false`, phiên bản kích hoạt là `null`. Số lượt theo lịch bằng 1 ở cả hai lần đọc quota. |
| MT-17 | US-22, BR-02, NFR-04 | Gọi cùng API chi tiết tài khoản quản trị bằng Admin rồi bằng Client. | **Đạt.** Admin nhận 200, Client nhận 403. |
| MT-18 | US-23, BR-03, TC-AD-03 | Admin khóa tài khoản mẫu với revision hiện hành và lý do. Sau đó thử dùng phiên cũ và đăng nhập lại. | **Đạt.** Khóa trả 200, trạng thái tài khoản thành không hoạt động. Phiên cũ và đăng nhập mới đều trả 401. |
| MT-19 | US-23, TC-AD-04 | Gửi yêu cầu sửa trạng thái dùng revision trước khi khóa. Hệ thống phải từ chối yêu cầu cũ. | **Đạt.** HTTP 409 với mã `STALE_REVISION`. |
| MT-20 | US-23, TC-AD-03 | Admin mở khóa bằng revision mới. Thử lại phiên đã bị thu hồi rồi đăng nhập mới. | **Đạt.** Mở khóa trả 200. Phiên cũ vẫn trả 401, đăng nhập mới trả 200. |
| MT-21 | US-13, BR-08, TC-EX-01 | Dùng Client đã mở khóa, yêu cầu chạy thủ công phiên bản Schedule → Aggregate đã xuất bản. Kiểm tra mã phản hồi và phiên bản được nhận. | **Đạt.** HTTP 202, lượt chạy có trigger MANUAL, trạng thái ban đầu QUEUED và tham chiếu đúng phiên bản. |
| MT-22 | US-20, US-29, BR-09 | Mở chi tiết lượt ở MT-21. Đối chiếu trạng thái từng nút và quota trước, sau lượt chạy. | **Đạt.** Lượt chạy và cả hai nút có trạng thái SUCCESS. Tổng lượt đã dùng tăng từ 1 lên 2, lượt thủ công tăng từ 0 lên 1, lượt theo lịch giữ ở 1. |
| MT-23 | US-21, TC-EM-03 | Gọi lịch sử của workflow bằng `status=FAILED`. Kiểm tra từng bản ghi trả về chỉ có trạng thái FAILED. | **Không đạt.** HTTP 200 trả về hai lượt SUCCESS, gồm một lượt MANUAL và một lượt SCHEDULE. Kết quả tái hiện lỗi lọc trạng thái đã ghi trong ma trận. |

Các ID chính để đối chiếu lượt chạy bổ sung:

- Workflow `5c24c9f3-13fc-4426-ad3f-6c5c741f9797`.
- Phiên bản `903009b5-04d1-4e2a-a419-4b96ecf2fec3`.
- Lượt chạy theo yêu cầu `4369dcb7-d1af-41fd-9735-bd51371b7188`.
- Lượt chạy theo lịch `6830b115-517b-4c30-ab69-249a93b54460`.

## Sử dụng số liệu trong Chương 6

Dòng **Kiểm thử thủ công** của Bảng 6.1 ghi **23 ca, tự động hóa 0%**. Số liệu gồm 9 ca từ hồ sơ tuần và 14 ca bổ sung trên bản local. Các ca bổ sung qua HTTP được ghi ở nhóm thủ công. Chúng độc lập với 11 kịch bản HTTP đã chạy bằng tệp kiểm thử tự động trong phép thống kê trước. Một số ca kiểm tra cùng hành vi nghiệp vụ ở phương thức khác, chẳng hạn lọc lịch sử qua HTTP. Kết quả kiểm thử được sử dụng để truy vết tiêu chí, số lượng ca không đại diện cho tỷ lệ bao phủ yêu cầu.

Xem thêm [ma trận truy vết Chương 6](chapter6-test-traceability.md).


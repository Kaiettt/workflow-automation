# 6.3. TRUY VẾT TEST CASE VỚI ACCEPTANCE CRITERIA

Ma trận đối chiếu 34 yêu cầu chức năng, 12 quy tắc nghiệp vụ và 10 yêu cầu phi chức năng trong Chương 3. Kết quả bên dưới phản ánh phạm vi kiểm thử đã đối chiếu trên môi trường local. Kết quả ở mức đơn vị, thành phần, tích hợp và HTTP được ghi rõ để người đọc xác định phạm vi minh chứng.

- **Đạt** nghĩa là các kiểm tra được mô tả trong dòng đã có kết quả đạt.
- **Một phần** nghĩa là chỉ một phần tiêu chí có minh chứng đạt.
- **Không đạt** nghĩa là có ca đã chạy và kết quả khác mong đợi.
- **Chưa kiểm chứng** nghĩa là còn thiếu lần chạy, dữ liệu hoặc minh chứng phù hợp.

## Bảng 6.2. Ma trận truy vết yêu cầu chức năng

| Yêu cầu | Test case | Điều kiện kiểm tra và kết quả mong đợi | Kết quả và minh chứng |
| --- | --- | --- | --- |
| US-01 | TC-AU-01, TC-AU-02 | OTP sai bị từ chối. OTP hợp lệ cho phép đăng ký, tạo Client và cấp Free. | **Đạt.** HTTP qua MailHog, kiểm tra vai trò và gói sau đăng nhập. |
| US-02 | TC-AU-03, TC-AU-04 | Đăng nhập hợp lệ cấp cặp token. Làm mới phiên cấp token mới và từ chối refresh token cũ. | **Đạt.** Đã chạy trực tiếp qua API đăng nhập và refresh. |
| US-03 | TC-AU-05, TC-AU-06 | Đặt lại mật khẩu bằng OTP. Sau đăng xuất, máy chủ phải từ chối refresh token của phiên cũ. | **Một phần.** Đặt lại mật khẩu, từ chối mật khẩu cũ và OTP dùng lại đã đạt. Đã kiểm thử xóa phiên cục bộ trên frontend. Chưa có minh chứng thu hồi refresh token do thao tác đăng xuất. |
| US-04 | TC-AU-07 | Google Sign-In xác thực email, liên kết hoặc tạo tài khoản Client, sau đó cấp token. | **Chưa kiểm chứng.** Chưa chạy luồng Google Sign-In thực tế với tài khoản thử. |
| US-05 | TC-WD-01, TC-WD-02 | Tạo workflow, mở lại và nạp bản nháp đã lưu hoặc hiển thị canvas rỗng khi chưa có nháp. | **Một phần.** HTTP tạo và lưu nháp đã đạt. Có kiểm thử hook nạp bản nháp. Cần minh chứng trình duyệt cho cả hai trạng thái mở lại. |
| US-06 | TC-WD-03 | Thêm, di chuyển, nối và xóa nút trên canvas. Xóa nút phải xóa cạnh liên quan. | **Một phần.** Có bộ kiểm thử trạng thái trình thiết kế. Chưa đối chiếu kết quả thao tác trình duyệt cho toàn bộ chuỗi. |
| US-07 | TC-WD-04, TC-WD-05 | Thay đổi cấu hình hoặc sơ đồ, chờ khoảng debounce rồi lưu nút, cạnh và viewport. | **Một phần.** Ca hồi quy lưu chậm đạt. Chưa có kết quả trình duyệt riêng cho trạng thái lưu và việc nạp lại cả viewport. |
| US-08 | TC-NL-01, TC-NL-02 | Mở thư viện, tìm theo tên hoặc nhóm và chỉ hiển thị nút đang hoạt động. | **Một phần.** Có kiểm thử catalog và giao diện Sidebar. Cần đối chiếu từng kiểu tìm kiếm với dữ liệu catalog thực tế. |
| US-09 | TC-NL-03 | Chọn nút và kiểm tra biểu mẫu hiển thị đúng kiểu, mặc định, enum và trường bắt buộc. | **Một phần.** Có kiểm thử các thành phần biểu mẫu. Chưa gom minh chứng cho đủ các kiểu trường trong cùng ca nghiệm thu. |
| US-10 | TC-CF-01, TC-CF-02 | Hoàn tất OAuth hoặc lưu API key. Credential thuộc đúng tài khoản và API không trả secret. | **Một phần.** E2E lưu API key đã mã hóa và không trả lại khóa đạt. OAuth Google thực tế chưa kiểm chứng. |
| US-11 | TC-CF-03, TC-CF-04 | Chỉ hiển thị credential đúng provider. Khi chạy, từ chối credential khác chủ hoặc sai provider. | **Đạt trong các ca E2E đã chạy.** Kiểm tra liệt kê credential và từ chối dùng credential sai nhà cung cấp hoặc khác chủ. |
| US-12 | TC-PB-01 đến TC-PB-03 | Từ chối bản nháp thiếu trigger, thiếu action, đứt liên kết hoặc thiếu trường. Bản sửa hợp lệ phải xuất bản được. | **Đạt.** Bộ E2E xuất bản đạt 5/5. |
| US-13 | TC-EX-01, TC-EX-02 | Chủ sở hữu chạy phiên bản đã xuất bản và nhận lượt chạy gắn với phiên bản đó. | **Đạt.** HTTP local đã chạy đến SUCCESS. E2E API xác nhận phản hồi 202 và tra cứu lượt chạy. |
| US-14 | TC-EX-03, TC-EX-04 | Truyền Item[] giữa các nút. Khi một nút lỗi trong luồng tuyến tính, dừng các nút sau và ghi nguyên nhân. | **Đạt trong các ca E2E đã chạy.** Kiểm tra truyền dữ liệu Item[] và dừng tại nút thất bại. |
| US-15 | TC-EX-05 | Giải biểu thức hợp lệ. Biểu thức sai hoặc tham chiếu sai phải báo lỗi. | **Đạt ở mức đơn vị.** Bộ kiểm thử bộ phân giải biểu thức được chạy lại thành công. |
| US-16 | TC-EX-06, TC-EX-07 | Webhook hợp lệ hoặc lịch đến hạn tạo lượt chạy cho workflow đang hoạt động. | **Đạt trong các ca đã chạy.** SCN-06 kiểm tra lập lịch, E2E kiểm tra nhận webhook, chuyển phiên bản đang chạy và xử lý yêu cầu gửi lặp. |
| US-17 | TC-LLM-01, TC-LLM-02 | Gọi provider với cấu hình hợp lệ, trả đúng định dạng và từ chối dữ liệu vượt giới hạn. | **Đạt trong các ca đã chạy với nhà cung cấp giả lập.** E2E kiểm tra gọi đúng bộ xử lý và từ chối kết nối không hợp lệ. Ca vượt giới hạn được kiểm tra ở mức đơn vị. |
| US-18 | TC-VM-01, TC-VM-02 | Lịch sử xếp phiên bản mới nhất trước và mở được nội dung phiên bản đã chọn. | **Đạt qua HTTP.** Đã kiểm tra thứ tự hai phiên bản và nội dung bản cũ. |
| US-19 | TC-VM-03, TC-VM-04 | So sánh hai phiên bản. Khi khôi phục, giữ nguyên snapshot và xử lý bản nháp đang chỉnh sửa. | **Một phần.** HTTP local đã kiểm chứng phương án sao lưu bản nháp và bảo toàn snapshot. Bộ E2E đã kiểm tra thành công cả ba phương án khôi phục. Chưa có minh chứng thao tác so sánh. |
| US-20 | TC-EM-01, TC-EM-02 | Hiển thị trạng thái, thời gian và kết quả nút. Lỗi được hiển thị mà không lộ secret. | **Một phần.** Kiểm thử frontend SSE và đồng bộ trạng thái thất bại đạt. Chưa có ca xuyên suốt đối chiếu việc che secret trong log của một lượt thất bại. |
| US-21 | TC-EM-03, TC-EM-04 | Lọc lượt chạy theo trạng thái hoặc thời gian và mở chi tiết lượt đã chọn. | **Không đạt đầy đủ.** TC-EM-03 không đạt vì truy vấn FAILED trả cả lượt SUCCESS. Bộ lọc thời gian chưa được xác nhận. TC-EM-04 đạt trong ca mở kết quả đã chạy. |
| US-22 | TC-AD-01, TC-AD-02 | Admin tra cứu và phân trang tài khoản, phản hồi chỉ chứa thông tin được phép. | **Đạt trong ca tích hợp đã chạy.** Kiểm thử Admin P0 bao phủ lọc, phân trang và dữ liệu an toàn. |
| US-23 | TC-AD-03, TC-AD-04 | Khóa, mở khóa hoặc đổi role, thu hồi phiên cũ. Chặn tự thay đổi quyền và mất Admin hoạt động cuối cùng. | **Đạt trong ca tích hợp đã chạy.** Admin P0 kiểm tra thu hồi phiên và thao tác đồng thời. |
| US-24 | TC-AD-05 | Dashboard hiển thị số lượng, tỷ lệ thành công và xu hướng theo thời gian. | **Một phần.** Có minh chứng tính tỷ lệ trên dữ liệu tích hợp và kiểm thử Dashboard. Cần đối chiếu đủ các trường và biểu đồ của tiêu chí. |
| US-25 | TC-AD-06, TC-AD-07 | Cập nhật chính sách connector và loại nút, ghi audit và giữ dữ liệu ngoài phạm vi thay đổi. | **Một phần.** Có ca tích hợp quản lý loại nút và ca kiểm thử chính sách connector. Cần xác nhận riêng ảnh hưởng đối với credential và workflow đã có. |
| US-26 | TC-AD-08 | Lọc và mở lượt thực thi với dữ liệu an toàn, không trả payload hoặc credential của Client. | **Đạt trong ca tích hợp đã chạy.** Bộ giám sát Admin kiểm tra lọc, phân trang và dữ liệu trả về. |
| US-27 | TC-AD-09 | Tra cứu audit event, xem actor, action, resource và thay đổi before/after được phép. | **Đạt trong ca tích hợp đã chạy.** Bộ Audit Viewer có kiểm tra lọc và dữ liệu chi tiết. |
| US-28 | TC-BL-01 | Hiển thị gói, thời hạn, hạn mức đã dùng và còn lại cùng thông tin giá. | **Một phần.** API trả gói hiện tại thành công sau đăng ký. Cần minh chứng đầy đủ các trường hiển thị trên trang Billing. |
| US-29 | TC-BL-02, TC-BL-03 | Giữ một lượt khi còn hạn mức và từ chối tạo lượt chạy khi hết hạn mức. | **Một phần.** Kiểm thử hạn mức tại biên đạt ở mức đơn vị. Cần ca HTTP xác nhận không phát sinh bản ghi thực thi khi từ chối. |
| US-30 | TC-BL-04, TC-BL-05 | Checkout tạo đơn và URL có chữ ký. IPN thành công cập nhật gói đã mua. | **Một phần.** Kiểm thử checkout và IPN ở mức đơn vị đạt. Chưa có kết quả giao dịch xuyên suốt qua VNPAY Sandbox. |
| US-31 | TC-BL-06, TC-BL-07 | Hạ cấp hoặc hủy gia hạn có hiệu lực ở cuối chu kỳ hiện tại. Gói hết hạn có thể chuyển về Free. | **Một phần.** Bộ kiểm thử vòng đời gói đạt. Cần minh chứng thao tác xuyên suốt và kết quả hiển thị đủ các trạng thái. |
| US-32 | TC-BL-08, TC-BL-09 | Cập nhật giá và hạn mức có kiểm soát revision, ghi audit và chỉ tính doanh thu đã hoàn tất. | **Một phần.** Có kiểm thử quản trị gói, revision và doanh thu hoàn tất. Cần gắn kết quả của luồng quản trị hoàn chỉnh. |
| US-33 | TC-NT-01 | Tạo đúng thông báo cho chủ sở hữu và xử lý lặp không tạo trùng. | **Một phần.** Workflow hoàn tất tạo thông báo qua HTTP local. Ca chống trùng ở mức đơn vị đạt. Chưa kiểm thử sự kiện billing xuyên suốt. |
| US-34 | TC-NT-02, TC-NT-03 | Liệt kê và đánh dấu đã đọc, cập nhật số chưa đọc và cách ly dữ liệu giữa hai tài khoản. | **Đạt trong các ca đã chạy.** Frontend xác nhận số chưa đọc. HTTP xác nhận không liệt kê thông báo của người khác, đánh dấu được thông báo của mình và không làm đổi dữ liệu của người khác. |

## Đối chiếu quy tắc nghiệp vụ

| Quy tắc | Ca hoặc điều kiện kiểm tra | Kết quả |
| --- | --- | --- |
| BR-01 | Đăng ký qua OTP nhận Client. Yêu cầu tự cấp quyền quản trị bị từ chối. | **Đạt trong phạm vi đã chạy.** Có HTTP đăng ký và integration Admin P0. |
| BR-02 | Client mở tài nguyên khác chủ hoặc API Admin. | **Đạt với các tài nguyên đã thử.** HTTP từ chối API quản trị và truy cập bản nháp khác chủ. Còn đối chiếu phiên bản, credential và lượt chạy theo cùng điều kiện. |
| BR-03 | Tài khoản đã khóa không khởi chạy mới và các dữ liệu trước đó vẫn tồn tại. | **Một phần.** Integration kiểm chứng phiên cũ và hàng đợi. Cần ca đăng nhập mới sau khóa và kiểm tra đầy đủ dữ liệu còn lại. |
| BR-04 | Lưu lại bản nháp và đối chiếu phiên bản đã xuất bản. | **Đạt trong ca HTTP đã chạy.** Nội dung phiên bản không đổi. |
| BR-05 | Từ chối dữ liệu xuất bản lỗi và không tạo phiên bản. | **Đạt.** Bộ kiểm thử xuất bản đạt 5/5. |
| BR-06 | Xuất bản tuần tự và đồng thời, kiểm tra thứ tự và không trùng số. | **Một phần.** Các số phiên bản giữ duy nhất. Lần gửi đồng thời có một yêu cầu trả 500. |
| BR-07 | Khôi phục lần lượt theo ba phương án xử lý bản nháp. | **Đạt trong các ca đã chạy.** HTTP sao lưu rồi khôi phục đạt. Lần E2E sau khi sửa dữ liệu thử đã xác nhận cả ba phương án. |
| BR-08 | Gắn lượt chạy với phiên bản đã xuất bản. Bỏ qua lịch cũ sau khi tắt. | **Đạt trong các ca đã chạy.** HTTP xác nhận phiên bản. Kiểm thử lập lịch có ca SCN-06 và SCN-07. |
| BR-09 | Giữ một đơn vị hạn mức, độc lập số nút. | **Đạt ở mức đơn vị** với hành vi giữ hạn mức. |
| BR-10 | Hết hạn mức hoặc hết gói thì chặn chạy, giữ dữ liệu và không chuyển hạn mức. | **Một phần.** Ca biên hạn mức đã chạy. Cần xác minh vòng đời và dữ liệu lưu giữ trong ca xuyên suốt. |
| BR-11 | Backend chỉ áp dụng giao dịch hợp lệ một lần, kể cả thông báo gửi lại. | **Một phần.** Unit test xử lý trùng đạt. Chưa có minh chứng Sandbox xuyên suốt. |
| BR-12 | Sau nâng cấp, hạ cấp hoặc hủy, quyền sử dụng thay đổi đúng thời điểm. | **Một phần.** Bộ kiểm thử vòng đời gói đạt ở mức đơn vị. Cần đối chiếu các mốc thời gian ở tầng nghiệm thu. |

## Đối chiếu yêu cầu phi chức năng

| Yêu cầu | Ca hoặc điều kiện kiểm tra | Kết quả |
| --- | --- | --- |
| NFR-01 | Đo p95 hai API với 20 người dùng ảo, 5 phút. | **Đạt local.** 64,16 ms và 64,75 ms, 0 lỗi trên 11.286 yêu cầu. |
| NFR-02 | Kiểm tra frontend và backend theo chu kỳ 5 phút trong 7 ngày. | **Chưa kiểm chứng.** Cần dữ liệu đủ 7 ngày. |
| NFR-03 | Kiểm tra băm mật khẩu, mã hóa credential và kiểm tra phản hồi, log, định nghĩa. | **Một phần.** Ca băm mật khẩu và API credential đã đạt. Chưa chạy đủ các đích có thể chứa bí mật. |
| NFR-04 | Kiểm tra thiếu phiên, khác chủ và truy cập API Admin từ Client. | **Một phần.** Các ca HTTP đã chạy đều chặn đúng. Chưa có danh mục tất cả API riêng tư đã được kiểm tra. |
| NFR-05 | Tiêm lỗi nút hoặc provider, kiểm tra vị trí lỗi và khả năng tiếp tục nhận yêu cầu. | **Một phần.** Có ca lỗi và cập nhật UI ở mức đơn vị/thành phần. Ca E2E ghi lý do lỗi và dừng thực thi đã đạt. Cần đối chiếu thêm lỗi dịch vụ ngoài và yêu cầu tiếp theo ở cùng kịch bản. |
| NFR-06 | Kiểm tra trùng số khi xuất bản đồng thời và bảo toàn nội dung lịch sử. | **Đạt hai điều kiện dữ liệu trong ca đã chạy.** Không trùng số, snapshot giữ nguyên sau lưu và khôi phục. Một lần xuất bản đồng thời trả 500, ghi riêng trong nhật ký lỗi. |
| NFR-07 | Gửi lại IPN hợp lệ, kiểm tra không cấp thừa hạn mức hoặc chu kỳ. | **Một phần.** Unit test ghi nhận đơn đã xác nhận và chặn áp dụng lặp. Chưa kiểm tra xuyên suốt số bản ghi chu kỳ sau hai lần thông báo trên Sandbox. |
| NFR-08 | Người dùng mới thực hiện quy trình từ mẫu và ghi thời gian theo Mục 3.4. | **Chưa kiểm chứng.** Cần người tham gia thật và dữ liệu đo. |
| NFR-09 | Kiểm tra các thao tác chính ở 360, 768 và 1280 px, thiết kế kéo thả ở 1280 px. | **Một phần.** Đã mở ba màn trên Chrome và ghi nhận tràn ngang ở hai tổ hợp. Chưa kiểm tra đầy đủ mọi thao tác và trình thiết kế kéo thả. |
| NFR-10 | Chạy lint và kiểm tra kiểu trên bản mã nguồn cần đánh giá. | **Đạt local.** Frontend và backend qua lint, kiểm tra kiểu và build. |

## Minh chứng chính

- [Kết quả E2E backend sau khi kiểm thử lại](<C:/Users/bacdo/AppData/Local/Temp/flowpilot-accept-0b01efda/e2e-results.json>)
- [Log kiểm thử HTTP, khôi phục và Chrome](<C:/Users/bacdo/AppData/Local/Temp/flowpilot-accept-628e63ae/results.log>)
- [Log kiểm thử refresh, phiên bản, lọc lịch sử và thông báo](<C:/Users/bacdo/AppData/Local/Temp/flowpilot-accept-62617bb8/results.log>)
- [Log kiểm thử OTP, cách ly thông báo và bảo toàn snapshot](<C:/Users/bacdo/AppData/Local/Temp/flowpilot-accept-04b0ecf0/results.log>)
- [Log đo tải local](<C:/Users/bacdo/AppData/Local/Temp/flowpilot-accept-be7f5b36/results.log>)
- [Kiểm thử backend trong kho mã](../monolith-backend/test) và [kiểm thử frontend](../frontend/src).


## Đợt chạy đối chiếu bổ sung

- **Frontend: 20/20 ca đạt trong 7 tệp.** Ca nạp bản nháp, lưu tự động trễ, giữ chỉnh sửa mới khi yêu cầu lưu chồng lấn, nạp danh mục nút, Dashboard và giao diện quản trị gói đã chạy lại. Kết quả ở tầng thành phần bổ sung minh chứng cho US-05, US-06, US-07, US-08, US-24 và US-32.
- **Backend: 39/39 ca đạt trong 7 bộ.** Ca xử lý credential, chính sách connector, truy vấn gói hiện tại, giữ hạn mức, quản lý gói và tổng hợp doanh thu đã chạy lại. Kết quả ở tầng đơn vị bổ sung minh chứng cho US-10, US-11, US-25, US-28, US-29 và US-32.
- Các ca chạy lại đã thuộc các bộ kiểm thử hiện có, nên chỉ bổ sung minh chứng truy vết. Các mục đánh giá một phần trong bảng cần kiểm tra thêm đúng ở tầng và môi trường đã nêu.

## Kiểm thử thủ công bổ sung

Đã ghi nhận 23 ca thủ công, gồm 9 ca từ báo cáo tuần và 14 ca bổ sung trên bản local. Trong đợt local, 13 ca đạt và MT-23 tái hiện lỗi lọc trạng thái của US-21. Xem [kịch bản và kết quả kiểm thử thủ công](chapter6-manual-testing.md).

## Kết quả chạy lại E2E backend

Sau khi cập nhật cấu hình Jest và dữ liệu mẫu, bộ E2E backend đạt **35/35 ca trong 12 bộ kiểm thử** trên PostgreSQL và Redis dành riêng cho kiểm thử. Các thay đổi bảo đảm tài khoản mẫu có gói Free, bản nháp dùng loại nút hợp lệ và cấu hình bắt buộc, fixture LLM dùng thống nhất khóa thử và ca webhook kiểm tra đúng phiên bản được kích hoạt. Log vẫn ghi nhận lỗi đóng kết nối khi dọn webhook cuối lần chạy. Các assertion E2E đều đạt. Kết quả lọc lịch sử thực thi của US-21 giữ theo ca kiểm thử riêng.

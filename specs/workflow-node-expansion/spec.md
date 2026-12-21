# Mở rộng node FlowPilot

**Đã triển khai mã ba đợt trong workspace.** Chưa triển khai lên hệ thống dùng chung. [Khảo sát](../../docs/technical-notes/workflow-node-roadmap.md) · [Thiết kế](design.md) · [Lộ trình](plan.md) · [Kiểm thử](task.md)

## Mục tiêu và giới hạn

Người vận hành lưu khách từ Messenger, xử lý nhiều dòng đơn hàng trong webhook, bổ sung thông tin khách và hẹn giờ xử lý tiếp. Danh mục tăng bốn mục tiếng Việt. Google Sheets giữ một mục với bốn thao tác. Thử lại là thuộc tính bước. Đã chốt đợt đầu gồm Sheets, Tách mảng và Loại trùng. Khi trùng khóa tra cứu phải báo lỗi và yêu cầu chọn khóa duy nhất. Chỉ loại trùng trong danh sách đầu vào của bước. Hợp nhất dùng hai đầu vào. Chờ tạm dừng toàn bộ lượt chạy. Đối chiếu trạng thái xác minh trong task.md.

## Tiêu chí nghiệm thu và kịch bản BDD

Mỗi nhóm là một tiêu chí. Mỗi hàng là một ví dụ quan sát được, gồm cả lỗi. “Mục” là một Item, “hàng” là một dòng trong bảng tính.

### AC-G — Đọc tương thích và ghi đúng đối tượng

| ID | Cho trước | Khi | Thì |
|---|---|---|---|
| G01 | Phiên bản cũ chỉ có kết nối, tệp và trang tính | Mở, chạy và lưu lại | Chỉ thấy một Google Sheets, mặc định Đọc hàng, vẫn lấy dòng đầu làm tiêu đề, ô thiếu thành chuỗi rỗng, bảng trống trả 0 mục. Không buộc cấp quyền ghi |
| G02 | Hai khách A và B, chỉ A có ở hàng 5 | Tìm hàng theo mã | Trả hai mục đúng thứ tự, giữ dữ liệu khách. A có found=true và rowNumber=5, B có found=false và rowNumber=null để IF vẫn nhận được B |
| G03 | Hai hàng cùng mã, cột khóa thiếu hoặc tiêu đề trùng | Tìm theo mã | Báo lỗi rõ nguyên nhân, không chạy nhánh thêm hoặc cập nhật |
| G04 | Kết nối chỉ đọc | Chọn Thêm hàng hoặc Cập nhật hàng | Hiện yêu cầu cấp quyền, chặn xuất bản nếu thiếu quyền. Nếu bị thu hồi sau xuất bản, dừng trước khi ghi tiếp. Từ chối cấp quyền vẫn dùng được kết nối đọc cũ nếu còn hiệu lực |
| G05 | Khách mới, tên bắt đầu bằng dấu = | Thêm hàng theo ánh xạ tên cột | Ghi một hàng dưới dạng giá trị thô, trả số hàng thực tế và giữ mã khách, không thực thi công thức |
| G06 | Hàng 5 có mã A và ghi chú | Chỉ cập nhật trạng thái | Giữ nguyên ghi chú. Nếu mã bị đổi, không còn duy nhất hoặc hàng đã dịch chuyển trước lần kiểm tra thì dừng, yêu cầu tìm lại |
| G07 | Ghi A thành công, ghi B mất phản hồi, C chưa chạy | Xem lịch sử | Thấy A đã ghi, B chưa rõ kết quả, C chưa thực hiện. Không tự gửi lại hay tuyên bố đã hoàn tác |

### AC-S — Tách mảng giữ đúng nguồn

| ID | Cho trước | Khi | Thì |
|---|---|---|---|
| S01 | Đơn A có hai sản phẩm, B có một | Tách products vào line, giữ trường cha | Ra A1, A2, B1 theo thứ tự, mỗi mục giữ mã đơn, bỏ mảng nguồn, chỉ số nguồn lần lượt 0,0,1 |
| S02 | Mảng rỗng hoặc mảng [0,false,null] | Tách | Rỗng tạo 0 mục, mảng còn lại tạo 3 mục đúng kiểu |
| S03 | Thiếu trường, sai kiểu, đè trường cha hoặc vượt giới hạn đầu ra | Chạy bước | Báo vị trí và trường lỗi, không chuyển một phần sang bước ghi |

### AC-D — Loại trùng xác định được kết quả

| ID | Cho trước | Khi | Thì |
|---|---|---|---|
| D01 | A/1, A/1, B/1 có giá trị khác nhau | Chọn khóa orderId và lineId | Giữ A/1 đầu tiên và B/1 theo thứ tự gốc. Lượt chạy mới vẫn nhận A/1 |
| D02 | Khóa số 1, chuỗi "1", 0 và false | Loại trùng | Giữ cả bốn, không ép kiểu hoặc tự đổi chữ hoa |
| D03 | Khóa thiếu, null, chuỗi trắng hoặc đối tượng | Chạy | Báo chỉ số mục và đường dẫn lỗi, không âm thầm bỏ dữ liệu |

### AC-M — Hợp nhất hai nhánh theo khóa

| ID | Cho trước | Khi | Thì |
|---|---|---|---|
| M01 | Hai đơn của A, một của B, bên phải chỉ có khách A | Ghép trái hoặc chỉ giữ khớp | Lần lượt ra 3 hoặc 2 mục theo thứ tự đơn. B có customer=null khi ghép trái |
| M02 | Nhánh phải hoàn tất rỗng hoặc bị bỏ qua theo điều kiện | Nhánh trái đã xong | Ghép trái trả đủ đơn, chỉ giữ khớp trả 0. Không treo hay chạy hai lần khi đổi thứ tự hoàn tất |
| M03 | Khóa bên phải trùng, thiếu khóa trên một mục hoặc nhánh lỗi | Ghép | Báo lỗi, không nhân bản đơn và không coi lỗi là danh sách rỗng |
| M04 | Thiếu cổng, hai dây cùng cổng hoặc chu trình | Xuất bản | Chặn và chỉ đúng bước cần sửa |

### AC-W — Chờ có thể phục hồi

| ID | Cho trước | Khi | Thì |
|---|---|---|---|
| W01 | Hai mục, chờ 10 phút | Worker khởi động lại ở phút 5 và phiên bản mới được xuất bản | Không chạy sớm, tiếp tục cả hai mục trên phiên bản ban đầu khi đến hạn |
| W02 | Đã hủy khi chờ hoặc có hai job đánh thức | Worker nhận job | Lượt hủy không tiếp tục, lượt hợp lệ chỉ được nhận tiếp một lần |
| W03 | Giờ đã qua, thiếu múi giờ hoặc thời lượng ngoài giới hạn | Kiểm tra cấu hình và chạy | Giờ hợp lệ đã qua đi tiếp ngay, hai cấu hình sai bị từ chối |
| W04 | Lưu trạng thái xong nhưng hàng đợi gián đoạn | Dịch vụ phục hồi | Tìm lại lượt đến hạn và tiếp tục. Giao diện hiển thị Đang chờ và giờ dự kiến trong thời gian chờ |

### AC-U — Trải nghiệm xuyên suốt

| ID | Cho trước | Khi | Thì |
|---|---|---|---|
| U01 | Một bước đã cấu hình | Đổi thao tác, lưu nháp và mở lại | Hiện đúng trường bắt buộc, bỏ tham số không áp dụng, giữ dây nối, không tự ghi khi xem mẫu |
| U02 | Webhook có 3 dòng, 1 dòng lặp | Tách → Loại trùng → Thêm hàng → Gom dữ liệu → Gmail | Ghi 2 hàng và gửi 1 thư tổng hợp khi thành công. Nếu ghi lỗi, không gửi thư thành công |
| U03 | Messenger có mã khách | Tìm hàng → IF → Cập nhật hoặc Thêm | Mỗi khách đi đúng một nhánh, không tạo mới nếu lỗi tra cứu |

Ngoài phạm vi đầu tiên gồm tự động thêm hoặc cập nhật gộp, chống trùng giữa lượt, ghép nhiều-nhiều, vòng lặp, xử lý theo lô, phê duyệt và tích hợp mới. Không cam kết ghi đúng một lần khi hệ thống ngoài mất phản hồi.


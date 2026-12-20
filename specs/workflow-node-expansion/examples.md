# Chạy thử các mẫu workflow

Mở thư viện mẫu trong FlowPilot, chọn mẫu, lưu và xuất bản. Bật workflow rồi gửi JSON tới URL webhook hiển thị trong trình thiết kế bằng POST với Content-Type application/json. Xem đầu ra ở lịch sử thực thi.

## Ghi dòng đơn hàng vào Google Sheets

Tạo tab DonHang trong bảng thử với tiêu đề Mã đơn, Mã dòng, SKU. Chọn kết nối Google có quyền ghi và nhập mã bảng tính.

~~~json
{"orderId":"DH01","products":[{"lineId":"1","sku":"A"},{"lineId":"1","sku":"A"},{"lineId":"2","sku":"B"}]}
~~~

Kỳ vọng ghi 2 hàng. Nếu gửi lại cả webhook, workflow có thể ghi thêm 2 hàng vì Loại trùng xét từng lượt.

## Ghép đơn hàng với hồ sơ khách

~~~json
{"orders":[{"id":"DH01","customerId":"KH01"},{"id":"DH02","customerId":"KH02"}],"customers":[{"id":"KH01","name":"An"}]}
~~~

Kỳ vọng báo cáo có 2 đơn. Đơn DH01 có thông tin khách ở customer.profile. Đơn DH02 có customer bằng null.

## Hẹn giờ gửi thư nhắc

Chọn kết nối Gmail rồi điền địa chỉ nhận thử ở bước Gửi thư nhắc.

~~~json
{"requestId":"YC01"}
~~~

Kỳ vọng thấy trạng thái Đang chờ và thời điểm tiếp tục, sau khoảng 10 giây Gmail gửi một thư. Để thử hủy, tăng thời lượng lên 60 giây rồi hủy trong lúc chờ.

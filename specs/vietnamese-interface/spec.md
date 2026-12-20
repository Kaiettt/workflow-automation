# Giao diện tiếng Việt

- VI-01. FlowPilot sử dụng tiếng Việt cho nội dung do ứng dụng cung cấp trên trang chủ, tài khoản, quy trình, thông báo, thanh toán và quản trị.
- VI-02. Bản dịch áp dụng cho nhãn hỗ trợ tiếp cận, trạng thái, thông báo lỗi thường gặp, danh mục và cấu hình bước mặc định. Ngày giờ và số dùng định dạng tiếng Việt.
- VI-03. Tên thương hiệu, dữ liệu người dùng, định danh, giá trị cấu hình, biểu thức và hợp đồng API tiếp tục được xử lý theo giá trị gốc.

## Kịch bản

- SC-VI-01 (VI-01, VI-02). Given người dùng mở một trang, When giao diện hiển thị trạng thái bình thường, đang tải, lỗi hoặc trống, Then nội dung của ứng dụng và nhãn hỗ trợ tiếp cận hiển thị bằng tiếng Việt.
- SC-VI-02 (VI-02, VI-03). Given một bước tích hợp có cấu hình mặc định tiếng Anh, When người dùng mở danh mục hoặc bảng thuộc tính, Then ứng dụng hiển thị bản dịch cho các trường đã biết và gửi giá trị cấu hình gốc.
- SC-VI-03 (VI-02, VI-03). Given một thông báo hệ thống đã lưu hoặc một lỗi đã biết, When ứng dụng hiển thị nội dung, Then phần do FlowPilot cung cấp hiển thị bằng tiếng Việt và tên của người dùng vẫn được giữ nguyên.
- SC-VI-04 (VI-03). Given quy trình có biểu thức tham chiếu bước hoặc dữ liệu JSON, When mở và lưu quy trình, Then biểu thức, tên bước do người dùng đặt và dữ liệu JSON vẫn dùng giá trị gốc.

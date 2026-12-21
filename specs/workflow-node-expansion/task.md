# Công việc và bằng chứng

Đợt 1 đã có mã và kiểm thử tự động. Các hàng chưa đánh dấu còn cần xác minh toàn bộ tiêu chí trước khi phát hành. [Kịch bản](spec.md) · [Thiết kế](design.md) · [Kế hoạch](plan.md)

## Ma trận triển khai và kiểm thử

| Xong | Kịch bản | Việc cần làm và tầng kiểm chứng | Dấu hiệu Red dự kiến hoặc kiểm tra nền |
|---|---|---|---|
| [ ] | G01 | Khóa hành vi cũ trong simple-executors.spec.ts, Sidebar.test.tsx và fixture xuất bản | Bản cũ phải xanh trước khi đổi |
| [ ] | S01 S02 S03 | Thêm schema, executor, mẫu và form Tách mảng. Unit kiểm tra thứ tự, nguồn, giới hạn đúng ngưỡng và vượt một mục | Chưa có executor tách |
| [ ] | D01 D02 D03 | Thêm Loại trùng, unit khóa ghép, ký tự phân cách, dữ liệu rỗng và hai lần gọi độc lập | Đầu ra còn dòng trùng |
| [ ] | G02 G03 | Tìm hàng, unit client giả, node-config-resolver.spec.ts và tích hợp IF | Không có found hoặc dùng sai khóa mục thứ hai |
| [ ] | G04 | OAuth, kiểm tra lưu scope, từ chối cấp quyền và thu hồi. Tích hợp publish-workflow.handler.spec.ts và thử form | Chưa chặn thiếu quyền ghi |
| [ ] | G05 G06 | Adapter ghi, kiểm tra RAW, số hàng thực, cột rời, đổi khóa và dịch hàng bằng client giả | Không có lời gọi ghi đúng vùng |
| [ ] | G07 | Lưu tiến độ, mô phỏng timeout sau ghi và job lặp, kiểm tra lịch sử | Không phân biệt trạng thái từng mục |
| [ ] | U01 | Vitest Sidebar.test.tsx, BaseNode.test.tsx và PublishValidationDialog.test.tsx. Kiểm tra bàn phím và đổi thao tác qua tải lại | Thiếu chọn thao tác hoặc mất cấu hình |
| [ ] | U02 U03 | Tích hợp start-execution.handler.spec.ts và E2E hai mẫu với spy đếm lần gọi ngoài | Sai số hàng, thư hoặc nhánh |
| [x] | M04 | Lưu cổng và kiểm tra đồ thị với workflow-validation.util.spec.ts, kiểm tra tải lại canvas | Chấp nhận cổng thiếu hoặc trùng |
| [x] | M01 M02 M03 | Unit ghép và tích hợp engine với IF, Switch, đổi thứ tự cạnh và nhánh lỗi | Đầu vào bị gộp phẳng |
| [x] | W03 | Unit đồng hồ giả và validation cấu hình | Chưa kiểm tra mốc thời gian |
| [x] | W01 W04 | Migration, checkpoint, trạng thái UI, quét bù. Tích hợp restart worker và mất hàng đợi | Lượt kết thúc sớm hoặc mất dữ liệu |
| [x] | W02 | Kiểm thử đồng thời nhận job, hủy và hai lần chờ nối tiếp | Có nhiều lần chạy tiếp |

## Cách ghi bằng chứng

Mỗi lần làm một hàng, ghi ID, tệp test, lệnh, kết quả Red thực tế, Green, hồi quy và lỗi còn lại. Lỗi môi trường không phải Red hợp lệ. Chạy tuần tự từ thư mục tương ứng.

| Dự án | Lệnh dự kiến |
|---|---|
| frontend | npm.cmd test -- src/features/workflow, npm.cmd run lint, npx.cmd tsc -b, npm.cmd run build |
| monolith-backend | npm.cmd test -- --runInBand test/unit/execution, npm.cmd test -- --runInBand test/unit/designer, npm.cmd run test:integration, npx.cmd eslint "{src,apps,libs,test}/**/*.ts", npx.cmd tsc --noEmit, npm.cmd run build |

Khi đổi engine chạy thêm toàn bộ Jest và Vitest. Dùng DB thử riêng, không ghi bảng khách thật. Kiểm tra log không có token. Trước phát hành ghi mã commit, phiên bản migration, kết quả seed hai lần, ảnh lịch sử và liên kết CI. Kết quả bên dưới chỉ áp dụng cho môi trường phát triển.

## Nhật ký xác minh đợt 1

- Red ban đầu với npm.cmd test -- --runInBand expansion.spec.ts dừng ở import vì chưa có list-executors. Đây là lỗi thiếu module, chưa chứng minh từng hành vi thất bại độc lập. Sau khi thêm xử lý, expansion.spec.ts và simple-executors.spec.ts qua 19 kiểm thử ở lần chạy đầu.
- Hồi quy lần đầu trên toàn backend có 721/722 qua. node-runner.spec.ts phát hiện chữ ký gọi chiến lược cũ nhận thêm tham số. Đã giới hạn callback tiến độ cho bước yêu cầu giải cấu hình theo từng mục. Chạy npm.cmd test -- --runInBand expansion.spec.ts node-expansion-flow.spec.ts node-runner.spec.ts qua 13/13.
- U02 và U03 dùng engine, hàng đợi và kho lưu trong bộ nhớ với client Google giả. Dùng đầu vào tổng hợp thay cho sự kiện từ Webhook và Messenger thật. Kiểm tra ghi đúng hai lần, gửi thư một lần, không gửi sau lỗi và chỉ đi một nhánh ghi. G07 kiểm tra dữ liệu B khác A và dừng trước C.
- npm.cmd run test:integration -- node-expansion.integration-spec.ts qua 2/2. Kiểm tra danh mục lặp và scope từ dữ liệu mã hóa, dùng Prisma giả. Chưa kiểm chứng giao dịch trên PostgreSQL thật.
- frontend chạy npm.cmd test -- src/features/workflow qua 148/148. Sau cập nhật nhãn và cảnh báo, npm.cmd test -- OAuthField.test.tsx NodeOutputInspector.expansion.test.tsx ListField.test.tsx qua 9/9. Không cộng dồn vì có trùng bộ kiểm thử.
- Còn cần thử kết nối Google thật, cấp hoặc từ chối quyền, ghi tệp thử, dừng worker khi đang ghi, xác nhận quy trình đã lưu trên môi trường triển khai và CI. Xem kết quả W01–W04 ở đợt 3.
- Backend cuối cùng chạy npm.cmd test -- --runInBand --silent qua 726/726 trên 75 bộ. npx.cmd tsc --noEmit, ESLint các tệp TypeScript thay đổi và npm.cmd run build đều trả mã 0.
- Frontend chạy npm.cmd run lint không lỗi, còn 3 cảnh báo từ coverage. npm.cmd run build gồm tsc -b và vite build thành công, có cảnh báo kích thước gói vượt 500 kB. git diff --check cho hai dự án qua.
- Chưa chạy cập nhật trên Supabase từ xa. Không chạy các bộ integration quản trị phụ thuộc PostgreSQL ngoài phạm vi thay đổi. Chưa có kết quả CI từ xa cho mã cục bộ này.

## Đợt 2 — Hợp nhất theo khóa

- Red trước khi triển khai, npm.cmd test -- --runInBand merge-flow.spec.ts có 7 thất bại trong 8 tình huống. Ca trùng khóa trả lỗi ngay cả khi chưa đăng ký executor nên được kiểm tra cùng các ca thành công trên cùng đồ thị. npm.cmd test -- BaseNode.test.tsx thiếu cổng Trái và Phải.
- Green với npm.cmd test -- --runInBand merge-flow.spec.ts workflow-validation.util.spec.ts node-expansion-flow.spec.ts qua 32/32. Đồ thị chạy sau tuần tự hóa JSON theo hai thứ tự dây, hai chế độ ghép, nhánh rỗng hoặc nhánh IF không kích hoạt, khóa trùng, khóa thiếu, xung đột trường và sai cổng. Lịch sử lưu chỉ số nguồn trái và định danh nguồn phải khi khớp.
- npm.cmd run test:integration -- node-expansion.integration-spec.ts qua 2/2 với Prisma giả sau khi thêm khóa danh mục thứ tư. npx.cmd tsc --noEmit qua.
- Lần xác minh UI đầu tiên thấy cổng cũ do các lần render khác cùng nằm trong document. Giới hạn truy vấn cổng cũ trong chính thẻ Hợp nhất. npm.cmd test -- BaseNode.test.tsx Canvas.test.tsx ExecutionCanvasNode.test.tsx VersionDetailPage.test.tsx useDraftAutoSave.test.ts qua 22/22 trên 4 tệp tìm thấy. npm.cmd run lint không lỗi, còn 3 cảnh báo coverage. npm.cmd run build qua, có cảnh báo kích thước gói.
- Chưa thao tác trên Supabase, chưa chạy thử bằng trình duyệt với dữ liệu thật. Trước khi phát hành, lưu nháp có hai dây vào Hợp nhất, mở lại, xuất bản và kiểm tra hai cổng trong trang phiên bản.
- Backend chạy ESLint cho các tệp thay đổi và npm.cmd run build thành công. npm.cmd test -- --runInBand --silent trả mã 0. Test Suites: 76 passed, 76 total Tests:       737 passed, 737 total

## Đợt 3 — Chờ

- Red với npm.cmd test -- --runInBand wait.spec.ts, 4/4 tình huống cấu hình sai chưa bị từ chối. Green sau khi dùng chung hàm kiểm tra khi xuất bản và thực thi. Bổ sung ca kiểm tra mốc có múi giờ trong quá khứ và 30 ngày.
- Dùng PostgreSQL 17 và Redis 7 cục bộ, cách ly cơ sở dữ liệu dùng chung. Chạy node node_modules/prisma/build/index.js generate và node node_modules/prisma/build/index.js migrate deploy trên cơ sở dữ liệu trống, tất cả migration qua. Chạy seedMvp rồi seedWorkflowNodes hai lần, truy vấn có đúng 5 khóa đang bật gồm một Google Sheets, Tách mảng, Loại trùng, Hợp nhất và Chờ.
- npm.cmd run test:integration -- wait.integration-spec.ts node-expansion.integration-spec.ts qua 6/6. Bốn ca Chờ dùng cơ sở dữ liệu và Redis thật, hai ca danh mục và quyền ghi dùng dữ liệu giả. Để chạy lại cần DATABASE_URL trỏ đến PostgreSQL thử tại 127.0.0.1 đã migrate, WAIT_TEST_REDIS_PORT trỏ đến Redis thử tại 127.0.0.1 và ENCRYPTION_KEY riêng gồm 64 ký tự hex. Nếu không bật biến môi trường thử, nhóm kiểm thử Chờ được bỏ qua.
- W01 và W04 thay đối tượng engine và processor, chạy BullMQ worker mới, khôi phục hai mục trên phiên bản gốc sau khi đổi phiên bản hiện tại, kiểm tra không nhận trước hạn và quét bù job thiếu. Đây là thử nghiệm thay worker, chưa mô phỏng tắt máy đột ngột. W02 kiểm tra hai lần nhận đồng thời, token cũ sau lần Chờ thứ hai, hủy sai chủ, hủy thành công và worker hết hạn sau khi đã nhận việc.
- Frontend chạy npm.cmd test -- execution-cache.util.test.ts useExecution.test.tsx DashboardPage.test.tsx ExecutionHistoryList.test.tsx VersionDetailPage.test.tsx qua 27/27. npm.cmd test -- WaitingExecution.test.tsx qua 1/1, kiểm tra thời điểm hiển thị và mã lượt gửi đi khi hủy. npm.cmd run build qua. npm.cmd run lint không lỗi, 3 cảnh báo coverage. Vite cảnh báo gói lớn.
- Backend npx.cmd tsc --noEmit và npm.cmd run build qua. ESLint dùng bộ nhớ mặc định chạm giới hạn khoảng 2 GiB, chạy lại với giới hạn 4096 MiB.
- Chưa chạy migration hoặc seed trên cơ sở dữ liệu dùng chung. Cần kiểm tra thời gian khóa bảng trên bản sao có kích thước tương đương trước khi phát hành. Chưa có CI từ xa cho các thay đổi cục bộ.
- Backend npm.cmd test -- --runInBand --silent qua 742/742, 77 bộ. node --max-old-space-size=4096 node_modules/eslint/bin/eslint.js --cache trên các tệp TypeScript thay đổi trả mã 0.

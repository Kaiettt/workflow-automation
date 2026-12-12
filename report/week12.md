# BÁO CÁO TIẾN ĐỘ TUẦN 12

## 1. Thông tin chung

- **Tên đề tài:** CrabFlowPilot – Nền tảng thiết kế và tự động hóa quy trình (Workflow Automation)
- **Học kỳ:** Học kỳ 1, năm học 2026–2027
- **Tuần báo cáo:** Tuần 12
- **Thời gian báo cáo:** 23/11/2026 – 29/11/2026
- **Sinh viên thực hiện:**
  - Nguyễn Anh Kiệt – MSSV: 23110246
  - Nguyễn Văn Hiếu – MSSV: 23110214
- **Giảng viên hướng dẫn:** ThS. Nguyễn Hữu Trung
- **Mã nguồn dự án:** `workflow-automation`
- **Nhánh làm việc:** `master`
- **Ngày chốt số liệu:** 29/11/2026

---

## 2. Mục tiêu của tuần

Trong Tuần 12, nhóm tập trung hoàn thiện các chức năng quản trị và giám sát hệ thống, đồng thời triển khai hệ thống Subscription & Billing nhằm quản lý gói dịch vụ, giới hạn lượt thực thi workflow và tích hợp thanh toán trực tuyến qua VNPay Sandbox.

Các mục tiêu cụ thể:

1. Hoàn thiện Execution Monitoring dành cho Admin, hỗ trợ tra cứu execution trên toàn hệ thống và xem chi tiết tiến trình thực thi.
2. Xây dựng Admin Audit Log Viewer để tra cứu lịch sử thao tác quản trị và đối chiếu trạng thái trước/sau.
3. Bổ sung hệ thống thu thập lịch sử làm việc của AI coding tools phục vụ truy vết và hỗ trợ quá trình phát triển.
4. Xây dựng Subscription Foundation, tự động cấp gói Free và quản lý danh mục gói dịch vụ.
5. Triển khai cơ chế kiểm tra và giữ quota nguyên tử cho các lượt thực thi workflow.
6. Tích hợp VNPay Sandbox, xử lý IPN và browser return theo cơ chế idempotency.
7. Hoàn thiện vòng đời subscription, giao diện Billing cho Client và chức năng quản trị Billing cho Admin.
8. Cải thiện cơ chế xử lý payment event để kích hoạt subscription ngay sau khi thanh toán thành công, không phụ thuộc hoàn toàn vào lịch chạy định kỳ.

---

## 3. Nội dung công việc đã thực hiện

### 3.1. Hoàn thiện Execution Monitoring (Admin G6)

Nhóm hoàn thiện chức năng giám sát execution trên toàn hệ thống, cho phép Admin tra cứu và kiểm tra thông tin thực thi workflow mà không cần truy cập trực tiếp database.

**Backend và Database:**

- Bổ sung các truy vấn đọc execution dành riêng cho Admin thông qua `AdminReadPort` và `PrismaAdminRead`.
- Xây dựng projection dữ liệu theo whitelist nhằm chỉ trả về những metadata cần thiết cho việc giám sát.
- Không truy vấn hoặc trả về các dữ liệu nhạy cảm như:
  - Execution input/output.
  - Context và payload nội bộ.
  - Error message và error stack chưa được chuẩn hóa.
  - Custom node label có thể chứa thông tin riêng tư.
- Chuẩn hóa mã lỗi an toàn, sử dụng `UNCLASSIFIED_ERROR` khi không có mã lỗi phù hợp.
- Bổ sung validation cho bộ lọc và phân trang, giới hạn khoảng thời gian truy vấn tối đa 90 ngày.
- Bổ sung hai API:
  - `GET /api/admin/executions`: Tra cứu danh sách execution.
  - `GET /api/admin/executions/:id`: Xem chi tiết execution.
- Bổ sung database indexes phục vụ sắp xếp execution toàn hệ thống theo thời gian tạo và lọc theo trạng thái.

**Frontend:**

- Xây dựng trang `/admin/executions` để tra cứu execution trên toàn hệ thống.
- Bổ sung bộ lọc theo Owner, Workflow, Execution ID, Status, Trigger và khoảng thời gian.
- Xây dựng bảng danh sách execution, hiển thị trạng thái, thời gian thực thi và mã lỗi.
- Xây dựng trang chi tiết execution và `NodeLogsTimeline` để theo dõi tiến trình các node.
- Bổ sung polling tự động mỗi 30 giây khi tab đang hiển thị; tạm dừng tạo request polling mới khi tab bị ẩn.
- Giữ giao diện ở chế độ read-only, không cung cấp thao tác Run, Retry hoặc Cancel trong phạm vi G6.

### 3.2. Xây dựng Admin Audit Log Viewer (Admin G7)

Nhóm hoàn thiện giao diện tra cứu nhật ký quản trị, giúp Admin theo dõi các thay đổi quan trọng và xác định người thực hiện thao tác.

**Backend:**

- Tái sử dụng bảng `admin_audit_events` và cơ chế audit writer đã được tích hợp ở các chức năng quản trị trước đó.
- Bổ sung các truy vấn `auditEvents()` và `auditEvent(id)` trong `PrismaAdminRead`.
- Join thông tin actor từ bảng `users` để hiển thị tên và email người thực hiện.
- Hỗ trợ phân trang phía server, sắp xếp theo `createdAt desc` và `id desc`.
- Bổ sung validation cho action, actor, target và khoảng thời gian truy vấn tối đa 90 ngày.
- Bổ sung hai API:
  - `GET /api/admin/audit-events`: Tra cứu danh sách audit event.
  - `GET /api/admin/audit-events/:id`: Xem chi tiết một audit event.
- Bảo đảm API tra cứu chỉ cung cấp các thao tác GET; không bổ sung API chỉnh sửa hoặc xóa audit event.

**Frontend:**

- Xây dựng trang `/admin/audit-events`.
- Bổ sung bộ lọc theo Actor, Action, Target và thời gian.
- Xây dựng bảng hiển thị người thực hiện, loại thao tác, tài nguyên bị tác động và thời điểm thực hiện.
- Hỗ trợ hiển thị thời gian UTC và thời gian local.
- Xây dựng `AuditDiffDialog` để đối chiếu dữ liệu Before/After.
- Xử lý an toàn các trường hợp dữ liệu null, thiếu metadata, action hoặc target type không xác định.
- Bổ sung polling khi trang đang hiển thị và dừng tạo request polling mới khi tab bị ẩn.

**Tính nhất quán dữ liệu:**

- Kiểm tra cơ chế ghi audit trong cùng transaction với thao tác thay đổi dữ liệu.
- Bổ sung kiểm thử rollback khi audit insert thất bại trên PostgreSQL.
- Xác minh các trường hợp no-op, stale revision và unauthorized không tạo audit event ngoài ý muốn.

### 3.3. Xây dựng công cụ thu thập AI Session Logging

Nhóm bổ sung công cụ thu thập lịch sử làm việc của các AI coding tools trong repository nhằm hỗ trợ truy vết quá trình phát triển, tái sử dụng ngữ cảnh và kiểm tra lại các thao tác đã thực hiện.

**Các nguồn được hỗ trợ:**

- Antigravity.
- OpenAI Codex.
- Claude.
- Cursor thông qua dữ liệu hội thoại được export.

**Các thành phần triển khai:**

- Xây dựng cơ chế thu thập session và event từ các nguồn dữ liệu native.
- Chuẩn hóa dữ liệu hội thoại, tool calls, kết quả thực thi và metadata về workspace.
- Xử lý trường hợp transcript bị thiếu, export không đầy đủ hoặc dữ liệu cũ có alias rỗng.
- Bổ sung cơ chế theo dõi thay đổi và cập nhật log mới mà không ghi đè dữ liệu đã thu thập trước đó.
- Bổ sung lifecycle management cho collector: start, stop, status và kiểm tra tiến trình đang chạy.
- Cài đặt Claude hooks tại các sự kiện PostToolUse và Stop.
- Bổ sung PowerShell scripts để cài đặt và quản lý collector trên Windows.
- Đăng ký Windows Scheduled Task để khởi chạy collector khi người dùng đăng nhập.
- Kiểm tra ownership của process bằng executable, command, workspace và process creation identity nhằm tránh nhận nhầm PID đã được hệ điều hành tái sử dụng.

**Kiểm thử và bảo mật:**

- Thực hiện kiểm thử Red/Green cho các parser, collector lifecycle, metadata binding và cơ chế phục hồi dữ liệu.
- Smoke test ghi nhận 25 sessions và hơn 6.900 events sau khi khắc phục lỗi stale PID.
- Phát hiện các encryption key trong một số AI session log thông qua Gitleaks.
- Bổ sung cơ chế redaction cho các biến thể `ENCRYPTION_KEY`, đồng thời sanitize cả dữ liệu mới và dữ liệu đã lưu trước đó.
- Kiểm tra lại các log hiện tại bằng Gitleaks và xác nhận không còn finding trong phạm vi log đã được làm sạch.
- Cấu hình Gitleaks không đăng comment trực tiếp lên Pull Request; kết quả scan vẫn được cung cấp qua Job Summary và SARIF artifact.

**Lưu ý bảo mật:** Việc làm sạch log và lịch sử commit không thay thế cho việc rotate encryption key. Việc xoay khóa và đánh giá nhu cầu re-encrypt các credential đã lưu vẫn là công việc cần theo dõi riêng.

### 3.4. Xây dựng Subscription Foundation và Free Tier

Nhóm triển khai nền tảng quản lý gói dịch vụ để mỗi người dùng Client có subscription và quota thực thi tương ứng.

**Database và Backend:**

- Bổ sung các model:
  - `SubscriptionPlan`: Lưu thông tin gói dịch vụ và giới hạn quota.
  - `Subscription`: Quản lý gói hiện tại và vòng đời subscription của người dùng.
  - `SubscriptionUsage`: Theo dõi mức sử dụng quota trong chu kỳ.
- Xây dựng module `libs/subscription` theo cấu trúc module hiện tại.
- Bổ sung repository và service phục vụ cấp phát, truy vấn subscription.
- Xây dựng seed script cho bốn gói: `FREE`, `STARTER`, `PRO` và `BUSINESS`.
- Tích hợp vào `RegisterHandler`: người dùng đăng ký với role `CLIENT` được cấp subscription Free tự động.
- Không áp dụng cơ chế cấp Free này cho các role không thuộc Client.

### 3.5. Triển khai Execution Quota Enforcement

Nhóm tích hợp quota vào các luồng thực thi workflow để bảo đảm người dùng không thể vượt quá giới hạn của gói dịch vụ.

**Cơ chế xử lý:**

- Xây dựng `QuotaEnforcer` và `QuotaReservationPort` để kiểm tra và giữ quota trước khi thực thi.
- Sử dụng PostgreSQL row-level lock thông qua `SELECT ... FOR UPDATE` nhằm tránh hai request đồng thời cùng sử dụng một phần quota còn lại.
- Kiểm tra quota trong `ExecutionStarter.start(...)` đối với Manual Trigger.
- Tích hợp kiểm tra quota vào `ReceiveWebhookHandler` trước khi đưa execution vào queue.
- Trả về HTTP 429 khi quota đã hết.
- Phân biệt loại trigger khi ghi nhận usage để phục vụ thống kê mức sử dụng.
- Bảo đảm việc kiểm tra và cập nhật usage được thực hiện theo cơ chế nguyên tử, hạn chế race condition khi có nhiều request đồng thời.

### 3.6. Tích hợp VNPay Sandbox và xử lý Payment

Nhóm xây dựng module Payment độc lập để tích hợp thanh toán VNPay Sandbox và quản lý trạng thái đơn hàng thanh toán trong hệ thống.

**Backend Payment Module:**

- Bổ sung model `PaymentOrder` để lưu thông tin đơn hàng, số tiền, trạng thái và snapshot gói dịch vụ tại thời điểm thanh toán.
- Xây dựng module `libs/payment`.
- Triển khai tiện ích tạo và xác minh chữ ký HMAC-SHA512 theo giao thức VNPay.
- Bổ sung cấu hình VNPay thông qua environment variables; hệ thống từ chối khởi động nếu thiếu cấu hình bắt buộc thay vì sử dụng giá trị mặc định không an toàn.
- Xây dựng API tạo checkout:
  - `POST /api/billing/checkout`: Tạo payment order trạng thái PENDING và trả về URL thanh toán đã ký.
- Xây dựng các endpoint tiếp nhận kết quả:
  - `GET /api/billing/vnpay/ipn`: Tiếp nhận kết quả thanh toán server-to-server từ VNPay.
  - `GET /api/billing/vnpay/return`: Xử lý người dùng được chuyển hướng trở lại ứng dụng.
- Kiểm tra chữ ký, mã đơn hàng, số tiền và trạng thái giao dịch trước khi xác nhận thanh toán.
- Sử dụng atomic repository transition để bảo đảm các callback lặp lại hoặc đồng thời không xử lý thanh toán thành công nhiều lần.
- Phát `PaymentCompletedEvent` sau khi xác nhận thanh toán hợp lệ.

**Immediate Payment Event Dispatch và Outbox:**

- Bổ sung cơ chế transactional outbox để lưu payment event cùng transaction với thay đổi trạng thái payment order.
- Xây dựng `PaymentEventDispatcher` và BullMQ dispatcher để enqueue công việc xử lý event ngay sau khi payment transition thành công.
- Worker có thể xử lý event theo event identity cụ thể thay vì chỉ chờ lần chạy định kỳ tiếp theo.
- Giữ scheduled maintenance processor làm cơ chế recovery cho các event chưa được xử lý do queue hoặc dispatcher gặp lỗi.
- Bổ sung kiểm thử cho immediate dispatch, queue failure, duplicate callback và scheduled recovery.
- Browser return sử dụng chung logic settlement idempotent với IPN; kết quả thành công chỉ được chấp nhận sau khi xác minh chữ ký và xử lý phía server, không tin cậy thông tin success chỉ dựa trên URL redirect.

### 3.7. Triển khai Subscription Lifecycle Management

Nhóm hoàn thiện vòng đời subscription sau khi người dùng thanh toán hoặc thay đổi lựa chọn gói dịch vụ.

- Xử lý `PaymentCompletedEvent` để nâng cấp subscription và cấp quota tương ứng.
- Thiết lập chu kỳ subscription mới sau khi nâng cấp thành công.
- Hỗ trợ lên lịch downgrade vào cuối chu kỳ hiện tại thông qua `nextPlanId`.
- Hỗ trợ hủy tự động gia hạn thông qua `autoRenew`.
- Bổ sung chức năng chuyển về gói Free khi subscription trả phí hết hạn.
- Xây dựng BullMQ worker để xử lý outbox event, áp dụng downgrade, đánh dấu subscription hết hạn và reset quota Free theo chu kỳ.
- Bổ sung migration phục vụ subscription lifecycle outbox và các bảng billing.
- Kiểm tra tính idempotent của quá trình fulfillment để tránh cấp quota hoặc cập nhật subscription nhiều lần khi job được retry.

### 3.8. Xây dựng Client Billing Dashboard

Nhóm triển khai giao diện để người dùng theo dõi gói dịch vụ, quota và lịch sử thanh toán.

Các chức năng chính:

- Hiển thị subscription hiện tại và trạng thái gói dịch vụ.
- Hiển thị quota đã sử dụng và tổng quota được cấp.
- Hiển thị danh sách các gói dịch vụ và thao tác nâng cấp/hạ cấp.
- Tích hợp chuyển hướng đến VNPay Sandbox khi người dùng thực hiện thanh toán.
- Xây dựng trang Payment Result để xử lý kết quả sau khi VNPay chuyển hướng về ứng dụng.
- Không xác nhận thanh toán thành công chỉ dựa vào query parameters trên URL; kết quả phải được xác minh và settlement ở Backend.
- Xây dựng bảng lịch sử giao dịch với trạng thái thanh toán.
- Bổ sung cảnh báo khi subscription hết hạn.

### 3.9. Xây dựng Admin Billing Management

Nhóm mở rộng Admin Portal để quản lý danh mục gói dịch vụ và theo dõi tình trạng thanh toán của người dùng.

**Backend:**

- Bổ sung revision cho `SubscriptionPlan` và command cập nhật plan có audit.
- Kiểm tra stale revision để tránh ghi đè thay đổi khi nhiều Admin cập nhật đồng thời.
- Không tạo revision hoặc audit event mới khi thao tác không làm thay đổi dữ liệu.
- Bổ sung các truy vấn có giới hạn dữ liệu cho plans, subscriptions, payment orders và doanh thu.
- Bổ sung các endpoint được bảo vệ bằng JWT và ADMIN role.
- Hỗ trợ tìm kiếm, lọc và phân trang dữ liệu subscription/payment.

**Frontend:**

- Xây dựng trang Admin Billing và giao diện chỉnh sửa giá/quota của các gói.
- Bổ sung các màn hình tra cứu subscription và payment order.
- Hiển thị tổng hợp doanh thu từ các payment order đã hoàn tất, phân nhóm theo plan và thời gian thanh toán.
- Tích hợp Billing vào route và navigation của Admin Portal.

---

## 4. Kết quả kiểm thử và chất lượng

Theo checklist triển khai và bằng chứng kiểm thử trong các task/spec của repository:

| Hạng mục | Kết quả |
| --- | --- |
| Execution Monitoring – Backend | Unit regression 29 suites / 347 tests PASS; integration Admin 3 suites / 30 tests PASS |
| Execution Monitoring – Frontend | Admin tests 10 files / 26 tests PASS |
| Audit Log Viewer – Backend | Integration Admin 4 suites / 37 tests PASS; HTTP validation và characterization 34 tests PASS |
| Audit Log Viewer – Frontend | Admin regression 12 files / 35 tests PASS |
| AI Session Logging | 15 tests PASS; lint, strict type-check và build tooling PASS |
| AI Session Logging – Gitleaks | Scan các log hiện tại sau redaction không còn finding; scan lịch sử commit ban đầu vẫn phát hiện dữ liệu cũ cần xử lý |
| Subscription Foundation | Prisma validate và seed 4 plans thành công; các test cấp Free cho Client PASS |
| Execution Quota Enforcement | Unit tests cho quota reservation, Manual Trigger và Webhook Trigger PASS |
| VNPay Payment Gateway | Unit tests cho signer, VNPay service, checkout và IPN PASS; kiểm tra duplicate callback |
| Payment Outbox | 22 tests trên 4 suites PASS cho immediate dispatch và scheduled recovery |
| Payment Return Settlement | 4 suites / 24 tests PASS; kiểm tra browser return hợp lệ và chữ ký không hợp lệ |
| Subscription Lifecycle | 5 suites / 32 tests PASS cho lifecycle và outbox |
| Client Billing Dashboard | Frontend 4 files / 5 tests PASS; Backend 2 suites / 3 tests PASS |
| Admin Billing Management | Backend 5 suites / 32 tests PASS; Frontend 2 files / 3 tests PASS |
| Backend lint/type-check/build | Các lượt kiểm tra tập trung được ghi nhận PASS; NestJS build compile thành công |
| Frontend lint/type-check/build | Các lượt kiểm tra tập trung PASS; Vite production build thành công |
| Prisma | Generate, format, validate và các migration thuộc phạm vi triển khai được kiểm tra thành công |

**Các tình huống quan trọng đã được kiểm tra:**

- Admin chỉ truy cập metadata execution được whitelist, không làm lộ prompt, secret, input/output hoặc stack trace.
- Execution Monitoring và Audit Log Viewer hỗ trợ phân trang, lọc dữ liệu và xử lý các trường hợp null/unknown an toàn.
- Audit event được ghi cùng transaction với thao tác quản trị; lỗi ghi audit có thể rollback transaction liên quan.
- Collector xử lý được nhiều nguồn AI session, tránh ghi đè dữ liệu khi export thiếu và phục hồi trạng thái collector khi PID cũ không còn hợp lệ.
- Encryption key được redaction khỏi các log hiện tại đã xử lý.
- Client được cấp Free subscription khi đăng ký.
- Hai request đồng thời không thể cùng tiêu thụ vượt quá quota còn lại.
- Manual và Webhook execution bị từ chối khi quota đã hết.
- VNPay callback kiểm tra chữ ký và số tiền; callback trùng không tạo fulfillment lặp.
- Browser return không thể giả mạo trạng thái thanh toán thành công chỉ bằng cách sửa URL.
- Payment event được enqueue ngay sau khi settlement thành công; scheduled processor vẫn hỗ trợ recovery.
- Subscription được cập nhật plan/quota theo lifecycle; downgrade và cancel được áp dụng theo chu kỳ.
- Admin plan update có revision và audit, xử lý stale revision và no-op.

**Lưu ý về phạm vi xác minh:**

- Các kết quả kiểm thử nêu trên là kết quả từ những suite và lệnh kiểm tra tập trung được ghi nhận trong task evidence; không đại diện cho một lần chạy toàn bộ test suite của toàn repository.
- Một số lệnh NestJS build có cảnh báo môi trường `spawn EPERM`, nhưng quá trình webpack compilation vẫn hoàn tất thành công.
- Frontend Vite build còn cảnh báo bundle/chunk vượt ngưỡng khuyến nghị 500 kB; build không bị chặn.
- AI session logging đã được kiểm tra trên dữ liệu thực tế của workspace; Cursor hiện chưa có transcript phù hợp trong workspace để thu thập native.
- Việc làm sạch các log hiện tại không đồng nghĩa toàn bộ lịch sử Git cũ đã sạch. Việc xử lý lịch sử commit cần được xác minh trên nhánh remote; rotate encryption key và đánh giá re-encrypt credential vẫn là các việc cần theo dõi.
- Chưa thực hiện benchmark trên dữ liệu production lớn cho các truy vấn Admin Monitoring/Audit và các truy vấn Billing.

---

## 5. Kết quả đạt được

1. Hoàn thành Execution Monitoring (G6), cho phép Admin tra cứu và xem chi tiết execution trên toàn hệ thống.
2. Hoàn thành Admin Audit Log Viewer (G7), hỗ trợ lọc và đối chiếu Before/After của các thao tác quản trị.
3. Bổ sung công cụ AI Session Logging, hỗ trợ thu thập và chuẩn hóa lịch sử làm việc từ nhiều AI coding tools.
4. Bổ sung cơ chế redaction để hạn chế rò rỉ encryption key trong AI session logs và cải thiện cấu hình security scanning.
5. Xây dựng nền tảng Subscription & Billing với bốn gói dịch vụ FREE, STARTER, PRO và BUSINESS.
6. Tích hợp quota enforcement vào Manual và Webhook Trigger, sử dụng row-level locking để bảo đảm tính nguyên tử khi cập nhật usage.
7. Tích hợp VNPay Sandbox, hỗ trợ checkout, IPN và browser return với kiểm tra chữ ký và idempotent settlement.
8. Bổ sung transactional outbox và immediate BullMQ dispatch để xử lý payment event ngay sau khi thanh toán thành công, đồng thời giữ scheduled recovery.
9. Hoàn thiện subscription lifecycle gồm upgrade, downgrade, cancel, expiration và chuyển về Free.
10. Hoàn thành Client Billing Dashboard và Admin Billing Management.
11. Bổ sung các migration, unit tests, integration tests và frontend tests tương ứng với các chức năng được triển khai.

---

## 6. Khó khăn và hướng giải quyết

- **Bảo mật dữ liệu trong Execution Monitoring:** Dữ liệu execution có thể chứa prompt, payload hoặc thông tin nhạy cảm. Nhóm sử dụng projection theo whitelist để chỉ trả về metadata phục vụ giám sát.
- **Tính nhất quán của Audit Log:** Nếu thao tác quản trị thành công nhưng ghi audit thất bại, lịch sử sẽ không phản ánh đúng trạng thái hệ thống. Nhóm đưa audit writer vào cùng transaction và kiểm tra rollback trên PostgreSQL.
- **Khác biệt định dạng giữa các AI coding tools:** Mỗi công cụ lưu session theo cấu trúc khác nhau. Nhóm xây dựng parser theo từng nguồn và chuẩn hóa về một định dạng chung.
- **Collector nhận nhầm process sau khi Windows khởi động lại:** PID cũ có thể được hệ điều hành tái sử dụng. Nhóm xác minh executable, command, workspace và creation identity trước khi thao tác với process.
- **Rò rỉ encryption key trong log:** Gitleaks phát hiện dữ liệu nhạy cảm trong một số log và commit cũ. Nhóm bổ sung redaction cho dữ liệu mới và dữ liệu đã lưu, đồng thời xác minh lại bằng phiên bản Gitleaks tương thích CI. Việc rotate key vẫn cần thực hiện riêng.
- **Race condition khi nhiều execution sử dụng quota:** Nếu chỉ đọc usage rồi cập nhật riêng lẻ, nhiều request có thể cùng vượt qua bước kiểm tra. Nhóm sử dụng PostgreSQL row-level lock để thực hiện kiểm tra và giữ quota nguyên tử.
- **Xử lý callback thanh toán lặp:** VNPay IPN và browser return có thể được gửi nhiều lần hoặc đồng thời. Nhóm sử dụng atomic state transition và idempotent settlement.
- **Độ trễ kích hoạt subscription sau thanh toán:** Nếu chỉ dựa vào scheduled processor, payment event có thể phải chờ đến chu kỳ chạy tiếp theo. Nhóm bổ sung immediate BullMQ dispatch qua transactional outbox, đồng thời giữ scheduled processor làm cơ chế recovery.
- **Đảm bảo subscription không bị cập nhật lặp khi job retry:** Nhóm sử dụng outbox event identity và các thao tác fulfillment có tính idempotent để hạn chế cấp quota hoặc cập nhật trạng thái nhiều lần.
- **Kiểm soát thay đổi gói dịch vụ từ Admin:** Nhiều Admin có thể cập nhật cùng một plan. Nhóm bổ sung revision, stale revision handling và audit event để kiểm soát xung đột.

---

## 7. Phạm vi còn lại và kế hoạch tuần tiếp theo

Sau Tuần 12, nhóm đã hoàn thành các chức năng Admin Execution Monitoring (G6), Audit Log Viewer (G7) và triển khai phần lớn hệ thống Subscription & Billing. Trong tuần tiếp theo, nhóm tập trung xử lý các lỗi còn lại của Execution Monitoring và mở rộng khả năng tự động hóa workflow bằng Schedule Node.

### 7.1. Fix bugs cho Execution Monitoring

Tiếp tục triển khai theo đặc tả tại [specs/fix-monitoring](../specs/fix-monitoring/).

Các công việc ưu tiên:

1. Sửa lỗi xử lý terminal event khiến stream có thể ngừng nhận các node event tiếp theo.
2. Chuẩn hóa việc mapping node lifecycle status giữa backend event, snapshot, execution cache và giao diện.
3. Bảo đảm event cũ không ghi đè trạng thái mới hơn; xử lý đúng partial event và timestamp.
4. Sửa trạng thái canvas khi chuyển giữa các execution hoặc khi snapshot đang được tải.
5. Xử lý an toàn reconnect callback sau khi unsubscribe và xác thực execution ID trước khi cập nhật cache.
6. Đồng bộ status normalization giữa Execution Table và Execution Canvas, bao gồm timeout và status không xác định.
7. Sửa cách hiển thị execution duration, sử dụng giá trị duration milliseconds thay vì hiển thị nhầm thời điểm bắt đầu.

### 7.2. Triển khai Schedule Node

- Nghiên cứu và hoàn thiện luồng Scheduled/Cron Trigger.
- Xây dựng khả năng cấu hình lịch chạy cho workflow thông qua Schedule Node.
- Tích hợp cơ chế đăng ký, kích hoạt và quản lý lịch chạy với workflow lifecycle.
- Bảo đảm scheduled execution đi qua execution pipeline hiện tại và tuân thủ subscription quota.
- Kiểm tra việc xử lý timezone, lịch chạy định kỳ, trạng thái workflow và các trường hợp cập nhật/hủy lịch.
- Bổ sung kiểm thử cho việc tạo lịch, kích hoạt, thực thi theo lịch và xử lý lỗi.

---

## 8. Tài liệu và Pull Request liên quan

- [PR #44 – Admin/logs](https://github.com/Kaiettt/workflow-automation/pull/44)
- [PR #45 – Subscription-based Billing, VNPay Sandbox và Execution Quota](https://github.com/Kaiettt/workflow-automation/pull/45)
- [Execution Monitoring Bug Fix Specification](../specs/fix-monitoring/)
- [Subscription & Billing Specifications](../specs/subscription-billing/)
- [AI Session Logging Specification](../specs/ai-session-logging/)
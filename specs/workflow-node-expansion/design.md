# Thiết kế tích hợp

[Tiêu chí](spec.md) · [Thứ tự](plan.md) · [Ma trận kiểm thử](task.md)

Đã chốt đợt 1 gồm Sheets, Tách mảng và Loại trùng. Khóa tra cứu trùng phải báo lỗi và yêu cầu khóa duy nhất. Loại trùng chỉ trong đầu vào mỗi lần gọi bước. Các tên mới, giới hạn và chính sách bên dưới là đề xuất kỹ thuật.

## 1. Điểm mở rộng hiện tại

Đường dẫn backend tính từ monolith-backend, đường dẫn giao diện tính từ frontend/src/features/workflow.

| Thành phần hiện có | Thay đổi dự kiến |
|---|---|
| prisma/seed-mvp.ts, prisma/mvp-node-schemas.ts | Cập nhật schema và danh mục theo cách chạy seed nhiều lần không nhân bản. Kiểm tra cả DB mới và DB đã seed. Đừng sửa snapshot đã xuất bản |
| libs/execution/src/domain/constants/execution.constants.ts, execution.module.ts trong libs/execution/src | Đăng ký khóa mới cùng executor. Kiểm tra mọi khóa công khai đều chạy được |
| libs/execution/src/domain/models/item.ts, application/executors/aggregate-executor.ts trong cùng module | Dùng Item có json và pairedItem tùy chọn. Bước xử lý danh sách chạy once, tự gán chỉ số đầu vào trực tiếp. Kiểm tra chỉ số qua chuỗi nhiều bước |
| libs/designer/src/application/utils/workflow-validation.util.ts và utils/workflow-validation.util.ts bên giao diện | Lỗi tại trường khi sửa, kiểm tra lại ở máy chủ khi xuất bản và khi chạy với biểu thức đã giải. Cho lưu nháp chưa đủ trường |
| utils/node-config.ts, utils/node-guides.ts, utils/nodeSampleOutputs.ts, templates/catalog.ts | Nhãn, ví dụ dữ liệu, gợi ý ánh xạ theo thao tác bằng tiếng Việt. Giữ khóa máy, dữ liệu và biểu thức nguyên dạng |

## 2. Google Sheets

### Tương thích và cấu hình

GoogleSheetReadRowsExecutor hiện chạy once, bỏ qua items và gọi values.get. Giữ khóa integration.google_sheet.readRows và ba trường credential_id, spreadsheet_id, sheet_name. Đề xuất dùng một khóa công khai, trường operation mặc định read khi vắng mặt. Tách xử lý nội bộ theo operation, từ chối giá trị lạ. Đảm bảo schema cũ không loại mất operation khiến lệnh ghi thành đọc. Kiểm tra vòng lưu nháp → xuất bản → tải phiên bản → chạy.

| operation | Trường thêm | Đầu ra |
|---|---|---|
| read | Không | Hành vi hiện tại, không thêm metadata |
| find | keyColumn, keyValue | Mỗi đầu vào có thêm sheets gồm found, rowNumber, row. Không khớp thì hai trường sau là null |
| append | columns là ánh xạ tiêu đề sang giá trị | Mỗi mục thành công có sheets gồm operation, rowNumber |
| update | rowNumber, keyColumn, keyValue, columns | Thay metadata sheets của bước tìm bằng kết quả ghi, giữ các trường nghiệp vụ khác |

Ví dụ tìm khách có đầu vào và kết quả như sau.

~~~json
{
  "customerId": "KH01",
  "status": "Đã gọi",
  "sheets": {
    "found": true,
    "rowNumber": 5,
    "row": {"Mã": "KH01", "Tình trạng": "Mới"}
  }
}
~~~

IF kiểm tra sheets.found. Nhánh đúng lấy sheets.rowNumber, đối chiếu cột Mã với customerId rồi ghi Tình trạng từ status. Nhánh sai dùng append với cả hai cột. Đề xuất trường tên kết quả tùy chọn mặc định sheets, chặn ghi đè dữ liệu nghiệp vụ trừ khi chỉ định thay kết quả tìm. Mẫu phải cấu hình tường minh.

### Thực thi

1. Giữ đọc chạy một lần. Với thao tác mới, giải biểu thức keyValue, rowNumber và từng giá trị columns theo đúng mục qua node-config-resolver.ts. Viết test hai mục khác nhau trước. Nếu resolver chỉ giải một lần cho once, tách phần cấu hình tĩnh và phần ánh xạ theo mục trước khi gọi executor. Không dùng mục đầu làm giá trị chung. Đầu vào rỗng không gọi Google cho thao tác mới.
2. Xác thực quyền sở hữu kết nối ở backend. libs/integrations/src/infrastructure/services/google-oauth.service.ts hiện yêu cầu spreadsheets.readonly. Đề xuất xin thêm quyền spreadsheets chỉ khi cần ghi, kiểm tra scope được cấp thực tế, bảo toàn quyền khác và kết nối đang hoạt động nếu người dùng từ chối. Rà cách lưu scope và yêu cầu xét duyệt Google trước phát hành. Không đưa token vào cấu hình hoặc nhật ký.
3. Dùng cổng truy cập Sheets, adapter Google và client giả cho test. Đọc tiêu đề dòng 1, escape tên trang tính theo A1, chỉ cho chọn cột đã biết. Không nhận range tùy ý từ dữ liệu. Từ chối tiêu đề rỗng hoặc trùng trên vùng sử dụng. So khớp chính xác chuỗi hiển thị, không cắt số 0 đầu mã. Bỏ hàng có khóa trống trong chỉ mục, từ chối khóa tìm rỗng. Tìm theo chỉ mục dựng một lần cho danh sách, trả số hàng vật lý tính từ 1 kể cả hàng trống.
4. Kiểm tra toàn bộ ánh xạ trước khi bắt đầu ghi. Không ghi khóa trùng trong cùng lô cập nhật. Chỉ nhận số hàng nguyên từ 2. Cấm sửa cột khóa khi cập nhật. Kiểm tra lại khóa duy nhất tại hàng đích ngay trước ghi. Dùng RAW, chỉ gửi các ô được ánh xạ, chuỗi rỗng xóa giá trị, null và đối tượng bị từ chối. Với append lấy số hàng từ phản hồi, không suy từ độ dài bảng.
5. Ghi tuần tự, dừng tại lỗi đầu tiên. Đề xuất ghi tiến độ theo execution, node và chỉ số mục trước/sau lần gọi. Đánh dấu chưa rõ nếu mất phản hồi hoặc crash khi đang ghi. Hiện thống kê và chỉ số cần đối soát, không lưu payload nhạy cảm trong lỗi. Rà khả năng tái sử dụng lịch sử bước trước khi thêm bảng. Không tự phát lại ghi, kể cả khi worker nhận lại job. Với 403 phân biệt thiếu scope và thiếu quyền trên tệp. 429 hiển thị giới hạn. Không đưa lỗi SDK nguyên văn ra UI.

Việc kiểm tra rồi ghi không phải giao dịch nguyên tử. Người khác vẫn có thể đổi hàng giữa hai yêu cầu, hai lượt tìm cùng lúc vẫn có thể thêm trùng. Nếu cần duy nhất tuyệt đối, phải chọn nơi lưu hỗ trợ ràng buộc duy nhất trước khi dùng làm nguồn chuẩn.

## 3. Hai phép biến đổi thuần

- data.splitOut nhận fieldPath, outputField mặc định line, keepParent mặc định true. Đường dẫn theo dấu chấm qua thuộc tính riêng, cấm khóa prototype nguy hiểm. Xuất từng phần tử vào outputField, sao chép các trường còn lại nếu giữ cha, loại đúng lá nguồn, không sửa object gốc. Kiểm tra đụng tên trước. Tổng thời gian theo số mục sinh và kích thước dữ liệu sao chép. Đề xuất tối đa 10.000 mục mỗi bước hoặc giới hạn nền tảng nếu thấp hơn, kiểm tra cả kích thước tuần tự hóa trước khi phát.
- data.removeDuplicates nhận keyPaths là danh sách đường dẫn khác rỗng, không lặp. Chỉ nhận chuỗi không toàn khoảng trắng, số hữu hạn hoặc boolean. Mã hóa tuple JSON có thứ tự, dùng Set cục bộ, không nối chuỗi bằng dấu phân cách. Duyệt một lượt, giữ bản đầu và chỉ số gốc, không đổi thứ tự. Chi phí bộ nhớ theo số khóa khác nhau. Không dùng Redis để lưu khóa giữa lượt.
- Ví dụ A có hai dòng cùng lineId=1, B có một dòng lineId=1. Sau tách có 3 mục, sau loại trùng theo orderId và line.lineId còn 2 với pairedItem là 0 và 2 tại bước loại trùng. Không dùng mã sản phẩm thay mã dòng vì hai dòng cùng sản phẩm có thể hợp lệ.

## 4. Hợp nhất ở đợt 2

Đề xuất data.mergeByKey với hai cổng left và right, leftKey, rightKey, mode left hoặc inner, outputField mặc định customer. Kiểm tra cổng đích từ React Flow qua lưu nháp, snapshot, tải lại và thực thi. Nếu thiếu dữ liệu cổng đích, bổ sung tùy chọn trên cạnh và kiểm tra tương thích phiên bản cũ. Không suy trái/phải từ vị trí dây.

workflow-execution.entity.ts hỗ trợ đồ thị không chu trình. application/services/workflow-engine.ts duyệt topo, collectNodeInputs làm phẳng items và inputSources. Giữ đường cũ cho node hiện có. Riêng Merge nhóm theo cổng trước khi làm phẳng, giữ trạng thái hoàn tất rỗng, không được kích hoạt và lỗi. Nếu cả hai không kích hoạt thì bỏ qua. Nếu chỉ trái bị bỏ qua thì trả rỗng khi phải hoạt động. Dựng Map khóa phải duy nhất, dùng quy tắc kiểu của D02, duyệt trái theo thứ tự. Cấm đè outputField. Lưu nguồn trái chính và tham chiếu nguồn phải riêng trong lịch sử, không ép hai nguồn vào một pairedItem. Không tạo worker đợi nhánh.

## 5. Chờ ở đợt 3

Đề xuất control.wait nhận durationSeconds từ 1 đến 2.592.000 hoặc until dạng ISO có múi giờ, đúng một trường. Một hạn cho cả danh sách. Đổi sang UTC, hiển thị giờ địa phương. Bản đầu tạm dừng toàn lượt, kể cả nhánh chưa duyệt. Từ chối Wait trên đường cần trả lời webhook đồng bộ nếu chưa có cơ chế trả lời sớm.

- prisma/schema.prisma chưa có WAITING. Thêm trạng thái, checkpoint có executionId, versionId, nodeId, generation, wakeAt, con trỏ topo tiếp theo, produced theo cổng còn cần dùng, inputSources và thông tin run cần khôi phục. Khóa duy nhất theo lượt và generation, chỉ mục trạng thái và hạn. Không lưu credential, giới hạn dung lượng và áp dụng chính sách lưu trữ lịch sử.
- Giao dịch lưu checkpoint và chuyển RUNNING → WAITING. workflow-engine.ts hiện kết thúc trong finally, cần tách thoát tạm khỏi thành công/thất bại. Phát sự kiện chờ sau commit. Lập job trì hoãn BullMQ với ID ổn định, quét bù hạn đến nhưng thiếu job. Không giữ worker ngủ.
- infrastructure/queue/execution.processor.ts hiện nhận QUEUED. Tách đường resume, kiểm tra thời điểm bằng đồng hồ máy chủ, nhận nguyên tử theo WAITING và generation, chuyển RUNNING. Job cũ hoặc trùng bỏ qua. Hủy dùng cùng điều kiện cạnh tranh, khi đã nhận tiếp thì áp quy tắc hủy đang chạy. Nếu worker chết sau nhận, cần lease và rà tiến độ trước khi phục hồi, không tự phát lại tác vụ ghi chưa rõ kết quả.
- Đồng bộ DTO, bộ lọc, sự kiện thời gian thực, tính thời lượng và quota. Không tính thêm một lượt khi resume. Kiểm thử chuỗi hai Wait để job đầu không đánh thức lần sau. Dọn checkpoint khi kết thúc theo chính sách dữ liệu. Trước rollback phải xử lý hết lượt đang chờ.

## 6. Hợp đồng thực tế của đợt 1

- Danh mục dùng prisma/seed-workflow-nodes.ts trong cùng một giao dịch, được gọi từ seed-ai.ts sau seed MVP. Không cần migration. Cập nhật riêng từ monolith-backend bằng lệnh dưới đây sau khi kiểm tra đích và quyền quản lý danh mục. Lệnh đòi hỏi đã có mục đọc Google Sheets. Lỗi bất kỳ sẽ hoàn tác giao dịch. Giữ nguyên trạng thái bật tắt các mục hiện có.

~~~powershell
node --env-file=.env -r ts-node/register prisma/seed-workflow-nodes.ts
~~~

- Google Sheets dùng khóa cũ. Giao diện lưu columns dạng danh sách các cặp name và value để biểu thức trong từng giá trị được resolver hiện tại hỗ trợ. Trường rowNumber có thể là biểu thức. Sau bước find, chọn replaceResult khi ghi vào cùng trường sheets, hoặc đặt outputField khác. Không tự ghi đè nếu chưa chọn. Thao tác đọc giữ định dạng cũ, không tự tạo trường số hàng.
- Khi chọn thao tác ghi, yêu cầu kết nối mới thêm tham số sheetsWrite=true vào đường dẫn Google auth. Trạng thái xác thực một lần lưu ở Redis trong 600 giây. Cần Redis hoạt động và hỗ trợ GETDEL. Các cửa sổ kết nối đã mở trước lúc nâng cấp cần mở lại. Khi xuất bản, CheckSheetsWriteQuery kiểm tra kết nối theo chủ quy trình và scope trong dữ liệu bí mật. Khi chạy, kiểm tra lại scope và phản hồi Google.
- Lịch sử bước khi đang ghi lưu số mục thành công, chỉ số đang chờ xác nhận tính từ 1 và số mục chưa xử lý trong output của ExecutionNodeLog. Khi thành công, đầu ra thật thay tiến độ. Khi lỗi, thông báo lỗi chứa số lượng để đối soát. Không có bảng nhật ký riêng từng hàng. Không thể suy ra chắc chắn kết quả của yêu cầu đã gửi khi mất phản hồi.
- Tách mảng giới hạn 10.000 mục và 10 MiB đầu ra tuần tự hóa. Loại trùng nhận keyPaths dạng chuỗi cách nhau bằng dấu phẩy trên giao diện. Backend cũng nhận mảng chuỗi. Khóa theo dấu chấm qua thuộc tính riêng. Không truy cập chỉ số mảng trong đường dẫn.

### Hai quy trình kiểm tra thủ công

1. Webhook nhận body gồm orderId và products. Tách body.products thành line, giữ trường cha. Loại trùng với body.orderId, line.lineId. Thêm hàng cho mỗi mục, ánh xạ cột Mã đơn bằng {{$json.body.orderId}} và cột Mã dòng bằng {{$json.line.lineId}}. Gom dữ liệu rồi gửi Gmail tới địa chỉ thử. Kiểm tra số dòng ghi và số thư gửi. Không tự gửi lại khi gặp lỗi ghi.
2. Chuẩn hóa khách Messenger về customerId, name. Tìm khóa ở cột Mã theo {{$json.customerId}}. IF so sánh {{$json.sheets.found}} với true. Nhánh đúng cập nhật hàng {{$json.sheets.rowNumber}}, dùng lại khóa tìm và chỉ ghi cột Tên. Nhánh sai thêm cả Mã và Tên. Đặt outputField là saved ở hai nhánh để giữ lại kết quả tra cứu. Tạo hai dòng trùng Mã trong bảng thử và kiểm tra không có thao tác ghi.

## 7. Hợp đồng đã triển khai đợt 2

Danh mục dùng data.mergeByKey. Script seed-workflow-nodes.ts ở mục 6 hiện cập nhật bốn mục gồm ba mục đợt 1 và Hợp nhất. Không có thay đổi bảng. Triển khai backend và worker hỗ trợ executor mới trước khi cập nhật danh mục.

| Cấu hình | Giá trị mẫu | Ý nghĩa |
|---|---|---|
| leftKey | customerId | Đường dẫn khóa trên mục bên Trái |
| rightKey | id | Đường dẫn khóa duy nhất bên Phải |
| mode | left | left giữ các mục bên Trái, inner chỉ giữ mục khớp |
| outputField | customer | Tên trường thêm vào mục bên Trái, không được trùng trường hiện có |

Cạnh vào phải mang targetHandle bằng left hoặc right. Diagram và trang phiên bản đều dùng hai cổng này. Mỗi cổng nhận đúng một cạnh. Cấu hình lưu nháp có thể chưa đủ dây, xuất bản và chạy kiểm tra lại. Việc ghép dựa trên nhãn cổng được giữ trong inputSources. Khi thứ tự lưu cạnh đổi, chỉ số đầu vào phẳng có thể đổi nhưng dữ liệu ghép và thứ tự bên Trái không đổi.

Ví dụ bên Trái gồm hai đơn DH1 và DH2 mang customerId lần lượt là KH1 và KH2. Bên Phải có duy nhất khách id KH1 tên An. Chế độ left cho kết quả dưới đây. Chế độ inner chỉ trả đơn DH1.

~~~json
[
  {"orderId":"DH1","customerId":"KH1","customer":{"id":"KH1","name":"An"}},
  {"orderId":"DH2","customerId":"KH2","customer":null}
]
~~~

Đọc tên khách từ {{$json.customer.name}} khi có khớp. Kiểm tra customer khác null trước khi dùng trường con. Chỉ số pairedItem vẫn theo mục bên Trái. matchedSource ghi nodeId và index đầu ra thực của nguồn bên Phải khi có khớp, tách khỏi json nghiệp vụ. Tham chiếu theo tên bước vẫn đi theo nguồn chính bên Trái. Giới hạn dữ liệu xuất 10 MiB để tránh nhân bản quá nhiều dữ liệu khách.

## 8. Hợp đồng thực tế của Chờ

Bước control.wait dùng một trong hai cấu hình. Thời lượng nguyên từ 1 đến 2.592.000 giây. Mốc thời gian tuyệt đối cần có múi giờ, mốc đã qua đi tiếp ngay. Khóa mode mặc định duration trên giao diện. Bước tác động đến toàn bộ phần còn lại của lượt chạy, kể cả nhánh chưa duyệt.

~~~json
{"mode":"duration","durationSeconds":3600}
~~~

~~~json
{"mode":"until","until":"2030-01-01T09:00:00+07:00"}
~~~

### Lưu trạng thái, tiếp tục và hủy

1. Bước Chờ giữ nguyên từng mục. Nhật ký node đánh dấu đã xử lý đầu vào, còn trạng thái lượt chạy là WAITING. Sau khi lưu, phát execution.waiting kèm wakeAt. Không gửi thông báo hoàn tất, không tính thêm lượt.
2. Dùng chính dòng executions. Một thao tác ghi có điều kiện chuyển RUNNING thành WAITING và lưu wake_at, wait_token UUID mới, wait_state mã hóa bằng ENCRYPTION_KEY. Phiên bản dùng workflow_version_id đã có. Dữ liệu trước mã hóa tối đa 10 MiB, gồm vị trí tiếp theo, các lượt chạy node, nguồn từng mục và số lượng theo từng cổng. Không lưu đối tượng kết nối. Không đổi khóa mã hóa khi còn lượt chờ nếu chưa có kế hoạch chuyển khóa.
3. BullMQ đặt job trì hoãn theo mã lượt và token. Job không mang dữ liệu nghiệp vụ. Khi khởi động và mỗi 15 giây, quét tối đa 100 lượt đến hạn để bù job bị mất. Thời điểm hẹn là thời điểm sớm nhất, có thể trễ khi hàng đợi bận.
4. Cập nhật nguyên tử theo id, token, trạng thái và hạn đã đến. Kiểm tra chủ sở hữu còn hoạt động và khôi phục đúng phiên bản đã chạy. Phát execution.started giữ mốc bắt đầu gốc. Lượt đang chạy sau khi nhận có thời hạn 120 giây, gia hạn mỗi 30 giây và trước mỗi bước. Nếu mất worker sau khi nhận và hết hạn, đánh dấu FAILED để đối soát, không tự chạy lại tác vụ có thể đã ghi ra ngoài.
5. POST /api/executions/{id}/cancel-wait yêu cầu đăng nhập. Chỉ chủ workflow hủy được khi còn WAITING. Nếu đã có worker nhận hoặc không có quyền, trả lỗi 409. Khi hủy thành công, xóa trạng thái lưu, phát execution.cancelled. Job cũ đến sau sẽ không được nhận. Khi lượt chạy kết thúc, xóa các trường lưu tạm.
6. Giao diện dùng giờ địa phương, làm mới khi đang chờ ngay cả khi kết nối SSE còn mở. Quản trị có thêm bộ lọc WAITING. Thời lượng tổng gồm thời gian chờ, cột duration_ms của lượt chạy đổi sang double precision để tránh tràn với 30 ngày. Thời lượng của từng node vẫn giữ kiểu cũ.

### Phát hành

- Sao lưu và kiểm tra thời gian khóa bảng trước migration 20261220000100_wait_execution. Thay kiểu duration_ms có thể ghi lại bảng executions. Dùng môi trường thử riêng trước khi chạy prisma migrate deploy và prisma generate trên môi trường đích.
- Đảm bảo API và worker có cùng khóa mã hóa, cấu hình PostgreSQL và Redis. Cập nhật mọi worker trước khi bật danh mục có Chờ. Script seed-workflow-nodes.ts nay cập nhật năm mục. Kiểm tra trên workflow thử với hai mục, một bước Chờ và một bước Gom dữ liệu.
- Khi cần rút lại, ngăn tạo lượt chờ mới, đợi hoặc hủy lượt tồn và kiểm tra số job đang xử lý. Không xóa trạng thái chờ hay hạ phiên bản worker trong khi còn lượt cần phục hồi.

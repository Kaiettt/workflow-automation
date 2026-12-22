# Kiểm thử và triển khai

- [x] AC-107 · Sidebar tìm nhóm theo nhãn hiển thị.
- [x] AC-108 · Bảng thuộc tính hiển thị trường bắt buộc.
- [x] AC-106 · Lưu và nạp viewport của canvas.
- [x] AC-109 và AC-110 · Lọc lịch sử phía Client.
- [x] AC-105 · Đăng xuất và thu hồi phiên.
- [x] Kiểm tra lint, kiểu, unit test và build ở frontend và backend.

## Ca hồi quy

| Kịch bản | Kiểm thử | Red | Green |
| --- | --- | --- | --- |
| AC-105 | `UserDropdown.test.tsx`, `logout.http.spec.ts` | Menu chỉ xóa phiên cục bộ. HTTP trả 404. | Menu gọi API. HTTP đăng xuất thành công và API từ chối làm mới phiên cũ. |
| AC-106 | `useDraftAutoSave.test.ts`, `DesignerPage.test.tsx` | Thay đổi viewport không gửi yêu cầu lưu. | Hook lưu cả viewport. Trang nạp viewport từ bản nháp và phiên bản được khôi phục. |
| AC-107 | `Sidebar.test.tsx` | Tìm `Điều kiện` không trả Bộ lọc. | Trả nút theo nhóm, giữ tìm theo tên. |
| AC-108 | `PropertiesPanel.test.tsx` | Trường bắt buộc có cùng kiểu nhãn với trường tùy chọn. | Trường bắt buộc có dấu `*` và tên trợ năng thể hiện yêu cầu nhập. |
| AC-109 và AC-110 | `list-executions.spec.ts`, `execution.api.test.ts`, `VersionDetailPage.test.tsx` | Bộ lọc bị bỏ qua. Query sai vẫn vào repository. | API nhận và xác thực bộ lọc, áp dụng trước phân trang. Giao diện gửi trạng thái và thời gian đã chọn. |

## Kiểm tra tổng thể

- Backend đạt `npm run lint:ci`, `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` và `npm run build`. Lệnh `npm run test:unit -- --runInBand` đạt 744/744 ca trong 79 bộ.
- Frontend đạt `npm run lint` và `npm run build`. Lint có ba cảnh báo thuộc thư mục báo cáo coverage. Build chạy `tsc -b` và có cảnh báo kích thước bundle. Lệnh `npm test` đạt 260/260 ca trong 78 bộ.
- Bộ integration/E2E dùng PostgreSQL và Redis chưa chạy lại vì Docker local chưa hoạt động. Ca HTTP auth chạy qua ứng dụng NestJS kiểm thử với repository giả lập.

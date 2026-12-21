# Triển khai và kiểm thử

- [x] AC-111 · Xử lý tranh chấp khi xuất bản.
- [x] AC-112 và AC-113 · Xác nhận lưu trước khi xuất bản hoặc điều hướng.
- [x] AC-114 đến AC-122 · Sửa trạng thái được hiển thị và kiểm thử từng phần.
- [x] Lint, TypeScript, unit test và build.

## Ca hồi quy

| Kịch bản | Kiểm thử | Red | Green |
| --- | --- | --- | --- |
| AC-111 | `publish-workflow.handler.spec.ts`, `prisma-workflow-version.repository.spec.ts` | Lỗi tranh số phiên bản thoát khỏi handler mà không có mã 409. | Yêu cầu tranh số nhận 409, chỉ phiên bản thắng cập nhật con trỏ và phát sự kiện. |
| AC-112 | `DesignerPage.test.tsx` | API lưu lỗi nhưng màn hình vẫn tiếp tục phát hành. | Màn hình giữ bản nháp, báo lỗi lưu và không gọi API phát hành. |
| AC-113 | `DesignerPage.test.tsx`, `useDraftAutoSave.test.ts` | Bấm Quay lại rời trang ngay, dù chưa lưu thay đổi. | Điều hướng chờ lưu, khi lỗi giữ canvas và hỗ trợ thử lại. Nếu snapshot đang lưu giống nhau, chờ yêu cầu hiện có. |
| AC-114–AC-120 và AC-122 | `monitoring-feedback.test.tsx` | Tám ca tái hiện dấu sao chép sai, nhãn mâu thuẫn hoặc thiếu trạng thái lỗi. | Tám ca xác minh UI theo đúng trạng thái hiện tại của từng nguồn dữ liệu. |
| AC-121 | `VersionDetailPage.test.tsx` | Lỗi tải làm mất mục lịch sử mà không có thông báo. | Hiển thị lỗi và nút tải lại, sau đó hiển thị danh sách khi truy vấn thành công. |

Ba bộ backend tập trung đạt 19/19 ca. Bảy bộ frontend tập trung đạt 35/35 ca.

## Kiểm tra tổng thể

- Frontend đạt `npm run lint` và `npm run build`. Build bao gồm kiểm tra kiểu. `npm test` đạt 273/273 ca trong 79 bộ.
- Backend đạt `npm run lint:ci`, `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` và `npm run build`. `npm run test:unit -- --runInBand` đạt 747/747 ca trong 80 bộ.
- Bộ integration/E2E với PostgreSQL và Redis chưa chạy lại vì Docker local chưa hoạt động. Ca tranh chấp số phiên bản kiểm tra handler và repository với ràng buộc Prisma được giả lập.

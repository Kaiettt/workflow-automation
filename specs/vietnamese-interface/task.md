# Theo dõi triển khai

- [x] Xác nhận phạm vi tiếng Việt với người dùng.
- [x] SC-VI-01. Kiểm thử điều hướng tiếng Việt trong `Navbar.test.tsx`. Kiểm tra bản build bằng Chrome headless ở trang chủ, hộp đăng nhập và danh sách quy trình tại chiều rộng 390 px.
- [x] SC-VI-02 và SC-VI-04. `EnumField.test.tsx` kiểm tra nhãn và giá trị enum gốc. `TemplateGalleryDialog.test.tsx` kiểm tra bản dịch tên bước và biểu thức tham chiếu nguyên gốc. `node-outputs.test.ts` kiểm tra nhãn nhánh tĩnh và định danh đầu ra ổn định.
- [x] SC-VI-03. `NotificationBell.test.tsx` kiểm tra tiêu đề, nội dung và nhãn truy cập tiếng Việt với dữ liệu đã lưu. `DesignerPage.test.tsx` kiểm tra trường hợp lỗi thông tin xác thực sau khi phát hành.
- [x] Ghi kết quả lint, kiểm tra kiểu, kiểm thử và build.

## Bằng chứng

- Red: `npm test --prefix frontend -- src/features/home/components/Navbar.test.tsx src/features/notifications/components/NotificationBell.test.tsx` có 2 ca thất bại vì chưa có nhãn tiếng Việt. `npm test --prefix frontend -- src/features/workflow/components/config-fields/EnumField.test.tsx --reporter=dot` thất bại vì lựa chọn vẫn hiển thị tiếng Anh.
- Green tập trung: `npm test --prefix frontend -- src/features/home/components/Navbar.test.tsx src/features/notifications/components/NotificationBell.test.tsx src/features/workflow/components/config-fields/EnumField.test.tsx src/features/workflow/components/TemplateGalleryDialog.test.tsx src/features/workflow/utils/node-outputs.test.ts --reporter=dot` đạt 13/13 ca ở 5 tệp.
- Kiểm tra bổ sung: `npm test --prefix frontend -- src/features/workflow/pages/DesignerPage.test.tsx src/features/workflow/pages/WorkflowListPage.test.tsx src/features/workflow/components/version-detail/ExecutionNodeLogTable.test.tsx src/features/admin/pages/UserDetailPage.test.tsx --reporter=dot` đạt 23/23 ca ở 4 tệp.
- `npm run lint --prefix frontend` hoàn tất với 0 lỗi và 3 cảnh báo trong báo cáo độ phủ.
- `npm exec --prefix frontend -- tsc -b frontend --pretty false` hoàn tất thành công.
- `npm run build --prefix frontend` hoàn tất thành công. Vite báo một cảnh báo về kích thước gói JavaScript.
- `npm exec --prefix frontend -- vitest run --root frontend --environment jsdom --pool=threads --maxWorkers=4 --reporter=dot` đạt 247/247 ca ở 74 tệp.

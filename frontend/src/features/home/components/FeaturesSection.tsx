import React from 'react';
import { 
  Network, 
  Layers, 
  Terminal, 
  History 
} from 'lucide-react';

const CAPABILITIES = [
  {
    title: 'Sơ đồ quy trình trực quan',
    tag: 'React Flow 12',
    description:
      'Trình chỉnh sửa tương tác hỗ trợ cấu trúc đầu vào và đầu ra tùy chỉnh, kết nối các bước, kiểm tra theo thời gian thực và tự sắp xếp.',
    icon: Network,
    details: ['Kiểm tra kiểu dữ liệu ở từng cổng', 'Bảng cấu hình riêng cho từng bước', 'Điều hướng kết nối giữa các nhóm bước'],
  },
  {
    title: 'Kết nối tích hợp sẵn',
    tag: 'Kiến trúc phần mở rộng',
    description:
      'Tích hợp PostgreSQL, Redis, trình nhận webhook HTTP và Gmail. Lưu thông tin xác thực an toàn và hỗ trợ kiểm tra kết nối.',
    icon: Layers,
    details: ['Tách biệt thông tin xác thực', 'Nhận dữ liệu qua HTTP và webhook', 'Thao tác với PostgreSQL và Redis'],
  },
  {
    title: 'Bộ thực thi CQRS',
    tag: 'NestJS CQRS',
    description:
      'Tách lệnh khỏi truy vấn. Chạy các bước bất đồng bộ, theo dõi từng bước, cô lập lỗi và hỗ trợ chính sách thử lại.',
    icon: Terminal,
    details: ['Phát sự kiện bất đồng bộ', 'Theo dõi từng bước khi chạy', 'Tùy chỉnh số lần thử lại và thời gian chờ'],
  },
  {
    title: 'Bản nháp và phiên bản cố định',
    tag: 'An toàn khi thao tác đồng thời',
    description:
      'Bản nháp được lưu tự động với cơ chế khóa tư vấn. Mỗi bản phát hành được lưu ở trạng thái cố định để hạn chế sự cố khi vận hành.',
    icon: History,
    details: ['Khóa tư vấn cho bản nháp', 'Lịch sử phiên bản cố định', 'Phát hành phiên bản không gián đoạn'],
  },
];

export const FeaturesSection: React.FC = () => {
  return (
    <section id="features" className="py-16 sm:py-20 border-t border-border bg-muted/20">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="mb-12 max-w-2xl">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            Kiến trúc và bộ thực thi
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Kiến trúc nguyên khối theo mô-đun, giúp dễ theo dõi và mở rộng khi vận hành.
          </p>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-border bg-card p-6 shadow-sm transition-colors hover:border-border/80"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-muted/60 text-foreground">
                    <Icon className="size-4" />
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground border border-border px-2 py-0.5 rounded">
                    {item.tag}
                  </span>
                </div>

                <h3 className="text-base font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                  {item.description}
                </p>

                <div className="mt-5 pt-4 border-t border-border/50 flex flex-wrap gap-2">
                  {item.details.map((detail) => (
                    <span
                      key={detail}
                      className="rounded bg-muted/70 px-2 py-0.5 text-[11px] font-mono text-muted-foreground"
                    >
                      {detail}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};

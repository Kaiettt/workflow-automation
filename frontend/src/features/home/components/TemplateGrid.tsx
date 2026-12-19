import React from 'react';
import { 
  Plus, 
  Database, 
  Clock, 
  Activity, 
  Layers, 
  ArrowRight
} from 'lucide-react';

interface Template {
  id: string;
  name: string;
  label: string;
  category: string;
  description: string;
  connectors: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const TEMPLATES: Template[] = [
  {
    id: 'stripe-to-postgres',
    name: 'Stripe Webhook to PostgreSQL',
    label: 'Chuyển webhook Stripe vào PostgreSQL',
    category: 'Thanh toán',
    description: 'Lắng nghe sự kiện invoice.paid, xác minh chữ ký HMAC và ghi giao dịch vào PostgreSQL.',
    connectors: ['Webhook', 'PostgreSQL'],
    icon: Database,
  },
  {
    id: 'cron-db-cleanup',
    name: 'Scheduled Database Cleanup',
    label: 'Dọn dẹp cơ sở dữ liệu định kỳ',
    category: 'Bảo trì',
    description: 'Dùng lịch cron hằng ngày để chạy truy vấn bảo trì và lưu trữ nhật ký chạy cũ.',
    connectors: ['Cron', 'PostgreSQL', 'Gmail'],
    icon: Clock,
  },
  {
    id: 'api-5xx-alert',
    name: 'HTTP 5xx Alert to Ops',
    label: 'Báo lỗi HTTP 5xx cho đội vận hành',
    category: 'Giám sát',
    description: 'Kiểm tra điểm cuối mỗi 5 phút. Nếu mã trạng thái từ 500 trở lên, lấy nội dung phản hồi và báo cho đội vận hành.',
    connectors: ['HTTP', 'Gmail'],
    icon: Activity,
  },
  {
    id: 'redis-cache-sync',
    name: 'Postgres to Redis Cache Sync',
    label: 'Đồng bộ bộ nhớ đệm từ PostgreSQL sang Redis',
    category: 'Đồng bộ dữ liệu',
    description: 'Phát hiện sản phẩm được cập nhật trong PostgreSQL và vô hiệu hóa các khóa tương ứng trong Redis.',
    connectors: ['PostgreSQL', 'Redis'],
    icon: Layers,
  },
];

interface TemplateGridProps {
  onSelectTemplate: (templateName: string) => void;
  loading?: boolean;
}

export const TemplateGrid: React.FC<TemplateGridProps> = ({
  onSelectTemplate,
  loading,
}) => {
  return (
    <section id="templates" className="py-16 sm:py-20 border-t border-border">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between mb-8 gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
              Mẫu để bắt đầu
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Sao chép quy trình có sẵn rồi tùy chỉnh theo nhu cầu.
            </p>
          </div>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          
          {/* Card 0: Blank Workflow */}
          <button
            onClick={() => onSelectTemplate('Blank Workflow')}
            disabled={loading}
            className="group flex flex-col justify-between rounded-xl border-2 border-dashed border-border p-5 text-left transition-colors hover:border-foreground/40 hover:bg-muted/30 focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <div>
              <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground group-hover:text-foreground group-hover:border-foreground/30 transition-colors">
                <Plus className="size-4" />
              </div>
              <h3 className="mt-4 font-semibold text-sm text-foreground">
                Quy trình trống
              </h3>
              <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                Bắt đầu với sơ đồ trống rồi thêm và cấu hình các bước.
              </p>
            </div>

            <div className="mt-6 flex items-center gap-1 text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
              <span>{loading ? 'Đang tạo…' : 'Tạo quy trình trống'}</span>
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          {/* Cards 1-4: Templates */}
          {TEMPLATES.map((tpl) => {
            const Icon = tpl.icon;
            return (
              <button
                key={tpl.id}
                onClick={() => onSelectTemplate(tpl.name)}
                disabled={loading}
                className="group flex flex-col justify-between rounded-xl border border-border bg-card p-5 text-left transition-all hover:border-border/80 hover:shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-muted/50 text-foreground">
                      <Icon className="size-4" />
                    </div>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {tpl.category}
                    </span>
                  </div>

                  <h3 className="font-semibold text-sm text-foreground group-hover:text-indigo-500 dark:group-hover:text-indigo-400 transition-colors">
                    {tpl.label}
                  </h3>
                  <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed line-clamp-3">
                    {tpl.description}
                  </p>
                </div>

                <div className="mt-6 pt-3 border-t border-border/60 flex items-center justify-between">
                  <div className="flex flex-wrap gap-1">
                    {tpl.connectors.map((c) => (
                      <span key={c} className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                        {c}
                      </span>
                    ))}
                  </div>
                  <ArrowRight className="size-3.5 text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all" />
                </div>
              </button>
            );
          })}

        </div>

      </div>
    </section>
  );
};

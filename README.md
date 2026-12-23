# FlowPilot

**FlowPilot** là nền tảng tự động hóa quy trình làm việc (Workflow Automation), cho phép người dùng thiết kế, cấu hình và thực thi các quy trình tự động thông qua giao diện trực quan kéo thả (Drag-and-Drop).

Thay vì thực hiện thủ công các công việc lặp đi lặp lại hoặc tự xây dựng chương trình tích hợp giữa nhiều dịch vụ, người dùng có thể tạo workflow bằng cách kết nối các node xử lý, cấu hình dữ liệu đầu vào và thiết lập điều kiện thực thi.

## Nội dung

- [Giới thiệu](#giới-thiệu)
- [Tính năng chính](#tính-năng-chính)
- [Kiến trúc hệ thống](#kiến-trúc-hệ-thống)
- [Công nghệ sử dụng](#công-nghệ-sử-dụng)
- [Cấu trúc dự án](#cấu-trúc-dự-án)
- [Yêu cầu môi trường](#yêu-cầu-môi-trường)
- [Cài đặt và chạy dự án](#cài-đặt-và-chạy-dự-án)
- [Cấu hình môi trường](#cấu-hình-môi-trường)
- [Quy trình thực thi Workflow](#quy-trình-thực-thi-workflow)
- [Trạng thái phát triển](#trạng-thái-phát-triển)

## Giới thiệu

FlowPilot hướng đến việc đơn giản hóa quá trình xây dựng và quản lý các quy trình tự động hóa.

Người dùng có thể:
- Thiết kế workflow bằng cách kéo thả và kết nối các node.
- Thiết lập điều kiện và luồng xử lý dữ liệu.
- Tích hợp với các dịch vụ bên ngoài thông qua hệ thống connector.
- Kích hoạt workflow bằng nhiều loại trigger.
- Theo dõi trạng thái và lịch sử thực thi.
- Quản lý phiên bản workflow và khôi phục phiên bản đã phát hành.

Dự án được xây dựng theo kiến trúc **Modular Monolith**, hướng đến khả năng mở rộng và bảo trì trong quá trình phát triển.

## Tính năng chính

### 1. Thiết kế Workflow trực quan

- Xây dựng workflow thông qua giao diện kéo thả.
- Kết nối các node để định nghĩa luồng xử lý.
- Hỗ trợ các luồng thực thi tuần tự, rẽ nhánh và song song theo khả năng của workflow engine.
- Cấu hình dữ liệu đầu vào và đầu ra giữa các node.

### 2. Workflow Trigger

Hỗ trợ các phương thức kích hoạt workflow:

- **Manual Trigger:** Người dùng chủ động chạy workflow.
- **Webhook Trigger:** Kích hoạt workflow thông qua HTTP request.
- **Schedule Trigger:** Tự động kích hoạt theo lịch được cấu hình.

### 3. Connector và tích hợp dịch vụ

Hệ thống connector cho phép workflow tương tác với các dịch vụ bên ngoài.

Các tích hợp hướng đến bao gồm:

- Google Sheets
- Gmail
- Google Drive
- Slack
- HTTP Request
- PostgreSQL

Thông tin xác thực (Credentials) được quản lý tách biệt khỏi cấu hình workflow nhằm hỗ trợ tái sử dụng và bảo vệ thông tin nhạy cảm.

### 4. Workflow Versioning

FlowPilot phân biệt giữa bản nháp và phiên bản đã phát hành:

- **Draft:** Phiên bản đang được chỉnh sửa.
- **Published Version:** Phiên bản bất biến được sử dụng khi thực thi.
- Hỗ trợ lưu và phát hành workflow.
- Hỗ trợ khôi phục phiên bản trước đó.

Cách tiếp cận này giúp các lần chỉnh sửa workflow không ảnh hưởng đến những phiên thực thi đang sử dụng phiên bản đã phát hành.

### 5. Workflow Execution và Monitoring

- Thực thi workflow thông qua hàng đợi xử lý bất đồng bộ.
- Theo dõi trạng thái thực thi.
- Lưu lịch sử và kết quả thực thi.
- Ghi nhận trạng thái xử lý của từng node.
- Hỗ trợ theo dõi tiến trình thực thi theo cơ chế monitoring của hệ thống.

### 6. Subscription và Execution Quota

Hệ thống có nền tảng quản lý gói dịch vụ và giới hạn số lượt thực thi:

- Quản lý các gói đăng ký.
- Theo dõi execution quota.
- Kiểm tra giới hạn trước khi chấp nhận yêu cầu thực thi.
- Quản lý trạng thái subscription và chu kỳ thanh toán.

## Kiến trúc hệ thống

FlowPilot được xây dựng theo mô hình **Modular Monolith**, trong đó backend được chia thành các module theo từng miền nghiệp vụ. Các module hoạt động trong cùng một ứng dụng backend nhưng có ranh giới trách nhiệm rõ ràng.

### Kiến trúc tổng quan

```mermaid
flowchart TB
    User[Người dùng]

    subgraph Frontend["Frontend"]
        UI[React Application]
        Editor[Workflow Editor]
        Dashboard[Dashboard & Monitoring]
    end

    subgraph Backend["Backend - NestJS Modular Monolith"]
        API[API Layer]
        Auth[Authentication & Authorization]
        Workflow[Workflow Management]
        Connector[Connector Management]
        Execution[Execution Engine]
        Billing[Subscription & Billing]
    end

    subgraph Infrastructure["Infrastructure"]
        DB[(PostgreSQL)]
        Redis[(Redis)]
        Queue[BullMQ]
        Worker[Execution Worker]
    end

    subgraph External["External Services"]
        Google[Google Services]
        Slack[Slack]
        HTTP[External HTTP APIs]
    end

    User --> UI
    UI --> Editor
    UI --> Dashboard
    UI --> API

    API --> Auth
    API --> Workflow
    API --> Connector
    API --> Execution
    API --> Billing

    Workflow --> DB
    Connector --> DB
    Execution --> DB
    Billing --> DB

    Execution --> Queue
    Queue --> Redis
    Queue --> Worker
    Worker --> Execution
    Worker --> DB
    Worker --> External
```

### Quy trình thực thi bất đồng bộ

```mermaid
flowchart TD
    A[Trigger] --> B[Execution Controller]
    B --> C[Validate Workflow & Permissions]
    C --> D[Load Published Version]
    D --> E[Build Execution Plan]
    E --> F[Check & Reserve Quota]
    F --> G[Create QUEUED Execution]
    G --> H[Enqueue Job]
    H --> I[Redis / BullMQ]
    I --> J[Execution Worker]
    J --> K[Workflow Engine]
    K --> L[Execute Nodes]
    L --> M[Persist Execution Results]
    M --> N[Update Execution Status]
```

## Công nghệ sử dụng

| Thành phần | Công nghệ |
|---|---|
| Frontend | React, TypeScript, Vite |
| UI | Tailwind CSS, shadcn/ui |
| Backend | NestJS, Node.js, TypeScript |
| ORM | Prisma |
| Database | PostgreSQL |
| Queue | BullMQ |
| Cache / Queue Storage | Redis |
| Containerization | Docker, Docker Compose |
| Authentication | JWT, Google OAuth |
| Payment | VNPay Sandbox |

## Cấu trúc dự án

```text
workflow-automation/
├── .agents/                  # Hướng dẫn dành cho AI agents
├── .github/                  # GitHub configuration
├── docs/                     # Tài liệu kỹ thuật
├── frontend/                 # React frontend
├── monolith-backend/         # NestJS backend
├── report/                   # Tài liệu báo cáo đồ án
├── specs/                    # Đặc tả hệ thống
├── scripts/                  # Các script hỗ trợ
├── logs/                     # AI session logs
├── docker-compose.yml        # Infrastructure services
├── AGENTS.md                 # Hướng dẫn phát triển
├── CONTEXT.md                # Ngữ cảnh dự án
└── README.md
```

## Yêu cầu môi trường

Trước khi cài đặt, cần chuẩn bị:

- Node.js 22 trở lên.
- npm.
- Docker và Docker Compose.
- Git.

## Cài đặt và chạy dự án

### 1. Clone repository

```bash
git clone https://github.com/Kaiettt/workflow-automation.git

cd workflow-automation
```

### 2. Khởi chạy Infrastructure

Tại thư mục gốc:

```bash
docker compose up -d
```

Các dịch vụ infrastructure được sử dụng trong môi trường phát triển:

| Service | Port mặc định |
|---|---:|
| PostgreSQL | 5433 |
| Redis | 6379 |
| MailHog SMTP | 1025 |
| MailHog Web UI | 8025 |

Lưu ý: Khi sử dụng Redis Cloud hoặc dịch vụ Redis bên ngoài, cấu hình `REDIS_URL` trong backend thay vì sử dụng Redis local.

### 3. Cấu hình Backend

```bash
cd monolith-backend
```

Tạo file `.env` từ file mẫu:

```bash
cp .env.example .env
```

Cập nhật các biến môi trường theo cấu hình bên dưới.

Cài đặt dependencies:

```bash
npm install
```

Chạy migration:

```bash
npx prisma migrate dev
```

Sinh Prisma Client:

```bash
npx prisma generate
```

Khởi chạy backend:

```bash
npm run start:dev
```

Backend mặc định chạy tại port `8080`.

### 4. Cấu hình Frontend

Mở terminal mới:

```bash
cd frontend
```

Tạo file môi trường:

```bash
cp .env.example .env
```

Cấu hình API URL và Google Client ID nếu sử dụng Google OAuth.

Cài đặt dependencies:

```bash
npm install
```

Khởi chạy frontend:

```bash
npm run dev
```

Frontend mặc định chạy tại:

```text
http://localhost:5173
```

## Cấu hình môi trường

Backend sử dụng các biến môi trường để cấu hình database, Redis, email, Google OAuth, VNPay và các thông số thực thi workflow.

Tham khảo file:

```text
monolith-backend/.env.example
```

### 1. Application

| Biến | Mô tả |
|---|---|
| `PORT` | Port chạy backend. Mặc định `8080`. |
| `PUBLIC_BASE_URL` | URL public của backend, dùng cho các callback hoặc URL được hệ thống tạo ra. |
| `FRONTEND_URL` | URL frontend, dùng cho redirect và tích hợp giữa frontend/backend. |

### 2. Database và Security

| Biến | Mô tả |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string. |
| `ENCRYPTION_KEY` | Khóa mã hóa dữ liệu nhạy cảm, chẳng hạn credentials. |
| `HTTP_REQUEST_ALLOW_PRIVATE` | Cho phép hoặc từ chối HTTP Request đến địa chỉ IP private. |

Ví dụ:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
ENCRYPTION_KEY="<64_HEX_CHARACTERS>"
HTTP_REQUEST_ALLOW_PRIVATE=false
```

**Lưu ý bảo mật:** `ENCRYPTION_KEY` phải được tạo và quản lý an toàn. Không thay đổi khóa tùy tiện sau khi đã mã hóa credentials, vì dữ liệu đã mã hóa bằng khóa cũ có thể không giải mã được.

### 3. Redis và Execution

| Biến | Mô tả |
|---|---|
| `REDIS_URL` | Connection URL của Redis. |
| `LLM_MAX_ITEMS` | Giới hạn số lượng item được xử lý trong cấu hình liên quan đến LLM. |
| `EXECUTION_CONCURRENCY` | Số lượng execution được xử lý đồng thời. |
| `EXECUTION_STALE_MINUTES` | Ngưỡng thời gian (phút) để xác định execution bị stale. |

Ví dụ:

```env
REDIS_URL="rediss://USER:PASSWORD@HOST:PORT"
LLM_MAX_ITEMS=500
EXECUTION_CONCURRENCY=5
EXECUTION_STALE_MINUTES=15
```

`rediss://` được sử dụng khi Redis yêu cầu kết nối TLS. Nếu sử dụng Redis local không bật TLS, connection URL có thể sử dụng `redis://`.

### 4. SMTP và Email

| Biến | Mô tả |
|---|---|
| `SMTP_HOST` | SMTP server hostname. |
| `SMTP_PORT` | SMTP server port. |
| `SMTP_SECURE` | Bật hoặc tắt kết nối TLS trực tiếp. |
| `SMTP_USER` | Tài khoản SMTP. |
| `SMTP_PASS` | Mật khẩu hoặc App Password SMTP. |
| `SMTP_FROM` | Tên hoặc địa chỉ người gửi email. |

Ví dụ cấu hình Gmail SMTP:

```env
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER="<YOUR_EMAIL>"
SMTP_PASS="<YOUR_GOOGLE_APP_PASSWORD>"
SMTP_FROM="FlowPilot <your-email@gmail.com>"
```

Với Gmail SMTP sử dụng port `587`, kết nối thường bắt đầu bằng STARTTLS; do đó `SMTP_SECURE=false`.

### 5. Google OAuth và Google APIs

| Biến | Mô tả |
|---|---|
| `GOOGLE_CLIENT_ID` | OAuth 2.0 Client ID. |
| `GOOGLE_CLIENT_SECRET` | OAuth 2.0 Client Secret. |
| `GOOGLE_REDIRECT_URI` | URL callback sau khi Google xác thực. |
| `GOOGLE_SCOPES` | Danh sách OAuth scopes được yêu cầu. |

Ví dụ:

```env
GOOGLE_CLIENT_ID="<YOUR_GOOGLE_CLIENT_ID>"
GOOGLE_CLIENT_SECRET="<YOUR_GOOGLE_CLIENT_SECRET>"
GOOGLE_REDIRECT_URI="http://localhost:8080/api/integrations/google/callback"
GOOGLE_SCOPES="https://www.googleapis.com/auth/spreadsheets.readonly,https://www.googleapis.com/auth/gmail.send"
```

Cần đăng ký chính xác `GOOGLE_REDIRECT_URI` trong Google Cloud Console tại phần Authorized redirect URIs.

Các scopes phải tương ứng với những Google APIs mà ứng dụng sử dụng. Người dùng cũng cần cấp quyền tương ứng khi kết nối tài khoản Google.

### 6. VNPay Sandbox

| Biến | Mô tả |
|---|---|
| `VNPAY_TMN_CODE` | Mã Terminal/Merchant do VNPay cung cấp. |
| `VNPAY_HASH_SECRET` | Secret dùng để tạo và kiểm tra chữ ký giao dịch. |
| `VNPAY_PAYMENT_URL` | URL cổng thanh toán VNPay. |
| `VNPAY_RETURN_URL` | URL người dùng được redirect sau giao dịch. |
| `VNPAY_IPN_URL` | URL VNPay gọi để thông báo kết quả giao dịch qua IPN. |

Ví dụ:

```env
VNPAY_TMN_CODE="<YOUR_VNPAY_TMN_CODE>"
VNPAY_HASH_SECRET="<YOUR_VNPAY_HASH_SECRET>"
VNPAY_PAYMENT_URL="https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html"
VNPAY_RETURN_URL="http://localhost:8080/api/billing/vnpay/return"
VNPAY_IPN_URL="http://localhost:8080/api/billing/vnpay/ipn"
```

Khi triển khai môi trường public, cần thay các callback URL bằng HTTPS domain của backend và đảm bảo VNPay có thể truy cập được endpoint IPN.

### 7. Frontend Environment

Tham khảo:

```text
frontend/.env.example
```

| Biến | Mô tả |
|---|---|
| `VITE_API_URL` | Backend API URL. |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Client ID sử dụng ở frontend. |

Ví dụ:

```env
VITE_API_URL="http://localhost:8080"
VITE_GOOGLE_CLIENT_ID="<YOUR_GOOGLE_CLIENT_ID>"
```

**Lưu ý:**

- `GOOGLE_CLIENT_ID` và `VITE_GOOGLE_CLIENT_ID` có thể sử dụng cùng một OAuth Client ID nếu kiến trúc OAuth của ứng dụng yêu cầu.
- `GOOGLE_CLIENT_SECRET` chỉ được lưu ở backend, tuyệt đối không đưa vào biến môi trường frontend có tiền tố `VITE_`.
- Không commit file `.env` lên Git repository.
- Cần đồng bộ API URL giữa frontend, backend và cấu hình proxy trong `vite.config.ts`.
- Không sử dụng URL `localhost` cho callback khi triển khai môi trường production.

## Quy trình thực thi Workflow

Một workflow execution cơ bản trải qua các bước:

1. Người dùng kích hoạt workflow thông qua Manual Trigger, Webhook hoặc Schedule.
2. Backend xác thực người dùng và quyền sở hữu workflow.
3. Hệ thống kiểm tra workflow đã được phát hành.
4. Lấy published version tương ứng.
5. Xây dựng execution plan từ workflow graph.
6. Kiểm tra và giữ quota thực thi.
7. Tạo execution record với trạng thái `QUEUED`.
8. Đưa job vào BullMQ.
9. Worker nhận job và thực thi workflow.
10. Workflow Engine xử lý từng node theo execution plan.
11. Kết quả và trạng thái được lưu vào database.
12. Người dùng theo dõi tiến trình và lịch sử thực thi.

## Trạng thái phát triển

FlowPilot là dự án đồ án tốt nghiệp, được phát triển theo từng giai đoạn.

Các nhóm chức năng chính:

- [x] Nền tảng frontend và backend.
- [x] Quản lý workflow.
- [x] Thiết kế workflow trực quan.
- [x] Cơ chế lưu và quản lý phiên bản workflow.
- [x] Nền tảng workflow execution bất đồng bộ.
- [x] Infrastructure với PostgreSQL, Redis và BullMQ.
- [x] Hoàn thiện và kiểm thử các connector.
- [x] Hoàn thiện monitoring và xử lý lỗi.
- [x] Kiểm thử tích hợp và kiểm thử hệ thống.
- [x] Tối ưu hiệu năng và triển khai ổn định.

*Trạng thái checklist cần được cập nhật theo tình hình triển khai thực tế của repository.*

## Deployment

Ứng dụng thử nghiệm:

- **Frontend:** https://workflow-automation-topaz.vercel.app

Backend và các dịch vụ infrastructure được triển khai riêng biệt.

## Đóng góp và phát triển

Khi tham gia phát triển dự án, vui lòng tham khảo:

- `AGENTS.md` – Hướng dẫn chung.
- `CONTEXT.md` – Ngữ cảnh và thuật ngữ dự án.
- `docs/` – Tài liệu kiến trúc và coding standards.
- `specs/` – Đặc tả yêu cầu hệ thống.

Mọi thay đổi nên được thực hiện thông qua branch riêng và Pull Request để thuận tiện cho việc review, kiểm thử và quản lý phiên bản.

---

**FlowPilot** – Nền tảng tự động hóa quy trình làm việc thông qua workflow trực quan.

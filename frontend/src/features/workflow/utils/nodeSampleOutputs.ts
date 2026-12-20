export interface ExpressionShortcut {
  label: string;
  field: string;
  description: string;
  example: string;
}

export interface NodeOutputSample {
  data: Record<string, unknown>;
  description: string;
  shortcuts: ExpressionShortcut[];
}

export const NODE_SAMPLE_OUTPUTS: Record<string, NodeOutputSample> = {
  'trigger.manual': {
    description: 'Bước kích hoạt thủ công tạo một mục trống để bắt đầu luồng dữ liệu.',
    data: {},
    shortcuts: [],
  },

  'trigger.schedule': {
    description: 'Bước kích hoạt theo lịch tạo dữ liệu thời gian sau mỗi lần kích hoạt.',
    data: {
      timestamp: '2026-12-05T09:00:00.000Z',
      scheduledAt: '2026-12-05T09:00:00.000Z',
      timezone: 'UTC',
      mode: 'interval',
    },
    shortcuts: [
      { label: 'Thời điểm chạy', field: 'timestamp', description: 'Thời điểm kích hoạt thực tế theo định dạng ISO', example: '2026-12-05T09:00:00.000Z' },
      { label: 'Thời điểm đã lên lịch', field: 'scheduledAt', description: 'Thời điểm theo lịch ở định dạng ISO', example: '2026-12-05T09:00:00.000Z' },
      { label: 'Múi giờ', field: 'timezone', description: 'Múi giờ IANA đặt trên bước kích hoạt theo lịch', example: 'UTC' },
      { label: 'Chế độ lập lịch', field: 'mode', description: 'Chế độ kích hoạt (chu kỳ hoặc cron)', example: 'interval' },
    ],
  },

  'webhook.trigger': {
    description: 'Dữ liệu nhận từ hệ thống bên ngoài qua webhook HTTP POST.',
    data: {
      body: {
        order_id: 'ORD-9988',
        customer_name: 'John Doe',
        customer_email: 'john.doe@example.com',
        total_amount: 1250000,
        items_count: 2,
      },
      headers: {
        'content-type': 'application/json',
      },
      query: {},
    },
    shortcuts: [
      { label: 'Mã đơn hàng', field: 'body.order_id', description: 'Mã đơn hàng từ webhook', example: 'ORD-9988' },
      { label: 'Email khách hàng', field: 'body.customer_email', description: 'Địa chỉ email khách hàng', example: 'john.doe@example.com' },
      { label: 'Tên khách hàng', field: 'body.customer_name', description: 'Họ tên đầy đủ của khách hàng', example: 'John Doe' },
      { label: 'Tổng số tiền', field: 'body.total_amount', description: 'Số tiền thanh toán', example: '1250000' },
    ],
  },

  'messenger.trigger': {
    description: 'Tin nhắn hoặc sự kiện bấm nút của khách hàng từ Facebook Messenger.',
    data: {
      type: 'message',
      message_id: 'mid.1794031200:a8f9c1b2',
      sender_id: '8492019481029481',
      page_id: '100294819201948',
      text: 'How much is your mechanical keyboard?',
      payload: null,
      timestamp: '2026-11-07T08:30:00.000Z',
    },
    shortcuts: [
      { label: 'Mã khách hàng (mã người gửi)', field: 'sender_id', description: 'Dùng làm mã người nhận khi gửi tin nhắn', example: '8492019481029481' },
      { label: 'Nội dung tin nhắn', field: 'text', description: 'Tin nhắn của khách hàng để đưa vào yêu cầu cho AI', example: 'How much is your keyboard?' },
      { label: 'Mã Trang', field: 'page_id', description: 'Mã Trang nhận tin nhắn', example: '100294819201948' },
      { label: 'Dữ liệu nút', field: 'payload', description: 'Giá trị nhận được khi khách hàng chọn trả lời nhanh hoặc bấm nút', example: 'PRICE_INQUIRY' },
    ],
  },

  'logic.if': {
    description: 'Chuyển mục sang đầu ra Đúng hoặc Sai theo điều kiện, giữ nguyên dữ liệu.',
    data: {
      text: 'How much is your keyboard?',
      sender_id: '8492019481029481',
    },
    shortcuts: [
      { label: 'Dữ liệu nhánh Đúng/Sai', field: 'text', description: 'Gồm tất cả các trường từ bước trước', example: '...' },
    ],
  },

  'logic.switch': {
    description: 'Chuyển nguyên mục đầu vào qua cổng của quy tắc khớp hoặc nhánh dự phòng.',
    data: {
      text: 'Product price inquiry',
      matched_rule: 'Price inquiry',
    },
    shortcuts: [
      { label: 'Dữ liệu mục được chuyển tiếp', field: 'text', description: 'Kế thừa dữ liệu từ bước trước', example: '...' },
    ],
  },

  'logic.filter': {
    description: 'Giữ lại các mục thỏa điều kiện và loại bỏ các mục còn lại.',
    data: {
      status: 'PENDING',
      order_id: 'ORD-12345',
    },
    shortcuts: [
      { label: 'Trạng thái', field: 'status', description: 'Trường từ mục thỏa điều kiện', example: 'PENDING' },
    ],
  },

  'data.set': {
    description: 'Dữ liệu sau khi thêm trường mới hoặc chuyển đổi cấu trúc.',
    data: {
      full_name: 'John Doe',
      email: 'john.doe@example.com',
      greeting: 'Hello John Doe!',
    },
    shortcuts: [
      { label: 'Họ và tên', field: 'full_name', description: 'Trường vừa được gán', example: 'John Doe' },
      { label: 'Lời chào', field: 'greeting', description: 'Văn bản đã ghép', example: 'Hello John Doe!' },
    ],
  },

  'control.wait': {
    description: 'Giữ nguyên dữ liệu và thứ tự từng mục khi tiếp tục.',
    data: { orderId: 'DH01' },
    shortcuts: [],
  },
  'data.mergeByKey': {
    description: 'Đơn hàng kèm thông tin khách hàng đã ghép theo mã.',
    data: { orderId: 'DH01', customerId: 'KH01', customer: { id: 'KH01', name: 'An' } },
    shortcuts: [{ label: 'Tên khách', field: 'customer.name', description: 'Tên từ danh sách bên Phải', example: 'An' }],
  },
  'data.splitOut': {
    description: 'Mỗi dòng sản phẩm tạo một mục.',
    data: { orderId: 'A', line: { lineId: 1 } },
    shortcuts: [{ label: 'Mã dòng', field: 'line.lineId', description: 'Mã dòng sản phẩm', example: '1' }],
  },
  'data.removeDuplicates': {
    description: 'Mục đầu tiên của mỗi nhóm khóa.',
    data: { orderId: 'A', line: { lineId: 1 } },
    shortcuts: [],
  },
  'data.aggregate': {
    description: 'Gộp tất cả mục đầu vào thành một mảng.',
    data: {
      items: [
        { id: 1, product: 'AK820 mechanical keyboard', price: 850000 },
        { id: 2, product: 'X1 wireless mouse', price: 450000 },
      ],
    },
    shortcuts: [
      { label: 'Mảng các mục', field: 'items', description: 'Mảng chứa tất cả các mục đã thu thập', example: '[{...}, {...}]' },
      { label: 'Số mục', field: 'items.length', description: 'Tổng số mục đã thu thập', example: '2' },
      { label: 'Mục đầu tiên', field: 'items[0].product', description: 'Sản phẩm đầu tiên trong mảng', example: 'AK820 mechanical keyboard' },
    ],
  },

  'memory.chat': {
    description: 'Lịch sử hội thoại được tải từ Redis cho mô hình AI.',
    data: {
      history: [
        { role: 'user', content: 'Do you sell mechanical keyboards?' },
        { role: 'assistant', content: 'Yes, we offer several mechanical keyboard models.' },
      ],
      history_text: 'User: Do you sell mechanical keyboards?\nAssistant: Yes, we offer several mechanical keyboard models.',
    },
    shortcuts: [
      { label: 'Lịch sử hội thoại', field: 'history', description: 'Dùng giá trị này trong trường lịch sử hội thoại của bước AI', example: '[{role, content}]' },
      { label: 'Lịch sử dạng văn bản', field: 'history_text', description: 'Các lượt hội thoại được ghép thành văn bản', example: 'User: ... Assistant: ...' },
    ],
  },

  'ai.llm.generate': {
    description: 'Phản hồi do mô hình AI tạo ra (OpenAI, Claude hoặc Gemini).',
    data: {
      text: 'The AK820 mechanical keyboard is on sale for 790,000 VND with a 12-month warranty.',
      model: 'gpt-4o-mini',
      usage: {
        input_tokens: 128,
        output_tokens: 42,
      },
    },
    shortcuts: [
      { label: 'Phản hồi của AI', field: 'text', description: 'Phản hồi của AI để gửi cho khách hàng hoặc lưu làm ghi chú', example: 'The mechanical keyboard…' },
      { label: 'Mô hình', field: 'model', description: 'Mô hình AI tạo ra phản hồi này', example: 'gpt-4o-mini' },
      { label: 'Token đầu ra', field: 'usage.output_tokens', description: 'Số token đầu ra đã dùng', example: '42' },
    ],
  },

  'http.request': {
    description: 'Dữ liệu trả về từ API bên ngoài sau một yêu cầu HTTP.',
    data: {
      status: 200,
      data: {
        success: true,
        order_id: 'ORD-7788',
        tracking_code: 'VNPOST-9921',
      },
      headers: {
        'content-type': 'application/json',
      },
    },
    shortcuts: [
      { label: 'Dữ liệu phản hồi', field: 'data', description: 'Phản hồi JSON đầy đủ do API trả về', example: '{"success": true, ...}' },
      { label: 'Mã trạng thái HTTP', field: 'status', description: 'Mã phản hồi HTTP (200, 201, 400, v.v.)', example: '200' },
      { label: 'Mã theo dõi', field: 'data.tracking_code', description: 'Trường lồng nhau trong phản hồi API', example: 'VNPOST-9921' },
    ],
  },

  'integration.google_sheet.readRows': {
    description: 'Mỗi hàng tạo một mục theo tiêu đề cột. Dùng Tìm hàng nếu cần số hàng để cập nhật.',
    data: { 'Họ tên': 'Nguyễn An', Email: 'an@example.com' },
    shortcuts: [
      { label: 'Họ tên', field: '["Họ tên"]', description: 'Cột có khoảng trắng', example: 'Nguyễn An' },
      { label: 'Email', field: 'Email', description: 'Địa chỉ người nhận', example: 'an@example.com' },
    ],
  },

  'integration.gmail.send': {
    description: 'Kết quả gửi email thành công qua Gmail.',
    data: {
      message_id: '18c2f1a980b192cd',
      to: 'john.doe@example.com',
      sent: true,
    },
    shortcuts: [
      { label: 'Mã tin nhắn', field: 'message_id', description: 'Mã email mà Google trả về', example: '18c2f1a9...' },
      { label: 'Trạng thái gửi', field: 'sent', description: 'Giá trị đúng khi tin nhắn được gửi thành công', example: 'true' },
    ],
  },

  'messenger.sendMessage': {
    description: 'Phản hồi của Meta Graph API sau khi gửi tin nhắn Messenger.',
    data: {
      page_id: '100294819201948',
      recipient_id: '8492019481029481',
      message_id: 'm_1792837192',
      status: 'sent',
    },
    shortcuts: [
      { label: 'Mã tin nhắn', field: 'message_id', description: 'Mã tin nhắn đã gửi', example: 'm_1792837192' },
      { label: 'Trạng thái gửi', field: 'status', description: 'Trạng thái tin nhắn', example: 'sent' },
    ],
  },

  'messenger.senderAction': {
    description: 'Kết quả gửi trạng thái đang nhập hoặc xác nhận đã đọc.',
    data: {
      page_id: '100294819201948',
      recipient_id: '8492019481029481',
      action: 'typing_on',
      status: 'sent',
    },
    shortcuts: [
      { label: 'Thao tác đã gửi', field: 'action', description: 'typing_on / typing_off / mark_seen', example: 'typing_on' },
      { label: 'Trạng thái', field: 'status', description: 'Trạng thái gửi', example: 'sent' },
    ],
  },
};


export interface NodeGuideFieldSample {
  readonly field: string;
  readonly value: string;
}

export interface NodeGuideExample {
  readonly title: string;
  readonly situation: string;
  readonly inputHint?: string;
  readonly fillIn: readonly NodeGuideFieldSample[];
  readonly result: string;
}

export interface NodeGuide {
  readonly summary: string;
  readonly examples: readonly NodeGuideExample[];
  readonly tips?: readonly string[];
}

// Dựa 100% trên configSchema thực tế trong:
// - monolith-backend/prisma/mvp-node-schemas.ts
// - monolith-backend/libs/apps/src/{webhook,http,messenger}
const NODE_GUIDES: Record<string, NodeGuide> = {
  'trigger.manual': {
    summary: 'Khởi chạy workflow bằng tay. Node này không có trường cấu hình nào.',
    examples: [
      {
        title: 'Bấm chạy thử một luồng vừa thiết kế',
        situation: 'Bạn muốn kiểm tra nhanh các node phía sau mà không cần đợi lịch chạy hay sự kiện ngoài.',
        fillIn: [{ field: 'Cấu hình', value: 'Không cần điền gì (để trống)' }],
        result: 'Khi bấm chạy thủ công, workflow bắt đầu thực thi từ node này.',
      },
    ],
  },
  'trigger.schedule': {
    summary: 'Chạy workflow tự động theo chu kỳ (Interval) hoặc theo lịch Cron (Cron Expression).',
    examples: [
      {
        title: 'Chạy lặp lại mỗi 15 phút (Interval)',
        situation: 'Cứ 15 phút tự động quét dữ liệu từ Google Sheet một lần.',
        fillIn: [
          { field: 'Trigger Mode', value: 'Interval' },
          { field: 'Interval', value: '15' },
          { field: 'Unit', value: 'Minutes' },
        ],
        result: 'Hệ thống tự kích hoạt workflow đều đặn mỗi 15 phút.',
      },
      {
        title: 'Chạy cố định 9:00 sáng thứ 2 đến thứ 6 (Cron)',
        situation: 'Mỗi sáng ngày làm việc tự động gửi email tổng hợp.',
        fillIn: [
          { field: 'Trigger Mode', value: 'Cron Expression' },
          { field: 'Cron Expression', value: '0 9 * * 1-5' },
          { field: 'Timezone', value: 'Asia/Ho_Chi_Minh' },
        ],
        result: 'Đúng 9:00 sáng (giờ Việt Nam) từ thứ 2 đến thứ 6, workflow tự chạy.',
      },
    ],
    tips: ['Cron mặc định là 5 trường: phút giờ ngày tháng thứ. Mặc định Timezone là UTC nên hãy đổi sang Asia/Ho_Chi_Minh nếu chạy theo giờ VN.'],
  },
  'webhook.trigger': {
    summary: 'Bắt đầu workflow khi có một HTTP POST request gửi vào Webhook URL riêng của node này. Node không có trường cấu hình nào khác.',
    examples: [
      {
        title: 'Nhận dữ liệu từ form hoặc hệ thống bên ngoài',
        situation: 'Hệ thống khác gửi một JSON POST request vào Webhook URL của node này.',
        fillIn: [
          { field: 'Webhook URL', value: 'Copy đường link hiển thị ở đầu tab Configuration và gửi HTTP POST vào đó' },
        ],
        result: 'Trả về { body, query, headers, received_at }. Các node sau lấy dữ liệu qua {{$json.body.ten_truong}}.',
      },
    ],
    tips: ['Node này chỉ nhận method POST. Có thể dùng Test Event ở cuối tab Configuration để xem dữ liệu mẫu.'],
  },
  'messenger.trigger': {
    summary: 'Tự động kích hoạt workflow khi có khách hàng nhắn tin hoặc bấm nút (postback) trên Facebook Page.',
    examples: [
      {
        title: 'Chỉ bắt các tin nhắn hỏi về giá',
        situation: 'Bạn muốn chatbot tự phản hồi khi khách nhắn có chữ "giá" hoặc "bảng giá", bỏ qua các tin nhắn khác.',
        fillIn: [
          { field: 'Credential', value: 'Kết nối tài khoản Facebook Messenger (nhập App ID, App Secret rồi đăng nhập OAuth)' },
          { field: 'Page', value: 'Chọn Facebook Page đã cấp quyền khi kết nối' },
          { field: 'Events', value: 'Messages and button clicks' },
          { field: 'Keywords', value: 'giá, bảng giá' },
        ],
        result: 'Node phát ra thông tin sự kiện gồm sender_id, text (hoặc payload nếu bấm nút) cho các node sau.',
      },
    ],
    tips: ['Keywords không phân biệt chữ hoa/thường hay dấu tiếng Việt. Để trống Keywords nếu muốn nhận mọi tin nhắn.'],
  },
  'messenger.sendMessage': {
    summary: 'Gửi tin nhắn từ Facebook Page tới khách hàng: chữ thường, quick replies, nút bấm (buttons) hoặc ảnh/video/file.',
    examples: [
      {
        title: 'Trả lời tin nhắn văn bản cho khách vừa nhắn',
        situation: 'Khách nhắn tin vào Page, workflow trả lời lại ngay cho đúng người đó.',
        inputHint: 'Có sẵn sender_id từ Messenger Trigger',
        fillIn: [
          { field: 'Page', value: 'Chọn Fanpage muốn gửi tin' },
          { field: 'Recipient ID', value: '{{$node["Messenger Trigger"].json.sender_id}}' },
          { field: 'Message type', value: 'Text' },
          { field: 'Text', value: 'Chào bạn, shop đã nhận được tin nhắn!' },
        ],
        result: 'Trả về { page_id, recipient_id, message_id, status: "sent" }.',
      },
      {
        title: 'Gửi tin nhắn kèm nút bấm (Buttons)',
        situation: 'Gửi menu 2 lựa chọn: xem bảng giá (gửi payload về lại bot) hoặc mở website.',
        fillIn: [
          { field: 'Recipient ID', value: '{{$node["Messenger Trigger"].json.sender_id}}' },
          { field: 'Message type', value: 'Text with buttons' },
          { field: 'Text', value: 'Bạn cần hỗ trợ gì?' },
          { field: 'Buttons', value: 'Thêm nút Type = Send a payload back, Title = "Xem giá", Payload = "PRICE"' },
        ],
        result: 'Khách thấy nút bấm; khi bấm sẽ kích hoạt lại Messenger Trigger với payload "PRICE".',
      },
    ],
    tips: ['Với Message type là Image/Video/Audio/File, File URL phải là link công khai mà Messenger tải được.'],
  },
  'messenger.senderAction': {
    summary: 'Hiển thị trạng thái "đang nhập…" (typing), tắt trạng thái nhập hoặc đánh dấu "đã xem" (mark seen) cho cuộc chat.',
    examples: [
      {
        title: 'Hiện "đang nhập…" trước khi gọi AI trả lời',
        situation: 'Trong lúc chờ node LLM sinh câu trả lời mất vài giây, hiện hiệu ứng đang gõ để khách biết bot đang xử lý.',
        fillIn: [
          { field: 'Page', value: 'Chọn Fanpage' },
          { field: 'Recipient ID', value: '{{$node["Messenger Trigger"].json.sender_id}}' },
          { field: 'Action', value: 'Show typing…' },
        ],
        result: 'Khách thấy dấu "..." đang soạn tin trên Messenger.',
      },
    ],
  },
  'http.request': {
    summary: 'Gọi bất kỳ web API nào (GET, POST, PUT, PATCH, DELETE, HEAD) và nhận kết quả trả về cho node tiếp theo.',
    examples: [
      {
        title: 'Gọi GET API lấy thông tin đơn hàng',
        situation: 'Lấy chi tiết đơn hàng từ API nội bộ dựa trên mã đơn ở node trước.',
        inputHint: '{ order_id: "123" }',
        fillIn: [
          { field: 'Method', value: 'GET' },
          { field: 'URL', value: 'https://api.example.com/orders/{{$json.order_id}}' },
          { field: 'Authentication', value: 'Bearer token (hoặc None nếu API công khai)' },
          { field: 'Response', value: 'Detect (JSON when it says so)' },
        ],
        result: 'Trả về { status, ok, headers, body }. Dữ liệu API nằm ở {{$json.body}}.',
      },
      {
        title: 'Gửi POST request kèm dữ liệu JSON',
        situation: 'Đẩy tên khách hàng sang một webhook hoặc API khác.',
        inputHint: '{ name: "Minh" }',
        fillIn: [
          { field: 'Method', value: 'POST' },
          { field: 'URL', value: 'https://api.example.com/customers' },
          { field: 'Body', value: 'JSON' },
          { field: 'Body content', value: '{"customer": "{{$json.name}}"}' },
        ],
        result: 'Trả về { status, ok, headers, body } của API đích.',
      },
    ],
    tips: ['Tắt "Fail on error status" nếu muốn tự xử lý mã lỗi 4xx/5xx thay vì làm dừng workflow. Timeout tối đa 120000 ms.'],
  },
  'integration.google_sheet.readRows': {
    summary: 'Đọc, tìm, thêm hoặc cập nhật hàng. Dùng cột có khóa duy nhất khi tìm. Với bước IF, kiểm tra sheets.found và truyền {{$json.sheets.rowNumber}} để cập nhật.',
    examples: [
      {
        title: 'Đọc danh sách khách hàng từ Google Sheet',
        situation: 'Bạn có link https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit và tab tên "Sheet1".',
        fillIn: [
          { field: 'Credential', value: 'Chọn tài khoản Google (OAuth)' },
          { field: 'Spreadsheet ID', value: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms' },
          { field: 'Sheet Name', value: 'Sheet1' },
        ],
        result: 'Mỗi dòng trong Sheet trở thành một item riêng, tên trường lấy theo dòng tiêu đề (cột).',
      },
    ],
    tips: ['Spreadsheet ID chỉ là đoạn chuỗi nằm giữa /d/ và /edit, không dán cả đường link.'],
  },
  'integration.gmail.send': {
    summary: 'Gửi email tự động thông qua tài khoản Gmail đã kết nối.',
    examples: [
      {
        title: 'Gửi email thông báo đơn hàng cho từng khách',
        situation: 'Node trước có các trường email, name và order_id.',
        inputHint: '{ email: "khach@example.com", name: "An", order_id: "DH01" }',
        fillIn: [
          { field: 'Credential', value: 'Chọn tài khoản Google (OAuth)' },
          { field: 'To', value: '{{$json.email}}' },
          { field: 'Subject', value: 'Thông báo đơn hàng #{{$json.order_id}}' },
          { field: 'Body', value: 'Xin chào {{$json.name}}, đơn hàng của bạn đã sẵn sàng.' },
        ],
        result: 'Email được gửi đi qua Gmail của bạn tới đúng địa chỉ trong trường To.',
      },
    ],
  },
  'logic.filter': {
    summary: 'Lọc các item: chỉ giữ lại những item có giá trị tại Field Path thỏa mãn điều kiện.',
    examples: [
      {
        title: 'Chỉ giữ lại các dòng có status là "active"',
        situation: 'Đọc 50 dòng từ Google Sheet nhưng chỉ muốn xử lý các dòng đang hoạt động.',
        inputHint: '{ status: "active", email: "a@example.com" }',
        fillIn: [
          { field: 'Field Path', value: 'status (CHỈ gõ tên trường, không dùng {{}})' },
          { field: 'Operator', value: 'equals' },
          { field: 'Value', value: 'active' },
        ],
        result: 'Các item không thỏa điều kiện bị loại bỏ; chỉ item khớp mới đi tiếp.',
      },
    ],
    tips: ['Field Path hỗ trợ đường dẫn lồng nhau kiểu "customer.age", nhưng tuyệt đối không bọc trong {{}}.'],
  },
  'logic.if': {
    summary: 'Kiểm tra danh sách điều kiện và chia mỗi item sang 1 trong 2 nhánh đầu ra: True hoặc False.',
    examples: [
      {
        title: 'Kiểm tra tin nhắn khách có chứa từ "giá" không',
        situation: 'Nếu khách hỏi giá thì rẽ sang nhánh True gửi bảng giá, còn lại đi nhánh False.',
        inputHint: '{ text: "Cho em xin gia san pham" }',
        fillIn: [
          { field: 'Conditions → Value', value: '{{$json.text}}' },
          { field: 'Conditions → Operator', value: 'contains' },
          { field: 'Conditions → Compare to', value: 'giá' },
          { field: 'Combine conditions', value: 'All must match (AND)' },
          { field: 'Ignore case / Ignore accents', value: 'Bật cả hai (khớp cả "gia" lẫn "giá")' },
        ],
        result: 'Item đi ra ở cổng True nếu thỏa điều kiện, ngược lại đi ra ở cổng False.',
      },
    ],
  },
  'logic.switch': {
    summary: 'Kiểm tra nhiều bộ điều kiện (Rules): mỗi rule tạo một nhánh đầu ra riêng, item không khớp rule nào sẽ đi ra cổng Fallback.',
    examples: [
      {
        title: 'Phân loại câu hỏi khách hàng thành nhiều nhánh',
        situation: 'Tin nhắn hỏi giá đi nhánh "Price question", hỏi ship đi nhánh "Shipping", còn lại đi Fallback.',
        inputHint: '{ text: "Ship về Hà Nội bao nhiêu?" }',
        fillIn: [
          { field: 'Rules → Output name', value: 'Price question (tạo rule 1), Shipping (tạo rule 2)' },
          { field: 'Rules → Conditions', value: 'Value: {{$json.text}} | Operator: contains | Compare to: giá / ship' },
          { field: 'Which rules', value: 'First match only' },
        ],
        result: 'Item đi đúng vào cổng đầu ra có tên tương ứng (hoặc Fallback nếu không khớp).',
      },
    ],
  },
  'data.set': {
    summary: 'Thêm trường mới hoặc ghi đè giá trị trường có sẵn trên từng item.',
    examples: [
      {
        title: 'Gắn thêm trường "reply" từ kết quả node trước',
        situation: 'Bạn muốn tạo một trường gọn gàng tên reply để node Messenger Send Message dùng lại.',
        fillIn: [
          { field: 'Fields → Name', value: 'reply' },
          { field: 'Fields → Value', value: 'Cảm ơn {{$json.name}} đã liên hệ!' },
          { field: 'Keep the other fields', value: 'Bật (giữ nguyên các trường cũ) hoặc tắt (chỉ giữ trường mới)' },
        ],
        result: 'Mỗi item đầu ra được thêm/cập nhật trường reply.',
      },
    ],
  },
  'control.wait': {
    summary: 'Tạm dừng cả lượt chạy. Chọn số giây từ 1 đến 2.592.000 hoặc thời điểm có múi giờ. Mốc đã qua sẽ đi tiếp ngay.',
    examples: [{
      title: 'Nhắc khách sau một ngày',
      situation: 'Chờ sau khi tiếp nhận đơn rồi gửi thư nhắc.',
      fillIn: [{ field: 'Số giây', value: '86400' }],
      result: 'Sau một ngày, bước kế tiếp nhận đủ danh sách ban đầu.',
    }],
  },
  'data.mergeByKey': {
    summary: 'Nối mỗi cổng với một nguồn. Mỗi khóa bên Phải phải duy nhất. Các mục bên Trái giữ nguyên thứ tự.',
    examples: [{
      title: 'Ghép đơn với khách hàng',
      situation: 'Nối đơn hàng vào Trái và danh sách khách hàng vào Phải.',
      fillIn: [
        { field: 'Khóa bên Trái', value: 'customerId' },
        { field: 'Khóa bên Phải', value: 'id' },
        { field: 'Trường chứa dữ liệu bên Phải', value: 'customer' },
      ],
      result: 'Mỗi đơn có thêm customer. Nếu không khớp, giữ đơn với customer bằng null hoặc chọn chỉ giữ mục khớp.',
    }],
  },
  'data.splitOut': {
    summary: 'Tách mỗi phần tử của mảng thành một mục theo thứ tự ban đầu.',
    examples: [{ title: 'Tách sản phẩm', situation: 'Đơn hàng có hai sản phẩm.', fillIn: [{ field: 'Đường dẫn tới mảng', value: 'products' }], result: 'Hai mục có cùng mã đơn, mỗi mục có một sản phẩm trong line.' }],
  },
  'data.removeDuplicates': {
    summary: 'Giữ mục đầu tiên của mỗi khóa trong danh sách hiện tại.',
    examples: [{ title: 'Lọc dòng đơn lặp', situation: 'Hai dòng cùng mã đơn và mã dòng.', fillIn: [{ field: 'Các khóa', value: 'orderId, line.lineId' }], result: 'Giữ dòng đầu tiên. Lượt chạy mới xét lại từ đầu.' }],
  },
  'data.aggregate': {
    summary: 'Gom tất cả các item đầu vào thành 1 item duy nhất chứa một mảng.',
    examples: [
      {
        title: 'Gom nhiều dòng Sheet thành 1 mảng "items"',
        situation: 'Node Read Google Sheet Rows trả về 20 item rời nhau, bạn muốn gộp lại thành 1 item duy nhất trước khi đưa vào LLM tóm tắt.',
        fillIn: [
          { field: 'Field', value: 'items (mặc định)' },
        ],
        result: 'Trả về 1 item duy nhất có dạng { items: [ ...20 dòng... ] }.',
      },
    ],
  },
  'memory.chat': {
    summary: 'Lưu trữ, tải lại hoặc xóa lịch sử hội thoại gần đây của một cuộc trò chuyện.',
    examples: [
      {
        title: '1. Tải lịch sử hội thoại trước khi gọi LLM (Load)',
        situation: 'Đọc 10 lượt trò chuyện gần nhất để AI hiểu ngữ cảnh.',
        fillIn: [
          { field: 'Action', value: 'Load the conversation' },
          { field: 'Session key', value: '{{$node["Messenger Trigger"].json.sender_id}}' },
          { field: 'Turns to load', value: '10' },
        ],
        result: 'Thêm trường history (đưa vào ô Conversation history của node LLM) và history_text vào item.',
      },
      {
        title: '2. Lưu lượt chat sau khi LLM trả lời (Save)',
        situation: 'Lưu lại câu khách vừa hỏi và câu bot vừa trả lời cho lượt sau.',
        fillIn: [
          { field: 'Action', value: 'Save a turn' },
          { field: 'Session key', value: '{{$node["Messenger Trigger"].json.sender_id}}' },
          { field: 'Customer message', value: '{{$node["Messenger Trigger"].json.text}}' },
          { field: 'Bot reply', value: '{{$node["LLM"].json.text}}' },
          { field: 'Forget after (days)', value: '7' },
        ],
        result: 'Lượt hội thoại được lưu lại và tự xóa sau 7 ngày.',
      },
    ],
    tips: ['Chọn Action "Forget the conversation" khi cần xóa sạch lịch sử của một Session key.'],
  },
  'ai.llm.generate': {
    summary: 'Gửi Prompt tới mô hình AI (Anthropic, OpenAI hoặc Google Gemini) và nhận lại câu trả lời.',
    examples: [
      {
        title: 'Trả lời khách hàng bằng Gemini / OpenAI / Anthropic',
        situation: 'Nhận tin nhắn khách, kèm lịch sử từ Chat Memory (nếu có), để AI soạn câu trả lời.',
        inputHint: '{ text: "Gói này giá bao nhiêu?" }',
        fillIn: [
          { field: 'Provider', value: 'gemini (hoặc openai / anthropic)' },
          { field: 'Credential', value: 'Chọn API Key của đúng Provider đã chọn' },
          { field: 'Model', value: 'Ví dụ: gemini-2.0-flash / gpt-4o-mini / claude-opus-5-5' },
          { field: 'System prompt', value: 'Bạn là trợ lý tư vấn, trả lời ngắn gọn.' },
          { field: 'Conversation history', value: '(Tùy chọn) {{$json.history}} từ node Chat Memory' },
          { field: 'Prompt', value: '{{$json.text}}' },
          { field: 'Output format', value: 'text (hoặc json nếu muốn AI trả JSON)' },
        ],
        result: 'Node trả về câu trả lời của AI (ví dụ ở {{$node["LLM"].json.text}}).',
      },
    ],
    tips: ['Credential bắt buộc phải khớp với Provider đã chọn. Có thể giới hạn số item xử lý bằng Max items (mặc định 50) và độ dài câu trả lời bằng Max tokens (mặc định 1024).'],
  },
};

export function getNodeGuide(nodeKey: string, displayName: string, description?: string): NodeGuide {
  const exact = NODE_GUIDES[nodeKey];
  if (exact) return exact;

  return {
    summary: description || `Node ${displayName}.`,
    examples: [
      {
        title: `Chưa có ví dụ riêng cho ${displayName}`,
        situation: `Node key "${nodeKey}" chưa có tài liệu ví dụ cụ thể.`,
        fillIn: [
          { field: 'Lưu ý', value: 'Di chuột vào icon ? cạnh từng trường trong tab Configuration để xem giải thích.' },
        ],
        result: 'Kiểm tra dữ liệu thực tế ở tab Output & Inspector sau khi chạy thử.',
      },
    ],
  };
}

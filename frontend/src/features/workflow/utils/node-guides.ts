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
    summary: 'Khởi chạy quy trình thủ công. Bước này không cần cấu hình.',
    examples: [
      {
        title: 'Bấm chạy thử một luồng vừa thiết kế',
        situation: 'Bạn muốn kiểm tra nhanh các bước sau mà không cần đợi lịch chạy hoặc sự kiện bên ngoài.',
        fillIn: [{ field: 'Cấu hình', value: 'Không cần điền gì (để trống)' }],
        result: 'Khi bấm chạy thủ công, quy trình bắt đầu từ bước này.',
      },
    ],
  },
  'trigger.schedule': {
    summary: 'Chạy quy trình tự động theo chu kỳ hoặc lịch cron.',
    examples: [
      {
        title: 'Chạy lặp lại mỗi 15 phút (Interval)',
        situation: 'Cứ 15 phút tự động quét dữ liệu từ Google Sheet một lần.',
        fillIn: [
          { field: 'Chế độ kích hoạt', value: 'Chu kỳ' },
          { field: 'Chu kỳ', value: '15' },
          { field: 'Đơn vị', value: 'Phút' },
        ],
        result: 'Hệ thống tự kích hoạt quy trình mỗi 15 phút.',
      },
      {
        title: 'Chạy cố định 9:00 sáng thứ 2 đến thứ 6 (Cron)',
        situation: 'Mỗi sáng ngày làm việc tự động gửi email tổng hợp.',
        fillIn: [
          { field: 'Chế độ kích hoạt', value: 'Biểu thức cron' },
          { field: 'Biểu thức cron', value: '0 9 * * 1-5' },
          { field: 'Múi giờ', value: 'Asia/Ho_Chi_Minh' },
        ],
        result: 'Quy trình tự chạy lúc 9:00 sáng (giờ Việt Nam) từ thứ Hai đến thứ Sáu.',
      },
    ],
    tips: ['Cron mặc định là 5 trường: phút giờ ngày tháng thứ. Mặc định Timezone là UTC nên hãy đổi sang Asia/Ho_Chi_Minh nếu chạy theo giờ VN.'],
  },
  'webhook.trigger': {
    summary: 'Quy trình bắt đầu khi có yêu cầu HTTP POST gửi đến URL webhook của bước này. Bước không cần cấu hình thêm.',
    examples: [
      {
        title: 'Nhận dữ liệu từ form hoặc hệ thống bên ngoài',
        situation: 'Một hệ thống khác gửi yêu cầu POST chứa JSON đến URL webhook của bước này.',
        fillIn: [
          { field: 'URL webhook', value: 'Copy đường link hiển thị ở đầu tab Configuration và gửi HTTP POST vào đó' },
        ],
        result: 'Trả về { body, query, headers, received_at }. Các bước sau lấy dữ liệu qua {{$json.body.ten_truong}}.',
      },
    ],
    tips: ['Bước này chỉ nhận yêu cầu POST. Dùng mục Sự kiện thử nghiệm ở cuối thẻ Cấu hình để xem dữ liệu mẫu.'],
  },
  'messenger.trigger': {
    summary: 'Tự động chạy quy trình khi khách hàng nhắn tin hoặc bấm nút phản hồi trên Trang Facebook.',
    examples: [
      {
        title: 'Chỉ bắt các tin nhắn hỏi về giá',
        situation: 'Bạn muốn chatbot tự phản hồi khi khách nhắn có chữ "giá" hoặc "bảng giá", bỏ qua các tin nhắn khác.',
        fillIn: [
          { field: 'Thông tin xác thực', value: 'Kết nối tài khoản Facebook Messenger (nhập App ID, App Secret rồi đăng nhập OAuth)' },
          { field: 'Trang', value: 'Chọn Facebook Page đã cấp quyền khi kết nối' },
          { field: 'Sự kiện', value: 'Tin nhắn và thao tác bấm nút' },
          { field: 'Từ khóa', value: 'giá, bảng giá' },
        ],
        result: 'Bước chuyển các trường sự kiện như sender_id, text hoặc payload cho các bước sau.',
      },
    ],
    tips: ['Keywords không phân biệt chữ hoa/thường hay dấu tiếng Việt. Để trống Keywords nếu muốn nhận mọi tin nhắn.'],
  },
  'messenger.sendMessage': {
    summary: 'Gửi tin nhắn từ Facebook Page tới khách hàng: chữ thường, quick replies, nút bấm (buttons) hoặc ảnh/video/file.',
    examples: [
      {
        title: 'Trả lời tin nhắn văn bản cho khách vừa nhắn',
        situation: 'Khách nhắn tin cho Trang, quy trình gửi phản hồi ngay cho người đó.',
        inputHint: 'Có sẵn sender_id từ bước kích hoạt qua Messenger',
        fillIn: [
          { field: 'Trang', value: 'Chọn Fanpage muốn gửi tin' },
          { field: 'Mã người nhận', value: '{{$node["Messenger Trigger"].json.sender_id}}' },
          { field: 'Loại tin nhắn', value: 'Văn bản' },
          { field: 'Văn bản', value: 'Chào bạn, shop đã nhận được tin nhắn!' },
        ],
        result: 'Trả về { page_id, recipient_id, message_id, status: "sent" }.',
      },
      {
        title: 'Gửi tin nhắn kèm nút bấm (Buttons)',
        situation: 'Gửi hai lựa chọn, gồm xem bảng giá (gửi dữ liệu về bot) hoặc mở trang web.',
        fillIn: [
          { field: 'Mã người nhận', value: '{{$node["Messenger Trigger"].json.sender_id}}' },
          { field: 'Loại tin nhắn', value: 'Văn bản có nút' },
          { field: 'Văn bản', value: 'Bạn cần hỗ trợ gì?' },
          { field: 'Nút', value: 'Thêm nút với Loại là Gửi dữ liệu phản hồi, Tiêu đề là “Xem giá” và Dữ liệu gửi kèm là "PRICE".' },
        ],
        result: 'Khi khách bấm nút, bước kích hoạt qua Messenger nhận dữ liệu "PRICE".',
      },
    ],
    tips: ['Với Message type là Image/Video/Audio/File, File URL phải là link công khai mà Messenger tải được.'],
  },
  'messenger.senderAction': {
    summary: 'Hiển thị trạng thái "đang nhập…" (typing), tắt trạng thái nhập hoặc đánh dấu "đã xem" (mark seen) cho cuộc chat.',
    examples: [
      {
        title: 'Hiện "đang nhập…" trước khi gọi AI trả lời',
        situation: 'Hiện trạng thái đang nhập để khách biết bot đang xử lý trong khi chờ mô hình ngôn ngữ trả lời.',
        fillIn: [
          { field: 'Trang', value: 'Chọn Fanpage' },
          { field: 'Mã người nhận', value: '{{$node["Messenger Trigger"].json.sender_id}}' },
          { field: 'Hành động', value: 'Hiện trạng thái đang nhập…' },
        ],
        result: 'Khách thấy dấu "..." đang soạn tin trên Messenger.',
      },
    ],
  },
  'http.request': {
    summary: 'Gọi API web bằng GET, POST, PUT, PATCH, DELETE hoặc HEAD rồi chuyển phản hồi cho bước sau.',
    examples: [
      {
        title: 'Gọi GET API lấy thông tin đơn hàng',
        situation: 'Lấy chi tiết đơn hàng từ API nội bộ bằng mã đơn ở bước trước.',
        inputHint: '{ order_id: "123" }',
        fillIn: [
          { field: 'Phương thức', value: 'GET' },
          { field: 'URL', value: 'https://api.example.com/orders/{{$json.order_id}}' },
          { field: 'Xác thực', value: 'Token Bearer (chọn Không có nếu API công khai)' },
          { field: 'Phản hồi', value: 'Tự nhận diện JSON theo phản hồi' },
        ],
        result: 'Trả về { status, ok, headers, body }. Dữ liệu API nằm ở {{$json.body}}.',
      },
      {
        title: 'Gửi POST request kèm dữ liệu JSON',
        situation: 'Đẩy tên khách hàng sang một webhook hoặc API khác.',
        inputHint: '{ name: "Minh" }',
        fillIn: [
          { field: 'Phương thức', value: 'POST' },
          { field: 'URL', value: 'https://api.example.com/customers' },
          { field: 'Nội dung', value: 'JSON' },
          { field: 'Nội dung yêu cầu', value: '{"customer": "{{$json.name}}"}' },
        ],
        result: 'Trả về { status, ok, headers, body } của API đích.',
      },
    ],
    tips: ['Tắt “Dừng khi có lỗi HTTP” để tự xử lý mã 4xx hoặc 5xx. Thời gian chờ tối đa là 120.000 ms.'],
  },
  'integration.google_sheet.readRows': {
    summary: 'Đọc, tìm, thêm hoặc cập nhật hàng. Dùng cột có khóa duy nhất khi tìm. Với bước IF, kiểm tra sheets.found và truyền {{$json.sheets.rowNumber}} để cập nhật.',
    examples: [
      {
        title: 'Đọc danh sách khách hàng từ Google Sheet',
        situation: 'Bạn có link https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit và tab tên "Sheet1".',
        fillIn: [
          { field: 'Thông tin xác thực', value: 'Chọn tài khoản Google (OAuth)' },
          { field: 'Mã bảng tính', value: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms' },
          { field: 'Tên trang tính', value: 'Sheet1' },
        ],
        result: 'Mỗi hàng trong trang tính trở thành một mục riêng có tên trường lấy từ tiêu đề cột.',
      },
    ],
    tips: ['Spreadsheet ID chỉ là đoạn chuỗi nằm giữa /d/ và /edit, không dán cả đường link.'],
  },
  'integration.gmail.send': {
    summary: 'Gửi email tự động thông qua tài khoản Gmail đã kết nối.',
    examples: [
      {
        title: 'Gửi email thông báo đơn hàng cho từng khách',
        situation: 'Bước trước có các trường email, name và order_id.',
        inputHint: '{ email: "khach@example.com", name: "An", order_id: "DH01" }',
        fillIn: [
          { field: 'Thông tin xác thực', value: 'Chọn tài khoản Google (OAuth)' },
          { field: 'Đến', value: '{{$json.email}}' },
          { field: 'Tiêu đề', value: 'Thông báo đơn hàng #{{$json.order_id}}' },
          { field: 'Nội dung', value: 'Xin chào {{$json.name}}, đơn hàng của bạn đã sẵn sàng.' },
        ],
        result: 'Email được gửi đi qua Gmail của bạn tới đúng địa chỉ trong trường To.',
      },
    ],
  },
  'logic.filter': {
    summary: 'Chỉ giữ lại các mục có giá trị tại đường dẫn trường thỏa điều kiện.',
    examples: [
      {
        title: 'Chỉ giữ lại các hàng có trường status mang giá trị "active"',
        situation: 'Đọc 50 dòng từ Google Sheet nhưng chỉ muốn xử lý các dòng đang hoạt động.',
        inputHint: '{ status: "active", email: "a@example.com" }',
        fillIn: [
          { field: 'Đường dẫn trường', value: 'status (CHỈ gõ tên trường, không dùng {{}})' },
          { field: 'Toán tử', value: 'equals' },
          { field: 'Giá trị', value: 'active' },
        ],
        result: 'Chỉ các mục thỏa điều kiện đi tiếp.',
      },
    ],
    tips: ['Trường Đường dẫn trường hỗ trợ giá trị lồng nhau như "customer.age". Hãy nhập đường dẫn trực tiếp.'],
  },
  'logic.if': {
    summary: 'Kiểm tra danh sách điều kiện và chuyển mỗi mục vào nhánh Đúng hoặc Sai.',
    examples: [
      {
        title: 'Kiểm tra tin nhắn khách có chứa từ "giá" không',
        situation: 'Nếu khách hỏi giá thì rẽ sang nhánh True gửi bảng giá, còn lại đi nhánh False.',
        inputHint: '{ text: "Cho em xin gia san pham" }',
        fillIn: [
          { field: 'Điều kiện → Giá trị', value: '{{$json.text}}' },
          { field: 'Điều kiện → Toán tử', value: 'contains' },
          { field: 'Điều kiện → So sánh với', value: 'giá' },
          { field: 'Kết hợp điều kiện', value: 'Tất cả phải khớp (AND)' },
          { field: 'Bỏ qua hoa thường / Bỏ qua dấu', value: 'Bật cả hai (khớp cả "gia" lẫn "giá")' },
        ],
        result: 'Mục đi qua cổng Đúng nếu thỏa điều kiện, hoặc cổng Sai nếu không thỏa.',
      },
    ],
  },
  'logic.switch': {
    summary: 'Mỗi quy tắc tạo một nhánh đầu ra. Các mục không khớp đi qua nhánh dự phòng.',
    examples: [
      {
        title: 'Phân loại câu hỏi khách hàng thành nhiều nhánh',
        situation: 'Tin nhắn hỏi giá đi nhánh "Price question", hỏi ship đi nhánh "Shipping", còn lại đi Fallback.',
        inputHint: '{ text: "Ship về Hà Nội bao nhiêu?" }',
        fillIn: [
          { field: 'Quy tắc → Tên đầu ra', value: 'Hỏi giá (quy tắc 1), Vận chuyển (quy tắc 2)' },
          { field: 'Quy tắc → Điều kiện', value: 'Value: {{$json.text}} | Operator: contains | Compare to: giá / ship' },
          { field: 'Quy tắc áp dụng', value: 'Chỉ dùng kết quả khớp đầu tiên' },
        ],
        result: 'Mục đi qua đầu ra tương ứng hoặc nhánh dự phòng nếu không khớp.',
      },
    ],
  },
  'data.set': {
    summary: 'Thêm trường mới hoặc ghi đè giá trị trường hiện có trên từng mục.',
    examples: [
      {
        title: 'Thêm trường "reply" từ kết quả bước trước',
        situation: 'Bạn muốn thêm trường reply để bước gửi tin nhắn Messenger sử dụng.',
        fillIn: [
          { field: 'Các trường → Tên', value: 'reply' },
          { field: 'Các trường → Giá trị', value: 'Cảm ơn {{$json.name}} đã liên hệ!' },
          { field: 'Giữ các trường khác', value: 'Bật (giữ nguyên các trường cũ) hoặc tắt (chỉ giữ trường mới)' },
        ],
        result: 'Trường reply được thêm hoặc cập nhật trên từng mục đầu ra.',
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
    summary: 'Gộp tất cả mục đầu vào vào một mục chứa mảng.',
    examples: [
      {
        title: 'Gom nhiều dòng Sheet thành 1 mảng "items"',
        situation: 'Bước đọc Google Sheets trả về 20 mục. Bạn muốn gộp chúng trước khi gửi tới mô hình để tóm tắt.',
        fillIn: [
          { field: 'Trường', value: 'items (mặc định)' },
        ],
        result: 'Trả về một mục có dạng { items: [ ...20 dòng... ] }.',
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
          { field: 'Hành động', value: 'Tải cuộc trò chuyện' },
          { field: 'Khóa phiên', value: '{{$node["Messenger Trigger"].json.sender_id}}' },
          { field: 'Số lượt hội thoại cần tải', value: '10' },
        ],
        result: 'Thêm trường history và history_text. Dùng history cho trường Lịch sử hội thoại của bước mô hình ngôn ngữ.',
      },
      {
        title: '2. Lưu lượt chat sau khi LLM trả lời (Save)',
        situation: 'Lưu lại câu khách vừa hỏi và câu bot vừa trả lời cho lượt sau.',
        fillIn: [
          { field: 'Hành động', value: 'Lưu một lượt hội thoại' },
          { field: 'Khóa phiên', value: '{{$node["Messenger Trigger"].json.sender_id}}' },
          { field: 'Tin nhắn của khách hàng', value: '{{$node["Messenger Trigger"].json.text}}' },
          { field: 'Phản hồi của bot', value: '{{$node["LLM"].json.text}}' },
          { field: 'Xóa sau (ngày)', value: '7' },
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
          { field: 'Nhà cung cấp', value: 'gemini (hoặc openai / anthropic)' },
          { field: 'Thông tin xác thực', value: 'Chọn API Key của đúng Provider đã chọn' },
          { field: 'Mô hình', value: 'Ví dụ: gemini-2.0-flash / gpt-4o-mini / claude-opus-5-5' },
          { field: 'Chỉ dẫn hệ thống', value: 'Bạn là trợ lý tư vấn, trả lời ngắn gọn.' },
          { field: 'Lịch sử hội thoại', value: '(Tùy chọn) {{$json.history}} từ bước bộ nhớ hội thoại' },
          { field: 'Câu lệnh', value: '{{$json.text}}' },
          { field: 'Định dạng đầu ra', value: 'text (hoặc json nếu muốn AI trả JSON)' },
        ],
        result: 'Bước trả về câu trả lời của AI, ví dụ qua {{$node["LLM"].json.text}}.',
      },
    ],
    tips: ['Thông tin xác thực phải thuộc nhà cung cấp đã chọn. Dùng Số mục tối đa và Số token tối đa để giới hạn số mục xử lý và độ dài câu trả lời. Giá trị mặc định lần lượt là 50 và 1.024.'],
  },
};

export function getNodeGuide(nodeKey: string, displayName: string, description?: string): NodeGuide {
  const exact = NODE_GUIDES[nodeKey];
  if (exact) return exact;

  return {
    summary: description || `Bước ${displayName}.`,
    examples: [
      {
        title: `Chưa có ví dụ riêng cho ${displayName}`,
        situation: `Bước có khóa "${nodeKey}" chưa có ví dụ riêng.`,
        fillIn: [
          { field: 'Lưu ý', value: 'Di chuột vào icon ? cạnh từng trường trong tab Configuration để xem giải thích.' },
        ],
        result: 'Sau khi chạy thử, kiểm tra dữ liệu thực tế trong thẻ Đầu ra và dữ liệu chi tiết.',
      },
    ],
  };
}

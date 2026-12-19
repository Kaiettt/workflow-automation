const messages = new Map<string, string>([
  ['Invalid email or password', 'Email hoặc mật khẩu không đúng'],
  ['Account has been deactivated', 'Tài khoản đã bị khóa'],
  ['Account is inactive. Please contact support.', 'Tài khoản đã bị khóa. Hãy liên hệ bộ phận hỗ trợ.'],
  ['No account found with this email address', 'Không tìm thấy tài khoản với địa chỉ email này'],
  ['User not found', 'Không tìm thấy người dùng'],
  ['Failed to verify Google token', 'Không xác minh được thông tin đăng nhập Google'],
  ['Invalid Google token', 'Thông tin đăng nhập Google không hợp lệ'],
  ['Google token audience mismatch', 'Thông tin đăng nhập Google không hợp lệ cho ứng dụng này'],
  ['Google account email is not verified', 'Địa chỉ email của tài khoản Google chưa được xác minh'],
  ['Invalid or expired verification code', 'Mã xác minh không hợp lệ hoặc đã hết hạn'],
  ['Please verify your email with the OTP code before registering', 'Hãy xác minh email bằng mã xác minh trước khi đăng ký'],
  ['User with this email already exists', 'Địa chỉ email này đã có tài khoản'],
  ['An account with this email already exists', 'Địa chỉ email này đã có tài khoản'],
  ['Workflow not found', 'Không tìm thấy quy trình'],
  ['Workflow not found.', 'Không tìm thấy quy trình.'],
  ['Workflow version not found', 'Không tìm thấy phiên bản quy trình'],
  ['The selected credential belongs to another app.', 'Thông tin xác thực đã chọn thuộc một ứng dụng khác.'],
  ['The selected credential no longer exists. Pick another one.', 'Thông tin xác thực đã chọn không còn tồn tại. Hãy chọn thông tin xác thực khác.'],
  ['Forbidden', 'Bạn không có quyền thực hiện thao tác này'],
  ['Unauthorized', 'Vui lòng đăng nhập lại'],
  ['Internal server error', 'Máy chủ gặp lỗi. Vui lòng thử lại.'],
  ['Network Error', 'Lỗi kết nối. Hãy kiểm tra mạng rồi thử lại.'],
  ['Request failed with status code 403', 'Bạn không có quyền thực hiện thao tác này'],
  ['Request failed with status code 500', 'Máy chủ gặp lỗi. Vui lòng thử lại.'],
]);

export function errorText(message: string): string {
  const missingCredential = /^"(.+)": the selected credential no longer exists\.$/.exec(message);
  if (missingCredential) return `“${missingCredential[1]}”: thông tin xác thực đã chọn không còn tồn tại.`;
  return messages.get(message) ?? message;
}

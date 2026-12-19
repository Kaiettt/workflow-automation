export function formatDate(value: string) {
  return new Date(value).toLocaleDateString('vi-VN', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(value: string) {
  return new Date(value).toLocaleString('vi-VN', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function localDateTimeInput(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

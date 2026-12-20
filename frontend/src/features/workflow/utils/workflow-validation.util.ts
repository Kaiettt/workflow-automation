import type { Node } from '@xyflow/react';
import { errorText } from '@/shared/ui/error-copy';
import type { WorkflowValidationIssue } from '../models/workflow-validation.model';

export interface GroupedNodeErrors {
  nodeId?: string;
  nodeName: string;
  issues: WorkflowValidationIssue[];
}

export const KNOWN_FIELD_LABELS: Record<string, string> = {
  spreadsheet_id: 'Mã bảng tính',
  sheet_name: 'Tên trang tính',
  credential_id: 'Thông tin xác thực',
  to: 'Người nhận',
  subject: 'Tiêu đề',
  body: 'Nội dung',
  field: 'Trường',
  operator: 'Toán tử',
  value: 'Giá trị',
  model: 'Mô hình',
  prompt: 'Câu lệnh',
  provider: 'Nhà cung cấp',
  system_prompt: 'Chỉ dẫn hệ thống',
  max_tokens: 'Số token tối đa',
  temperature: 'Độ ngẫu nhiên',
  channel: 'Kênh',
  max_items: 'Số mục tối đa',
  output_format: 'Định dạng đầu ra',
  url: 'URL',
  webhook_url: 'URL webhook',
  method: 'Phương thức HTTP',
  headers: 'Tiêu đề HTTP',
  code: 'Mã',
  conditions: 'Điều kiện',
  cron_expression: 'Biểu thức cron',
  interval: 'Chu kỳ',
  timezone: 'Múi giờ',
};

export function formatFieldLabel(field?: string): string {
  if (!field) return '';
  if (KNOWN_FIELD_LABELS[field]) return KNOWN_FIELD_LABELS[field];
  return field
    .replace(/([A-Z])/g, ' $1')
    .split(/[_\s]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
    .trim();
}

export function formatHumanFriendlyIssue(issue: WorkflowValidationIssue): string {
  if (issue.code === 'REQUIRED_FIELD_MISSING' && issue.field) {
    return `Bắt buộc nhập ${formatFieldLabel(issue.field)}`;
  }
  if (issue.code === 'ACTION_UNREACHABLE') {
    return 'Bước này chưa kết nối với bước kích hoạt nào';
  }
  if (issue.code === 'UNKNOWN_NODE_TYPE') {
    return 'Loại bước này chưa được hỗ trợ hoặc không có trong danh mục';
  }
  if (issue.code === 'NO_TRIGGER') {
    return 'Quy trình cần ít nhất một bước kích hoạt';
  }
  if (issue.code === 'NO_ACTION') {
    return 'Quy trình cần ít nhất một bước hành động hoặc xử lý';
  }
  return errorText(issue.message);
}

export function groupValidationIssues(
  issues: WorkflowValidationIssue[],
  nodes: Node[],
  fallbackMessage?: string,
): GroupedNodeErrors[] {
  const nodeMap = new Map<string, Node>(nodes.map((n) => [n.id, n]));
  const groupedByNode = new Map<string, WorkflowValidationIssue[]>();
  const workflowLevelIssues: WorkflowValidationIssue[] = [];

  for (const issue of issues) {
    if (issue.nodeId) {
      const list = groupedByNode.get(issue.nodeId) ?? [];
      list.push(issue);
      groupedByNode.set(issue.nodeId, list);
    } else {
      workflowLevelIssues.push(issue);
    }
  }

  const groups: GroupedNodeErrors[] = [];

  if (workflowLevelIssues.length > 0) {
    groups.push({
      nodeName: 'Cấu hình quy trình',
      issues: workflowLevelIssues,
    });
  } else if (issues.length === 0 && fallbackMessage) {
    groups.push({
      nodeName: 'Cấu hình quy trình',
      issues: [
        {
          code: 'GENERAL_ERROR',
          severity: 'error',
          message: fallbackMessage,
        },
      ],
    });
  }

  for (const [nodeId, nodeIssues] of groupedByNode.entries()) {
    const node = nodeMap.get(nodeId);
    const nodeName = String(node?.data?.name ?? 'Bước hành động');
    groups.push({
      nodeId,
      nodeName,
      issues: nodeIssues,
    });
  }

  return groups;
}

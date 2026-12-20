import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Node } from '@xyflow/react';
import { PublishValidationDialog } from './PublishValidationDialog';
import {
  formatFieldLabel,
  formatHumanFriendlyIssue,
  groupValidationIssues,
} from '../utils/workflow-validation.util';
import type { WorkflowValidationIssue } from '../models/workflow-validation.model';

describe('PublishValidationDialog Error Coverage', () => {
  const sampleNodes: Node[] = [
    {
      id: 'node-sheet-1',
      type: 'actionNode',
      position: { x: 100, y: 100 },
      data: { name: 'Read Google Sheet', key: 'integration.google_sheet.readRows' },
    },
    {
      id: 'node-gmail-1',
      type: 'actionNode',
      position: { x: 300, y: 100 },
      data: { name: 'Send Gmail', key: 'integration.gmail.send' },
    },
    {
      id: 'node-unreachable-1',
      type: 'actionNode',
      position: { x: 500, y: 100 },
      data: { name: 'Slack Notification', key: 'integration.slack.post_message' },
    },
  ];

  it('formats field names into human-readable labels', () => {
    expect(formatFieldLabel('spreadsheet_id')).toBe('Mã bảng tính');
    expect(formatFieldLabel('sheet_name')).toBe('Tên trang tính');
    expect(formatFieldLabel('credential_id')).toBe('Thông tin xác thực');
    expect(formatFieldLabel('to')).toBe('Người nhận');
    expect(formatFieldLabel('subject')).toBe('Tiêu đề');
    expect(formatFieldLabel('body')).toBe('Nội dung');
    expect(formatFieldLabel('custom_api_key')).toBe('Custom Api Key');
  });

  it('formats all backend validation issue codes to friendly text', () => {
    expect(
      formatHumanFriendlyIssue({
        code: 'REQUIRED_FIELD_MISSING',
        severity: 'error',
        field: 'spreadsheet_id',
        message: 'Raw message',
      }),
    ).toBe('Bắt buộc nhập Mã bảng tính');

    expect(
      formatHumanFriendlyIssue({
        code: 'ACTION_UNREACHABLE',
        severity: 'error',
        message: 'Raw message',
      }),
    ).toBe('Bước này chưa kết nối với bước kích hoạt nào');

    expect(
      formatHumanFriendlyIssue({
        code: 'UNKNOWN_NODE_TYPE',
        severity: 'error',
        message: 'Raw message',
      }),
    ).toBe('Loại bước này chưa được hỗ trợ hoặc không có trong danh mục');

    expect(
      formatHumanFriendlyIssue({
        code: 'NO_TRIGGER',
        severity: 'error',
        message: 'Workflow must contain at least one trigger node.',
      }),
    ).toBe('Quy trình cần ít nhất một bước kích hoạt');

    expect(
      formatHumanFriendlyIssue({
        code: 'NO_ACTION',
        severity: 'error',
        message: 'Workflow must contain at least one action node.',
      }),
    ).toBe('Quy trình cần ít nhất một bước hành động hoặc xử lý');
  });

  it('groups multiple errors by node and hides technical IDs', () => {
    const issues: WorkflowValidationIssue[] = [
      {
        code: 'REQUIRED_FIELD_MISSING',
        severity: 'error',
        message: 'spreadsheet_id is missing',
        nodeId: 'node-sheet-1',
        field: 'spreadsheet_id',
      },
      {
        code: 'REQUIRED_FIELD_MISSING',
        severity: 'error',
        message: 'sheet_name is missing',
        nodeId: 'node-sheet-1',
        field: 'sheet_name',
      },
      {
        code: 'REQUIRED_FIELD_MISSING',
        severity: 'error',
        message: 'subject is missing',
        nodeId: 'node-gmail-1',
        field: 'subject',
      },
      {
        code: 'REQUIRED_FIELD_MISSING',
        severity: 'error',
        message: 'body is missing',
        nodeId: 'node-gmail-1',
        field: 'body',
      },
    ];

    const groups = groupValidationIssues(issues, sampleNodes);
    expect(groups).toHaveLength(2);
    expect(groups[0]?.nodeName).toBe('Read Google Sheet');
    expect(groups[0]?.issues).toHaveLength(2);
    expect(groups[1]?.nodeName).toBe('Send Gmail');
    expect(groups[1]?.issues).toHaveLength(2);
  });

  it('renders all backend error types in the dialog and allows selecting nodes', () => {
    const onSelectNode = vi.fn();
    const onOpenChange = vi.fn();

    const issues: WorkflowValidationIssue[] = [
      {
        code: 'REQUIRED_FIELD_MISSING',
        severity: 'error',
        message: 'Spreadsheet ID missing',
        nodeId: 'node-sheet-1',
        field: 'spreadsheet_id',
      },
      {
        code: 'ACTION_UNREACHABLE',
        severity: 'error',
        message: 'Slack Notification is unreachable',
        nodeId: 'node-unreachable-1',
      },
      {
        code: 'NO_TRIGGER',
        severity: 'error',
        message: 'Workflow must contain at least one trigger node.',
      },
    ];

    render(
      <PublishValidationDialog
        open={true}
        onOpenChange={onOpenChange}
        issues={issues}
        nodes={sampleNodes}
        onSelectNode={onSelectNode}
      />,
    );

    // Dialog header
    expect(screen.getByText('Phát hiện lỗi trong quy trình')).toBeTruthy();
    expect(screen.getByText('3 lỗi')).toBeTruthy();

    // Node groups rendered with friendly titles
    expect(screen.getByText('Read Google Sheet')).toBeTruthy();
    expect(screen.getByText('Bắt buộc nhập Mã bảng tính')).toBeTruthy();

    expect(screen.getByText('Slack Notification')).toBeTruthy();
    expect(screen.getByText('Bước này chưa kết nối với bước kích hoạt nào')).toBeTruthy();

    // Workflow-level group
    expect(screen.getByText('Cấu hình quy trình')).toBeTruthy();
    expect(screen.getByText('Quy trình cần ít nhất một bước kích hoạt')).toBeTruthy();

    // Technical IDs should not be visible in displayed text
    expect(screen.queryByText('node-sheet-1')).toBeNull();
    expect(screen.queryByText('node-unreachable-1')).toBeNull();

    // Fix button triggers node selection
    fireEvent.click(screen.getByRole('button', { name: 'Đi đến bước node-sheet-1' }));
    expect(onSelectNode).toHaveBeenCalledWith('node-sheet-1');
  });
});

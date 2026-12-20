import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TemplateGrid } from './TemplateGrid';

describe('TemplateGrid', () => {
  afterEach(cleanup);

  it('renders starter templates including blank workflow', () => {
    render(<TemplateGrid onSelectTemplate={vi.fn()} />);

    expect(screen.getByText('Mẫu để bắt đầu')).toBeTruthy();
    expect(screen.getByText('Quy trình trống')).toBeTruthy();
    expect(screen.getByText('Chuyển webhook Stripe vào PostgreSQL')).toBeTruthy();
    expect(screen.getByText('Dọn dẹp cơ sở dữ liệu định kỳ')).toBeTruthy();
    expect(screen.getByText('Báo lỗi HTTP 5xx cho đội vận hành')).toBeTruthy();
    expect(screen.getByText('Đồng bộ bộ nhớ đệm từ PostgreSQL sang Redis')).toBeTruthy();
  });

  it('calls onSelectTemplate when Blank Workflow is clicked', () => {
    const onSelectTemplate = vi.fn();
    render(<TemplateGrid onSelectTemplate={onSelectTemplate} />);

    fireEvent.click(screen.getByRole('button', { name: /Quy trình trống/i }));
    expect(onSelectTemplate).toHaveBeenCalledWith('Blank Workflow');
  });

  it('calls onSelectTemplate with template name when a template card is clicked', () => {
    const onSelectTemplate = vi.fn();
    render(<TemplateGrid onSelectTemplate={onSelectTemplate} />);

    fireEvent.click(screen.getByRole('button', { name: /Chuyển webhook Stripe vào PostgreSQL/i }));
    expect(onSelectTemplate).toHaveBeenCalledWith('Stripe Webhook to PostgreSQL');
  });

  it('disables template cards when loading is true', () => {
    render(<TemplateGrid onSelectTemplate={vi.fn()} loading={true} />);

    expect(screen.getByRole('button', { name: /Quy trình trống/i }).hasAttribute('disabled')).toBe(true);
  });
});


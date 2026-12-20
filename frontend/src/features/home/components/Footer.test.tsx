import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Footer } from './Footer';

describe('Footer', () => {
  afterEach(cleanup);

  it('renders branding and description', () => {
    render(<Footer />);

    expect(screen.getByText('FlowPilot')).toBeTruthy();
    expect(screen.getByText('• Tự động hóa quy trình trực quan')).toBeTruthy();
    expect(screen.getByText('Phiên bản mã nguồn mở dành cho nhà phát triển')).toBeTruthy();
  });

  it('renders links to external repository and sections', () => {
    render(<Footer />);

    const githubLink = screen.getByRole('link', { name: /GitHub/i });
    expect(githubLink.getAttribute('href')).toBe('https://github.com/Kaiettt/workflow-automation');
    expect(screen.getByRole('link', { name: 'Quy trình mẫu' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sơ đồ' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Kiến trúc' })).toBeTruthy();
  });
});


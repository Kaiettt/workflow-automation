import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FeaturesSection } from './FeaturesSection';

describe('FeaturesSection', () => {
  afterEach(cleanup);

  it('renders section title and architecture capabilities', () => {
    render(<FeaturesSection />);

    expect(screen.getByText('Kiến trúc và bộ thực thi')).toBeTruthy();
    expect(screen.getByText('Sơ đồ quy trình trực quan')).toBeTruthy();
    expect(screen.getByText('Kết nối tích hợp sẵn')).toBeTruthy();
    expect(screen.getByText('Bộ thực thi CQRS')).toBeTruthy();
    expect(screen.getByText('Bản nháp và phiên bản cố định')).toBeTruthy();
  });

  it('renders technology tags for capabilities', () => {
    render(<FeaturesSection />);

    expect(screen.getByText('React Flow 12')).toBeTruthy();
    expect(screen.getByText('Kiến trúc phần mở rộng')).toBeTruthy();
    expect(screen.getByText('NestJS CQRS')).toBeTruthy();
    expect(screen.getByText('An toàn khi thao tác đồng thời')).toBeTruthy();
  });
});


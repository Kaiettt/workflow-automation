import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

describe('PasswordStrengthMeter', () => {
  afterEach(cleanup);

  it('renders nothing when password is empty', () => {
    const { container } = render(<PasswordStrengthMeter password="" />);
    expect(container.firstChild).toBeNull();
  });

  it('displays "Weak" when only 1 criterion is met', () => {
    render(<PasswordStrengthMeter password="abcdefgh" />);
    expect(screen.getByText('Yếu')).toBeTruthy();
    expect(screen.getByText('Độ mạnh của mật khẩu:')).toBeTruthy();
  });

  it('displays "Fair" when 2 criteria are met', () => {
    render(<PasswordStrengthMeter password="abcdefgh1" />);
    expect(screen.getByText('Trung bình')).toBeTruthy();
  });

  it('displays "Good" when 3 criteria are met', () => {
    render(<PasswordStrengthMeter password="Abcdefgh1" />);
    expect(screen.getByText('Khá')).toBeTruthy();
  });

  it('displays "Strong" when all 4 criteria are met', () => {
    render(<PasswordStrengthMeter password="Abcdefgh1!" />);
    expect(screen.getByText('Mạnh')).toBeTruthy();
  });

  it('renders all 4 requirement items in the checklist', () => {
    render(<PasswordStrengthMeter password="test" />);
    expect(screen.getByText('Ít nhất 8 ký tự')).toBeTruthy();
    expect(screen.getByText('Chữ hoa và chữ thường')).toBeTruthy();
    expect(screen.getByText('Ít nhất 1 chữ số')).toBeTruthy();
    expect(screen.getByText('Ký tự đặc biệt (!@#$)')).toBeTruthy();
  });
});


import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CronField } from './CronField';
import { TimezoneField } from './TimezoneField';

describe('CronField', () => {
  afterEach(cleanup);

  it('renders daily preset with time input and updates cron expression on change', () => {
    const onChange = vi.fn();
    render(
      <CronField
        id="field-cronExpression"
        label="Cron Expression"
        value="0 9 * * *"
        timezone="Asia/Ho_Chi_Minh"
        onChange={onChange}
      />,
    );

    expect(screen.getByText('Hằng ngày lúc 09:00')).toBeTruthy();
    const timeInput = screen.getByLabelText(/Thời gian \(Asia\/Ho_Chi_Minh\)/i) as HTMLInputElement;
    expect(timeInput.value).toBe('09:00');

    fireEvent.change(timeInput, { target: { value: '16:10' } });
    expect(onChange).toHaveBeenCalledWith('10 16 * * *');
  });

  it('renders custom cron input when expression does not match a preset', () => {
    const onChange = vi.fn();
    render(
      <CronField
        id="field-cronExpression"
        label="Cron Expression"
        value="*/5 9-17 * * 1-5"
        timezone="UTC"
        onChange={onChange}
      />,
    );

    const rawInput = screen.getByLabelText('Biểu thức cron 5 trường') as HTMLInputElement;
    expect(rawInput.value).toBe('*/5 9-17 * * 1-5');
    fireEvent.change(rawInput, { target: { value: '*/10 * * * *' } });
    expect(onChange).toHaveBeenCalledWith('*/10 * * * *');
  });
});

describe('TimezoneField', () => {
  afterEach(cleanup);

  it('shows Use local button when timezone differs from browser local and resets on click', () => {
    const onChange = vi.fn();
    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const otherTz = browserTz === 'UTC' ? 'Asia/Ho_Chi_Minh' : 'UTC';

    render(
      <TimezoneField
        id="field-timezone"
        label="Timezone"
        value={otherTz}
        onChange={onChange}
      />,
    );

    const btn = screen.getByRole('button', { name: /Dùng giờ địa phương/i });
    fireEvent.click(btn);
    expect(onChange).toHaveBeenCalledWith(browserTz);
  });
});

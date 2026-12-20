import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EnumField } from './EnumField';

afterEach(cleanup);

describe('EnumField', () => {
  it('shows the Vietnamese option label and returns the original configuration value', () => {
    const onChange = vi.fn();
    render(
      <EnumField
        id="run-mode"
        label="Chế độ kích hoạt"
        labels={{ interval: 'Interval' }}
        options={['interval']}
        value=""
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Chế độ kích hoạt' }));
    fireEvent.click(screen.getByRole('option', { name: 'Chu kỳ' }));
    expect(onChange).toHaveBeenCalledWith('interval');
  });
});

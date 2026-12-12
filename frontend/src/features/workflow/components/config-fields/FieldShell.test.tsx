import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { FieldShell } from './FieldShell';

afterEach(cleanup);

describe('FieldShell', () => {
  it('shows field explanation in a ? tooltip when clicked', () => {
    render(
      <FieldShell id="test-field" label="URL" hint="Nhập địa chỉ API cần gọi">
        <input id="test-field" />
      </FieldShell>,
    );

    expect(screen.queryByRole('tooltip')).toBeNull();

    const helpButton = screen.getByRole('button', { name: 'Giải thích URL' });
    fireEvent.click(helpButton);

    const tooltip = screen.getByRole('tooltip');
    expect(tooltip.textContent).toContain('Nhập địa chỉ API cần gọi');
  });

  it('does not render ? button when hint is omitted', () => {
    render(
      <FieldShell id="test-field" label="Name">
        <input id="test-field" />
      </FieldShell>,
    );

    expect(screen.queryByRole('button')).toBeNull();
  });
});

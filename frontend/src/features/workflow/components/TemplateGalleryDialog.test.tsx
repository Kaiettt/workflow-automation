import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TemplateGalleryDialog } from './TemplateGalleryDialog';

afterEach(cleanup);

describe('TemplateGalleryDialog', () => {
  it('displays Vietnamese step names and passes the template expression and reference name as stored', () => {
    const onSelect = vi.fn();
    render(<TemplateGalleryDialog open onOpenChange={vi.fn()} onSelect={onSelect} />);

    expect(screen.getByRole('heading', { name: 'Trợ lý AI trên Messenger' })).toBeTruthy();
    expect(screen.getAllByText('Kích hoạt qua Messenger').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Dùng mẫu Trợ lý AI trên Messenger' }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({
      id: 'messenger-ai-chatbot',
      nodes: expect.arrayContaining([
        expect.objectContaining({ data: expect.objectContaining({
          name: 'Messenger Trigger',
        }) }),
        expect.objectContaining({ data: expect.objectContaining({
          name: 'AI Reply',
          config: expect.objectContaining({ prompt: '{{$node["Messenger Trigger"].json.text}}' }),
        }) }),
      ]),
    }));
  });
});

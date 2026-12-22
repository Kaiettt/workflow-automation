import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useDesignerStore } from '../store/designer.store';
import { PropertiesPanel } from './PropertiesPanel';

afterEach(() => {
  cleanup();
  useDesignerStore.setState({ nodeTypes: [], selectedNodeId: null });
});

it('marks required schema fields visually and in the accessible label (AC-108)', () => {
  useDesignerStore.setState({
    selectedNodeId: 'node-1',
    nodeTypes: [{
      id: 'node-type',
      key: 'logic.filter',
      displayName: 'Filter',
      category: 'LOGIC',
      icon: 'filter',
      color: '#8B5CF6',
      description: null,
      configSchema: {
        type: 'object',
        required: ['source'],
        properties: {
          source: { type: 'string', title: 'Nguồn' },
          note: { type: 'string', title: 'Ghi chú' },
        },
      },
      connectorId: null,
    }],
  });

  render(<PropertiesPanel
    workflowId="workflow-1"
    nodes={[{ id: 'node-1', position: { x: 0, y: 0 }, data: { key: 'logic.filter', config: {} } }]}
    onNodeDataChange={vi.fn()}
    onDeleteNode={vi.fn()}
  />);

  expect(screen.getByRole('textbox', { name: 'Nguồn bắt buộc' })).toBeTruthy();
  expect(screen.getByText('*').getAttribute('aria-hidden')).toBe('true');
  expect(screen.getByRole('textbox', { name: 'Ghi chú' })).toBeTruthy();
});

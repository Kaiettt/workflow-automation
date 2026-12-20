import { expect, it } from 'vitest';
import { WORKFLOW_TEMPLATES } from './catalog';

it('preserves the left and right merge handles in an imported template', () => {
  const template = WORKFLOW_TEMPLATES.find(({ id }) => id === 'join-orders-customers');
  expect(template?.edges.filter(({ target }) => target === 'merge')).toMatchObject([
    { source: 'orders', targetHandle: 'left' },
    { source: 'customers', targetHandle: 'right' },
  ]);
});

it('includes a brief wait and requires a recipient before sending', () => {
  const template = WORKFLOW_TEMPLATES.find(({ id }) => id === 'wait-before-follow-up');
  expect(template?.nodes.map(({ data }) => data.config)).toMatchObject([
    {}, { durationSeconds: 10 }, { to: '' },
  ]);
});

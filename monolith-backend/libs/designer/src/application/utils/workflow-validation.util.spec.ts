import {
  validateWorkflowDraft,
  NodeCatalogTypeMetadata,
  WorkflowDraftDefinition,
} from './workflow-validation.util';
import { SCHEDULE_TRIGGER_CONFIG_SCHEMA } from '../../../../../prisma/mvp-node-schemas';

function buildCatalog(): Map<string, NodeCatalogTypeMetadata> {
  return new Map<string, NodeCatalogTypeMetadata>([
    [
      'trigger.schedule',
      {
        key: 'trigger.schedule',
        category: 'TRIGGER',
        configSchema: SCHEDULE_TRIGGER_CONFIG_SCHEMA,
      },
    ],
    [
      'logic.filter',
      {
        key: 'logic.filter',
        category: 'LOGIC',
        configSchema: {
          type: 'object',
          required: [],
          properties: {},
        },
      },
    ],
  ]);
}

function buildDraft(
  scheduleConfig: Record<string, unknown>,
): WorkflowDraftDefinition {
  return {
    nodes: [
      {
        id: 'trig-1',
        type: 'triggerNode',
        data: {
          key: 'trigger.schedule',
          name: 'Schedule Trigger',
          config: scheduleConfig,
        },
      },
      {
        id: 'act-1',
        type: 'actionNode',
        data: {
          key: 'logic.filter',
          name: 'Filter',
          config: {},
        },
      },
    ],
    edges: [{ id: 'e1', source: 'trig-1', target: 'act-1' }],
  };
}

describe('validateWorkflowDraft - trigger.schedule (SCN-05)', () => {
  const catalog = buildCatalog();

  it('accepts a valid interval schedule (>= 1 minute)', () => {
    const report = validateWorkflowDraft(
      buildDraft({
        mode: 'interval',
        intervalValue: 5,
        intervalUnit: 'minutes',
      }),
      catalog,
    );
    expect(report.isValid).toBe(true);
    expect(report.issues).toEqual([]);
  });

  it('accepts a valid 5-field cron expression with valid IANA timezone', () => {
    const report = validateWorkflowDraft(
      buildDraft({
        mode: 'cron',
        cronExpression: '0 9 * * 1-5',
        timezone: 'Asia/Ho_Chi_Minh',
      }),
      catalog,
    );
    expect(report.isValid).toBe(true);
    expect(report.issues).toEqual([]);
  });

  it('rejects an invalid cron expression', () => {
    const report = validateWorkflowDraft(
      buildDraft({
        mode: 'cron',
        cronExpression: 'not-a-cron',
        timezone: 'UTC',
      }),
      catalog,
    );
    expect(report.isValid).toBe(false);
    expect(report.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'INVALID_CRON_EXPRESSION',
          nodeId: 'trig-1',
          field: 'cronExpression',
        }),
      ]),
    );
  });

  it('rejects a 6-field cron expression (sub-minute seconds not allowed)', () => {
    const report = validateWorkflowDraft(
      buildDraft({
        mode: 'cron',
        cronExpression: '*/10 * * * * *',
        timezone: 'UTC',
      }),
      catalog,
    );
    expect(report.isValid).toBe(false);
    expect(report.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'INVALID_CRON_EXPRESSION',
          nodeId: 'trig-1',
          field: 'cronExpression',
        }),
      ]),
    );
  });

  it('rejects an invalid IANA timezone', () => {
    const report = validateWorkflowDraft(
      buildDraft({
        mode: 'cron',
        cronExpression: '0 * * * *',
        timezone: 'Mars/Phobos',
      }),
      catalog,
    );
    expect(report.isValid).toBe(false);
    expect(report.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'INVALID_TIMEZONE',
          nodeId: 'trig-1',
          field: 'timezone',
        }),
      ]),
    );
  });

  it('rejects an interval less than 1 minute', () => {
    const report = validateWorkflowDraft(
      buildDraft({
        mode: 'interval',
        intervalValue: 0,
        intervalUnit: 'minutes',
      }),
      catalog,
    );
    expect(report.isValid).toBe(false);
    expect(report.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'INVALID_SCHEDULE_INTERVAL',
          nodeId: 'trig-1',
          field: 'intervalValue',
        }),
      ]),
    );
  });
});

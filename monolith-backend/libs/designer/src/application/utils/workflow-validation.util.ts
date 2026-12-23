import { WAIT_KEY, parseWait } from '@app/shared/utils/wait-config';
import { MERGE_KEY, validMergeInputs } from '@app/shared/utils/merge-inputs';
import { resolveOutputs } from '@app/shared/utils/node-outputs';
import { parseScheduleConfig } from '@app/shared/utils/schedule-config';

export interface PublishValidationIssue {
  code: string;
  severity: 'error';
  message: string;
  nodeId?: string;
  field?: string;
}

export interface PublishValidationReport {
  isValid: boolean;
  issues: PublishValidationIssue[];
}

export interface NodeCatalogTypeInfo {
  key: string;
  category: string;
  configSchema: unknown;
}

export interface ValidationWorkflowNodeData {
  key?: string;
  name?: string;
  config?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ValidationWorkflowNode {
  id: string;
  type?: string;
  data?: ValidationWorkflowNodeData;
  [key: string]: unknown;
}

export interface ValidationWorkflowEdge {
  id?: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  [key: string]: unknown;
}

export interface NodeCatalogTypeMetadata {
  category?: string;
  configSchema?: unknown;
}

export interface WorkflowDraftDefinition {
  nodes?: ValidationWorkflowNode[];
  edges?: ValidationWorkflowEdge[];
  [key: string]: unknown;
}

/**
 * Extracts the catalog key from a workflow node.
 * React Flow designer nodes store the catalog key in `node.data.key`.
 * Legacy/unit test mock nodes may store the catalog key in `node.type`.
 */
export function getNodeKey(
  node: ValidationWorkflowNode | Record<string, unknown>,
): string | undefined {
  const data = node?.data as ValidationWorkflowNodeData | undefined;
  if (typeof data?.key === 'string' && data.key.length > 0) {
    return data.key;
  }
  const type = node?.type;
  if (
    typeof type === 'string' &&
    type !== 'actionNode' &&
    type !== 'triggerNode'
  ) {
    return type;
  }
  return undefined;
}

/**
 * Extracts all unique node catalog keys present in the nodes array.
 */
export function extractNodeCatalogKeys(
  nodes: ValidationWorkflowNode[],
): string[] {
  const nodeKeys = new Set<string>();
  for (const node of nodes) {
    const key = getNodeKey(node);
    if (key) {
      nodeKeys.add(key);
    }
  }
  return [...nodeKeys];
}

/**
 * Filters trigger nodes (category TRIGGER or UI triggerNode).
 */
export function getTriggerNodes(
  nodes: ValidationWorkflowNode[],
  nodeTypesByKey: Map<string, NodeCatalogTypeMetadata>,
): ValidationWorkflowNode[] {
  return nodes.filter((node) => {
    const key = getNodeKey(node);
    const category = key ? nodeTypesByKey.get(key)?.category : undefined;
    return category === 'TRIGGER' || node.type === 'triggerNode';
  });
}

/**
 * Filters action/processing nodes (any operational node that is not a trigger).
 */
export function getActionNodes(
  nodes: ValidationWorkflowNode[],
  nodeTypesByKey: Map<string, NodeCatalogTypeMetadata>,
): ValidationWorkflowNode[] {
  return nodes.filter((node) => {
    const key = getNodeKey(node);
    const category = key ? nodeTypesByKey.get(key)?.category : undefined;
    return category ? category !== 'TRIGGER' : node.type !== 'triggerNode';
  });
}

/**
 * Validates a workflow draft definition against node catalog schemas and graph reachability rules.
 */
export function validateWorkflowDraft(
  definition: WorkflowDraftDefinition,
  nodeTypesByKey: Map<string, NodeCatalogTypeMetadata>,
): PublishValidationReport {
  const nodes = definition.nodes ?? [];
  const edges = definition.edges ?? [];
  const triggers = getTriggerNodes(nodes, nodeTypesByKey);
  const actions = getActionNodes(nodes, nodeTypesByKey);

  const issues: PublishValidationIssue[] = [
    ...validateTriggerAndActionPresence(triggers, actions),
    ...validateNodesConfiguration(nodes, nodeTypesByKey),
    ...validateActionReachability(triggers, actions, edges),
    ...validateGraphShape(nodes, edges, nodeTypesByKey),
  ];

  return {
    isValid: issues.length === 0,
    issues,
  };
}

function validateTriggerAndActionPresence(
  triggers: ValidationWorkflowNode[],
  actions: ValidationWorkflowNode[],
): PublishValidationIssue[] {
  const issues: PublishValidationIssue[] = [];
  if (triggers.length === 0) {
    issues.push({
      code: 'NO_TRIGGER',
      severity: 'error',
      message: 'Workflow must contain at least one trigger node.',
    });
  }
  if (actions.length === 0) {
    issues.push({
      code: 'NO_ACTION',
      severity: 'error',
      message: 'Workflow must contain at least one action node.',
    });
  }
  return issues;
}

function validateNodesConfiguration(
  nodes: ValidationWorkflowNode[],
  nodeTypesByKey: Map<string, NodeCatalogTypeMetadata>,
): PublishValidationIssue[] {
  const issues: PublishValidationIssue[] = [];

  for (const node of nodes) {
    const key = getNodeKey(node);
    const nodeType = key ? nodeTypesByKey.get(key) : undefined;
    if (!nodeType) {
      issues.push({
        code: 'UNKNOWN_NODE_TYPE',
        severity: 'error',
        nodeId: node.id,
        message: `Node type ${key ?? node.type ?? 'unknown'} is not available in the node catalog.`,
      });
      continue;
    }

    const config = node.data?.config ?? {};
    issues.push(
      ...validateRequiredFields(node, key ?? node.id, nodeType, config),
    );
    if (key === WAIT_KEY) {
      try {
        parseWait(config);
      } catch (error) {
        issues.push({
          code: 'INVALID_WAIT',
          severity: 'error',
          nodeId: node.id,
          message:
            error instanceof Error
              ? error.message
              : 'Cấu hình Chờ không hợp lệ.',
        });
      }
    }
    if (key === 'trigger.schedule') {
      issues.push(...validateScheduleNode(node.id, config));
    }
  }

  return issues;
}

function validateRequiredFields(
  node: ValidationWorkflowNode,
  nodeLabel: string,
  nodeType: NodeCatalogTypeMetadata,
  config: Record<string, unknown>,
): PublishValidationIssue[] {
  const requiredFields = getRequiredFields(nodeType);

  if (nodeLabel === 'integration.google_sheet.readRows') {
    requiredFields.push(...getSheetsRequiredFields(config));
  }

  const issues: PublishValidationIssue[] = [];
  if (nodeLabel === 'integration.google_sheet.readRows') {
    issues.push(...validateSheetsOperation(node, config));
    issues.push(...validateSheetsColumns(node, config));
  }

  for (const field of requiredFields) {
    if (isRequiredFieldMissing(nodeLabel, field, config)) {
      issues.push({
        code: 'REQUIRED_FIELD_MISSING',
        severity: 'error',
        nodeId: node.id,
        field,
        message: `Required field "${field}" is missing for ${node.data?.name ?? nodeLabel}.`,
      });
    }
  }
  return issues;
}

function getRequiredFields(nodeType: NodeCatalogTypeMetadata): string[] {
  const schema =
    nodeType.configSchema &&
    typeof nodeType.configSchema === 'object' &&
    'required' in nodeType.configSchema
      ? (nodeType.configSchema as { required?: unknown })
      : null;

  return Array.isArray(schema?.required)
    ? schema.required.filter(
        (field): field is string => typeof field === 'string',
      )
    : [];
}

function getSheetsRequiredFields(config: Record<string, unknown>): string[] {
  const operation = config.operation ?? 'read';
  if (operation === 'find') return ['keyColumn', 'keyValue'];
  if (operation === 'update') {
    return ['keyColumn', 'keyValue', 'rowNumber', 'columns'];
  }
  if (operation === 'append') return ['columns'];
  return [];
}

function validateSheetsColumns(
  node: ValidationWorkflowNode,
  config: Record<string, unknown>,
): PublishValidationIssue[] {
  const operation = config.operation ?? 'read';
  if (operation !== 'append' && operation !== 'update') return [];

  if (!Array.isArray(config.columns) || config.columns.length === 0) return [];

  const names = new Set<string>();
  for (const entry of config.columns as unknown[]) {
    if (!isValidSheetsColumn(entry, names, operation, config.keyColumn)) {
      names.add(
        typeof entry === 'object' && entry && 'name' in entry
          ? String(entry.name)
          : '',
      );
      return [
        {
          code: 'INVALID_SHEETS_COLUMNS',
          severity: 'error',
          nodeId: node.id,
          field: 'columns',
          message:
            'Mỗi cột cần tên duy nhất và giá trị. Không sửa cột khóa khi cập nhật.',
        },
      ];
    }
  }
  return [];
}

function isValidSheetsColumn(
  entry: unknown,
  names: Set<string>,
  operation: unknown,
  keyColumn: unknown,
): boolean {
  if (!entry || typeof entry !== 'object' || !('name' in entry)) return false;
  if (typeof entry.name !== 'string' || !entry.name.trim()) return false;
  if (names.has(entry.name)) return false;
  if (!('value' in entry) || entry.value == null) return false;
  if (operation === 'update' && entry.name === keyColumn) return false;

  names.add(entry.name);
  return true;
}

function isRequiredFieldMissing(
  nodeLabel: string,
  field: string,
  config: Record<string, unknown>,
): boolean {
  const value = config[field];
  return (
    (nodeLabel === 'integration.google_sheet.readRows' &&
      Array.isArray(value) &&
      !value.length) ||
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim().length === 0)
  );
}

function validateScheduleNode(
  nodeId: string,
  config: Record<string, unknown>,
): PublishValidationIssue[] {
  const scheduleResult = parseScheduleConfig(config);
  if (scheduleResult.ok) return [];
  return scheduleResult.errors.map((err) => ({
    code: err.code,
    severity: 'error' as const,
    nodeId,
    field: err.field,
    message: err.message,
  }));
}

function validateActionReachability(
  triggers: ValidationWorkflowNode[],
  actions: ValidationWorkflowNode[],
  edges: ValidationWorkflowEdge[],
): PublishValidationIssue[] {
  const adjacency = new Map<string, string[]>();
  for (const edge of edges) {
    if (typeof edge.source !== 'string' || typeof edge.target !== 'string') {
      continue;
    }
    const targets = adjacency.get(edge.source) ?? [];
    targets.push(edge.target);
    adjacency.set(edge.source, targets);
  }

  const reachable = new Set<string>();
  const pending = triggers.map((trigger) => trigger.id);
  while (pending.length > 0) {
    const nodeId = pending.pop();
    if (typeof nodeId !== 'string' || reachable.has(nodeId)) continue;
    reachable.add(nodeId);
    pending.push(...(adjacency.get(nodeId) ?? []));
  }

  const issues: PublishValidationIssue[] = [];
  for (const action of actions) {
    if (!reachable.has(action.id)) {
      issues.push({
        code: 'ACTION_UNREACHABLE',
        severity: 'error',
        nodeId: action.id,
        message: `Action node ${action.data?.name ?? action.id} is not reachable from any trigger node.`,
      });
    }
  }
  return issues;
}

/**
 * The flow must have one start node and no cycle, and every edge must leave
 * from an output its node still has (a Switch rule may have been deleted).
 */
function validateGraphShape(
  nodes: ValidationWorkflowNode[],
  edges: ValidationWorkflowEdge[],
  nodeTypesByKey: Map<string, NodeCatalogTypeMetadata>,
): PublishValidationIssue[] {
  const validEdges = edges.filter(
    (edge) =>
      typeof edge?.source === 'string' && typeof edge?.target === 'string',
  );

  return [
    ...nodes
      .filter(
        (node) =>
          getNodeKey(node) === MERGE_KEY &&
          !validMergeInputs(
            validEdges.filter((edge) => edge.target === node.id),
          ),
      )
      .map((node) => ({
        code: 'INVALID_MERGE_INPUTS',
        severity: 'error' as const,
        nodeId: node.id,
        message:
          'Hợp nhất cần đúng một dây vào cổng Trái và một dây vào cổng Phải.',
      })),
    ...validateStartAndCycles(validEdges),
    ...validateEdgeOutputHandles(nodes, validEdges, nodeTypesByKey),
  ];
}

function validateStartAndCycles(
  validEdges: ValidationWorkflowEdge[],
): PublishValidationIssue[] {
  const issues: PublishValidationIssue[] = [];
  const incoming = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  const involved = new Set<string>();

  for (const edge of validEdges) {
    incoming.set(edge.target, (incoming.get(edge.target) ?? 0) + 1);
    const targets = outgoing.get(edge.source) ?? [];
    targets.push(edge.target);
    outgoing.set(edge.source, targets);
    involved.add(edge.source);
    involved.add(edge.target);
  }

  const starts = [...involved].filter((id) => !incoming.has(id));
  if (starts.length > 1) {
    issues.push({
      code: 'MULTIPLE_START',
      severity: 'error',
      message:
        'Workflow must start from a single node; more than one node has no incoming connection.',
    });
  }

  // Kahn: whatever cannot be ordered is on, or behind, a cycle.
  const waiting = new Map(incoming);
  const ready = starts.slice();
  let ordered = 0;
  while (ready.length > 0) {
    const id = ready.shift()!;
    ordered += 1;
    for (const target of outgoing.get(id) ?? []) {
      const left = (waiting.get(target) ?? 0) - 1;
      waiting.set(target, left);
      if (left === 0) ready.push(target);
    }
  }
  if (ordered < involved.size) {
    issues.push({
      code: 'GRAPH_CYCLE',
      severity: 'error',
      message: 'Workflow connections must not form a loop.',
    });
  }

  return issues;
}

function validateEdgeOutputHandles(
  nodes: ValidationWorkflowNode[],
  validEdges: ValidationWorkflowEdge[],
  nodeTypesByKey: Map<string, NodeCatalogTypeMetadata>,
): PublishValidationIssue[] {
  const issues: PublishValidationIssue[] = [];
  const nodesById = new Map(nodes.map((node) => [node.id, node]));

  for (const edge of validEdges) {
    const handle = edge.sourceHandle;
    if (typeof handle !== 'string' || !handle.startsWith('out:')) continue;
    const source = nodesById.get(edge.source);
    const key = source ? getNodeKey(source) : undefined;
    const nodeType = key ? nodeTypesByKey.get(key) : undefined;
    if (!source || !nodeType) continue;

    const outputs = resolveOutputs(
      nodeType.configSchema,
      source.data?.config ?? {},
    );
    if (!outputs.some((output) => `out:${output.key}` === handle)) {
      issues.push({
        code: 'UNKNOWN_OUTPUT',
        severity: 'error',
        nodeId: source.id,
        message: `A connection leaves ${source.data?.name ?? source.id} from an output that no longer exists.`,
      });
    }
  }

  return issues;
}

function validateSheetsOperation(
  node: ValidationWorkflowNode,
  config: Record<string, unknown>,
): PublishValidationIssue[] {
  const operation = config.operation ?? 'read';
  if (
    typeof operation === 'string' &&
    ['read', 'find', 'append', 'update'].includes(operation)
  ) {
    return [];
  }

  return [
    {
      code: 'REQUIRED_FIELD_MISSING',
      severity: 'error',
      nodeId: node.id,
      field: 'operation',
      message: 'Thao tác Google Sheets không hợp lệ.',
    },
  ];
}

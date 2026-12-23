import { MERGE_KEY, validMergeInputs } from '@app/shared/utils/merge-inputs';
import { MAIN_OUTPUT } from '@app/shared/utils/node-outputs';

export interface WorkflowNode {
  id: string;
  data: { key: string; config?: unknown; [key: string]: unknown };
  [key: string]: unknown;
}

export interface WorkflowEdge {
  source: string;
  target: string;
  targetHandle?: string | null;
  sourceHandle?: string | null;
  [key: string]: unknown;
}

export interface WorkflowDefinition {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  [key: string]: unknown;
}

// An output of a node is named by the edge's source handle ("out:<key>");
// edges from the plain side handles of single-output nodes carry the main output.
export { MAIN_OUTPUT };
const OUTPUT_HANDLE_PREFIX = 'out:';

export function edgeOutput(edge: WorkflowEdge): string {
  const handle = edge.sourceHandle;
  return typeof handle === 'string' && handle.startsWith(OUTPUT_HANDLE_PREFIX)
    ? handle.slice(OUTPUT_HANDLE_PREFIX.length)
    : MAIN_OUTPUT;
}

export interface GraphPlan {
  // Node ids that take part in the flow, parents before children.
  order: string[];
  // Edges into each node, in the order they were stored; the start node has none.
  incoming: Map<string, WorkflowEdge[]>;
}

// The edges may be stored in any order (the designer appends them as the user
// draws them), so the order is rebuilt from the graph: one start node, no
// cycles; a node may fan out to several nodes and several nodes may join.
export function buildGraphPlan(definition: unknown): GraphPlan {
  const graph = readWorkflowDefinition(definition);
  const graphNodes = buildGraphNodes(graph);

  validateMergeInputs(graph.nodes, graphNodes.incoming);

  const startNodeId = findStartNode(graphNodes.incoming, graphNodes.involved);
  const order = buildTopologicalOrder(
    startNodeId,
    graphNodes.outgoing,
    graphNodes.incoming,
    graphNodes.involved,
  );

  return { order, incoming: graphNodes.incoming };
}

function readWorkflowDefinition(definition: unknown): WorkflowDefinition {
  if (!definition || typeof definition !== 'object') {
    throw new Error('Workflow definition is invalid');
  }

  const graph = definition as Partial<WorkflowDefinition>;
  if (!Array.isArray(graph.edges) || graph.edges.length === 0) {
    throw new Error('Workflow definition must contain a non-empty edge chain');
  }
  if (!Array.isArray(graph.nodes)) {
    throw new Error('Workflow definition must contain nodes');
  }
  return graph as WorkflowDefinition;
}

function buildGraphNodes(definition: WorkflowDefinition): {
  incoming: Map<string, WorkflowEdge[]>;
  outgoing: Map<string, string[]>;
  involved: Set<string>;
} {
  const nodeIds = new Set(definition.nodes.map((node) => node.id));
  const incoming = new Map<string, WorkflowEdge[]>();
  const outgoing = new Map<string, string[]>();
  const involved = new Set<string>();

  for (const edge of definition.edges) {
    validateEdgeNodes(edge, nodeIds);

    incoming.set(edge.target, [...(incoming.get(edge.target) ?? []), edge]);
    outgoing.set(edge.source, [
      ...(outgoing.get(edge.source) ?? []),
      edge.target,
    ]);
    involved.add(edge.source);
    involved.add(edge.target);
  }

  return { incoming, outgoing, involved };
}

function validateEdgeNodes(
  edge: WorkflowEdge,
  nodeIds: ReadonlySet<string>,
): void {
  if (
    !edge ||
    typeof edge.source !== 'string' ||
    typeof edge.target !== 'string'
  ) {
    throw new Error('Workflow edges must connect two nodes');
  }

  for (const nodeId of [edge.source, edge.target]) {
    if (!nodeIds.has(nodeId)) {
      throw new Error(`Workflow edge references missing node: ${nodeId}`);
    }
  }
}

function validateMergeInputs(
  nodes: readonly WorkflowNode[],
  incoming: ReadonlyMap<string, readonly WorkflowEdge[]>,
): void {
  for (const node of nodes) {
    if (
      node.data?.key === MERGE_KEY &&
      !validMergeInputs(incoming.get(node.id) ?? [])
    ) {
      throw new Error('Hợp nhất cần đúng một dây vào mỗi cổng Trái và Phải.');
    }
  }
}

function findStartNode(
  incoming: ReadonlyMap<string, readonly WorkflowEdge[]>,
  involved: ReadonlySet<string>,
): string {
  const startNodes = [...involved].filter((nodeId) => !incoming.has(nodeId));

  if (startNodes.length === 0) {
    throw new Error('Workflow edges must not contain a cycle');
  }
  if (startNodes.length > 1) {
    throw new Error('Workflow must have exactly one start node');
  }
  return startNodes[0];
}

function buildTopologicalOrder(
  startNodeId: string,
  outgoing: ReadonlyMap<string, readonly string[]>,
  incoming: ReadonlyMap<string, readonly WorkflowEdge[]>,
  involved: ReadonlySet<string>,
): string[] {
  const remainingIncomingCount = new Map(
    [...incoming].map(([nodeId, edges]) => [nodeId, edges.length]),
  );
  const order: string[] = [];
  const ready = [startNodeId];

  while (ready.length > 0) {
    const nodeId = ready.shift();
    if (!nodeId) break;

    order.push(nodeId);
    for (const targetNodeId of outgoing.get(nodeId) ?? []) {
      const remaining = (remainingIncomingCount.get(targetNodeId) ?? 0) - 1;
      remainingIncomingCount.set(targetNodeId, remaining);
      if (remaining === 0) ready.push(targetNodeId);
    }
  }

  if (order.length !== involved.size) {
    throw new Error('Workflow edges must not contain a cycle');
  }
  return order;
}

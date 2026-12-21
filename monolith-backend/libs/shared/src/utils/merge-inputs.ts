export const MERGE_KEY = 'data.mergeByKey';
export function validMergeInputs(
  edges: readonly { targetHandle?: string | null }[],
): boolean {
  return (
    edges.length === 2 &&
    edges.some((edge) => edge.targetHandle === 'left') &&
    edges.some((edge) => edge.targetHandle === 'right')
  );
}

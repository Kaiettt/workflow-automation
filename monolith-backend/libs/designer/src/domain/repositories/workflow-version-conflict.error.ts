export class WorkflowVersionConflictError extends Error {
  constructor() {
    super('Workflow version number already exists');
    this.name = 'WorkflowVersionConflictError';
  }
}

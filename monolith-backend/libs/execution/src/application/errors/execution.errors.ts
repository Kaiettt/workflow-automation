export class InvalidCredentialFormatError extends Error {
  constructor(message = 'Invalid credential ID format') {
    super(message);
    this.name = 'InvalidCredentialFormatError';
  }
}

export class IdempotencyConflictError extends Error {
  constructor(
    message = 'Idempotency key was already used for a different workflow version',
  ) {
    super(message);
    this.name = 'IdempotencyConflictError';
  }
}

export class WorkflowVersionNotFoundError extends Error {
  constructor(message = 'Workflow version not found') {
    super(message);
    this.name = 'WorkflowVersionNotFoundError';
  }
}

export class WorkflowExecutionForbiddenError extends Error {
  constructor(message = 'You cannot run this workflow') {
    super(message);
    this.name = 'WorkflowExecutionForbiddenError';
  }
}

export class InvalidWorkflowDefinitionError extends Error {
  constructor(message = 'Invalid workflow definition') {
    super(message);
    this.name = 'InvalidWorkflowDefinitionError';
  }
}

export class WorkflowOwnerSuspendedError extends Error {
  readonly code = 'OWNER_SUSPENDED';

  constructor(message = 'Workflow owner is inactive') {
    super(message);
    this.name = 'WorkflowOwnerSuspendedError';
  }
}

export class AdminAccountNotFoundError extends Error {
  constructor(message = 'Account not found') {
    super(message);
    this.name = 'AdminAccountNotFoundError';
  }
}

export class AdminConnectorNotFoundError extends Error {
  constructor(message = 'Connector not found') {
    super(message);
    this.name = 'AdminConnectorNotFoundError';
  }
}

export class AdminNodeTypeNotFoundError extends Error {
  constructor(message = 'Node type not found') {
    super(message);
    this.name = 'AdminNodeTypeNotFoundError';
  }
}

export class AdminSubscriptionPlanNotFoundError extends Error {
  constructor(message = 'Subscription plan not found') {
    super(message);
    this.name = 'AdminSubscriptionPlanNotFoundError';
  }
}

export class AdminInvalidMutationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AdminInvalidMutationError';
  }
}

export class AdminStaleRevisionError extends Error {
  constructor(
    readonly code = 'STALE_REVISION',
    message = 'Plan changed; reload before continuing',
  ) {
    super(message);
    this.name = 'AdminStaleRevisionError';
  }
}

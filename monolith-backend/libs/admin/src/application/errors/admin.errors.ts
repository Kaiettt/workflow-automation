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

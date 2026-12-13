import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import {
  IdempotencyConflictError,
  InvalidCredentialFormatError,
  InvalidWorkflowDefinitionError,
  WorkflowExecutionForbiddenError,
  WorkflowOwnerSuspendedError,
  WorkflowVersionNotFoundError,
} from '../../application/errors/execution.errors';

type ExecutionAppError =
  | InvalidCredentialFormatError
  | IdempotencyConflictError
  | WorkflowVersionNotFoundError
  | WorkflowExecutionForbiddenError
  | InvalidWorkflowDefinitionError
  | WorkflowOwnerSuspendedError;

@Catch(
  InvalidCredentialFormatError,
  IdempotencyConflictError,
  WorkflowVersionNotFoundError,
  WorkflowExecutionForbiddenError,
  InvalidWorkflowDefinitionError,
  WorkflowOwnerSuspendedError,
)
export class ExecutionExceptionFilter implements ExceptionFilter {
  catch(exception: ExecutionAppError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof WorkflowOwnerSuspendedError) {
      response.status(HttpStatus.FORBIDDEN).json({
        code: exception.code,
        message: exception.message,
      });
      return;
    }

    const status = this.resolveStatus(exception);
    response.status(status).json({
      statusCode: status,
      message: exception.message,
    });
  }

  private resolveStatus(exception: ExecutionAppError): HttpStatus {
    if (
      exception instanceof InvalidCredentialFormatError ||
      exception instanceof InvalidWorkflowDefinitionError
    ) {
      return HttpStatus.BAD_REQUEST;
    }
    if (exception instanceof IdempotencyConflictError) {
      return HttpStatus.CONFLICT;
    }
    if (exception instanceof WorkflowVersionNotFoundError) {
      return HttpStatus.NOT_FOUND;
    }
    if (exception instanceof WorkflowExecutionForbiddenError) {
      return HttpStatus.FORBIDDEN;
    }
    return HttpStatus.INTERNAL_SERVER_ERROR;
  }
}

import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import {
  AdminAccountNotFoundError,
  AdminConnectorNotFoundError,
  AdminInvalidMutationError,
  AdminNodeTypeNotFoundError,
  AdminStaleRevisionError,
  AdminSubscriptionPlanNotFoundError,
} from '@app/admin/application/errors/admin.errors';

@Catch(
  AdminAccountNotFoundError,
  AdminConnectorNotFoundError,
  AdminNodeTypeNotFoundError,
  AdminSubscriptionPlanNotFoundError,
  AdminInvalidMutationError,
  AdminStaleRevisionError,
)
export class AdminExceptionFilter implements ExceptionFilter {
  catch(
    exception:
      | AdminAccountNotFoundError
      | AdminConnectorNotFoundError
      | AdminNodeTypeNotFoundError
      | AdminSubscriptionPlanNotFoundError
      | AdminInvalidMutationError
      | AdminStaleRevisionError,
    host: ArgumentsHost,
  ) {
    const response = host.switchToHttp().getResponse<Response>();
    const status =
      exception instanceof AdminStaleRevisionError
        ? HttpStatus.CONFLICT
        : exception instanceof AdminInvalidMutationError
          ? HttpStatus.BAD_REQUEST
          : HttpStatus.NOT_FOUND;
    const body =
      exception instanceof AdminStaleRevisionError
        ? {
            statusCode: status,
            code: exception.code,
            message: exception.message,
          }
        : { statusCode: status, message: exception.message };
    response.status(status).json({
      ...body,
    });
  }
}

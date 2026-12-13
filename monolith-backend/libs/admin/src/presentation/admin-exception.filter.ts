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
} from '../application/errors/admin.errors';

@Catch(AdminAccountNotFoundError, AdminConnectorNotFoundError)
export class AdminExceptionFilter implements ExceptionFilter {
  catch(
    exception: AdminAccountNotFoundError | AdminConnectorNotFoundError,
    host: ArgumentsHost,
  ) {
    const response = host.switchToHttp().getResponse<Response>();
    response.status(HttpStatus.NOT_FOUND).json({
      statusCode: HttpStatus.NOT_FOUND,
      message: exception.message,
    });
  }
}

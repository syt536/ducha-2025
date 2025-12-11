import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface NormalizedError {
  status: number;
  message: string;
  code: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const normalized = this.normalizeError(exception);

    response.status(normalized.status).json({
      success: false,
      error: {
        code: normalized.code,
        message: normalized.message,
        status: normalized.status,
        path: request.url,
        timestamp: new Date().toISOString(),
      },
    });
  }

  private normalizeError(exception: unknown): NormalizedError {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const defaultCode = this.resolveDefaultCode(status);
      const response = exception.getResponse();

      if (typeof response === 'string') {
        return { status, message: response, code: defaultCode };
      }

      if (typeof response === 'object' && response !== null) {
        const body = response as Record<string, any>;
        return {
          status,
          message: body.message ?? defaultCode,
          code: body.code ?? defaultCode,
        };
      }

      return { status, message: exception.message, code: defaultCode };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: '服务器内部错误，请稍后再试',
      code: 'INTERNAL_SERVER_ERROR',
    };
  }

  private resolveDefaultCode(status: number): string {
    switch (status) {
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      default:
        return 'INTERNAL_SERVER_ERROR';
    }
  }
}

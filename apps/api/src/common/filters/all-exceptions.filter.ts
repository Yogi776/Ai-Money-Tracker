import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { createLogger } from '@money-tracker/logger';
import { Sentry } from '@money-tracker/observability';

const logger = createLogger({ service: 'api' });

/**
 * Global exception filter that formats all errors into a consistent envelope:
 *
 * {
 *   error: {
 *     code: "VALIDATION_ERROR",
 *     message: "...",
 *     details: [...],
 *     requestId: "...",
 *     timestamp: "..."
 *   }
 * }
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();
    const requestId = request.requestId ?? 'unknown';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'An unexpected error occurred';
    let details: any[] | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exResponse = exception.getResponse();

      if (typeof exResponse === 'string') {
        message = exResponse;
      } else if (typeof exResponse === 'object') {
        const obj = exResponse as any;
        message = obj.message ?? obj.error ?? message;
        code = obj.code ?? this.statusToCode(status);
        details = obj.details ?? obj.errors;
      }
      code = this.statusToCode(status);
    } else if (exception instanceof Error) {
      message = process.env.NODE_ENV === 'production'
        ? 'An unexpected error occurred'
        : exception.message;

      // Report unhandled errors to Sentry
      Sentry.captureException(exception, {
        tags: { requestId },
        extra: { url: request.url, method: request.method },
      });
    }

    // Log error
    if (status >= 500) {
      logger.error(
        { requestId, status, code, error: exception instanceof Error ? exception.message : String(exception) },
        `Unhandled exception: ${code}`,
      );
    } else {
      logger.warn(
        { requestId, status, code, message },
        `Client error: ${code}`,
      );
    }

    response.status(status).send({
      error: {
        code,
        message: Array.isArray(message) ? message[0] : message,
        details,
        requestId,
        timestamp: new Date().toISOString(),
      },
    });
  }

  private statusToCode(status: number): string {
    switch (status) {
      case 400: return 'BAD_REQUEST';
      case 401: return 'UNAUTHORIZED';
      case 403: return 'FORBIDDEN';
      case 404: return 'NOT_FOUND';
      case 409: return 'CONFLICT';
      case 422: return 'VALIDATION_ERROR';
      case 429: return 'RATE_LIMIT_EXCEEDED';
      default: return status >= 500 ? 'INTERNAL_ERROR' : 'CLIENT_ERROR';
    }
  }
}

import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { createLogger } from '@money-tracker/logger';

const logger = createLogger({ service: 'api' });

/**
 * Log every request with method, URL, status code, and duration.
 * Slow requests (>500ms) are logged at WARN level.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url } = request;
    const requestId = request.requestId ?? 'unknown';
    const userId = request.user?.id;
    const startTime = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const response = context.switchToHttp().getResponse();
          const duration = Date.now() - startTime;
          const statusCode = response.statusCode;

          const logData = {
            requestId,
            method,
            url,
            statusCode,
            duration,
            userId,
          };

          if (duration > 500) {
            logger.warn(logData, `Slow request: ${method} ${url} (${duration}ms)`);
          } else {
            logger.info(logData, `${method} ${url} ${statusCode} ${duration}ms`);
          }
        },
        error: (error) => {
          const duration = Date.now() - startTime;
          logger.error(
            { requestId, method, url, duration, userId, error: error.message },
            `${method} ${url} ERROR ${duration}ms`,
          );
        },
      }),
    );
  }
}

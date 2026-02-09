import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { v4 as uuidv4 } from 'uuid';

/**
 * Ensures every request has a correlation/request ID.
 * If the client or ALB sends X-Request-Id, it is preserved;
 * otherwise a new UUID is generated.
 *
 * The ID is attached to:
 * - request.requestId (for downstream use)
 * - X-Request-Id response header (for client correlation)
 */
@Injectable()
export class CorrelationIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();

    const requestId =
      request.headers['x-request-id'] ??
      request.headers['x-amzn-requestid'] ??
      uuidv4();

    request.requestId = requestId;
    response.header('X-Request-Id', requestId);

    return next.handle();
  }
}

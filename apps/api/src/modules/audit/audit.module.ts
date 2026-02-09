import { Module, Global } from '@nestjs/common';
import { AuditService } from './audit.service.js';

/**
 * Global module for audit logging.
 * Available to all other modules without explicit import.
 */
@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}

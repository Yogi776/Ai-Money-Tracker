import { Injectable } from '@nestjs/common';
import { prisma } from '@money-tracker/db';
import { createLogger } from '@money-tracker/logger';

const logger = createLogger({ service: 'api' });

export interface AuditLogEntry {
  userId?: string;
  action: string;
  resource: string;
  metadata?: Record<string, unknown>;
}

/**
 * Append-only audit log service for sensitive actions.
 *
 * Actions to audit:
 * - user.login, user.logout, user.signup
 * - password.change, password.reset
 * - transaction.create, transaction.update, transaction.delete
 * - budget.create, budget.update, budget.delete
 * - settings.update
 * - admin.* (all admin actions)
 */
@Injectable()
export class AuditService {
  /**
   * Log an action to the audit trail.
   * This is fire-and-forget -- audit log failures should not block the request.
   */
  async log(entry: AuditLogEntry): Promise<void> {
    try {
      await prisma.auditLog.create({
        data: {
          userId: entry.userId,
          action: entry.action,
          resource: entry.resource,
          metadata: (entry.metadata as any) ?? undefined,
        },
      });
    } catch (error) {
      // Audit log failures should never break the application
      logger.error(
        { error, entry },
        'Failed to write audit log entry',
      );
    }
  }

  /**
   * Log multiple actions in a batch (e.g., during bulk operations).
   */
  async logBatch(entries: AuditLogEntry[]): Promise<void> {
    try {
      await prisma.auditLog.createMany({
        data: entries.map((entry) => ({
          userId: entry.userId,
          action: entry.action,
          resource: entry.resource,
          metadata: (entry.metadata as any) ?? undefined,
        })),
      });
    } catch (error) {
      logger.error(
        { error, count: entries.length },
        'Failed to write audit log batch',
      );
    }
  }

  /**
   * Query audit logs (for admin use).
   */
  async query(params: {
    userId?: string;
    action?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
  }) {
    const { userId, action, startDate, endDate, limit = 50, offset = 0 } = params;

    return prisma.auditLog.findMany({
      where: {
        ...(userId ? { userId } : {}),
        ...(action ? { action } : {}),
        ...(startDate || endDate
          ? {
              createdAt: {
                ...(startDate ? { gte: startDate } : {}),
                ...(endDate ? { lte: endDate } : {}),
              },
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });
  }
}

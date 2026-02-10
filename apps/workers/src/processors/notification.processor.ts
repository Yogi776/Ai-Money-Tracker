import { Job } from 'bullmq';
import { prisma, Prisma } from '@money-tracker/db';
import { createLogger } from '@money-tracker/logger';

const logger = createLogger({ service: 'workers' });

export interface NotificationJobData {
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

/**
 * Process a notification job.
 * Creates an in-app notification. Future: send push/email/SMS.
 */
export async function processNotificationJob(job: Job<NotificationJobData>) {
  const { userId, type, title, body, data } = job.data;

  logger.info({ jobId: job.id, userId, type }, 'Processing notification');

  await prisma.notification.create({
    data: {
      userId,
      type,
      title,
      body,
      data: data as Prisma.InputJsonValue ?? undefined,
    },
  });

  // TODO: Send push notification (FCM / APNs)
  // TODO: Send email if user has email notifications enabled
  // TODO: Send SMS for critical alerts

  logger.info({ jobId: job.id, userId, type }, 'Notification created');
}

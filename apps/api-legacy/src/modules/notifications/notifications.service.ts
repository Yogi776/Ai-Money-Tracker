import { prisma } from '../../config/database.js';

export interface CreateNotificationInput {
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export const notificationsService = {
  /**
   * Create a new notification
   */
  async create(input: CreateNotificationInput) {
    return prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body,
        data: (input.data ?? undefined) as any,
      },
    });
  },

  /**
   * Get all notifications for a user with pagination
   */
  async getAll(userId: string, options: { limit?: number; offset?: number; unreadOnly?: boolean } = {}) {
    const { limit = 50, offset = 0, unreadOnly = false } = options;

    const where: { userId: string; isRead?: boolean } = { userId };
    if (unreadOnly) {
      where.isRead = false;
    }

    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return { notifications, total, unreadCount };
  },

  /**
   * Mark a single notification as read
   */
  async markAsRead(userId: string, notificationId: string) {
    return prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true, readAt: new Date() },
    });
  },

  /**
   * Mark all notifications as read for a user
   */
  async markAllAsRead(userId: string) {
    return prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  },

  /**
   * Get unread count for a user
   */
  async getUnreadCount(userId: string) {
    return prisma.notification.count({
      where: { userId, isRead: false },
    });
  },

  /**
   * Delete old notifications (older than 90 days)
   */
  async cleanup(userId: string) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 90);
    return prisma.notification.deleteMany({
      where: { userId, createdAt: { lt: cutoff } },
    });
  },
};

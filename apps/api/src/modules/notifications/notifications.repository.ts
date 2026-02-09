import { Injectable } from '@nestjs/common';
import { prisma } from '@money-tracker/db';

@Injectable()
export class NotificationsRepository {
  async findAll(userId: string, limit = 50) {
    return prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async findUnreadCount(userId: string) {
    return prisma.notification.count({
      where: {
        userId,
        isRead: false,
      },
    });
  }

  async findOne(userId: string, id: string) {
    return prisma.notification.findFirst({
      where: {
        id,
        userId,
      },
    });
  }

  async markAsRead(userId: string, id: string) {
    return prisma.notification.updateMany({
      where: {
        id,
        userId,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  async markAllAsRead(userId: string) {
    return prisma.notification.updateMany({
      where: {
        userId,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }
}

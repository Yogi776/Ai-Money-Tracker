import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationsRepository } from './notifications.repository.js';

@Injectable()
export class NotificationsService {
  constructor(private readonly repository: NotificationsRepository) {}

  async getNotifications(userId: string, limit?: number) {
    return this.repository.findAll(userId, limit);
  }

  async getUnreadCount(userId: string) {
    return this.repository.findUnreadCount(userId);
  }

  async markAsRead(userId: string, id: string) {
    const notification = await this.repository.findOne(userId, id);
    if (!notification) {
      throw new NotFoundException(`Notification with ID ${id} not found`);
    }
    return this.repository.markAsRead(userId, id);
  }

  async markAllAsRead(userId: string) {
    return this.repository.markAllAsRead(userId);
  }
}

import { Injectable } from '@nestjs/common';
import { prisma, Prisma } from '@money-tracker/db';

@Injectable()
export class AssistantRepository {
  async findConversations(userId: string) {
    return prisma.assistantConversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findConversation(userId: string, id: string) {
    return prisma.assistantConversation.findFirst({
      where: {
        id,
        userId,
      },
    });
  }

  async createConversation(userId: string, title?: string) {
    return prisma.assistantConversation.create({
      data: {
        userId,
        title: title || null,
      },
    });
  }

  async findMessages(conversationId: string) {
    return prisma.assistantMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createMessage(
    conversationId: string,
    role: 'user' | 'assistant' | 'system' | 'tool',
    content: unknown,
  ) {
    return prisma.assistantMessage.create({
      data: {
        conversationId,
        role,
        content: content as Prisma.InputJsonValue,
      },
    });
  }

  async updateConversation(id: string, data: { title?: string }) {
    return prisma.assistantConversation.update({
      where: { id },
      data,
    });
  }
}

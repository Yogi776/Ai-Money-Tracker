import { Injectable, NotFoundException } from '@nestjs/common';
import { AssistantRepository } from './assistant.repository.js';

@Injectable()
export class AssistantService {
  constructor(private readonly repository: AssistantRepository) {}

  async getConversations(userId: string) {
    return this.repository.findConversations(userId);
  }

  async createConversation(userId: string, title?: string) {
    return this.repository.createConversation(userId, title);
  }

  async getMessages(userId: string, conversationId: string) {
    // Verify conversation belongs to user
    const conversation = await this.repository.findConversation(
      userId,
      conversationId,
    );
    if (!conversation) {
      throw new NotFoundException(
        `Conversation with ID ${conversationId} not found`,
      );
    }

    return this.repository.findMessages(conversationId);
  }

  async sendMessage(
    userId: string,
    conversationId: string,
    role: 'user' | 'assistant' | 'system' | 'tool',
    content: unknown,
  ) {
    // Verify conversation belongs to user
    const conversation = await this.repository.findConversation(
      userId,
      conversationId,
    );
    if (!conversation) {
      throw new NotFoundException(
        `Conversation with ID ${conversationId} not found`,
      );
    }

    // Update conversation updatedAt by updating it
    await this.repository.updateConversation(conversationId, {});

    return this.repository.createMessage(conversationId, role, content);
  }
}

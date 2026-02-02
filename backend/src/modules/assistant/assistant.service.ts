import { prisma } from '../../config/database.js';
import { AppError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { assistantOrchestrator, OrchestratorResponse } from './orchestrator.js';
import { CreateConversationInput, ConversationResponse, Message, AssistantResponse, AIModel } from './assistant.schema.js';
import { AIModelId } from '../../services/openai.service.js';

export class AssistantService {
  // Create a new conversation
  async createConversation(userId: string, input: CreateConversationInput): Promise<ConversationResponse> {
    const conversation = await prisma.assistantConversation.create({
      data: {
        userId,
        title: input.title || 'New conversation',
      },
    });

    return this.toConversationResponse(conversation);
  }

  // Get all conversations for user
  async getConversations(userId: string): Promise<ConversationResponse[]> {
    const conversations = await prisma.assistantConversation.findMany({
      where: { userId },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return conversations.map(conv => ({
      id: conv.id,
      title: conv.title,
      messageCount: conv._count.messages,
      lastMessage: conv.messages[0]?.content 
        ? (typeof conv.messages[0].content === 'string' ? conv.messages[0].content.slice(0, 100) : 'Message')
        : undefined,
      createdAt: conv.createdAt,
      updatedAt: conv.updatedAt,
    }));
  }

  // Get messages for a conversation
  async getMessages(userId: string, conversationId: string): Promise<Message[]> {
    // Verify conversation belongs to user
    const conversation = await prisma.assistantConversation.findFirst({
      where: { id: conversationId, userId },
    });

    if (!conversation) {
      throw AppError.notFound('Conversation');
    }

    const messages = await prisma.assistantMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });

    return messages.map(msg => ({
      id: msg.id,
      role: msg.role as 'user' | 'assistant' | 'system' | 'tool',
      content: msg.content as string | object,
      createdAt: msg.createdAt,
    }));
  }

  // Send a message and get response
  async sendMessage(
    userId: string,
    conversationId: string,
    text: string,
    model?: AIModel
  ): Promise<AssistantResponse> {
    // Verify conversation belongs to user
    const conversation = await prisma.assistantConversation.findFirst({
      where: { id: conversationId, userId },
    });

    if (!conversation) {
      throw AppError.notFound('Conversation');
    }

    // Save user message
    await prisma.assistantMessage.create({
      data: {
        conversationId,
        role: 'user',
        content: text,
      },
    });

    // Get conversation history for context
    const previousMessages = await prisma.assistantMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      take: 10, // Last 10 messages for context
    });

    const context = {
      messages: previousMessages.map(m => ({
        role: m.role,
        content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
      })),
    };

    // Process with orchestrator
    let response: OrchestratorResponse;
    try {
      response = await assistantOrchestrator.processQuery(userId, text, context, model as AIModelId);
    } catch (error) {
      logger.error({ error, conversationId, userId }, 'Assistant orchestrator error');
      response = {
        text: 'I encountered an issue processing your request. Please try again.',
        data: null,
        suggestions: ['How much did I spend?', 'Show my categories', 'How can I save?'],
      };
    }

    // Save assistant response (content is Json type, no need to stringify)
    const assistantMessage = await prisma.assistantMessage.create({
      data: {
        conversationId,
        role: 'assistant',
        content: {
          text: response.text,
          data: response.data as object | null,
          insights: response.insights || [],
          suggestions: response.suggestions || [],
        },
      },
    });

    // Update conversation
    await prisma.assistantConversation.update({
      where: { id: conversationId },
      data: {
        title: conversation.title === 'New conversation' 
          ? text.slice(0, 50) + (text.length > 50 ? '...' : '')
          : conversation.title,
        updatedAt: new Date(),
      },
    });

    return {
      message: {
        id: assistantMessage.id,
        role: 'assistant',
        content: response.text,
        createdAt: assistantMessage.createdAt,
      },
      data: response.data ? { type: 'visualization', value: response.data } : undefined,
      suggestions: response.suggestions,
    };
  }

  // Delete a conversation
  async deleteConversation(userId: string, conversationId: string): Promise<void> {
    const conversation = await prisma.assistantConversation.findFirst({
      where: { id: conversationId, userId },
    });

    if (!conversation) {
      throw AppError.notFound('Conversation');
    }

    await prisma.assistantConversation.delete({
      where: { id: conversationId },
    });
  }

  // Delete all conversations for a user
  async deleteAllConversations(userId: string): Promise<{ deletedCount: number }> {
    const result = await prisma.assistantConversation.deleteMany({
      where: { userId },
    });

    return { deletedCount: result.count };
  }

  private toConversationResponse(conversation: {
    id: string;
    title: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): ConversationResponse {
    return {
      id: conversation.id,
      title: conversation.title,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
    };
  }
}

export const assistantService = new AssistantService();

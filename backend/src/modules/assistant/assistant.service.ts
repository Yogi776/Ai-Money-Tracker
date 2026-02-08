import { prisma } from '../../config/database.js';
import { AppError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { cacheService } from '../../services/cache.service.js';
import { assistantOrchestrator, OrchestratorResponse } from './orchestrator.js';
import { CreateConversationInput, ConversationResponse, Message, AssistantResponse, AIModel } from './assistant.schema.js';
import { AIModelId } from '../../services/openai.service.js';
import crypto from 'crypto';

// Cache TTL for assistant responses (2 minutes)
const ASSISTANT_CACHE_TTL = 120;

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

  // Get conversations for user with pagination
  async getConversations(userId: string, limit: number = 20, offset: number = 0): Promise<ConversationResponse[]> {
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
      take: limit,
      skip: offset,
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

  // Get messages for a conversation with pagination
  async getMessages(userId: string, conversationId: string, limit: number = 50, offset: number = 0): Promise<Message[]> {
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
      take: limit,
      skip: offset,
    });

    return messages.map(msg => ({
      id: msg.id,
      role: msg.role as 'user' | 'assistant' | 'system' | 'tool',
      content: msg.content as string | object,
      createdAt: msg.createdAt,
    }));
  }

  // Send a message and get response
  // Optimized: Parallelized independent DB queries (5 queries -> 3 round-trips)
  async sendMessage(
    userId: string,
    conversationId: string,
    text: string,
    model?: AIModel
  ): Promise<AssistantResponse> {
    // 1. Verify conversation belongs to user (must be first)
    const conversation = await prisma.assistantConversation.findFirst({
      where: { id: conversationId, userId },
    });

    if (!conversation) {
      throw AppError.notFound('Conversation');
    }

    // 2. Parallel: Save user message + Get LAST 10 messages for context
    // Note: orderBy desc + take 10 + reverse gets the most recent messages in chronological order
    const [, previousMessages] = await Promise.all([
      prisma.assistantMessage.create({
        data: {
          conversationId,
          role: 'user',
          content: text,
        },
      }),
      prisma.assistantMessage.findMany({
        where: { conversationId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }).then(msgs => msgs.reverse()), // Reverse to get chronological order
    ]);

    const context = {
      messages: previousMessages.map(m => ({
        role: m.role,
        content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
      })),
    };

    // 3. Process with orchestrator (AI call) - check cache first for common queries
    let response: OrchestratorResponse;
    const queryHash = crypto.createHash('md5').update(`${userId}:${text}:${model || 'default'}`).digest('hex');
    const cacheKey = `assistant:response:${queryHash}`;
    
    try {
      // Try cache first for identical queries within TTL
      const cached = await cacheService.get<OrchestratorResponse>(cacheKey);
      if (cached) {
        logger.debug({ cacheKey }, 'Assistant cache hit');
        response = cached;
      } else {
        response = await assistantOrchestrator.processQuery(userId, text, context, model as AIModelId);
        // Cache the response for identical future queries
        await cacheService.set(cacheKey, response, ASSISTANT_CACHE_TTL);
      }
    } catch (error) {
      logger.error({ error, conversationId, userId }, 'Assistant orchestrator error');
      response = {
        text: 'I encountered an issue processing your request. Please try again.',
        data: null,
        suggestions: ['How much did I spend?', 'Show my categories', 'How can I save?'],
      };
    }

    // 4. Parallel: Save assistant response + Update conversation title
    const [assistantMessage] = await Promise.all([
      prisma.assistantMessage.create({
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
      }),
      prisma.assistantConversation.update({
        where: { id: conversationId },
        data: {
          title: conversation.title === 'New conversation' 
            ? text.slice(0, 50) + (text.length > 50 ? '...' : '')
            : conversation.title,
          updatedAt: new Date(),
        },
      }),
    ]);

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

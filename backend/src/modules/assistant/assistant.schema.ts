import { z } from 'zod';
import { uuidSchema, paginationSchema } from '../../utils/validation.js';

// Available AI models
export const AI_MODELS = ['gpt-4-turbo-preview', 'gpt-4o', 'gpt-4o-mini', 'gpt-3.5-turbo'] as const;
export type AIModel = typeof AI_MODELS[number];

// Create conversation schema
export const createConversationSchema = z.object({
  title: z.string().max(200).optional(),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;

// Send message schema
export const sendMessageSchema = z.object({
  text: z.string().min(1, 'Message cannot be empty').max(2000, 'Message too long'),
  model: z.enum(AI_MODELS).optional(),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;

// Params schemas
export const conversationParamsSchema = z.object({
  id: uuidSchema,
});

// Query schemas
export const conversationsQuerySchema = paginationSchema;

// Message types
export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string | object;
  createdAt: Date;
}

export interface ConversationResponse {
  id: string;
  title: string | null;
  messageCount?: number;
  lastMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AssistantResponse {
  message: Message;
  data?: {
    type: string;
    value: unknown;
  };
  suggestions?: string[];
}

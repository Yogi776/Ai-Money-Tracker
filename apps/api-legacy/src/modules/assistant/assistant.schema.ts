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

// =============================================================================
// ADMIN AGENT SCHEMAS
// =============================================================================

// Supported languages for Admin Agent
export const SUPPORTED_LANGUAGES = [
  'English', 'Hindi', 'Hinglish', 'Marathi', 'Tamil', 
  'Telugu', 'Kannada', 'Bengali', 'Gujarati',
] as const;

// Admin Agent analyze conversation flow schema
export const adminAnalyzeSchema = z.object({
  transcript: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    text: z.string().min(1),
    timestamp: z.string().optional(),
  })).min(1, 'Transcript must have at least one message'),
  
  userProfile: z.object({
    localeHint: z.string().optional(),
    preferredLanguage: z.enum(SUPPORTED_LANGUAGES).optional(),
    ageBand: z.enum(['18-25', '26-35', '36-45', '46-55', '55+']).optional(),
    riskTolerance: z.enum(['low', 'medium', 'high']).optional(),
    incomeRange: z.string().optional(),
  }).optional(),
  
  appState: z.object({
    activeAgent: z.string().optional(),
    detectedIntent: z.string().optional(),
    knownFields: z.record(z.unknown()).optional(),
    missingFields: z.array(z.string()).optional(),
    lastAgentOutputs: z.record(z.unknown()).optional(),
    constraints: z.array(z.string()).optional(),
  }).optional(),
});

export type AdminAnalyzeInput = z.infer<typeof adminAnalyzeSchema>;

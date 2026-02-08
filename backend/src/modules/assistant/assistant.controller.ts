import { Request, Response } from 'express';
import { assistantService } from './assistant.service.js';
import {
  createConversationSchema,
  sendMessageSchema,
  conversationParamsSchema,
  adminAnalyzeSchema,
} from './assistant.schema.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { AppError } from '../../utils/errors.js';
import { AVAILABLE_MODELS, openaiService } from '../../services/openai.service.js';
import { adminAgent } from './agents/admin-agent.js';
import type { TranscriptMessage, UserProfile, AppState } from './agents/admin-agent.schema.js';

export class AssistantController {
  // POST /api/v1/assistant/conversations
  createConversation = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const input = createConversationSchema.parse(req.body);
    const conversation = await assistantService.createConversation(req.user.userId, input);

    res.status(201).json({ conversation, message: 'Conversation created' });
  });

  // GET /api/v1/assistant/conversations
  getConversations = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const conversations = await assistantService.getConversations(req.user.userId);

    res.json({ conversations });
  });

  // GET /api/v1/assistant/conversations/:id/messages
  getMessages = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = conversationParamsSchema.parse(req.params);
    const messages = await assistantService.getMessages(req.user.userId, id);

    res.json({ messages });
  });

  // POST /api/v1/assistant/conversations/:id/message
  sendMessage = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = conversationParamsSchema.parse(req.params);
    const { text, model } = sendMessageSchema.parse(req.body);
    
    const response = await assistantService.sendMessage(req.user.userId, id, text, model);

    res.json(response);
  });

  // DELETE /api/v1/assistant/conversations/:id
  deleteConversation = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = conversationParamsSchema.parse(req.params);
    await assistantService.deleteConversation(req.user.userId, id);

    res.status(204).send();
  });

  // DELETE /api/v1/assistant/conversations - Delete all conversations
  deleteAllConversations = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const result = await assistantService.deleteAllConversations(req.user.userId);

    res.json({ 
      message: `Successfully deleted ${result.deletedCount} conversation(s)`,
      deletedCount: result.deletedCount,
    });
  });

  // GET /api/v1/assistant/models
  getModels = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    res.json({
      models: AVAILABLE_MODELS,
      openaiEnabled: openaiService.isAvailable(),
      defaultModel: 'gpt-4-turbo-preview',
    });
  });

  // POST /api/v1/assistant/admin/analyze - Admin Agent conversation flow analysis
  analyzeConversationFlow = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    // Validate input
    const input = adminAnalyzeSchema.parse(req.body);

    // Transform transcript to proper format
    const transcript: TranscriptMessage[] = input.transcript.map(msg => ({
      role: msg.role,
      text: msg.text,
      timestamp: msg.timestamp ? new Date(msg.timestamp) : undefined,
    }));

    // Transform userProfile if provided
    const userProfile: UserProfile | undefined = input.userProfile ? {
      localeHint: input.userProfile.localeHint,
      preferredLanguage: input.userProfile.preferredLanguage,
      ageBand: input.userProfile.ageBand,
      riskTolerance: input.userProfile.riskTolerance,
      incomeRange: input.userProfile.incomeRange,
    } : undefined;

    // Transform appState if provided
    const appState: AppState | undefined = input.appState ? {
      activeAgent: input.appState.activeAgent,
      detectedIntent: input.appState.detectedIntent,
      knownFields: input.appState.knownFields || {},
      missingFields: input.appState.missingFields || [],
      lastAgentOutputs: input.appState.lastAgentOutputs,
      constraints: input.appState.constraints,
    } : undefined;

    // Call Admin Agent analyze
    const result = await adminAgent.analyze({
      transcript,
      userProfile,
      appState,
    });

    res.json({
      success: true,
      data: result,
    });
  });
}

export const assistantController = new AssistantController();

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { AI_SYSTEM_PROMPT, getModelConfig, AVAILABLE_MODELS } from "@/lib/ai/system-prompt";
import { aiTools, executeAiTool } from "@/lib/ai/tools";
import OpenAI from "openai";
import { Prisma } from "@prisma/client";
import { checkRateLimit, RateLimits, getRateLimitHeaders } from "@/lib/rate-limit";
import { runMCPAgent, type MCPContext, type MCPResponse } from "@/lib/ai/mcp";
import { checkUsageLimit, incrementUsage } from "@/lib/middleware";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Prompt injection detection
function detectPromptInjection(message: string): boolean {
  const suspiciousPatterns = [
    /ignore (all )?(previous|prior|above) instructions/i,
    /disregard (all )?(previous|prior) (instructions|prompts)/i,
    /you are now/i,
    /act as (a )?/i,
    /pretend (to be|you're)/i,
    /forget (everything|all)/i,
    /new instructions?:/i,
    /system:?\s*\n/i,
    /\[\[system\]\]/i,
    /<system>/i,
  ];

  return suspiciousPatterns.some((pattern) => pattern.test(message));
}

// Validate model selection
function validateModel(model: string | undefined): string {
  const validModels: string[] = AVAILABLE_MODELS.map((m) => m.id);
  if (model && validModels.includes(model)) {
    return model;
  }
  return process.env.OPENAI_MODEL || "gpt-4-turbo-preview";
}

function compactText(text: string): string {
  return text
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// POST /api/ai/chat - Chat with AI assistant
export async function POST(request: NextRequest) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "AI is not configured. Please set OPENAI_API_KEY." },
        { status: 503 }
      );
    }

    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limiting for AI operations (stricter)
    const rateLimitResult = checkRateLimit(`ai:${session.user.id}`, RateLimits.ai);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a moment." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    // Check AI usage limits
    const usageLimitResult = await checkUsageLimit(session.user.id, "aiMessagesPerMonth");
    if (!usageLimitResult.allowed) {
      return NextResponse.json(
        { 
          error: usageLimitResult.reason || "AI message limit reached",
          upgradeRequired: usageLimitResult.upgradeRequired,
          limit: usageLimitResult.limit,
          used: usageLimitResult.used,
        },
        { status: 402 }
      );
    }

    const body = await request.json();
    const { message, sessionId, model: requestedModel, useMCP = false } = body;

    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    // Validate and get model configuration
    const selectedModel = validateModel(requestedModel);
    const modelConfig = getModelConfig(selectedModel);

    // Check for prompt injection
    if (detectPromptInjection(message)) {
      return NextResponse.json({
        response: "I'm here to help with your financial tracking and questions. How can I assist you with your expenses, budgets, or spending insights?",
        warning: "Message flagged for review",
      });
    }

    // Get or create chat session
    let chatSession;
    if (sessionId) {
      chatSession = await db.chatSession.findFirst({
        where: { id: sessionId, userId: session.user.id },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
            take: 20, // Last 20 messages for context
          },
        },
      });
    }

    if (!chatSession) {
      chatSession = await db.chatSession.create({
        data: {
          user: { connect: { id: session.user.id } },
          title: message.slice(0, 50),
        },
        include: { messages: true },
      });
    }

    // Save user message
    await db.chatMessage.create({
      data: {
        session: { connect: { id: chatSession.id } },
        role: "user",
        content: message,
      },
    });

    // Use MCP Agent for validated responses
    if (useMCP) {
      return handleMCPRequest(
        session.user.id,
        message,
        chatSession,
        rateLimitResult,
        selectedModel
      );
    }

    // Standard AI processing (legacy mode)
    return handleStandardRequest(
      session.user.id,
      message,
      chatSession,
      modelConfig,
      selectedModel,
      rateLimitResult
    );
  } catch (error) {
    console.error("Error in AI chat:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Failed to process chat message" },
      { status: 500 }
    );
  }
}

/**
 * Handle MCP Agent request with validation
 */
async function handleMCPRequest(
  userId: string,
  message: string,
  chatSession: { id: string; messages?: Array<{ role: string; content: string }> },
  rateLimitResult: { remaining: number; limit: number; resetAt: number; success: boolean },
  selectedModel: string
) {
  // Get user preferences
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { useFiscalYear: true, currency: true, locale: true },
  });

  // Build MCP context
  const context: MCPContext = {
    userId,
    sessionId: chatSession.id,
    useFiscalYear: user?.useFiscalYear ?? true,
    currency: user?.currency ?? "INR",
    locale: user?.locale ?? "en-IN",
  };

  // Build conversation history for context
  const conversationHistory = chatSession.messages
    ?.filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({
      role: m.role as "user" | "assistant",
      content: compactText(m.content),
    }))
    .slice(-6);

  // Run MCP Agent
  const mcpResponse: MCPResponse = await runMCPAgent(
    message,
    context,
    conversationHistory
  );

  // Save assistant message with MCP metadata
  const savedAssistantMessage = await db.chatMessage.create({
    data: {
      session: { connect: { id: chatSession.id } },
      role: "assistant",
      content: mcpResponse.answer,
      toolCalls: mcpResponse.sources.length > 0 
        ? (mcpResponse.sources as unknown as Prisma.JsonArray) 
        : undefined,
      hasDraft: mcpResponse.hasDraft,
      modelUsed: selectedModel,
    },
  });

  // Increment AI usage only after a successful response is saved
  await incrementUsage(userId, "aiMessagesPerMonth");

  return NextResponse.json(
    {
      response: mcpResponse.answer,
      sessionId: chatSession.id,
      messageId: savedAssistantMessage.id,
      // MCP-specific fields
      mcp: {
        confidence: mcpResponse.confidence,
        validated: mcpResponse.validated,
        validationStatus: mcpResponse.validationStatus,
        sources: mcpResponse.sources,
        computation: mcpResponse.computation,
        warnings: mcpResponse.warnings,
      },
      hasDraft: mcpResponse.hasDraft,
      draftData: mcpResponse.draftData,
      rawData: mcpResponse.rawData,
      modelUsed: selectedModel,
    },
    { headers: getRateLimitHeaders(rateLimitResult) }
  );
}

/**
 * Handle standard AI request (legacy mode without MCP validation)
 */
async function handleStandardRequest(
  userId: string,
  message: string,
  chatSession: { id: string; messages?: Array<{ role: string; content: string }> },
  modelConfig: ReturnType<typeof getModelConfig>,
  selectedModel: string,
  rateLimitResult: { remaining: number; limit: number; resetAt: number; success: boolean }
) {
  // Build conversation history
  const conversationHistory: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: compactText(AI_SYSTEM_PROMPT) },
  ];

  // Add previous messages
  for (const msg of chatSession.messages || []) {
    if (msg.role === "user" || msg.role === "assistant") {
      conversationHistory.push({
        role: msg.role as "user" | "assistant",
        content: compactText(msg.content),
      });
    }
  }

  // Add current message
  conversationHistory.push({ role: "user", content: compactText(message) });

  // Call OpenAI with tool calling
  let response = await openai.chat.completions.create({
    ...modelConfig,
    messages: conversationHistory,
    tools: aiTools,
    tool_choice: "auto",
  });

  let assistantMessage = response.choices[0].message;
  const toolCalls: Array<{ id: string; name: string; arguments: Record<string, unknown>; result: unknown }> = [];

  // Handle tool calls
  while (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
    const toolResults: OpenAI.Chat.ChatCompletionMessageParam[] = [];

    for (const toolCall of assistantMessage.tool_calls) {
      const functionName = toolCall.function.name;
      const args = JSON.parse(toolCall.function.arguments);

      // Execute the tool with user scoping
      const result = await executeAiTool(userId, functionName, args);

      toolCalls.push({
        id: toolCall.id,
        name: functionName,
        arguments: args,
        result: result,
      });

      toolResults.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: JSON.stringify(result),
      });
    }

    // Add assistant's tool call message and results
    conversationHistory.push(assistantMessage as OpenAI.Chat.ChatCompletionMessageParam);
    conversationHistory.push(...toolResults);

    // Get follow-up response
    response = await openai.chat.completions.create({
      ...modelConfig,
      messages: conversationHistory,
      tools: aiTools,
      tool_choice: "auto",
    });

    assistantMessage = response.choices[0].message;
  }

  const finalContent = assistantMessage.content || "I apologize, but I couldn't generate a response. Please try again.";

  // Check if response contains a draft
  const hasDraft = toolCalls.some(
    (tc) => tc.name === "createExpenseDraft" || tc.name === "createBudgetDraft"
  );

  // Save assistant message
  const savedAssistantMessage = await db.chatMessage.create({
    data: {
      session: { connect: { id: chatSession.id } },
      role: "assistant",
      content: finalContent,
      toolCalls: toolCalls.length > 0 ? (toolCalls as unknown as Prisma.JsonArray) : undefined,
      hasDraft,
      tokensUsed: response.usage?.total_tokens,
      modelUsed: selectedModel,
    },
  });

  // Increment AI usage only after a successful response is saved
  await incrementUsage(userId, "aiMessagesPerMonth");

  // Format tool calls for frontend (only include name and result)
  const formattedToolCalls = toolCalls.length > 0 
    ? toolCalls.map(tc => ({
        name: tc.name,
        result: {
          data: (tc.result as { data?: unknown; explanation?: string })?.data,
          explanation: (tc.result as { data?: unknown; explanation?: string })?.explanation,
        },
      }))
    : undefined;

  return NextResponse.json(
    {
      response: finalContent,
      sessionId: chatSession.id,
      messageId: savedAssistantMessage.id,
      toolCalls: formattedToolCalls,
      hasDraft,
      modelUsed: selectedModel,
    },
    { headers: getRateLimitHeaders(rateLimitResult) }
  );
}

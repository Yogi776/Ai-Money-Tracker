/**
 * Dedicated two-way chat endpoint for conversational expense tracking.
 *
 * POST /api/v1/chat
 *   Body: { message: string }
 *   Returns: { reply, data, state, conversationId }
 *
 * GET /api/v1/chat/daily?date=YYYY-MM-DD
 *   Returns: daily expense summary
 *
 * GET /api/v1/chat/state
 *   Returns: current conversation state (for frontend sync)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../../../middleware/auth.js';
import { requireAuth } from '../../../utils/requireAuth.js';
import { expenseAgent } from './expense-agent.js';
import { getDailySummary, getFrequentCategories } from './expense-tools.js';
import { getDailyAnalytics } from './daily-analytics.js';
import { conversationStateManager } from './conversation-state.js';
import { getGreeting, getIdleQuickReplies } from './prompts.js';
import { logger } from '../../../utils/logger.js';

const router = Router();

router.use(authenticate);

/**
 * POST /api/v1/chat
 * Main conversational endpoint — send a message, get a structured reply.
 */
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const { message } = req.body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({ error: 'Message is required' });
      return;
    }

    const trimmedMessage = message.trim();

    logger.info({ userId, messageLength: trimmedMessage.length }, 'Chat message received');

    const response = await expenseAgent.processMessage(userId, trimmedMessage);

    res.json({
      reply: response.text,
      data: response.data || null,
      state: response.state,
      microTip: response.data?.microTip || null,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/chat/daily?date=YYYY-MM-DD
 * Quick daily summary endpoint.
 */
router.get('/daily', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const date = typeof req.query.date === 'string' ? req.query.date : formatToday();

    const summary = await getDailySummary(userId, date);
    res.json(summary);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/chat/state
 * Get the current conversation state for the user (for frontend sync on reconnect).
 */
router.get('/state', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const session = conversationStateManager.getSession(userId);

    res.json({
      state: session.state,
      pendingEntries: session.pendingEntries.map(e => ({
        category: e.category,
        amount: e.amount,
        note: e.note,
        isApprox: e.isApprox,
        missingFields: e.missingFields,
      })),
      pendingDate: session.pendingDate,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/chat/categories
 * Get suggested categories for the expense input UI.
 */
router.get('/categories', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const frequent = await getFrequentCategories(userId, 8);
    res.json({ categories: frequent });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/chat/analytics
 * Daily analytics for the Smart Spend dashboard.
 */
router.get('/analytics', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const analytics = await getDailyAnalytics(userId);
    res.json(analytics);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/chat/greeting
 * Dynamic, context-aware greeting for the Smart Tracker.
 * Returns personalized greeting based on time of day, today's stats, and streak.
 */
router.get('/greeting', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);

    // Get today's analytics for context
    let todayCount = 0;
    let todayTotal = 0;
    try {
      const analytics = await getDailyAnalytics(userId);
      todayCount = analytics.today.count;
      todayTotal = analytics.today.total;
    } catch { /* use defaults */ }

    const isReturning = todayCount > 0;

    const greeting = getGreeting({
      todayCount,
      todayTotal,
      isReturning,
    });

    const quickReplies = getIdleQuickReplies();

    res.json({ greeting, quickReplies, todayCount, todayTotal });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/chat/reset
 * Force-reset the conversation state (emergency escape).
 */
router.post('/reset', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    conversationStateManager.resetSession(userId);
    res.json({ message: 'Conversation reset', state: 'IDLE' });
  } catch (error) {
    next(error);
  }
});

function formatToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default router;

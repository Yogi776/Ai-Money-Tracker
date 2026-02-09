import { Router, Request, Response, NextFunction } from 'express';
import { gamificationService } from './gamification.service.js';
import { requireAuth } from '../../utils/requireAuth.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get user's streak (basic)
router.get('/streak', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const streak = await gamificationService.getUserStreak(userId);
    res.json({ streak });
  } catch (error) {
    next(error);
  }
});

// Get full streak status with expiry, milestones, etc.
router.get('/streak/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const status = await gamificationService.getStreakStatus(userId);
    res.json(status);
  } catch (error) {
    next(error);
  }
});

// Use streak freeze
router.post('/streak/freeze', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const result = await gamificationService.useStreakFreeze(userId);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Restore lost streak
router.post('/streak/restore', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const result = await gamificationService.restoreStreak(userId);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Get user's earned badges
router.get('/badges', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const badges = await gamificationService.getUserBadges(userId);
    res.json({ badges });
  } catch (error) {
    next(error);
  }
});

// Get all available badges
router.get('/badges/all', async (req: Request, res: Response, next: NextFunction) => {
  try {
    requireAuth(req);
    const badges = await gamificationService.getAllBadges();
    res.json({ badges });
  } catch (error) {
    next(error);
  }
});

// Get gamification stats (for dashboard widget)
router.get('/stats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const stats = await gamificationService.getStats(userId);
    res.json(stats);
  } catch (error) {
    next(error);
  }
});

// Seed badges (admin only, for initial setup)
router.post('/seed', async (req: Request, res: Response, next: NextFunction) => {
  try {
    requireAuth(req);
    await gamificationService.seedBadges();
    res.json({ message: 'Badges seeded successfully' });
  } catch (error) {
    next(error);
  }
});

export default router;

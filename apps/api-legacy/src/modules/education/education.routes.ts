import { Router, Request, Response, NextFunction } from 'express';
import { educationService } from './education.service.js';
import { requireAuth } from '../../utils/requireAuth.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

// Public: Get all modules (for landing page / unauthenticated browsing)
router.get('/modules', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const category = req.query.category as string | undefined;
    const difficulty = req.query.difficulty as string | undefined;
    const modules = await educationService.getModules({ category, difficulty });
    res.json({ modules });
  } catch (error) {
    next(error);
  }
});

// Public: Get module by slug
router.get('/modules/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const module = await educationService.getBySlug(String(req.params.slug));
    res.json({ module });
  } catch (error) {
    next(error);
  }
});

// Admin: Seed modules (public for initial setup)
router.post('/seed', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await educationService.seed();
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Authenticated routes
router.use(authenticate);

// Get user progress
router.get('/progress', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const result = await educationService.getUserProgress(userId);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Update module progress (complete or submit quiz)
router.post('/progress/:moduleId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const { completed, score } = req.body;
    const progress = await educationService.updateProgress(userId, String(req.params.moduleId), { completed, score });
    res.json({ progress });
  } catch (error) {
    next(error);
  }
});

export default router;

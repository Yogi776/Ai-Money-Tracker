import { Router, Request, Response, NextFunction } from 'express';
import { challengesService } from './challenges.service.js';
import { requireAuth } from '../../utils/requireAuth.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

router.use(authenticate);

// Get all challenges
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const challenges = await challengesService.getAll(userId, status);
    res.json({ challenges });
  } catch (error) {
    next(error);
  }
});

// Get suggested challenges
router.get('/suggestions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const suggestions = await challengesService.getSuggestions(userId);
    res.json({ suggestions });
  } catch (error) {
    next(error);
  }
});

// Get a single challenge
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const id = typeof req.params.id === 'string' ? req.params.id : String(req.params.id);
    const challenge = await challengesService.getById(userId, id);
    res.json({ challenge });
  } catch (error) {
    next(error);
  }
});

// Create a new challenge
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const challenge = await challengesService.create(userId, req.body);
    res.status(201).json({ challenge });
  } catch (error) {
    next(error);
  }
});

// Evaluate challenges (manual trigger)
router.post('/evaluate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const results = await challengesService.evaluateChallenges(userId);
    res.json({ results });
  } catch (error) {
    next(error);
  }
});

// Cancel a challenge
router.post('/:id/cancel', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const cancelId = typeof req.params.id === 'string' ? req.params.id : String(req.params.id);
    await challengesService.cancel(userId, cancelId);
    res.json({ message: 'Challenge cancelled' });
  } catch (error) {
    next(error);
  }
});

export default router;

import { Router, Request, Response, NextFunction } from 'express';
import { householdService } from './household.service.js';
import { requireAuth } from '../../utils/requireAuth.js';
import { authenticate } from '../../middleware/auth.js';
import { requireTier } from '../../middleware/featureGate.js';

const router = Router();

router.use(authenticate);

// Get user's household — available to all tiers (shows upgrade prompt on frontend)
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const household = await householdService.getForUser(userId);
    res.json({ household });
  } catch (error) {
    next(error);
  }
});

// All write operations require premium tier
// Create a household
router.post('/', requireTier('premium'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const household = await householdService.create(userId, req.body);
    res.status(201).json({ household });
  } catch (error) {
    next(error);
  }
});

// Invite a member
router.post('/:householdId/invite', requireTier('premium'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const invite = await householdService.invite(userId, String(req.params.householdId), req.body);
    res.status(201).json({ invite: { token: invite.token, expiresAt: invite.expiresAt } });
  } catch (error) {
    next(error);
  }
});

// Accept an invitation
router.post('/accept-invite', requireTier('premium'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const household = await householdService.acceptInvite(userId, req.body.token);
    res.json({ household });
  } catch (error) {
    next(error);
  }
});

// Remove a member
router.delete('/:householdId/members/:memberId', requireTier('premium'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    await householdService.removeMember(userId, String(req.params.householdId), String(req.params.memberId));
    res.json({ message: 'Member removed' });
  } catch (error) {
    next(error);
  }
});

// Create shared budget
router.post('/:householdId/budgets', requireTier('premium'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const budget = await householdService.createSharedBudget(userId, String(req.params.householdId), req.body);
    res.status(201).json({ budget });
  } catch (error) {
    next(error);
  }
});

// Create shared goal
router.post('/:householdId/goals', requireTier('premium'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const goal = await householdService.createSharedGoal(userId, String(req.params.householdId), req.body);
    res.status(201).json({ goal });
  } catch (error) {
    next(error);
  }
});

// Contribute to shared goal
router.post('/:householdId/goals/:goalId/contribute', requireTier('premium'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const goal = await householdService.contributeToGoal(userId, String(req.params.householdId), String(req.params.goalId), req.body.amount);
    res.json({ goal });
  } catch (error) {
    next(error);
  }
});

export default router;

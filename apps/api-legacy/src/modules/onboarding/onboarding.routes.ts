import { Router, Request, Response, NextFunction } from 'express';
import { onboardingService, ONBOARDING_STEPS } from './onboarding.service.js';
import { requireAuth } from '../../utils/requireAuth.js';
import { authenticate } from '../../middleware/auth.js';
import { prisma } from '../../config/database.js';

const router = Router();

router.use(authenticate);

// Get onboarding progress
router.get('/progress', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const progress = await onboardingService.getProgress(userId);
    res.json({ progress });
  } catch (error) {
    next(error);
  }
});

// Get all onboarding steps
router.get('/steps', async (_req: Request, res: Response) => {
  res.json({ steps: ONBOARDING_STEPS });
});

// Complete a step
router.post('/complete/:stepId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const progress = await onboardingService.completeStep(userId, String(req.params.stepId));
    res.json({ progress });
  } catch (error) {
    next(error);
  }
});

// Skip onboarding
router.post('/skip', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    await onboardingService.skipOnboarding(userId);
    res.json({ message: 'Onboarding skipped' });
  } catch (error) {
    next(error);
  }
});

// Get user plan
router.get('/plan', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const plan = await prisma.userPlan.findUnique({
      where: { userId },
    });
    res.json({
      plan: plan || { tier: 'free', startsAt: new Date().toISOString(), expiresAt: null },
    });
  } catch (error) {
    next(error);
  }
});

// Toggle privacy mode
router.post('/privacy-mode', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const { enabled } = req.body;

    await prisma.userFinancialProfile.upsert({
      where: { userId },
      create: { userId, privacyMode: !!enabled },
      update: { privacyMode: !!enabled },
    });

    res.json({ privacyMode: !!enabled });
  } catch (error) {
    next(error);
  }
});

// Get privacy mode status
router.get('/privacy-mode', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const profile = await prisma.userFinancialProfile.findUnique({
      where: { userId },
      select: { privacyMode: true },
    });
    res.json({ privacyMode: profile?.privacyMode || false });
  } catch (error) {
    next(error);
  }
});

export default router;

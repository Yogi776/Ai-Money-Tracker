import { Router, Request, Response, NextFunction } from 'express';
import { loansService } from './loans.service.js';
import { requireAuth } from '../../utils/requireAuth.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

router.use(authenticate);

// ── Loan CRUD ─────────────────────────────────────────────────

// List loans
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const { status, loanType } = req.query;
    const loans = await loansService.getAll(userId, {
      status: status as string | undefined,
      loanType: loanType as string | undefined,
    });
    res.json({ loans });
  } catch (error) {
    next(error);
  }
});

// Get loan detail + dashboard
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const result = await loansService.getDashboard(userId, String(req.params.id));
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Create loan
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const loan = await loansService.create(userId, req.body);
    res.status(201).json({ loan });
  } catch (error) {
    next(error);
  }
});

// Update loan
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const loan = await loansService.update(userId, String(req.params.id), req.body);
    res.json({ loan });
  } catch (error) {
    next(error);
  }
});

// Soft delete loan
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    await loansService.softDelete(userId, String(req.params.id));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// ── Payments ──────────────────────────────────────────────────

// List payments for a loan
router.get('/:id/payments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const payments = await loansService.getPayments(userId, String(req.params.id));
    res.json({ payments });
  } catch (error) {
    next(error);
  }
});

// Add payment
router.post('/:id/payments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const payment = await loansService.addPayment(userId, String(req.params.id), req.body);
    res.status(201).json({ payment });
  } catch (error) {
    next(error);
  }
});

// Update payment
router.put('/:id/payments/:pid', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const payment = await loansService.updatePayment(userId, String(req.params.id), String(req.params.pid), req.body);
    res.json({ payment });
  } catch (error) {
    next(error);
  }
});

// Delete payment
router.delete('/:id/payments/:pid', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    await loansService.deletePayment(userId, String(req.params.id), String(req.params.pid));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// ── Recommendations ───────────────────────────────────────────

router.get('/:id/recommendations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const params = {
      extraPerMonth: req.query.extraPerMonth ? Number(req.query.extraPerMonth) : undefined,
      lumpSum: req.query.lumpSum ? Number(req.query.lumpSum) : undefined,
      lumpSumMonth: req.query.lumpSumMonth ? Number(req.query.lumpSumMonth) : undefined,
      reduceMonths: req.query.reduceMonths ? Number(req.query.reduceMonths) : undefined,
      increaseEmiBy: req.query.increaseEmiBy ? Number(req.query.increaseEmiBy) : undefined,
      targetCloseDate: req.query.targetCloseDate as string | undefined,
      tenureA: req.query.tenureA ? Number(req.query.tenureA) : undefined,
      tenureB: req.query.tenureB ? Number(req.query.tenureB) : undefined,
    };
    const result = await loansService.getRecommendations(userId, String(req.params.id), params);
    // Strip schedule arrays to keep response size manageable
    const { baseline, scenarios, bestScenario, bestExplanation, tips, tenureComparison, tenureSavingsGrid } = result;
    res.json({
      baseline: { ...baseline, schedule: undefined },
      scenarios: scenarios.map(s => ({ ...s, schedule: undefined })),
      bestScenario: bestScenario ? { ...bestScenario, schedule: undefined } : null,
      bestExplanation,
      tips,
      tenureComparison,
      tenureSavingsGrid,
    });
  } catch (error) {
    next(error);
  }
});

export default router;

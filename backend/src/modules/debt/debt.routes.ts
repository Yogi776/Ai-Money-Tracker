import { Router, Request, Response, NextFunction } from 'express';
import { debtService } from './debt.service.js';
import { requireAuth } from '../../utils/requireAuth.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

router.use(authenticate);

// Get all debts
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const debts = await debtService.getAll(userId);
    res.json({ debts });
  } catch (error) {
    next(error);
  }
});

// Get debt overview with summary
router.get('/overview', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const overview = await debtService.getOverview(userId);
    res.json(overview);
  } catch (error) {
    next(error);
  }
});

// Get a single debt
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const debt = await debtService.getById(userId, String(req.params.id));
    res.json({ debt });
  } catch (error) {
    next(error);
  }
});

// Create a new debt
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const debt = await debtService.create(userId, req.body);
    res.status(201).json({ debt });
  } catch (error) {
    next(error);
  }
});

// Update a debt
router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const id = String(req.params.id);
    await debtService.update(userId, id, req.body);
    const debt = await debtService.getById(userId, id);
    res.json({ debt });
  } catch (error) {
    next(error);
  }
});

// Delete a debt
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    await debtService.delete(userId, String(req.params.id));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// Simulate payoff
router.post('/simulate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const { strategy = 'avalanche', extraMonthly = 0 } = req.body;
    const overview = await debtService.getOverview(userId);
    const debts = overview.debts.map(d => ({
      name: d.name,
      currentBalance: Number(d.currentBalance),
      interestRate: Number(d.interestRate),
      minimumPayment: Number(d.minimumPayment),
    }));
    const simulation = debtService.simulatePayoff(debts, extraMonthly, strategy);
    res.json({ simulation });
  } catch (error) {
    next(error);
  }
});

export default router;

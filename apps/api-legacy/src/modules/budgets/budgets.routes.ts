import { Router, Request, Response, NextFunction } from 'express';
import { budgetsService } from './budgets.service.js';
import { createBudgetSchema, updateBudgetSchema, budgetQuerySchema } from './budgets.schema.js';
import { requireAuth } from '../../utils/requireAuth.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get all budgets
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const query = budgetQuerySchema.parse(req.query);
    const budgets = await budgetsService.getBudgets(userId, query);
    res.json({ budgets });
  } catch (error) {
    next(error);
  }
});

// Get budget summary for dashboard
router.get('/summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const summary = await budgetsService.getBudgetSummary(userId);
    res.json(summary);
  } catch (error) {
    next(error);
  }
});

// Get a single budget
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const budget = await budgetsService.getBudgetById(userId, req.params.id as string);
    res.json({ budget });
  } catch (error) {
    next(error);
  }
});

// Create a new budget
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const input = createBudgetSchema.parse(req.body);
    const budget = await budgetsService.createBudget(userId, input);
    res.status(201).json({ budget });
  } catch (error) {
    next(error);
  }
});

// Update a budget
router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const input = updateBudgetSchema.parse(req.body);
    const budget = await budgetsService.updateBudget(userId, req.params.id as string, input);
    res.json({ budget });
  } catch (error) {
    next(error);
  }
});

// Delete a budget
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    await budgetsService.deleteBudget(userId, req.params.id as string);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;

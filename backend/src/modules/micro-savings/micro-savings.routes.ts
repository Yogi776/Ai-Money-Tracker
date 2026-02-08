import { Router, Request, Response, NextFunction } from 'express';
import { microSavingsService } from './micro-savings.service.js';
import { requireAuth } from '../../utils/requireAuth.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

router.use(authenticate);

// Get all micro-savings rules
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const rules = await microSavingsService.getAll(userId);
    const totalSaved = await microSavingsService.getTotalSaved(userId);
    res.json({ rules, totalSaved });
  } catch (error) {
    next(error);
  }
});

// Create a rule
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const rule = await microSavingsService.create(userId, req.body);
    res.status(201).json({ rule });
  } catch (error) {
    next(error);
  }
});

// Toggle rule active/inactive
router.patch('/:id/toggle', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const rule = await microSavingsService.toggle(userId, String(req.params.id));
    res.json({ rule });
  } catch (error) {
    next(error);
  }
});

// Delete a rule
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    await microSavingsService.delete(userId, String(req.params.id));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;

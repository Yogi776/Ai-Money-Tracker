import { Router, Request, Response, NextFunction } from 'express';
import { notificationsService } from './notifications.service.js';
import { requireAuth } from '../../utils/requireAuth.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

router.use(authenticate);

// Get notifications with optional pagination and filter
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
    const offset = parseInt(req.query.offset as string) || 0;
    const unreadOnly = req.query.unreadOnly === 'true';

    const result = await notificationsService.getAll(userId, { limit, offset, unreadOnly });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Get unread count
router.get('/unread-count', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const count = await notificationsService.getUnreadCount(userId);
    res.json({ count });
  } catch (error) {
    next(error);
  }
});

// Mark a notification as read
router.patch('/:id/read', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    await notificationsService.markAsRead(userId, String(req.params.id));
    res.json({ message: 'Notification marked as read' });
  } catch (error) {
    next(error);
  }
});

// Mark all as read
router.post('/read-all', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    await notificationsService.markAllAsRead(userId);
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
});

export default router;

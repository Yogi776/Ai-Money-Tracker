import { Request, Response } from 'express';
import { recurringService } from './recurring.service.js';
import {
  createRecurringSchema,
  updateRecurringSchema,
  recurringParamsSchema,
  recurringQuerySchema,
} from './recurring.schema.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { AppError } from '../../utils/errors.js';
import { schedulerService } from '../../services/scheduler.service.js';

export class RecurringController {
  // GET /api/v1/recurring
  getAll = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const query = recurringQuerySchema.parse(req.query);
    const rules = await recurringService.getAll(req.user.userId, query.isActive);

    res.json({ rules });
  });

  // GET /api/v1/recurring/:id
  getById = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = recurringParamsSchema.parse(req.params);
    const rule = await recurringService.getById(req.user.userId, id);

    res.json({ rule });
  });

  // POST /api/v1/recurring
  create = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const input = createRecurringSchema.parse(req.body);
    const rule = await recurringService.create(req.user.userId, input);

    res.status(201).json({ rule, message: 'Recurring rule created successfully' });
  });

  // PATCH /api/v1/recurring/:id
  update = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = recurringParamsSchema.parse(req.params);
    const input = updateRecurringSchema.parse(req.body);
    const rule = await recurringService.update(req.user.userId, id, input);

    res.json({ rule, message: 'Recurring rule updated successfully' });
  });

  // DELETE /api/v1/recurring/:id
  delete = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = recurringParamsSchema.parse(req.params);
    await recurringService.delete(req.user.userId, id);

    res.status(204).send();
  });

  // POST /api/v1/recurring/:id/pause
  pause = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = recurringParamsSchema.parse(req.params);
    const rule = await recurringService.pause(req.user.userId, id);

    res.json({ rule, message: 'Recurring rule paused' });
  });

  // POST /api/v1/recurring/:id/resume
  resume = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = recurringParamsSchema.parse(req.params);
    const rule = await recurringService.resume(req.user.userId, id);

    res.json({ rule, message: 'Recurring rule resumed' });
  });

  // POST /api/v1/recurring/run-due
  runDue = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const result = await recurringService.runDue(req.user.userId);

    res.json({
      message: `Generated ${result.generated} transaction(s)`,
      ...result,
    });
  });

  // GET /api/v1/recurring/scheduler/status
  getSchedulerStatus = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const status = schedulerService.getStatus();
    
    res.json({
      scheduler: status,
      message: status.isRunning 
        ? 'Scheduler is running - recurring transactions will be auto-processed'
        : 'Scheduler is not running',
    });
  });

  // POST /api/v1/recurring/scheduler/trigger
  // TODO: In production, add admin role check here
  // This endpoint should be restricted to admin users only
  triggerScheduler = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();
    
    // Log manual trigger for audit trail
    const { logger } = await import('../../utils/logger.js');
    logger.info({ userId: req.user.userId }, 'Manual scheduler trigger requested');

    const result = await schedulerService.triggerNow();
    
    res.json({
      message: result.success 
        ? 'Scheduler triggered successfully - due recurring rules have been processed'
        : 'Failed to trigger scheduler',
      ...result,
    });
  });
}

export const recurringController = new RecurringController();

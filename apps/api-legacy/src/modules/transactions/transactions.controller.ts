import { Request, Response } from 'express';
import { transactionsService } from './transactions.service.js';
import {
  createTransactionSchema,
  updateTransactionSchema,
  transactionParamsSchema,
  transactionQuerySchema,
} from './transactions.schema.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { AppError } from '../../utils/errors.js';

export class TransactionsController {
  // GET /api/v1/transactions
  getAll = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const query = transactionQuerySchema.parse(req.query);
    const result = await transactionsService.getAll(req.user.userId, query);

    res.json(result);
  });

  // GET /api/v1/transactions/:id
  getById = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = transactionParamsSchema.parse(req.params);
    const transaction = await transactionsService.getById(req.user.userId, id);

    res.json({ transaction });
  });

  // POST /api/v1/transactions
  create = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const input = createTransactionSchema.parse(req.body);
    const transaction = await transactionsService.create(req.user.userId, input);

    res.status(201).json({ transaction, message: 'Transaction created successfully' });
  });

  // PATCH /api/v1/transactions/:id
  update = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = transactionParamsSchema.parse(req.params);
    const input = updateTransactionSchema.parse(req.body);
    const transaction = await transactionsService.update(req.user.userId, id, input);

    res.json({ transaction, message: 'Transaction updated successfully' });
  });

  // DELETE /api/v1/transactions/:id
  delete = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = transactionParamsSchema.parse(req.params);
    await transactionsService.delete(req.user.userId, id);

    res.status(204).send();
  });
}

export const transactionsController = new TransactionsController();

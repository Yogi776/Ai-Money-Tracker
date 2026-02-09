import { Request, Response } from 'express';
import { categoriesService } from './categories.service.js';
import {
  createCategorySchema,
  updateCategorySchema,
  categoryParamsSchema,
  categoryQuerySchema,
} from './categories.schema.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { AppError } from '../../utils/errors.js';

export class CategoriesController {
  // GET /api/v1/categories
  getAll = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const query = categoryQuerySchema.parse(req.query);
    const categories = await categoriesService.getAll(req.user.userId, query.type);

    res.json({ categories });
  });

  // GET /api/v1/categories/:id
  getById = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = categoryParamsSchema.parse(req.params);
    const category = await categoriesService.getById(req.user.userId, id);

    res.json({ category });
  });

  // POST /api/v1/categories
  create = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const input = createCategorySchema.parse(req.body);
    const category = await categoriesService.create(req.user.userId, input);

    res.status(201).json({ category, message: 'Category created successfully' });
  });

  // PATCH /api/v1/categories/:id
  update = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = categoryParamsSchema.parse(req.params);
    const input = updateCategorySchema.parse(req.body);
    const category = await categoriesService.update(req.user.userId, id, input);

    res.json({ category, message: 'Category updated successfully' });
  });

  // DELETE /api/v1/categories/:id
  delete = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { id } = categoryParamsSchema.parse(req.params);
    await categoriesService.delete(req.user.userId, id);

    res.status(204).send();
  });
}

export const categoriesController = new CategoriesController();

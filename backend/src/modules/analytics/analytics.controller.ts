import { Request, Response } from 'express';
import { analyticsService } from './analytics.service.js';
import {
  summaryQuerySchema,
  categoriesQuerySchema,
  trendsQuerySchema,
  topMerchantsQuerySchema,
} from './analytics.schema.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { AppError } from '../../utils/errors.js';

export class AnalyticsController {
  // GET /api/v1/analytics/summary
  getSummary = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const query = summaryQuerySchema.parse(req.query);
    const summary = await analyticsService.getSummary(req.user.userId, query);

    res.json({ summary });
  });

  // GET /api/v1/analytics/categories
  getCategories = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const query = categoriesQuerySchema.parse(req.query);
    const categories = await analyticsService.getCategoryBreakdown(req.user.userId, query);

    res.json({ categories });
  });

  // GET /api/v1/analytics/trends
  getTrends = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const query = trendsQuerySchema.parse(req.query);
    const trends = await analyticsService.getTrends(req.user.userId, query);

    res.json({ trends });
  });

  // GET /api/v1/analytics/top-merchants
  getTopMerchants = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const query = topMerchantsQuerySchema.parse(req.query);
    const merchants = await analyticsService.getTopMerchants(req.user.userId, query);

    res.json({ merchants });
  });
}

export const analyticsController = new AnalyticsController();

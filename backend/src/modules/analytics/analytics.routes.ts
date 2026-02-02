import { Router } from 'express';
import { analyticsController } from './analytics.controller.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

/**
 * @swagger
 * /api/v1/analytics/summary:
 *   get:
 *     tags: [Analytics]
 *     summary: Get income/expense summary by period
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: period
 *         schema:
 *           type: string
 *           enum: [monthly, quarterly, yearly]
 *           default: monthly
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date-time
 *     responses:
 *       200:
 *         description: Summary data
 */
router.get('/summary', analyticsController.getSummary);

/**
 * @swagger
 * /api/v1/analytics/categories:
 *   get:
 *     tags: [Analytics]
 *     summary: Get spending breakdown by category
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [expense, income]
 *     responses:
 *       200:
 *         description: Category breakdown
 */
router.get('/categories', analyticsController.getCategories);

/**
 * @swagger
 * /api/v1/analytics/trends:
 *   get:
 *     tags: [Analytics]
 *     summary: Get spending trends over time
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: interval
 *         schema:
 *           type: string
 *           enum: [day, week, month]
 *           default: month
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date-time
 *     responses:
 *       200:
 *         description: Trend data points
 */
router.get('/trends', analyticsController.getTrends);

/**
 * @swagger
 * /api/v1/analytics/top-merchants:
 *   get:
 *     tags: [Analytics]
 *     summary: Get top merchants by spending
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *           maximum: 50
 *     responses:
 *       200:
 *         description: Top merchants list
 */
router.get('/top-merchants', analyticsController.getTopMerchants);

export { router as analyticsRoutes };

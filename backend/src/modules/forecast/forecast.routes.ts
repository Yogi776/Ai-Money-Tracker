import { Router } from 'express';
import { forecastController } from './forecast.controller.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

router.use(authenticate);

/**
 * @swagger
 * /api/v1/forecast/run:
 *   post:
 *     tags: [Forecast]
 *     summary: Generate expense forecast
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: month
 *         schema:
 *           type: string
 *           pattern: '^\d{4}-\d{2}$'
 *         description: Target month (YYYY-MM), defaults to next month
 *     responses:
 *       201:
 *         description: Forecast generated
 */
router.post('/run', forecastController.run);

/**
 * @swagger
 * /api/v1/forecast/latest:
 *   get:
 *     tags: [Forecast]
 *     summary: Get latest forecast
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Latest forecast or null
 */
router.get('/latest', forecastController.getLatest);

/**
 * @swagger
 * /api/v1/forecast/analysis:
 *   get:
 *     tags: [Forecast]
 *     summary: Get full AI-powered forecast analysis with insights and recommendations
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: month
 *         schema:
 *           type: string
 *           pattern: '^\d{4}-\d{2}$'
 *         description: Target month (YYYY-MM), defaults to next month
 *       - in: query
 *         name: includeRecommendations
 *         schema:
 *           type: boolean
 *           default: true
 *       - in: query
 *         name: includeRiskAssessment
 *         schema:
 *           type: boolean
 *           default: true
 *     responses:
 *       200:
 *         description: Full forecast analysis
 */
router.get('/analysis', forecastController.getAnalysis);

/**
 * @swagger
 * /api/v1/forecast/insights:
 *   get:
 *     tags: [Forecast]
 *     summary: Get forecast insights
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Forecast insights
 */
router.get('/insights', forecastController.getInsights);

/**
 * @swagger
 * /api/v1/forecast/recommendations:
 *   get:
 *     tags: [Forecast]
 *     summary: Get budget recommendations based on forecast
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Budget recommendations
 */
router.get('/recommendations', forecastController.getRecommendations);

/**
 * @swagger
 * /api/v1/forecast/explain:
 *   get:
 *     tags: [Forecast]
 *     summary: Get natural language explanation of forecast
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Forecast explanation in natural language
 */
router.get('/explain', forecastController.getExplanation);

/**
 * @swagger
 * /api/v1/forecast/accuracy/{forecastId}:
 *   get:
 *     tags: [Forecast]
 *     summary: Get accuracy of a past forecast
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: forecastId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Forecast accuracy details
 *       404:
 *         description: Forecast not found or period incomplete
 */
router.get('/accuracy/:forecastId', forecastController.getAccuracy);

/**
 * @swagger
 * /api/v1/forecast/history:
 *   get:
 *     tags: [Forecast]
 *     summary: Get forecast history
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 6
 *     responses:
 *       200:
 *         description: List of past forecasts
 */
router.get('/history', forecastController.getHistory);

/**
 * @swagger
 * /api/v1/forecast/seasonality:
 *   get:
 *     tags: [Forecast]
 *     summary: Get seasonality analysis of spending patterns
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Seasonality analysis
 */
router.get('/seasonality', forecastController.getSeasonality);

/**
 * @swagger
 * /api/v1/forecast/anomalies:
 *   get:
 *     tags: [Forecast]
 *     summary: Get spending anomalies analysis
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Anomaly analysis
 */
router.get('/anomalies', forecastController.getAnomalies);

/**
 * @swagger
 * /api/v1/forecast/recurring:
 *   get:
 *     tags: [Forecast]
 *     summary: Get recurring-based forecast breakdown
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Recurring expenses forecast
 */
router.get('/recurring', forecastController.getRecurringForecast);

/**
 * @swagger
 * /api/v1/forecast/confidence:
 *   get:
 *     tags: [Forecast]
 *     summary: Get detailed confidence analysis
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Confidence analysis with factors
 */
router.get('/confidence', forecastController.getConfidenceAnalysis);

/**
 * @swagger
 * /api/v1/forecast/cache-stats:
 *   get:
 *     tags: [Forecast]
 *     summary: Get cache statistics (for monitoring)
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Cache statistics
 */
router.get('/cache-stats', forecastController.getCacheStats);

export { router as forecastRoutes };

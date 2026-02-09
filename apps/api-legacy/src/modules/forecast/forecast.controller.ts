import { Request, Response } from 'express';
import { forecastService } from './forecast.service.js';
import { forecastAgent } from '../assistant/agents/forecast-agent.js';
import { seasonalityDetector } from './seasonality.js';
import { anomalyDetector } from './anomaly.js';
import { recurringForecastService } from './recurring-forecast.js';
import { confidenceCalculator } from './confidence.js';
import { forecastCache } from './cache.js';
import { runForecastSchema, forecastAccuracySchema } from './forecast.schema.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { AppError } from '../../utils/errors.js';
import { prisma } from '../../config/database.js';

export class ForecastController {
  // POST /api/v1/forecast/run
  run = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const query = runForecastSchema.parse(req.query);
    
    // Check cache first
    const cached = forecastCache.getForecast(req.user.userId, query.month);
    if (cached) {
      res.status(200).json({
        forecast: cached,
        message: 'Forecast retrieved from cache',
        cached: true,
      });
      return;
    }

    const forecast = await forecastService.generateForecast(req.user.userId, query.month);
    
    // Cache the result
    forecastCache.setForecast(req.user.userId, forecast, query.month);

    res.status(201).json({
      forecast,
      message: forecast.lowConfidence 
        ? 'Forecast generated with low confidence (less than 3 months of data)'
        : 'Forecast generated successfully',
      cached: false,
    });
  });

  // GET /api/v1/forecast/latest
  getLatest = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const forecast = await forecastService.getLatest(req.user.userId);

    if (!forecast) {
      res.json({ forecast: null, message: 'No forecast available. Run a forecast first.' });
      return;
    }

    res.json({ forecast });
  });

  // GET /api/v1/forecast/analysis - Full AI analysis with insights
  getAnalysis = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const query = runForecastSchema.parse(req.query);
    
    // Check cache first
    const cached = forecastCache.getAnalysis(req.user.userId, query.month);
    if (cached) {
      res.json({
        analysis: cached,
        message: 'Analysis retrieved from cache',
        cached: true,
      });
      return;
    }

    const analysis = await forecastAgent.analyzeForecast(req.user.userId, {
      includeRecommendations: query.includeRecommendations,
      includeRiskAssessment: query.includeRiskAssessment,
      targetMonth: query.month,
    });

    // Cache the result
    forecastCache.setAnalysis(req.user.userId, analysis, query.month);

    res.json({
      analysis,
      message: 'AI-powered forecast analysis generated',
      cached: false,
    });
  });

  // GET /api/v1/forecast/insights - Just insights
  getInsights = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const analysis = await forecastAgent.analyzeForecast(req.user.userId, {
      includeRecommendations: false,
      includeRiskAssessment: false,
    });

    res.json({
      insights: analysis.insights,
      forecast: {
        totalPredicted: analysis.forecast.totalPredicted,
        confidence: analysis.forecast.confidence,
        trend: analysis.forecast.trend,
      },
    });
  });

  // GET /api/v1/forecast/recommendations - Budget recommendations
  getRecommendations = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const recommendation = await forecastAgent.getBudgetRecommendation(req.user.userId);

    res.json({
      recommendation,
      message: 'Budget recommendations generated based on forecast',
    });
  });

  // GET /api/v1/forecast/explain - Natural language explanation
  getExplanation = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const explanation = await forecastAgent.explainForecast(req.user.userId);

    res.json({
      explanation,
      message: 'Forecast explanation generated',
    });
  });

  // GET /api/v1/forecast/accuracy/:forecastId - Check accuracy of past forecast
  getAccuracy = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { forecastId } = forecastAccuracySchema.parse(req.params);

    const accuracy = await forecastAgent.compareForecastActual(req.user.userId, forecastId);

    if (!accuracy) {
      res.status(404).json({ 
        error: 'Forecast not found or period not yet complete',
      });
      return;
    }

    res.json({
      accuracy,
      message: 'Forecast accuracy calculated',
    });
  });

  // GET /api/v1/forecast/history - Get forecast history
  getHistory = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const limit = parseInt(req.query.limit as string) || 6;
    const history = await forecastService.getForecastHistory(req.user.userId, limit);

    res.json({
      forecasts: history,
      count: history.length,
    });
  });

  // GET /api/v1/forecast/seasonality - Get seasonality analysis
  getSeasonality = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    // Get historical data
    const now = new Date();
    const historicalStart = new Date(now.getFullYear() - 1, now.getMonth(), 1);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId: req.user.userId,
        type: 'expense',
        occurredAt: {
          gte: historicalStart,
          lt: now,
        },
      },
    });

    // Build monthly data
    const monthlyTotals = new Map<string, number>();
    for (const tx of transactions) {
      const monthKey = tx.occurredAt.toISOString().slice(0, 7);
      monthlyTotals.set(monthKey, (monthlyTotals.get(monthKey) || 0) + tx.amount.toNumber());
    }

    const seasonality = seasonalityDetector.detectSeasonality(monthlyTotals);
    const patterns = seasonalityDetector.getMonthlyPatterns(monthlyTotals);

    res.json({
      seasonality,
      monthlyPatterns: patterns,
      message: seasonality.hasSeasonality 
        ? `Detected ${seasonality.period} seasonal patterns`
        : 'No significant seasonal patterns detected',
    });
  });

  // GET /api/v1/forecast/anomalies - Get anomaly analysis
  getAnomalies = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    // Get historical data
    const now = new Date();
    const historicalStart = new Date(now.getFullYear() - 1, now.getMonth(), 1);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId: req.user.userId,
        type: 'expense',
        occurredAt: {
          gte: historicalStart,
          lt: now,
        },
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    // Build data structures
    const monthlyTotals = new Map<string, number>();
    const categoryMonthData = new Map<string, Map<string, number>>();
    const categoryNames = new Map<string, string>();

    for (const tx of transactions) {
      const monthKey = tx.occurredAt.toISOString().slice(0, 7);
      const amount = tx.amount.toNumber();

      monthlyTotals.set(monthKey, (monthlyTotals.get(monthKey) || 0) + amount);

      if (!categoryMonthData.has(tx.categoryId)) {
        categoryMonthData.set(tx.categoryId, new Map());
      }
      const catMonth = categoryMonthData.get(tx.categoryId)!;
      catMonth.set(monthKey, (catMonth.get(monthKey) || 0) + amount);
      categoryNames.set(tx.categoryId, tx.category?.name || 'Unknown');
    }

    const anomalies = anomalyDetector.detectAnomalies(monthlyTotals, categoryMonthData, categoryNames);

    res.json({
      anomalies,
      message: anomalies.hasSignificantAnomalies
        ? `Found ${anomalies.anomalies.length} spending anomalies`
        : 'No significant anomalies detected',
    });
  });

  // GET /api/v1/forecast/recurring - Get recurring-based forecast
  getRecurringForecast = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const now = new Date();
    const targetMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const recurringExpenses = await recurringForecastService.getUpcomingRecurring(
      req.user.userId,
      targetMonth
    );

    const spendingPattern = await recurringForecastService.getSpendingPatternAnalysis(req.user.userId);
    const variableHistory = await recurringForecastService.getHistoricalVariableSpending(req.user.userId);

    res.json({
      targetMonth: targetMonth.toISOString().slice(0, 7),
      recurringExpenses,
      spendingPattern,
      variableHistory,
      message: `Found ${recurringExpenses.length} recurring expenses for next month`,
    });
  });

  // GET /api/v1/forecast/confidence - Get detailed confidence analysis
  getConfidenceAnalysis = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    // Get forecast first
    const forecast = await forecastService.generateForecast(req.user.userId);
    
    // Get historical data
    const now = new Date();
    const historicalStart = new Date(now.getFullYear() - 1, now.getMonth(), 1);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId: req.user.userId,
        type: 'expense',
        occurredAt: {
          gte: historicalStart,
          lt: now,
        },
      },
    });

    const monthlyTotals = new Map<string, number>();
    for (const tx of transactions) {
      const monthKey = tx.occurredAt.toISOString().slice(0, 7);
      monthlyTotals.set(monthKey, (monthlyTotals.get(monthKey) || 0) + tx.amount.toNumber());
    }

    const sortedMonths = Array.from(monthlyTotals.keys()).sort();
    const monthlyValues = sortedMonths.map(m => monthlyTotals.get(m) || 0);

    const confidenceResult = confidenceCalculator.calculateConfidence({
      monthlyValues,
      methodResults: forecast.methodResults,
      dataQuality: forecast.dataQuality,
    });

    const intervals = confidenceCalculator.generateConfidenceIntervals(
      forecast.totalPredicted,
      confidenceResult.overall
    );

    res.json({
      confidence: confidenceResult,
      intervals,
      forecast: {
        totalPredicted: forecast.totalPredicted,
        confidence: forecast.confidence,
      },
      message: `Confidence level: ${confidenceResult.level}`,
    });
  });

  // GET /api/v1/forecast/cache-stats - Get cache statistics (for debugging/monitoring)
  getCacheStats = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    const stats = forecastCache.getStats();
    const hitRate = stats.hits + stats.misses > 0
      ? (stats.hits / (stats.hits + stats.misses) * 100).toFixed(1)
      : '0';

    res.json({
      stats,
      hitRate: `${hitRate}%`,
    });
  });
}

export const forecastController = new ForecastController();

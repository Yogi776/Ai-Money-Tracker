import { prisma } from '../../config/database.js';
import { logger } from '../../utils/logger.js';
import { 
  ForecastResult, 
  CategoryForecast, 
  EnhancedForecastResult,
  ForecastPrediction,
  TrendAnalysis,
  MethodResult 
} from './forecast.schema.js';

const MIN_MONTHS_FOR_CONFIDENCE = 3;
const FORECAST_HISTORY_MONTHS = 12;

// Raw result from SQL aggregation
interface MonthlyAggregateRow {
  month: string;
  category_id: string;
  category_name: string;
  total: number;
  count: bigint;
}

// Processed monthly aggregate data
interface MonthlyAggregateData {
  monthlyTotals: Map<string, number>;
  categoryMonthData: Map<string, Map<string, number>>;
  categoryNames: Map<string, string>;
  sortedMonths: string[];
}

// =============================================================================
// FORECASTING METHODS
// =============================================================================

/**
 * Simple Moving Average (SMA)
 * Baseline method - equal weight to all periods
 */
function simpleMovingAverage(data: number[], periods: number = 3): ForecastPrediction {
  if (data.length === 0) {
    return { value: 0, lowerBound: 0, upperBound: 0, confidence: 0 };
  }
  
  const recentData = data.slice(-periods);
  const avg = recentData.reduce((a, b) => a + b, 0) / recentData.length;
  const stdDev = calculateStdDev(recentData, avg);
  
  return {
    value: avg,
    lowerBound: Math.max(0, avg - 1.96 * stdDev),
    upperBound: avg + 1.96 * stdDev,
    confidence: calculateMethodConfidence(recentData, stdDev),
  };
}

/**
 * Exponential Moving Average (EMA)
 * Gives more weight to recent data points
 */
function exponentialMovingAverage(data: number[], alpha: number = 0.3): ForecastPrediction {
  if (data.length === 0) {
    return { value: 0, lowerBound: 0, upperBound: 0, confidence: 0 };
  }
  
  let ema = data[0];
  for (let i = 1; i < data.length; i++) {
    ema = alpha * data[i] + (1 - alpha) * ema;
  }
  
  // Calculate residuals for confidence interval
  const residuals: number[] = [];
  let currentEma = data[0];
  for (let i = 1; i < data.length; i++) {
    residuals.push(data[i] - currentEma);
    currentEma = alpha * data[i] + (1 - alpha) * currentEma;
  }
  
  const residualStdDev = calculateStdDev(residuals, 0);
  
  return {
    value: ema,
    lowerBound: Math.max(0, ema - 1.96 * residualStdDev),
    upperBound: ema + 1.96 * residualStdDev,
    confidence: calculateMethodConfidence(data, residualStdDev),
  };
}

/**
 * Weighted Moving Average (WMA)
 * Custom weights favoring recent periods
 */
function weightedMovingAverage(data: number[], periods: number = 3): ForecastPrediction {
  if (data.length === 0) {
    return { value: 0, lowerBound: 0, upperBound: 0, confidence: 0 };
  }
  
  const recentData = data.slice(-periods);
  const weights = recentData.map((_, i) => i + 1);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  
  let wma = 0;
  for (let i = 0; i < recentData.length; i++) {
    wma += recentData[i] * weights[i] / totalWeight;
  }
  
  const stdDev = calculateStdDev(recentData, wma);
  
  return {
    value: wma,
    lowerBound: Math.max(0, wma - 1.96 * stdDev),
    upperBound: wma + 1.96 * stdDev,
    confidence: calculateMethodConfidence(recentData, stdDev),
  };
}

/**
 * Linear Regression
 * Projects trend into the future
 */
function linearRegression(data: number[]): ForecastPrediction {
  if (data.length < 2) {
    return simpleMovingAverage(data);
  }
  
  const n = data.length;
  const xMean = (n - 1) / 2;
  const yMean = data.reduce((a, b) => a + b, 0) / n;
  
  let numerator = 0;
  let denominator = 0;
  
  for (let i = 0; i < n; i++) {
    numerator += (i - xMean) * (data[i] - yMean);
    denominator += Math.pow(i - xMean, 2);
  }
  
  const slope = denominator !== 0 ? numerator / denominator : 0;
  const intercept = yMean - slope * xMean;
  
  // Predict next period
  const predicted = intercept + slope * n;
  
  // Calculate prediction error (RMSE)
  let sse = 0;
  for (let i = 0; i < n; i++) {
    const yPred = intercept + slope * i;
    sse += Math.pow(data[i] - yPred, 2);
  }
  const rmse = Math.sqrt(sse / n);
  
  // Confidence interval widens as we project further
  const intervalWidth = 1.96 * rmse * Math.sqrt(1 + 1/n + Math.pow(n - xMean, 2) / denominator);
  
  return {
    value: Math.max(0, predicted),
    lowerBound: Math.max(0, predicted - intervalWidth),
    upperBound: predicted + intervalWidth,
    confidence: calculateRegressionConfidence(data, slope, intercept),
  };
}

/**
 * Seasonal Naive
 * Uses same month from previous year as reference
 */
function seasonalNaive(monthlyData: Map<string, number>, targetMonth: number): ForecastPrediction {
  // Find same month from previous years
  const sameMonthValues: number[] = [];
  
  for (const [key, value] of monthlyData) {
    const month = parseInt(key.split('-')[1]);
    if (month === targetMonth) {
      sameMonthValues.push(value);
    }
  }
  
  if (sameMonthValues.length === 0) {
    return { value: 0, lowerBound: 0, upperBound: 0, confidence: 0 };
  }
  
  const avg = sameMonthValues.reduce((a, b) => a + b, 0) / sameMonthValues.length;
  const stdDev = calculateStdDev(sameMonthValues, avg);
  
  return {
    value: sameMonthValues[sameMonthValues.length - 1], // Most recent same month
    lowerBound: Math.max(0, avg - 1.96 * stdDev),
    upperBound: avg + 1.96 * stdDev,
    confidence: sameMonthValues.length >= 2 ? 0.7 : 0.4,
  };
}

/**
 * Ensemble Method
 * Combines multiple methods with dynamic weighting
 */
function ensembleForecast(
  predictions: { method: string; prediction: ForecastPrediction; weight: number }[]
): ForecastPrediction {
  if (predictions.length === 0) {
    return { value: 0, lowerBound: 0, upperBound: 0, confidence: 0 };
  }
  
  // Normalize weights
  const totalWeight = predictions.reduce((sum, p) => sum + p.weight * p.prediction.confidence, 0);
  
  if (totalWeight === 0) {
    // Fallback to simple average
    const avgValue = predictions.reduce((sum, p) => sum + p.prediction.value, 0) / predictions.length;
    return {
      value: avgValue,
      lowerBound: Math.min(...predictions.map(p => p.prediction.lowerBound)),
      upperBound: Math.max(...predictions.map(p => p.prediction.upperBound)),
      confidence: 0.5,
    };
  }
  
  let ensembleValue = 0;
  let ensembleLower = 0;
  let ensembleUpper = 0;
  let ensembleConfidence = 0;
  
  for (const { prediction, weight } of predictions) {
    const normalizedWeight = (weight * prediction.confidence) / totalWeight;
    ensembleValue += prediction.value * normalizedWeight;
    ensembleLower += prediction.lowerBound * normalizedWeight;
    ensembleUpper += prediction.upperBound * normalizedWeight;
    ensembleConfidence += prediction.confidence * normalizedWeight;
  }
  
  // Check method agreement - if methods agree, boost confidence
  const values = predictions.map(p => p.prediction.value);
  const valueStdDev = calculateStdDev(values, ensembleValue);
  const agreementBonus = valueStdDev < ensembleValue * 0.1 ? 0.1 : 0;
  
  return {
    value: ensembleValue,
    lowerBound: ensembleLower,
    upperBound: ensembleUpper,
    confidence: Math.min(0.95, ensembleConfidence + agreementBonus),
  };
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function calculateStdDev(data: number[], mean: number): number {
  if (data.length === 0) return 0;
  const variance = data.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / data.length;
  return Math.sqrt(variance);
}

function calculateMethodConfidence(data: number[], stdDev: number): number {
  if (data.length === 0) return 0;
  const mean = data.reduce((a, b) => a + b, 0) / data.length;
  const cv = mean > 0 ? stdDev / mean : 1; // Coefficient of variation
  
  // Lower CV = higher confidence
  // Also factor in data quantity
  const cvScore = Math.max(0, 1 - cv);
  const quantityScore = Math.min(1, data.length / 6);
  
  return Math.max(0.2, Math.min(0.9, cvScore * 0.7 + quantityScore * 0.3));
}

function calculateRegressionConfidence(data: number[], slope: number, intercept: number): number {
  if (data.length < 2) return 0.3;
  
  // Calculate R-squared
  const yMean = data.reduce((a, b) => a + b, 0) / data.length;
  let ssTotal = 0;
  let ssResidual = 0;
  
  for (let i = 0; i < data.length; i++) {
    ssTotal += Math.pow(data[i] - yMean, 2);
    const predicted = intercept + slope * i;
    ssResidual += Math.pow(data[i] - predicted, 2);
  }
  
  const rSquared = ssTotal !== 0 ? 1 - (ssResidual / ssTotal) : 0;
  
  // R-squared indicates how well the linear model fits
  return Math.max(0.3, Math.min(0.85, rSquared * 0.6 + 0.3));
}

function analyzeTrend(data: number[]): TrendAnalysis {
  if (data.length < 2) {
    return {
      direction: 'stable',
      strength: 0,
      percentChange: 0,
      description: 'Insufficient data for trend analysis',
    };
  }
  
  // Linear regression for trend
  const n = data.length;
  const xMean = (n - 1) / 2;
  const yMean = data.reduce((a, b) => a + b, 0) / n;
  
  let numerator = 0;
  let denominator = 0;
  
  for (let i = 0; i < n; i++) {
    numerator += (i - xMean) * (data[i] - yMean);
    denominator += Math.pow(i - xMean, 2);
  }
  
  const slope = denominator !== 0 ? numerator / denominator : 0;
  const percentChange = yMean !== 0 ? (slope * n / yMean) * 100 : 0;
  
  // Determine direction and strength
  let direction: 'increasing' | 'decreasing' | 'stable' = 'stable';
  let strength = 0;
  
  if (Math.abs(percentChange) > 5) {
    direction = percentChange > 0 ? 'increasing' : 'decreasing';
    strength = Math.min(1, Math.abs(percentChange) / 30);
  }
  
  let description = '';
  if (direction === 'increasing') {
    description = `Spending is trending upward by ${Math.abs(percentChange).toFixed(1)}% over the analysis period`;
  } else if (direction === 'decreasing') {
    description = `Spending is trending downward by ${Math.abs(percentChange).toFixed(1)}% over the analysis period`;
  } else {
    description = 'Spending has been relatively stable over the analysis period';
  }
  
  return {
    direction,
    strength,
    percentChange: Math.round(percentChange * 100) / 100,
    description,
  };
}

// =============================================================================
// MAIN FORECAST SERVICE
// =============================================================================

export class ForecastService {
  /**
   * OPTIMIZED: Fetch monthly aggregates using SQL GROUP BY instead of loading all transactions
   * Reduces memory usage from O(N) to O(months × categories)
   */
  private async fetchMonthlyAggregates(userId: string, historicalStart: Date, endDate: Date): Promise<MonthlyAggregateData> {
    const aggregates = await prisma.$queryRaw<MonthlyAggregateRow[]>`
      SELECT 
        TO_CHAR(t.occurred_at, 'YYYY-MM') as month,
        t.category_id,
        c.name as category_name,
        COALESCE(SUM(t.amount), 0)::float as total,
        COUNT(*) as count
      FROM transactions t
      LEFT JOIN categories c ON t.category_id = c.id
      WHERE t.user_id = ${userId}::uuid
        AND t.type = 'expense'
        AND t.occurred_at >= ${historicalStart}
        AND t.occurred_at < ${endDate}
      GROUP BY TO_CHAR(t.occurred_at, 'YYYY-MM'), t.category_id, c.name
      ORDER BY month ASC
    `;

    // Process aggregated data
    const monthlyTotals = new Map<string, number>();
    const categoryMonthData = new Map<string, Map<string, number>>();
    const categoryNames = new Map<string, string>();

    for (const row of aggregates) {
      const { month, category_id, category_name, total } = row;
      
      // Monthly totals
      monthlyTotals.set(month, (monthlyTotals.get(month) || 0) + total);
      
      // Category monthly data
      if (!categoryMonthData.has(category_id)) {
        categoryMonthData.set(category_id, new Map());
      }
      categoryMonthData.get(category_id)!.set(month, total);
      
      categoryNames.set(category_id, category_name || 'Unknown');
    }

    const sortedMonths = Array.from(monthlyTotals.keys()).sort();

    logger.debug({ 
      userId, 
      monthCount: sortedMonths.length, 
      categoryCount: categoryNames.size,
      aggregateRows: aggregates.length 
    }, 'Fetched monthly aggregates for forecast');

    return { monthlyTotals, categoryMonthData, categoryNames, sortedMonths };
  }

  /**
   * Generate enhanced forecast for next month using multiple methods
   * OPTIMIZED: Uses SQL aggregation instead of loading all transactions
   */
  async generateForecast(userId: string, targetMonth?: string): Promise<EnhancedForecastResult> {
    const now = new Date();
    let periodStart: Date;
    let periodEnd: Date;
    let targetMonthNumber: number;

    if (targetMonth) {
      const [year, month] = targetMonth.split('-').map(Number);
      periodStart = new Date(year, month - 1, 1);
      periodEnd = new Date(year, month, 0);
      targetMonthNumber = month;
    } else {
      // Next month
      periodStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      periodEnd = new Date(now.getFullYear(), now.getMonth() + 2, 0);
      targetMonthNumber = periodStart.getMonth() + 1;
    }

    // Get historical data (up to 12 months) using optimized SQL aggregation
    const historicalStart = new Date(now.getFullYear() - 1, now.getMonth(), 1);
    
    // OPTIMIZED: Use SQL GROUP BY instead of loading all transactions
    const { monthlyTotals, categoryMonthData, categoryNames, sortedMonths } = 
      await this.fetchMonthlyAggregates(userId, historicalStart, now);

    // Convert to array for forecasting methods
    const monthlyValues = sortedMonths.map(m => monthlyTotals.get(m) || 0);

    // Apply multiple forecasting methods
    const methodResults: MethodResult[] = [];
    
    // 1. Simple Moving Average (3-month)
    const sma3 = simpleMovingAverage(monthlyValues, 3);
    methodResults.push({ method: 'SMA-3', prediction: sma3, weight: 0.2 });
    
    // 2. Simple Moving Average (6-month)
    const sma6 = simpleMovingAverage(monthlyValues, 6);
    methodResults.push({ method: 'SMA-6', prediction: sma6, weight: 0.15 });
    
    // 3. Exponential Moving Average
    const ema = exponentialMovingAverage(monthlyValues, 0.3);
    methodResults.push({ method: 'EMA', prediction: ema, weight: 0.25 });
    
    // 4. Weighted Moving Average
    const wma = weightedMovingAverage(monthlyValues, 4);
    methodResults.push({ method: 'WMA', prediction: wma, weight: 0.2 });
    
    // 5. Linear Regression
    const lr = linearRegression(monthlyValues);
    methodResults.push({ method: 'LinearRegression', prediction: lr, weight: 0.15 });
    
    // 6. Seasonal Naive (if enough data)
    const seasonal = seasonalNaive(monthlyTotals, targetMonthNumber);
    if (seasonal.confidence > 0) {
      methodResults.push({ method: 'SeasonalNaive', prediction: seasonal, weight: 0.05 });
    }

    // Ensemble prediction
    const ensemble = ensembleForecast(methodResults);
    
    // Trend analysis
    const trend = analyzeTrend(monthlyValues);

    // Per-category forecasts
    const byCategory: CategoryForecast[] = [];
    
    for (const [categoryId, monthMap] of categoryMonthData) {
      const categoryValues = sortedMonths
        .filter(m => monthMap.has(m))
        .map(m => monthMap.get(m) || 0);
      
      if (categoryValues.length === 0) continue;
      
      // Use EMA for category-level (more responsive to changes)
      const categoryEma = exponentialMovingAverage(categoryValues, 0.35);
      const categorySma = simpleMovingAverage(categoryValues, 3);
      
      // Simple ensemble of EMA and SMA for categories
      const categoryPrediction = (categoryEma.value * 0.6 + categorySma.value * 0.4);
      const categoryConfidence = (categoryEma.confidence * 0.6 + categorySma.confidence * 0.4);
      
      const avg = categoryValues.reduce((a, b) => a + b, 0) / categoryValues.length;
      const categoryTrend = analyzeTrend(categoryValues);
      
      byCategory.push({
        categoryId,
        categoryName: categoryNames.get(categoryId) || 'Unknown',
        predicted: Math.round(categoryPrediction * 100) / 100,
        confidence: Math.round(categoryConfidence * 100) / 100,
        trend: categoryTrend.direction,
        historicalAvg: Math.round(avg * 100) / 100,
        lowerBound: Math.round(Math.max(0, categoryPrediction * 0.8) * 100) / 100,
        upperBound: Math.round(categoryPrediction * 1.2 * 100) / 100,
      });
    }

    // Sort by predicted amount
    byCategory.sort((a, b) => b.predicted - a.predicted);

    // Calculate data quality metrics
    const dataMonths = monthlyTotals.size;
    const lowConfidence = dataMonths < MIN_MONTHS_FOR_CONFIDENCE;
    
    // Comparison data
    const lastMonth = sortedMonths[sortedMonths.length - 1];
    const lastMonthValue = monthlyTotals.get(lastMonth) || 0;
    
    // Same month last year
    const lastYearMonth = `${parseInt(sortedMonths[0]?.slice(0, 4) || '2025') - 1}-${String(targetMonthNumber).padStart(2, '0')}`;
    const sameMonthLastYear = monthlyTotals.get(lastYearMonth);

    // Build result
    const result: EnhancedForecastResult = {
      id: '', // Will be set after save
      periodStart,
      periodEnd,
      method: 'ensemble',
      totalPredicted: Math.round(ensemble.value * 100) / 100,
      confidence: Math.round(ensemble.confidence * 100) / 100,
      confidenceInterval: {
        lower: Math.round(ensemble.lowerBound * 100) / 100,
        upper: Math.round(ensemble.upperBound * 100) / 100,
      },
      lowConfidence,
      byCategory,
      trend,
      methodResults,
      vsLastMonth: lastMonthValue > 0 ? {
        amount: Math.round((ensemble.value - lastMonthValue) * 100) / 100,
        percentChange: Math.round(((ensemble.value - lastMonthValue) / lastMonthValue) * 100 * 100) / 100,
      } : undefined,
      vsSameMonthLastYear: sameMonthLastYear ? {
        amount: Math.round((ensemble.value - sameMonthLastYear) * 100) / 100,
        percentChange: Math.round(((ensemble.value - sameMonthLastYear) / sameMonthLastYear) * 100 * 100) / 100,
      } : undefined,
      dataQuality: {
        monthsOfData: dataMonths,
        completeness: Math.min(1, dataMonths / FORECAST_HISTORY_MONTHS),
        recency: sortedMonths.length > 0 ? this.calculateRecency(sortedMonths[sortedMonths.length - 1]) : 0,
      },
      createdAt: new Date(),
    };

    // Save forecast
    const forecast = await prisma.forecast.create({
      data: {
        userId,
        periodStart,
        periodEnd,
        method: 'ensemble',
        results: JSON.parse(JSON.stringify(result)),
      },
    });

    result.id = forecast.id;
    result.createdAt = forecast.createdAt;

    return result;
  }

  /**
   * Get latest forecast for user
   */
  async getLatest(userId: string): Promise<EnhancedForecastResult | null> {
    const forecast = await prisma.forecast.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    if (!forecast) {
      return null;
    }

    const results = forecast.results as unknown as EnhancedForecastResult;
    
    return {
      ...results,
      id: forecast.id,
      periodStart: forecast.periodStart,
      periodEnd: forecast.periodEnd,
      method: forecast.method,
      createdAt: forecast.createdAt,
    };
  }

  /**
   * Get forecast history for accuracy tracking
   */
  async getForecastHistory(userId: string, limit: number = 6): Promise<ForecastResult[]> {
    const forecasts = await prisma.forecast.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return forecasts.map(f => {
      const results = f.results as unknown as EnhancedForecastResult;
      return {
        id: f.id,
        periodStart: f.periodStart,
        periodEnd: f.periodEnd,
        method: f.method,
        totalPredicted: results.totalPredicted,
        confidence: results.confidence,
        lowConfidence: results.lowConfidence,
        byCategory: results.byCategory,
        createdAt: f.createdAt,
      };
    });
  }

  /**
   * Calculate forecast accuracy for a past period
   */
  async calculateAccuracy(userId: string, forecastId: string): Promise<{
    accuracy: number;
    predicted: number;
    actual: number;
    difference: number;
    percentError: number;
  } | null> {
    const forecast = await prisma.forecast.findFirst({
      where: { id: forecastId, userId },
    });

    if (!forecast) return null;

    // Get actual spending for the forecast period
    const actualSpending = await prisma.transaction.aggregate({
      where: {
        userId,
        type: 'expense',
        occurredAt: {
          gte: forecast.periodStart,
          lte: forecast.periodEnd,
        },
      },
      _sum: { amount: true },
    });

    const results = forecast.results as unknown as EnhancedForecastResult;
    const predicted = results.totalPredicted;
    const actual = actualSpending._sum.amount?.toNumber() || 0;
    const difference = predicted - actual;
    const percentError = actual > 0 ? Math.abs(difference / actual) * 100 : 0;
    const accuracy = Math.max(0, 100 - percentError);

    return {
      accuracy: Math.round(accuracy * 100) / 100,
      predicted,
      actual,
      difference: Math.round(difference * 100) / 100,
      percentError: Math.round(percentError * 100) / 100,
    };
  }

  /**
   * Calculate data recency score
   */
  private calculateRecency(lastDataMonth: string): number {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    if (lastDataMonth === currentMonth) return 1;
    
    const [lastYear, lastMonth] = lastDataMonth.split('-').map(Number);
    const monthsDiff = (now.getFullYear() - lastYear) * 12 + (now.getMonth() + 1 - lastMonth);
    
    return Math.max(0, 1 - (monthsDiff * 0.2));
  }

  /**
   * Generate multi-month forecast (e.g., next 3 months)
   */
  async generateMultiMonthForecast(
    userId: string,
    numberOfMonths: number = 3
  ): Promise<{
    months: Array<{
      month: string;
      monthName: string;
      forecast: EnhancedForecastResult;
    }>;
    totalPredicted: number;
    averageMonthly: number;
    averageConfidence: number;
    trend: TrendAnalysis;
    summary: string;
  }> {
    const now = new Date();
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    // Build target months array
    const targetMonths: Array<{ targetMonth: string; monthName: string }> = [];
    for (let i = 1; i <= numberOfMonths; i++) {
      const targetDate = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const targetMonth = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}`;
      const monthName = `${monthNames[targetDate.getMonth()]} ${targetDate.getFullYear()}`;
      targetMonths.push({ targetMonth, monthName });
    }

    // OPTIMIZED: Generate forecasts in parallel using Promise.allSettled
    const forecastPromises = targetMonths.map(async ({ targetMonth, monthName }) => {
      try {
        const forecast = await this.generateForecast(userId, targetMonth);
        return { month: targetMonth, monthName, forecast, success: true as const };
      } catch (error) {
        logger.error({ error, targetMonth }, 'Error generating forecast for month');
        return { month: targetMonth, monthName, error, success: false as const };
      }
    });

    const results = await Promise.all(forecastPromises);
    
    // Filter successful forecasts
    const forecasts = results
      .filter((r): r is { month: string; monthName: string; forecast: EnhancedForecastResult; success: true } => r.success)
      .map(r => ({ month: r.month, monthName: r.monthName, forecast: r.forecast }));

    if (forecasts.length === 0) {
      throw new Error('Unable to generate forecasts. Not enough historical data.');
    }

    let totalPredicted = 0;
    let totalConfidence = 0;
    for (const f of forecasts) {
      totalPredicted += f.forecast.totalPredicted;
      totalConfidence += f.forecast.confidence;
    }

    const averageMonthly = totalPredicted / forecasts.length;
    const averageConfidence = totalConfidence / forecasts.length;

    // Analyze trend across forecasted months
    const forecastValues = forecasts.map(f => f.forecast.totalPredicted);
    const trend = analyzeTrend(forecastValues);

    // Generate summary
    const summary = this.generateMultiMonthSummary(forecasts, totalPredicted, trend);

    return {
      months: forecasts,
      totalPredicted: Math.round(totalPredicted),
      averageMonthly: Math.round(averageMonthly),
      averageConfidence: Math.round(averageConfidence * 100) / 100,
      trend,
      summary,
    };
  }

  /**
   * Generate a summary for multi-month forecast
   */
  private generateMultiMonthSummary(
    forecasts: Array<{ month: string; monthName: string; forecast: EnhancedForecastResult }>,
    totalPredicted: number,
    trend: TrendAnalysis
  ): string {
    const monthCount = forecasts.length;
    const avgMonthly = totalPredicted / monthCount;
    
    let trendText = '';
    if (trend.direction === 'increasing') {
      trendText = `with spending expected to increase by ${Math.abs(trend.percentChange).toFixed(1)}%`;
    } else if (trend.direction === 'decreasing') {
      trendText = `with spending expected to decrease by ${Math.abs(trend.percentChange).toFixed(1)}%`;
    } else {
      trendText = 'with spending expected to remain relatively stable';
    }

    const highestMonth = forecasts.reduce((max, f) => 
      f.forecast.totalPredicted > max.forecast.totalPredicted ? f : max
    );
    const lowestMonth = forecasts.reduce((min, f) => 
      f.forecast.totalPredicted < min.forecast.totalPredicted ? f : min
    );

    return `Over the next ${monthCount} months, your predicted total spending is ₹${totalPredicted.toLocaleString()} ` +
      `(averaging ₹${Math.round(avgMonthly).toLocaleString()} per month), ${trendText}. ` +
      `${highestMonth.monthName} is expected to be the highest spending month at ₹${Math.round(highestMonth.forecast.totalPredicted).toLocaleString()}, ` +
      `while ${lowestMonth.monthName} may see lower spending at ₹${Math.round(lowestMonth.forecast.totalPredicted).toLocaleString()}.`;
  }
}

export const forecastService = new ForecastService();

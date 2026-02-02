/**
 * Forecast Agent - Data Scientist MCP Agent
 * Provides AI-powered spending forecasts with insights and recommendations
 */

import { prisma } from '../../../config/database.js';
import { forecastService } from '../../forecast/forecast.service.js';
import { seasonalityDetector, SeasonalityResult } from '../../forecast/seasonality.js';
import { anomalyDetector, AnomalyResult } from '../../forecast/anomaly.js';
import {
  ForecastAnalysis,
  ForecastInsight,
  ForecastRecommendation,
  RiskAssessment,
  RiskFactor,
  ActionPlan,
  ActionItem,
  EnhancedForecastResult,
  MultiMonthForecastAnalysis,
} from '../../forecast/forecast.schema.js';

// =============================================================================
// FORECAST AGENT CLASS
// =============================================================================

export class ForecastAgent {
  /**
   * Generate comprehensive forecast analysis with AI insights
   */
  async analyzeForecast(
    userId: string,
    options: {
      includeRecommendations?: boolean;
      includeRiskAssessment?: boolean;
      targetMonth?: string;
    } = {}
  ): Promise<ForecastAnalysis> {
    const {
      includeRecommendations = true,
      includeRiskAssessment = true,
      targetMonth,
    } = options;

    // Generate base forecast
    const forecast = await forecastService.generateForecast(userId, targetMonth);

    // Get historical data for analysis
    const historicalData = await this.getHistoricalData(userId);

    // Detect seasonality
    const seasonality = seasonalityDetector.detectSeasonality(historicalData.monthlyTotals);

    // Detect anomalies
    const anomalies = anomalyDetector.detectAnomalies(
      historicalData.monthlyTotals,
      historicalData.categoryMonthData,
      historicalData.categoryNames
    );

    // Generate insights
    const insights = this.generateInsights(forecast, seasonality, anomalies, historicalData);

    // Generate recommendations if requested
    const recommendations = includeRecommendations
      ? this.generateRecommendations(forecast, seasonality, anomalies)
      : [];

    // Generate risk assessment if requested
    const riskAssessment = includeRiskAssessment
      ? this.assessRisk(forecast, anomalies, historicalData)
      : undefined;

    // Generate action plan
    const actionPlan = includeRecommendations
      ? this.generateActionPlan(forecast, recommendations)
      : undefined;

    // Generate summary
    const summary = this.generateSummary(forecast, insights, riskAssessment);

    return {
      forecast,
      insights,
      recommendations,
      riskAssessment,
      actionPlan,
      summary,
      generatedAt: new Date(),
    };
  }

  /**
   * Get natural language explanation of forecast
   */
  async explainForecast(userId: string): Promise<string> {
    const analysis = await this.analyzeForecast(userId, {
      includeRecommendations: false,
      includeRiskAssessment: false,
    });

    const { forecast, insights } = analysis;
    const confidence = Math.round(forecast.confidence * 100);

    let explanation = `## Next Month Spending Forecast\n\n`;
    explanation += `Based on your spending history, I predict you'll spend approximately **₹${forecast.totalPredicted.toLocaleString()}** next month.\n\n`;

    // Confidence level
    if (confidence >= 80) {
      explanation += `📊 **High Confidence (${confidence}%)**: This prediction is based on consistent historical patterns.\n\n`;
    } else if (confidence >= 60) {
      explanation += `📊 **Moderate Confidence (${confidence}%)**: Your spending shows some variability.\n\n`;
    } else {
      explanation += `📊 **Lower Confidence (${confidence}%)**: Your spending patterns vary significantly, so this is a rough estimate.\n\n`;
    }

    // Confidence interval
    explanation += `**Expected Range**: ₹${forecast.confidenceInterval.lower.toLocaleString()} - ₹${forecast.confidenceInterval.upper.toLocaleString()}\n\n`;

    // Trend
    explanation += `### Trend Analysis\n`;
    explanation += `${forecast.trend.description}\n\n`;

    // Top categories
    explanation += `### Top Predicted Categories\n`;
    for (const cat of forecast.byCategory.slice(0, 5)) {
      const trendIcon = cat.trend === 'increasing' ? '📈' : cat.trend === 'decreasing' ? '📉' : '➡️';
      explanation += `- **${cat.categoryName}**: ₹${cat.predicted.toLocaleString()} ${trendIcon}\n`;
    }
    explanation += `\n`;

    // Comparisons
    if (forecast.vsLastMonth) {
      const direction = forecast.vsLastMonth.amount > 0 ? 'more' : 'less';
      explanation += `### Compared to Last Month\n`;
      explanation += `This is **₹${Math.abs(forecast.vsLastMonth.amount).toLocaleString()} ${direction}** (${forecast.vsLastMonth.percentChange > 0 ? '+' : ''}${forecast.vsLastMonth.percentChange}%)\n\n`;
    }

    // Key insights
    if (insights.length > 0) {
      explanation += `### Key Insights\n`;
      for (const insight of insights.slice(0, 3)) {
        explanation += `- ${insight.description}\n`;
      }
    }

    return explanation;
  }

  /**
   * Analyze multi-month forecast (e.g., next 3 months)
   */
  async analyzeMultiMonthForecast(
    userId: string,
    numberOfMonths: number = 3
  ): Promise<MultiMonthForecastAnalysis> {
    // Generate multi-month forecast
    const multiMonthResult = await forecastService.generateMultiMonthForecast(userId, numberOfMonths);

    // Get historical data for analysis
    const historicalData = await this.getHistoricalData(userId);

    // Detect seasonality
    const seasonality = seasonalityDetector.detectSeasonality(historicalData.monthlyTotals);

    // Generate insights based on multi-month forecast
    const insights = this.generateMultiMonthInsights(multiMonthResult, seasonality);

    // Generate recommendations
    const recommendations = this.generateMultiMonthRecommendations(multiMonthResult);

    // Risk assessment
    const riskAssessment = this.assessMultiMonthRisk(multiMonthResult, historicalData);

    return {
      monthlyForecasts: multiMonthResult.months,
      totalPredicted: multiMonthResult.totalPredicted,
      averageMonthly: multiMonthResult.averageMonthly,
      averageConfidence: multiMonthResult.averageConfidence,
      trend: multiMonthResult.trend,
      insights,
      recommendations,
      riskAssessment,
      summary: multiMonthResult.summary,
      generatedAt: new Date(),
    };
  }

  /**
   * Get natural language explanation of multi-month forecast
   */
  async explainMultiMonthForecast(userId: string, numberOfMonths: number = 3): Promise<string> {
    const analysis = await this.analyzeMultiMonthForecast(userId, numberOfMonths);
    const avgConfidence = Math.round(analysis.averageConfidence * 100);

    let explanation = `## ${numberOfMonths}-Month Spending Forecast\n\n`;
    explanation += `${analysis.summary}\n\n`;

    // Confidence level
    if (avgConfidence >= 80) {
      explanation += `📊 **High Confidence (${avgConfidence}%)**: These predictions are based on consistent historical patterns.\n\n`;
    } else if (avgConfidence >= 60) {
      explanation += `📊 **Moderate Confidence (${avgConfidence}%)**: Your spending shows some variability.\n\n`;
    } else {
      explanation += `📊 **Lower Confidence (${avgConfidence}%)**: Your spending patterns vary significantly.\n\n`;
    }

    // Monthly breakdown
    explanation += `### Monthly Breakdown\n\n`;
    explanation += `| Month | Predicted | Confidence | Trend |\n`;
    explanation += `|-------|-----------|------------|-------|\n`;
    
    for (const month of analysis.monthlyForecasts) {
      const trendIcon = month.forecast.trend.direction === 'increasing' ? '📈' : 
                        month.forecast.trend.direction === 'decreasing' ? '📉' : '➡️';
      explanation += `| ${month.monthName} | ₹${month.forecast.totalPredicted.toLocaleString()} | ${Math.round(month.forecast.confidence * 100)}% | ${trendIcon} |\n`;
    }
    explanation += `\n`;

    // Totals
    explanation += `### Summary\n`;
    explanation += `- **Total Predicted**: ₹${analysis.totalPredicted.toLocaleString()}\n`;
    explanation += `- **Average Monthly**: ₹${analysis.averageMonthly.toLocaleString()}\n`;
    explanation += `- **Trend**: ${analysis.trend.description}\n\n`;

    // Key insights
    if (analysis.insights.length > 0) {
      explanation += `### Key Insights\n`;
      for (const insight of analysis.insights.slice(0, 4)) {
        const impactIcon = insight.impact === 'high' ? '🔴' : insight.impact === 'medium' ? '🟡' : '🟢';
        explanation += `- ${impactIcon} ${insight.description}\n`;
      }
      explanation += `\n`;
    }

    // Recommendations
    if (analysis.recommendations.length > 0) {
      explanation += `### Recommendations\n`;
      for (const rec of analysis.recommendations.slice(0, 3)) {
        explanation += `- **${rec.title}**: ${rec.description}`;
        if (rec.potentialSavings) {
          explanation += ` (Potential savings: ₹${rec.potentialSavings.toLocaleString()})`;
        }
        explanation += `\n`;
      }
    }

    return explanation;
  }

  /**
   * Generate insights for multi-month forecast
   */
  private generateMultiMonthInsights(
    forecast: {
      months: Array<{ month: string; monthName: string; forecast: EnhancedForecastResult }>;
      totalPredicted: number;
      averageMonthly: number;
      trend: { direction: string; percentChange: number; description: string };
    },
    seasonality: SeasonalityResult
  ): ForecastInsight[] {
    const insights: ForecastInsight[] = [];

    // Trend insight
    if (forecast.trend.direction !== 'stable') {
      insights.push({
        type: 'trend',
        title: `${forecast.trend.direction === 'increasing' ? 'Rising' : 'Falling'} Spending Trend`,
        description: forecast.trend.description,
        impact: Math.abs(forecast.trend.percentChange) > 15 ? 'high' : 'medium',
      });
    }

    // Find highest and lowest months
    const highest = forecast.months.reduce((max, m) => 
      m.forecast.totalPredicted > max.forecast.totalPredicted ? m : max
    );
    const lowest = forecast.months.reduce((min, m) => 
      m.forecast.totalPredicted < min.forecast.totalPredicted ? m : min
    );

    if (highest.monthName !== lowest.monthName) {
      const diff = highest.forecast.totalPredicted - lowest.forecast.totalPredicted;
      const percentDiff = (diff / lowest.forecast.totalPredicted) * 100;

      insights.push({
        type: 'comparison',
        title: 'Monthly Variation',
        description: `${highest.monthName} is expected to be ${percentDiff.toFixed(0)}% higher than ${lowest.monthName}`,
        impact: percentDiff > 20 ? 'high' : 'medium',
      });
    }

    // Seasonality insight
    if (seasonality.hasSeasonality) {
      insights.push({
        type: 'seasonality',
        title: 'Seasonal Pattern Detected',
        description: seasonality.description,
        impact: 'medium',
      });
    }

    // Total spending insight
    const monthlyAvg = forecast.averageMonthly;
    insights.push({
      type: 'category',
      title: 'Planning Ahead',
      description: `Budget approximately ₹${monthlyAvg.toLocaleString()} per month for the next ${forecast.months.length} months`,
      impact: 'low',
    });

    return insights;
  }

  /**
   * Generate recommendations for multi-month forecast
   */
  private generateMultiMonthRecommendations(
    forecast: {
      months: Array<{ month: string; monthName: string; forecast: EnhancedForecastResult }>;
      totalPredicted: number;
      averageMonthly: number;
      trend: { direction: string; percentChange: number };
    }
  ): ForecastRecommendation[] {
    const recommendations: ForecastRecommendation[] = [];

    // Savings recommendation
    const targetSavings = Math.round(forecast.totalPredicted * 0.1);
    recommendations.push({
      id: 'multi-savings',
      category: 'Overall',
      title: 'Set Aside Savings',
      description: `Aim to save 10% of your predicted spending over the next ${forecast.months.length} months`,
      potentialSavings: targetSavings,
      priority: 'high',
      actionType: 'plan',
    });

    // Budget cushion recommendation
    const highestMonth = forecast.months.reduce((max, m) => 
      m.forecast.totalPredicted > max.forecast.totalPredicted ? m : max
    );
    recommendations.push({
      id: 'multi-buffer',
      category: 'Planning',
      title: 'Build a Buffer',
      description: `${highestMonth.monthName} shows higher expected spending. Consider setting aside extra funds beforehand`,
      priority: 'medium',
      actionType: 'plan',
    });

    // Trend-based recommendation
    if (forecast.trend.direction === 'increasing') {
      recommendations.push({
        id: 'multi-trend',
        category: 'Trend Management',
        title: 'Monitor Rising Expenses',
        description: 'Your spending is trending upward. Review discretionary expenses to maintain control',
        priority: 'high',
        actionType: 'monitor',
      });
    }

    // Category-specific recommendations based on all months
    const categoryTotals = new Map<string, { total: number; name: string }>();
    for (const month of forecast.months) {
      for (const cat of month.forecast.byCategory) {
        const existing = categoryTotals.get(cat.categoryId) || { total: 0, name: cat.categoryName };
        existing.total += cat.predicted;
        categoryTotals.set(cat.categoryId, existing);
      }
    }

    const sortedCategories = Array.from(categoryTotals.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 2);

    for (const [_catId, data] of sortedCategories) {
      const potentialSavings = Math.round(data.total * 0.1);
      recommendations.push({
        id: `multi-cat-${data.name.toLowerCase().replace(/\s+/g, '-')}`,
        category: data.name,
        title: `Optimize ${data.name} Spending`,
        description: `This category accounts for ₹${data.total.toLocaleString()} over the forecast period. Consider ways to reduce`,
        potentialSavings,
        priority: 'medium',
        actionType: 'reduce',
      });
    }

    return recommendations;
  }

  /**
   * Assess risk for multi-month forecast
   */
  private assessMultiMonthRisk(
    forecast: {
      months: Array<{ month: string; monthName: string; forecast: EnhancedForecastResult }>;
      totalPredicted: number;
      averageMonthly: number;
      averageConfidence: number;
      trend: { direction: string; percentChange: number };
    },
    _historicalData: {
      monthlyTotals: Map<string, number>;
      categoryMonthData: Map<string, Map<string, number>>;
      categoryNames: Map<string, string>;
    }
  ): RiskAssessment {
    const factors: RiskFactor[] = [];
    let riskScore = 0;

    // Confidence risk
    if (forecast.averageConfidence < 0.6) {
      factors.push({
        type: 'volatility',
        severity: 'medium',
        description: 'Forecast confidence is moderate - actual spending may vary significantly',
      });
      riskScore += 20;
    }

    // Trend risk
    if (forecast.trend.direction === 'increasing' && forecast.trend.percentChange > 10) {
      factors.push({
        type: 'trend',
        severity: 'high',
        description: `Spending is trending up ${forecast.trend.percentChange.toFixed(1)}% - may exceed budget`,
      });
      riskScore += 30;
    }

    // Monthly variance risk
    const monthlyAmounts = forecast.months.map(m => m.forecast.totalPredicted);
    const avgAmount = forecast.averageMonthly;
    const maxVariance = Math.max(...monthlyAmounts.map(a => Math.abs(a - avgAmount) / avgAmount));
    
    if (maxVariance > 0.2) {
      factors.push({
        type: 'volatility',
        severity: 'medium',
        description: 'Significant variation between months - plan for higher spending months',
      });
      riskScore += 15;
    }

    // Total spending risk
    const totalQuarterlyBudget = forecast.totalPredicted;
    if (totalQuarterlyBudget > avgAmount * forecast.months.length * 1.1) {
      factors.push({
        type: 'overspending',
        severity: 'medium',
        description: 'Total predicted spending is higher than typical - review major expenses',
        affectedAmount: totalQuarterlyBudget,
      });
      riskScore += 20;
    }

    // Determine overall risk
    let overallRisk: 'high' | 'medium' | 'low' = 'low';
    if (riskScore >= 50) overallRisk = 'high';
    else if (riskScore >= 25) overallRisk = 'medium';

    return {
      overallRisk,
      riskScore: Math.min(100, riskScore),
      factors,
      summary: this.generateMultiMonthRiskSummary(overallRisk, factors, forecast.months.length),
    };
  }

  /**
   * Generate risk summary for multi-month forecast
   */
  private generateMultiMonthRiskSummary(
    overallRisk: 'high' | 'medium' | 'low',
    factors: RiskFactor[],
    monthCount: number
  ): string {
    if (overallRisk === 'low') {
      return `Your ${monthCount}-month spending forecast shows low risk with stable patterns and good predictability.`;
    } else if (overallRisk === 'medium') {
      const mainIssue = factors[0]?.description || 'some variability in spending patterns';
      return `Moderate risk detected in your ${monthCount}-month forecast. Main concern: ${mainIssue}. Monitor spending closely.`;
    } else {
      const issues = factors.slice(0, 2).map(f => f.description).join('; ');
      return `Higher risk detected in your ${monthCount}-month forecast. Key issues: ${issues}. Consider reviewing your budget and expenses.`;
    }
  }

  /**
   * Get budget recommendation based on forecast
   */
  async getBudgetRecommendation(userId: string): Promise<{
    recommendedBudget: number;
    byCategory: { category: string; budget: number; reason: string }[];
    savingsTarget: number;
    summary: string;
  }> {
    const forecast = await forecastService.generateForecast(userId);
    
    // Recommend 10% below forecast for savings
    const recommendedBudget = Math.round(forecast.totalPredicted * 0.9);
    const savingsTarget = Math.round(forecast.totalPredicted * 0.1);

    const byCategory = forecast.byCategory.slice(0, 6).map(cat => {
      let reduction = 0.1; // Default 10% reduction
      let reason = 'Standard budget allocation';

      if (cat.trend === 'increasing') {
        reduction = 0.15;
        reason = 'Trending up - consider reducing to curb growth';
      } else if (cat.trend === 'decreasing') {
        reduction = 0.05;
        reason = 'Already trending down - maintain momentum';
      }

      return {
        category: cat.categoryName,
        budget: Math.round(cat.predicted * (1 - reduction)),
        reason,
      };
    });

    const summary = `Based on your forecast of ₹${forecast.totalPredicted.toLocaleString()}, I recommend a budget of ₹${recommendedBudget.toLocaleString()} to achieve savings of ₹${savingsTarget.toLocaleString()} (10% of predicted spending).`;

    return {
      recommendedBudget,
      byCategory,
      savingsTarget,
      summary,
    };
  }

  /**
   * Compare forecast with actual spending (for past periods)
   */
  async compareForecastActual(
    userId: string,
    forecastId: string
  ): Promise<{
    accuracy: number;
    predicted: number;
    actual: number;
    difference: number;
    insights: string[];
  } | null> {
    const accuracy = await forecastService.calculateAccuracy(userId, forecastId);
    
    if (!accuracy) return null;

    const insights: string[] = [];
    
    if (accuracy.accuracy >= 90) {
      insights.push('Excellent forecast accuracy! Your spending patterns are highly predictable.');
    } else if (accuracy.accuracy >= 75) {
      insights.push('Good forecast accuracy. The prediction was close to actual spending.');
    } else if (accuracy.accuracy >= 50) {
      insights.push('Moderate accuracy. Some unexpected expenses or changes occurred.');
    } else {
      insights.push('Lower accuracy. Significant deviation from predicted spending.');
    }

    if (accuracy.difference > 0) {
      insights.push(`You spent ₹${Math.abs(accuracy.difference).toLocaleString()} less than predicted.`);
    } else {
      insights.push(`You spent ₹${Math.abs(accuracy.difference).toLocaleString()} more than predicted.`);
    }

    return {
      ...accuracy,
      insights,
    };
  }

  // ==========================================================================
  // PRIVATE METHODS
  // ==========================================================================

  /**
   * Get historical spending data for analysis
   */
  private async getHistoricalData(userId: string): Promise<{
    monthlyTotals: Map<string, number>;
    categoryMonthData: Map<string, Map<string, number>>;
    categoryNames: Map<string, string>;
    transactions: Array<{ amount: number; categoryId: string; occurredAt: Date }>;
  }> {
    const now = new Date();
    const historicalStart = new Date(now.getFullYear() - 1, now.getMonth(), 1);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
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
      orderBy: { occurredAt: 'asc' },
    });

    const monthlyTotals = new Map<string, number>();
    const categoryMonthData = new Map<string, Map<string, number>>();
    const categoryNames = new Map<string, string>();

    for (const tx of transactions) {
      const monthKey = tx.occurredAt.toISOString().slice(0, 7);
      const amount = tx.amount.toNumber();
      
      // Monthly totals
      monthlyTotals.set(monthKey, (monthlyTotals.get(monthKey) || 0) + amount);
      
      // Category monthly data
      if (!categoryMonthData.has(tx.categoryId)) {
        categoryMonthData.set(tx.categoryId, new Map());
      }
      const categoryMonth = categoryMonthData.get(tx.categoryId)!;
      categoryMonth.set(monthKey, (categoryMonth.get(monthKey) || 0) + amount);
      
      categoryNames.set(tx.categoryId, tx.category?.name || 'Unknown');
    }

    return {
      monthlyTotals,
      categoryMonthData,
      categoryNames,
      transactions: transactions.map(t => ({
        amount: t.amount.toNumber(),
        categoryId: t.categoryId,
        occurredAt: t.occurredAt,
      })),
    };
  }

  /**
   * Generate insights from forecast data
   */
  private generateInsights(
    forecast: EnhancedForecastResult,
    seasonality: SeasonalityResult,
    anomalies: AnomalyResult,
    _historicalData: { monthlyTotals: Map<string, number> }
  ): ForecastInsight[] {
    const insights: ForecastInsight[] = [];

    // Trend insight
    if (forecast.trend.direction !== 'stable') {
      insights.push({
        type: 'trend',
        title: `${forecast.trend.direction === 'increasing' ? '📈 Rising' : '📉 Falling'} Spending Trend`,
        description: forecast.trend.description,
        impact: forecast.trend.strength > 0.5 ? 'high' : 'medium',
        data: { percentChange: forecast.trend.percentChange },
      });
    }

    // Seasonality insight
    if (seasonality.hasSeasonality) {
      insights.push({
        type: 'seasonality',
        title: '📅 Seasonal Pattern Detected',
        description: seasonality.description,
        impact: seasonality.strength > 0.5 ? 'medium' : 'low',
        data: {
          period: seasonality.period,
          peakPeriods: seasonality.peakPeriods,
          lowPeriods: seasonality.lowPeriods,
        },
      });
    }

    // Anomaly insights
    if (anomalies.hasSignificantAnomalies) {
      const highAnomalies = anomalies.anomalies.filter(a => a.severity === 'high');
      if (highAnomalies.length > 0) {
        insights.push({
          type: 'anomaly',
          title: '⚠️ Unusual Spending Detected',
          description: `${highAnomalies.length} significant spending anomalies found in recent history`,
          impact: 'high',
          data: { count: highAnomalies.length, anomalies: highAnomalies.slice(0, 3) },
        });
      }
    }

    // Category insights
    const topCategories = forecast.byCategory.slice(0, 3);
    const increasingCategories = topCategories.filter(c => c.trend === 'increasing');
    if (increasingCategories.length > 0) {
      insights.push({
        type: 'category',
        title: '📊 Categories to Watch',
        description: `${increasingCategories.map(c => c.categoryName).join(', ')} showing increasing trends`,
        impact: 'medium',
        data: { categories: increasingCategories },
      });
    }

    // Comparison insight
    if (forecast.vsLastMonth) {
      const change = forecast.vsLastMonth.percentChange;
      if (Math.abs(change) > 10) {
        insights.push({
          type: 'comparison',
          title: change > 0 ? '📈 Higher Than Last Month' : '📉 Lower Than Last Month',
          description: `Predicted spending is ${Math.abs(change).toFixed(0)}% ${change > 0 ? 'higher' : 'lower'} than last month`,
          impact: Math.abs(change) > 20 ? 'high' : 'medium',
          data: forecast.vsLastMonth,
        });
      }
    }

    // Data quality insight
    if (forecast.lowConfidence) {
      insights.push({
        type: 'risk',
        title: '📊 Limited Data Available',
        description: 'Forecast confidence is lower due to limited spending history. Continue tracking for more accurate predictions.',
        impact: 'medium',
        data: { dataQuality: forecast.dataQuality },
      });
    }

    return insights;
  }

  /**
   * Generate recommendations based on forecast
   */
  private generateRecommendations(
    forecast: EnhancedForecastResult,
    seasonality: SeasonalityResult,
    _anomalies: AnomalyResult
  ): ForecastRecommendation[] {
    const recommendations: ForecastRecommendation[] = [];
    let recId = 0;

    // Recommendations for increasing categories
    for (const category of forecast.byCategory) {
      if (category.trend === 'increasing' && category.predicted > category.historicalAvg * 1.1) {
        const potentialSavings = Math.round((category.predicted - category.historicalAvg) * 0.5);
        recommendations.push({
          id: `rec-${++recId}`,
          category: category.categoryName,
          title: `Review ${category.categoryName} Spending`,
          description: `This category is trending up. Consider reviewing recent expenses to identify areas for reduction.`,
          potentialSavings,
          priority: potentialSavings > 1000 ? 'high' : potentialSavings > 500 ? 'medium' : 'low',
          actionType: 'reduce',
        });
      }
    }

    // High spending categories
    const totalPredicted = forecast.totalPredicted;
    for (const category of forecast.byCategory.slice(0, 3)) {
      const percentage = (category.predicted / totalPredicted) * 100;
      if (percentage > 30) {
        recommendations.push({
          id: `rec-${++recId}`,
          category: category.categoryName,
          title: `Major Expense: ${category.categoryName}`,
          description: `This category represents ${percentage.toFixed(0)}% of your spending. Look for ways to optimize.`,
          potentialSavings: Math.round(category.predicted * 0.1),
          priority: 'medium',
          actionType: 'monitor',
        });
      }
    }

    // Seasonal recommendations
    if (seasonality.hasSeasonality && seasonality.peakPeriods.length > 0) {
      const now = new Date();
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      const nextMonthName = nextMonth.toLocaleString('default', { month: 'long' });
      
      if (seasonality.peakPeriods.includes(nextMonthName)) {
        recommendations.push({
          id: `rec-${++recId}`,
          category: 'Overall',
          title: 'Prepare for High Spending Month',
          description: `${nextMonthName} is typically a high spending month for you. Plan accordingly.`,
          priority: 'high',
          actionType: 'plan',
        });
      }
    }

    // Budget maintenance recommendation
    if (forecast.trend.direction === 'stable') {
      recommendations.push({
        id: `rec-${++recId}`,
        category: 'Overall',
        title: 'Maintain Current Budget',
        description: 'Your spending is stable. Continue with your current budgeting approach.',
        priority: 'low',
        actionType: 'maintain',
      });
    }

    // Sort by priority
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    recommendations.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

    return recommendations.slice(0, 6);
  }

  /**
   * Assess risk based on forecast and history
   */
  private assessRisk(
    forecast: EnhancedForecastResult,
    anomalies: AnomalyResult,
    historicalData: { monthlyTotals: Map<string, number> }
  ): RiskAssessment {
    const factors: RiskFactor[] = [];
    let riskScore = 0;

    // Check for overspending trend
    if (forecast.trend.direction === 'increasing' && forecast.trend.percentChange > 10) {
      factors.push({
        type: 'trend',
        severity: forecast.trend.percentChange > 20 ? 'high' : 'medium',
        description: `Spending increasing by ${forecast.trend.percentChange.toFixed(0)}% over recent months`,
      });
      riskScore += forecast.trend.percentChange > 20 ? 30 : 15;
    }

    // Check volatility
    const values = Array.from(historicalData.monthlyTotals.values());
    if (values.length >= 3) {
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
      const cv = mean > 0 ? Math.sqrt(variance) / mean : 0;
      
      if (cv > 0.3) {
        factors.push({
          type: 'volatility',
          severity: cv > 0.5 ? 'high' : 'medium',
          description: `High spending volatility (${(cv * 100).toFixed(0)}% coefficient of variation)`,
        });
        riskScore += cv > 0.5 ? 25 : 15;
      }
    }

    // Check for recent anomalies
    if (anomalies.hasSignificantAnomalies) {
      const highAnomalies = anomalies.anomalies.filter(a => a.severity === 'high');
      if (highAnomalies.length > 0) {
        factors.push({
          type: 'overspending',
          severity: 'high',
          description: `${highAnomalies.length} significant spending spikes detected`,
          affectedAmount: anomalies.totalAnomalousAmount,
        });
        riskScore += 20 * highAnomalies.length;
      }
    }

    // Check category spikes
    for (const category of forecast.byCategory.slice(0, 5)) {
      if (category.trend === 'increasing' && category.predicted > category.historicalAvg * 1.3) {
        factors.push({
          type: 'category_spike',
          severity: 'medium',
          description: `${category.categoryName} significantly above historical average`,
          category: category.categoryName,
          affectedAmount: category.predicted - category.historicalAvg,
        });
        riskScore += 10;
      }
    }

    // Determine overall risk level
    let overallRisk: 'high' | 'medium' | 'low' = 'low';
    if (riskScore >= 50) overallRisk = 'high';
    else if (riskScore >= 25) overallRisk = 'medium';

    const summary = this.generateRiskSummary(overallRisk, factors);

    return {
      overallRisk,
      riskScore: Math.min(100, riskScore),
      factors,
      summary,
    };
  }

  /**
   * Generate action plan
   */
  private generateActionPlan(
    forecast: EnhancedForecastResult,
    recommendations: ForecastRecommendation[]
  ): ActionPlan {
    const items: ActionItem[] = [];
    let itemId = 0;

    // Convert high priority recommendations to action items
    for (const rec of recommendations.filter(r => r.priority === 'high')) {
      items.push({
        id: `action-${++itemId}`,
        title: rec.title,
        description: rec.description,
        category: rec.category,
        targetSavings: rec.potentialSavings,
        priority: 'high',
      });
    }

    // Add specific category actions
    for (const category of forecast.byCategory.slice(0, 3)) {
      if (category.trend === 'increasing') {
        items.push({
          id: `action-${++itemId}`,
          title: `Track ${category.categoryName} daily`,
          description: `Monitor daily spending in ${category.categoryName} to identify patterns`,
          category: category.categoryName,
          priority: 'medium',
        });
      }
    }

    // Calculate budgets
    const totalTargetSavings = items.reduce((sum, i) => sum + (i.targetSavings || 0), 0);
    const adjustedBudget = forecast.totalPredicted - totalTargetSavings;
    const weeklyBudget = Math.round(adjustedBudget / 4);
    const dailyBudget = Math.round(adjustedBudget / 30);

    const summary = `To achieve your savings goals, aim for a weekly budget of ₹${weeklyBudget.toLocaleString()} (₹${dailyBudget.toLocaleString()}/day). Focus on the ${items.length} action items to save up to ₹${totalTargetSavings.toLocaleString()}.`;

    return {
      totalTargetSavings,
      items: items.slice(0, 5),
      weeklyBudget,
      dailyBudget,
      summary,
    };
  }

  /**
   * Generate risk summary
   */
  private generateRiskSummary(overallRisk: string, factors: RiskFactor[]): string {
    if (factors.length === 0) {
      return 'No significant financial risks identified. Your spending patterns appear stable and manageable.';
    }

    let summary = '';
    if (overallRisk === 'high') {
      summary = '⚠️ High Risk: Multiple factors indicate potential overspending issues. ';
    } else if (overallRisk === 'medium') {
      summary = '⚡ Moderate Risk: Some spending patterns warrant attention. ';
    } else {
      summary = 'ℹ️ Low Risk: Minor concerns that are worth monitoring. ';
    }

    const mainFactors = factors.slice(0, 2).map(f => f.description.toLowerCase());
    summary += `Key concerns: ${mainFactors.join('; ')}.`;

    return summary;
  }

  /**
   * Generate overall summary
   */
  private generateSummary(
    forecast: EnhancedForecastResult,
    insights: ForecastInsight[],
    riskAssessment?: RiskAssessment
  ): string {
    let summary = `## Next Month Forecast Summary\n\n`;
    summary += `**Predicted Spending**: ₹${forecast.totalPredicted.toLocaleString()}\n`;
    summary += `**Confidence**: ${(forecast.confidence * 100).toFixed(0)}%\n`;
    summary += `**Expected Range**: ₹${forecast.confidenceInterval.lower.toLocaleString()} - ₹${forecast.confidenceInterval.upper.toLocaleString()}\n\n`;

    if (insights.length > 0) {
      summary += `### Key Insights\n`;
      for (const insight of insights.slice(0, 3)) {
        summary += `- ${insight.title}: ${insight.description}\n`;
      }
      summary += '\n';
    }

    if (riskAssessment) {
      summary += `### Risk Assessment\n`;
      summary += `${riskAssessment.summary}\n`;
    }

    return summary;
  }
}

export const forecastAgent = new ForecastAgent();

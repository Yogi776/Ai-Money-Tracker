import { z } from 'zod';

// =============================================================================
// REQUEST SCHEMAS
// =============================================================================

export const runForecastSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be in YYYY-MM format').optional(),
  includeRecommendations: z.boolean().optional().default(true),
  includeRiskAssessment: z.boolean().optional().default(false),
});

export type RunForecastQuery = z.infer<typeof runForecastSchema>;

export const forecastAccuracySchema = z.object({
  forecastId: z.string().uuid(),
});

export type ForecastAccuracyQuery = z.infer<typeof forecastAccuracySchema>;

// =============================================================================
// FORECAST PREDICTION TYPES
// =============================================================================

export interface ForecastPrediction {
  value: number;
  lowerBound: number;
  upperBound: number;
  confidence: number;
}

export interface MethodResult {
  method: string;
  prediction: ForecastPrediction;
  weight: number;
}

// =============================================================================
// TREND ANALYSIS
// =============================================================================

export interface TrendAnalysis {
  direction: 'increasing' | 'decreasing' | 'stable';
  strength: number; // 0-1
  percentChange: number;
  description: string;
}

// =============================================================================
// CATEGORY FORECAST
// =============================================================================

export interface CategoryForecast {
  categoryId: string;
  categoryName: string;
  predicted: number;
  confidence: number;
  trend: 'increasing' | 'stable' | 'decreasing';
  historicalAvg: number;
  lowerBound?: number;
  upperBound?: number;
}

// =============================================================================
// DATA QUALITY
// =============================================================================

export interface DataQuality {
  monthsOfData: number;
  completeness: number; // 0-1
  recency: number; // 0-1
}

// =============================================================================
// COMPARISON DATA
// =============================================================================

export interface ComparisonData {
  amount: number;
  percentChange: number;
}

// =============================================================================
// FORECAST RESULTS
// =============================================================================

export interface ForecastResult {
  id: string;
  periodStart: Date;
  periodEnd: Date;
  method: string;
  totalPredicted: number;
  confidence: number;
  lowConfidence: boolean;
  byCategory: CategoryForecast[];
  createdAt: Date;
}

export interface EnhancedForecastResult extends ForecastResult {
  confidenceInterval: {
    lower: number;
    upper: number;
  };
  trend: TrendAnalysis;
  methodResults: MethodResult[];
  vsLastMonth?: ComparisonData;
  vsSameMonthLastYear?: ComparisonData;
  dataQuality: DataQuality;
}

// =============================================================================
// FORECAST INSIGHTS
// =============================================================================

export interface ForecastInsight {
  type: 'trend' | 'seasonality' | 'anomaly' | 'category' | 'comparison' | 'risk';
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  icon?: string;
  data?: unknown;
}

// =============================================================================
// FORECAST RECOMMENDATIONS
// =============================================================================

export interface ForecastRecommendation {
  id: string;
  category: string;
  title: string;
  description: string;
  potentialSavings?: number;
  priority: 'high' | 'medium' | 'low';
  actionType: 'reduce' | 'monitor' | 'maintain' | 'plan';
}

// =============================================================================
// RISK ASSESSMENT
// =============================================================================

export interface RiskFactor {
  type: 'overspending' | 'volatility' | 'trend' | 'category_spike';
  severity: 'high' | 'medium' | 'low';
  description: string;
  affectedAmount?: number;
  category?: string;
}

export interface RiskAssessment {
  overallRisk: 'high' | 'medium' | 'low';
  riskScore: number; // 0-100
  factors: RiskFactor[];
  summary: string;
}

// =============================================================================
// ACTION PLAN
// =============================================================================

export interface ActionItem {
  id: string;
  title: string;
  description: string;
  category?: string;
  targetSavings?: number;
  deadline?: string;
  priority: 'high' | 'medium' | 'low';
}

export interface ActionPlan {
  totalTargetSavings: number;
  items: ActionItem[];
  weeklyBudget: number;
  dailyBudget: number;
  summary: string;
}

// =============================================================================
// FULL FORECAST ANALYSIS (Agent Output)
// =============================================================================

export interface ForecastAnalysis {
  forecast: EnhancedForecastResult;
  insights: ForecastInsight[];
  recommendations: ForecastRecommendation[];
  riskAssessment?: RiskAssessment;
  actionPlan?: ActionPlan;
  summary: string;
  generatedAt: Date;
}

// =============================================================================
// MULTI-MONTH FORECAST
// =============================================================================

export interface MonthlyForecast {
  month: string; // YYYY-MM format
  monthName: string; // e.g., "February 2026"
  forecast: EnhancedForecastResult;
}

export interface MultiMonthForecastResult {
  months: MonthlyForecast[];
  totalPredicted: number;
  averageMonthly: number;
  averageConfidence: number;
  trend: TrendAnalysis;
  summary: string;
}

export interface MultiMonthForecastAnalysis {
  monthlyForecasts: MonthlyForecast[];
  totalPredicted: number;
  averageMonthly: number;
  averageConfidence: number;
  trend: TrendAnalysis;
  insights: ForecastInsight[];
  recommendations: ForecastRecommendation[];
  riskAssessment?: RiskAssessment;
  summary: string;
  generatedAt: Date;
}

// =============================================================================
// API RESPONSES
// =============================================================================

export interface ForecastResponse {
  forecast: EnhancedForecastResult;
  message: string;
}

export interface ForecastAnalysisResponse {
  analysis: ForecastAnalysis;
  message: string;
}

export interface ForecastAccuracyResponse {
  accuracy: number;
  predicted: number;
  actual: number;
  difference: number;
  percentError: number;
}

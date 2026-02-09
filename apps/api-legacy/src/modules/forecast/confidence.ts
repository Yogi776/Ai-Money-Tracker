/**
 * Enhanced Confidence Scoring Module
 * Calculates forecast confidence based on multiple factors
 */

import { MethodResult, DataQuality } from './forecast.schema.js';

// =============================================================================
// INTERFACES
// =============================================================================

export interface ConfidenceFactors {
  dataQuantity: number;      // 0-1: More data = higher confidence
  dataRecency: number;       // 0-1: Recent data = higher weight
  volatility: number;        // 0-1: Lower volatility = higher confidence
  seasonalityMatch: number;  // 0-1: Strong patterns = higher confidence
  methodAgreement: number;   // 0-1: Methods agree = higher confidence
  recurringRatio: number;    // 0-1: More recurring = more predictable
}

export interface ConfidenceResult {
  overall: number;           // 0-1: Final confidence score
  factors: ConfidenceFactors;
  level: 'high' | 'medium' | 'low' | 'very_low';
  description: string;
  recommendations: string[];
}

export interface ConfidenceInput {
  monthlyValues: number[];
  methodResults: MethodResult[];
  dataQuality: DataQuality;
  seasonalityStrength?: number;
  recurringAmount?: number;
  totalPredicted?: number;
}

// =============================================================================
// CONFIDENCE WEIGHTS
// =============================================================================

const WEIGHTS = {
  dataQuantity: 0.25,
  dataRecency: 0.15,
  volatility: 0.25,
  seasonalityMatch: 0.10,
  methodAgreement: 0.15,
  recurringRatio: 0.10,
};

// =============================================================================
// CONFIDENCE CALCULATOR CLASS
// =============================================================================

export class ConfidenceCalculator {
  /**
   * Calculate comprehensive confidence score
   */
  calculateConfidence(input: ConfidenceInput): ConfidenceResult {
    const factors = this.calculateFactors(input);
    const overall = this.combineFactors(factors);
    const level = this.getConfidenceLevel(overall);
    const description = this.generateDescription(level, factors);
    const recommendations = this.generateRecommendations(factors);

    return {
      overall: Math.round(overall * 100) / 100,
      factors,
      level,
      description,
      recommendations,
    };
  }

  /**
   * Calculate individual confidence factors
   */
  private calculateFactors(input: ConfidenceInput): ConfidenceFactors {
    const {
      monthlyValues,
      methodResults,
      dataQuality,
      seasonalityStrength = 0,
      recurringAmount = 0,
      totalPredicted = 0,
    } = input;

    return {
      dataQuantity: this.calculateDataQuantityScore(dataQuality.monthsOfData),
      dataRecency: dataQuality.recency,
      volatility: this.calculateVolatilityScore(monthlyValues),
      seasonalityMatch: seasonalityStrength,
      methodAgreement: this.calculateMethodAgreement(methodResults),
      recurringRatio: this.calculateRecurringScore(recurringAmount, totalPredicted),
    };
  }

  /**
   * Calculate data quantity score (more data = higher confidence)
   */
  private calculateDataQuantityScore(monthsOfData: number): number {
    // Ideal: 12+ months of data
    // Minimum useful: 3 months
    if (monthsOfData >= 12) return 1.0;
    if (monthsOfData >= 6) return 0.8;
    if (monthsOfData >= 3) return 0.6;
    if (monthsOfData >= 2) return 0.4;
    return 0.2;
  }

  /**
   * Calculate volatility score (lower volatility = higher confidence)
   */
  private calculateVolatilityScore(values: number[]): number {
    if (values.length < 2) return 0.3;

    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    if (mean === 0) return 0.5;

    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);
    const cv = stdDev / mean; // Coefficient of variation

    // CV < 0.1 = very stable, CV > 0.5 = very volatile
    if (cv < 0.1) return 1.0;
    if (cv < 0.2) return 0.85;
    if (cv < 0.3) return 0.7;
    if (cv < 0.4) return 0.55;
    if (cv < 0.5) return 0.4;
    return 0.25;
  }

  /**
   * Calculate method agreement score
   */
  private calculateMethodAgreement(methodResults: MethodResult[]): number {
    if (methodResults.length < 2) return 0.5;

    const predictions = methodResults.map(m => m.prediction.value);
    const mean = predictions.reduce((a, b) => a + b, 0) / predictions.length;
    
    if (mean === 0) return 0.5;

    // Calculate coefficient of variation among methods
    const variance = predictions.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / predictions.length;
    const stdDev = Math.sqrt(variance);
    const cv = stdDev / mean;

    // Lower CV = more agreement
    if (cv < 0.05) return 1.0;  // Methods agree within 5%
    if (cv < 0.10) return 0.85; // Methods agree within 10%
    if (cv < 0.15) return 0.7;  // Methods agree within 15%
    if (cv < 0.20) return 0.55; // Methods agree within 20%
    if (cv < 0.30) return 0.4;  // Methods agree within 30%
    return 0.25;
  }

  /**
   * Calculate recurring ratio score (more recurring = more predictable)
   */
  private calculateRecurringScore(recurringAmount: number, totalPredicted: number): number {
    if (totalPredicted === 0) return 0.5;
    
    const ratio = recurringAmount / totalPredicted;
    
    // Higher recurring ratio = higher confidence
    if (ratio >= 0.7) return 0.95;
    if (ratio >= 0.5) return 0.8;
    if (ratio >= 0.3) return 0.65;
    if (ratio >= 0.1) return 0.5;
    return 0.35;
  }

  /**
   * Combine factors into overall confidence score
   */
  private combineFactors(factors: ConfidenceFactors): number {
    let weighted = 0;
    let totalWeight = 0;

    for (const [key, weight] of Object.entries(WEIGHTS)) {
      const factorValue = factors[key as keyof ConfidenceFactors];
      weighted += factorValue * weight;
      totalWeight += weight;
    }

    // Normalize and apply bounds
    const raw = weighted / totalWeight;
    return Math.max(0.1, Math.min(0.95, raw));
  }

  /**
   * Get confidence level label
   */
  private getConfidenceLevel(confidence: number): 'high' | 'medium' | 'low' | 'very_low' {
    if (confidence >= 0.8) return 'high';
    if (confidence >= 0.6) return 'medium';
    if (confidence >= 0.4) return 'low';
    return 'very_low';
  }

  /**
   * Generate human-readable description
   */
  private generateDescription(level: string, _factors: ConfidenceFactors): string {
    switch (level) {
      case 'high':
        return 'High confidence forecast based on consistent historical patterns and good data quality.';
      case 'medium':
        return 'Moderate confidence forecast. Some variability in spending patterns affects precision.';
      case 'low':
        return 'Lower confidence forecast due to limited data or high spending variability.';
      case 'very_low':
        return 'Limited confidence. More spending history is needed for accurate predictions.';
      default:
        return 'Forecast confidence calculated based on available data.';
    }
  }

  /**
   * Generate recommendations to improve forecast accuracy
   */
  private generateRecommendations(factors: ConfidenceFactors): string[] {
    const recommendations: string[] = [];

    if (factors.dataQuantity < 0.6) {
      recommendations.push('Continue tracking expenses to build more historical data for better predictions.');
    }

    if (factors.dataRecency < 0.7) {
      recommendations.push('Ensure recent transactions are up to date for more accurate forecasts.');
    }

    if (factors.volatility < 0.5) {
      recommendations.push('Your spending varies significantly. Consider setting up a consistent budget.');
    }

    if (factors.methodAgreement < 0.6) {
      recommendations.push('Different prediction methods show varying results. Monitor actual spending closely.');
    }

    if (factors.recurringRatio < 0.3) {
      recommendations.push('Setting up recurring transactions for fixed expenses will improve forecast accuracy.');
    }

    // Always add a general recommendation if we have few
    if (recommendations.length === 0) {
      recommendations.push('Your spending patterns are predictable. Continue with your current tracking habits.');
    }

    return recommendations.slice(0, 3);
  }

  /**
   * Calculate confidence interval multiplier
   */
  calculateIntervalMultiplier(confidence: number): number {
    // Higher confidence = narrower interval
    // Lower confidence = wider interval
    if (confidence >= 0.8) return 0.1;  // ±10%
    if (confidence >= 0.6) return 0.15; // ±15%
    if (confidence >= 0.4) return 0.25; // ±25%
    return 0.35; // ±35%
  }

  /**
   * Generate confidence intervals for a prediction
   */
  generateConfidenceIntervals(
    predicted: number,
    confidence: number
  ): {
    p50: { lower: number; upper: number };
    p80: { lower: number; upper: number };
    p95: { lower: number; upper: number };
  } {
    const baseMultiplier = this.calculateIntervalMultiplier(confidence);
    
    return {
      p50: {
        lower: Math.round(predicted * (1 - baseMultiplier * 0.5) * 100) / 100,
        upper: Math.round(predicted * (1 + baseMultiplier * 0.5) * 100) / 100,
      },
      p80: {
        lower: Math.round(predicted * (1 - baseMultiplier) * 100) / 100,
        upper: Math.round(predicted * (1 + baseMultiplier) * 100) / 100,
      },
      p95: {
        lower: Math.round(predicted * (1 - baseMultiplier * 1.5) * 100) / 100,
        upper: Math.round(predicted * (1 + baseMultiplier * 1.5) * 100) / 100,
      },
    };
  }
}

export const confidenceCalculator = new ConfidenceCalculator();

/**
 * Seasonality Detection Module
 * Detects periodic patterns in spending data using autocorrelation analysis
 */

// =============================================================================
// INTERFACES
// =============================================================================

export interface SeasonalityResult {
  hasSeasonality: boolean;
  period: 'weekly' | 'monthly' | 'quarterly' | 'yearly' | null;
  strength: number; // 0-1
  peakPeriods: string[];
  lowPeriods: string[];
  seasonalFactors: SeasonalFactor[];
  description: string;
}

export interface SeasonalFactor {
  period: string; // e.g., "January", "Q1", "Week 1"
  factor: number; // Multiplier (1.0 = average, 1.2 = 20% above average)
  deviation: number; // Standard deviations from mean
}

export interface MonthlyPattern {
  month: number; // 1-12
  monthName: string;
  averageSpending: number;
  factor: number;
  isHighSpending: boolean;
  isLowSpending: boolean;
}

// =============================================================================
// SEASONALITY DETECTOR CLASS
// =============================================================================

export class SeasonalityDetector {
  private static readonly MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  private static readonly QUARTER_NAMES = ['Q1', 'Q2', 'Q3', 'Q4'];

  /**
   * Detect seasonality in monthly spending data
   * @param monthlyData Map of YYYY-MM -> amount
   */
  detectSeasonality(monthlyData: Map<string, number>): SeasonalityResult {
    if (monthlyData.size < 6) {
      return {
        hasSeasonality: false,
        period: null,
        strength: 0,
        peakPeriods: [],
        lowPeriods: [],
        seasonalFactors: [],
        description: 'Insufficient data for seasonality analysis (need at least 6 months)',
      };
    }

    // Convert to time series
    const sortedEntries = Array.from(monthlyData.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const values = sortedEntries.map(([_, v]) => v);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;

    // Check for monthly seasonality (12-month cycle)
    const monthlySeasonality = this.detectMonthlyCycle(sortedEntries, mean);
    
    // Check for quarterly seasonality (3-month cycle)
    const quarterlySeasonality = this.detectQuarterlyCycle(sortedEntries, mean);

    // Check for yearly patterns using autocorrelation
    const autocorr = this.calculateAutocorrelation(values);

    // Determine strongest pattern
    let result: SeasonalityResult;

    if (monthlySeasonality.strength > quarterlySeasonality.strength && monthlySeasonality.strength > 0.3) {
      result = {
        hasSeasonality: true,
        period: 'monthly',
        strength: monthlySeasonality.strength,
        peakPeriods: monthlySeasonality.peaks,
        lowPeriods: monthlySeasonality.lows,
        seasonalFactors: monthlySeasonality.factors,
        description: this.generateDescription(monthlySeasonality, 'monthly'),
      };
    } else if (quarterlySeasonality.strength > 0.3) {
      result = {
        hasSeasonality: true,
        period: 'quarterly',
        strength: quarterlySeasonality.strength,
        peakPeriods: quarterlySeasonality.peaks,
        lowPeriods: quarterlySeasonality.lows,
        seasonalFactors: quarterlySeasonality.factors,
        description: this.generateDescription(quarterlySeasonality, 'quarterly'),
      };
    } else if (autocorr.yearlyCorrelation > 0.5 && sortedEntries.length >= 24) {
      result = {
        hasSeasonality: true,
        period: 'yearly',
        strength: autocorr.yearlyCorrelation,
        peakPeriods: monthlySeasonality.peaks,
        lowPeriods: monthlySeasonality.lows,
        seasonalFactors: monthlySeasonality.factors,
        description: 'Strong yearly spending patterns detected. Consider same-month comparisons for budgeting.',
      };
    } else {
      result = {
        hasSeasonality: false,
        period: null,
        strength: Math.max(monthlySeasonality.strength, quarterlySeasonality.strength),
        peakPeriods: [],
        lowPeriods: [],
        seasonalFactors: [],
        description: 'No significant seasonal patterns detected in spending data.',
      };
    }

    return result;
  }

  /**
   * Detect monthly cycles (e.g., higher spending in December)
   */
  private detectMonthlyCycle(
    data: [string, number][],
    overallMean: number
  ): { strength: number; peaks: string[]; lows: string[]; factors: SeasonalFactor[] } {
    // Group by month (1-12)
    const monthlyAverages = new Map<number, number[]>();
    
    for (const [dateKey, amount] of data) {
      const month = parseInt(dateKey.split('-')[1]);
      if (!monthlyAverages.has(month)) {
        monthlyAverages.set(month, []);
      }
      monthlyAverages.get(month)!.push(amount);
    }

    // Calculate averages and factors
    const factors: SeasonalFactor[] = [];
    const peaks: string[] = [];
    const lows: string[] = [];

    for (const [month, values] of monthlyAverages) {
      if (values.length === 0) continue;
      
      const avg = values.reduce((a, b) => a + b, 0) / values.length;
      const factor = overallMean > 0 ? avg / overallMean : 1;
      const monthName = SeasonalityDetector.MONTH_NAMES[month - 1];
      
      // Calculate standard deviation from mean
      const deviation = overallMean > 0 ? (avg - overallMean) / overallMean : 0;
      
      factors.push({
        period: monthName,
        factor: Math.round(factor * 100) / 100,
        deviation: Math.round(deviation * 100) / 100,
      });

      // Identify peaks and lows (>15% deviation)
      if (factor > 1.15) {
        peaks.push(monthName);
      } else if (factor < 0.85) {
        lows.push(monthName);
      }
    }

    // Calculate strength based on variance of factors
    const factorValues = factors.map(f => f.factor);
    const factorMean = factorValues.reduce((a, b) => a + b, 0) / factorValues.length;
    const factorVariance = factorValues.reduce((sum, f) => sum + Math.pow(f - factorMean, 2), 0) / factorValues.length;
    const strength = Math.min(1, Math.sqrt(factorVariance) * 3);

    return {
      strength: Math.round(strength * 100) / 100,
      peaks,
      lows,
      factors,
    };
  }

  /**
   * Detect quarterly cycles
   */
  private detectQuarterlyCycle(
    data: [string, number][],
    overallMean: number
  ): { strength: number; peaks: string[]; lows: string[]; factors: SeasonalFactor[] } {
    // Group by quarter
    const quarterlyAverages = new Map<number, number[]>();
    
    for (const [dateKey, amount] of data) {
      const month = parseInt(dateKey.split('-')[1]);
      const quarter = Math.floor((month - 1) / 3) + 1;
      
      if (!quarterlyAverages.has(quarter)) {
        quarterlyAverages.set(quarter, []);
      }
      quarterlyAverages.get(quarter)!.push(amount);
    }

    const factors: SeasonalFactor[] = [];
    const peaks: string[] = [];
    const lows: string[] = [];

    for (const [quarter, values] of quarterlyAverages) {
      if (values.length === 0) continue;
      
      const avg = values.reduce((a, b) => a + b, 0) / values.length;
      const factor = overallMean > 0 ? avg / overallMean : 1;
      const quarterName = SeasonalityDetector.QUARTER_NAMES[quarter - 1];
      
      const deviation = overallMean > 0 ? (avg - overallMean) / overallMean : 0;
      
      factors.push({
        period: quarterName,
        factor: Math.round(factor * 100) / 100,
        deviation: Math.round(deviation * 100) / 100,
      });

      if (factor > 1.15) {
        peaks.push(quarterName);
      } else if (factor < 0.85) {
        lows.push(quarterName);
      }
    }

    const factorValues = factors.map(f => f.factor);
    const factorMean = factorValues.reduce((a, b) => a + b, 0) / factorValues.length;
    const factorVariance = factorValues.reduce((sum, f) => sum + Math.pow(f - factorMean, 2), 0) / factorValues.length;
    const strength = Math.min(1, Math.sqrt(factorVariance) * 4);

    return {
      strength: Math.round(strength * 100) / 100,
      peaks,
      lows,
      factors,
    };
  }

  /**
   * Calculate autocorrelation at different lags
   */
  private calculateAutocorrelation(values: number[]): {
    monthlyCorrelation: number;
    quarterlyCorrelation: number;
    yearlyCorrelation: number;
  } {
    const n = values.length;
    const mean = values.reduce((a, b) => a + b, 0) / n;
    
    // Variance
    let variance = 0;
    for (const v of values) {
      variance += Math.pow(v - mean, 2);
    }
    variance /= n;

    // Helper to calculate autocorrelation at lag k
    const autocorr = (lag: number): number => {
      if (lag >= n || variance === 0) return 0;
      
      let sum = 0;
      for (let i = 0; i < n - lag; i++) {
        sum += (values[i] - mean) * (values[i + lag] - mean);
      }
      return sum / ((n - lag) * variance);
    };

    return {
      monthlyCorrelation: Math.max(0, autocorr(1)),
      quarterlyCorrelation: n >= 4 ? Math.max(0, autocorr(3)) : 0,
      yearlyCorrelation: n >= 12 ? Math.max(0, autocorr(12)) : 0,
    };
  }

  /**
   * Generate human-readable description
   */
  private generateDescription(
    analysis: { peaks: string[]; lows: string[]; strength: number },
    periodType: 'monthly' | 'quarterly'
  ): string {
    const strengthDesc = analysis.strength > 0.7 ? 'strong' : analysis.strength > 0.4 ? 'moderate' : 'mild';
    
    let desc = `Detected ${strengthDesc} ${periodType} spending patterns. `;
    
    if (analysis.peaks.length > 0) {
      desc += `Higher spending typically occurs in ${analysis.peaks.join(', ')}. `;
    }
    
    if (analysis.lows.length > 0) {
      desc += `Lower spending typically occurs in ${analysis.lows.join(', ')}. `;
    }
    
    desc += 'Consider adjusting your budget to account for these patterns.';
    
    return desc;
  }

  /**
   * Get monthly spending patterns for visualization
   */
  getMonthlyPatterns(monthlyData: Map<string, number>): MonthlyPattern[] {
    const monthlyAverages = new Map<number, number[]>();
    
    for (const [dateKey, amount] of monthlyData) {
      const month = parseInt(dateKey.split('-')[1]);
      if (!monthlyAverages.has(month)) {
        monthlyAverages.set(month, []);
      }
      monthlyAverages.get(month)!.push(amount);
    }

    const patterns: MonthlyPattern[] = [];
    let allAverages: number[] = [];

    // First pass: calculate averages
    for (let month = 1; month <= 12; month++) {
      const values = monthlyAverages.get(month) || [];
      if (values.length > 0) {
        const avg = values.reduce((a, b) => a + b, 0) / values.length;
        allAverages.push(avg);
      }
    }

    const overallMean = allAverages.length > 0 
      ? allAverages.reduce((a, b) => a + b, 0) / allAverages.length 
      : 0;

    // Second pass: build patterns
    for (let month = 1; month <= 12; month++) {
      const values = monthlyAverages.get(month) || [];
      const avg = values.length > 0 
        ? values.reduce((a, b) => a + b, 0) / values.length 
        : 0;
      
      const factor = overallMean > 0 ? avg / overallMean : 1;
      
      patterns.push({
        month,
        monthName: SeasonalityDetector.MONTH_NAMES[month - 1],
        averageSpending: Math.round(avg * 100) / 100,
        factor: Math.round(factor * 100) / 100,
        isHighSpending: factor > 1.15,
        isLowSpending: factor < 0.85,
      });
    }

    return patterns;
  }

  /**
   * Apply seasonal adjustment to a forecast value
   */
  applySeasonalAdjustment(
    baseValue: number,
    targetMonth: number,
    seasonality: SeasonalityResult
  ): number {
    if (!seasonality.hasSeasonality || seasonality.seasonalFactors.length === 0) {
      return baseValue;
    }

    const targetMonthName = SeasonalityDetector.MONTH_NAMES[targetMonth - 1];
    const factor = seasonality.seasonalFactors.find(f => f.period === targetMonthName);
    
    if (factor) {
      return baseValue * factor.factor;
    }

    // For quarterly seasonality
    const quarter = Math.floor((targetMonth - 1) / 3) + 1;
    const quarterName = SeasonalityDetector.QUARTER_NAMES[quarter - 1];
    const quarterFactor = seasonality.seasonalFactors.find(f => f.period === quarterName);
    
    if (quarterFactor) {
      return baseValue * quarterFactor.factor;
    }

    return baseValue;
  }
}

export const seasonalityDetector = new SeasonalityDetector();

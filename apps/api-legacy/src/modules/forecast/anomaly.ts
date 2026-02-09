/**
 * Anomaly Detection Module
 * Detects unusual spending patterns using statistical methods
 */

// =============================================================================
// INTERFACES
// =============================================================================

export interface Anomaly {
  id: string;
  period: string;
  amount: number;
  expected: number;
  deviation: number; // Standard deviations from mean
  percentDeviation: number;
  type: 'spike' | 'drop' | 'unusual_category' | 'new_pattern';
  severity: 'high' | 'medium' | 'low';
  category?: string;
  categoryId?: string;
  description: string;
  possibleCauses: string[];
}

export interface AnomalyResult {
  anomalies: Anomaly[];
  hasSignificantAnomalies: boolean;
  summary: string;
  riskLevel: 'high' | 'medium' | 'low' | 'none';
  totalAnomalousAmount: number;
}

export interface CategoryAnomaly {
  categoryId: string;
  categoryName: string;
  currentAmount: number;
  expectedAmount: number;
  percentDeviation: number;
  isAnomaly: boolean;
  type: 'spike' | 'drop' | 'normal';
}

// =============================================================================
// ANOMALY DETECTOR CLASS
// =============================================================================

export class AnomalyDetector {
  // Z-score thresholds
  private static readonly HIGH_THRESHOLD = 3.0;    // ~0.1% chance
  private static readonly MEDIUM_THRESHOLD = 2.5;  // ~0.6% chance  
  private static readonly LOW_THRESHOLD = 2.0;     // ~2.3% chance

  // Minimum data points for reliable detection
  private static readonly MIN_DATA_POINTS = 3;

  /**
   * Detect anomalies in monthly spending data
   */
  detectAnomalies(
    monthlyData: Map<string, number>,
    categoryData?: Map<string, Map<string, number>>,
    categoryNames?: Map<string, string>
  ): AnomalyResult {
    const anomalies: Anomaly[] = [];
    let anomalyId = 0;

    // Detect total spending anomalies
    const totalAnomalies = this.detectTotalSpendingAnomalies(monthlyData);
    anomalies.push(...totalAnomalies.map(a => ({ ...a, id: `anomaly-${++anomalyId}` })));

    // Detect category-level anomalies
    if (categoryData && categoryNames) {
      const categoryAnomalies = this.detectCategoryAnomalies(categoryData, categoryNames);
      anomalies.push(...categoryAnomalies.map(a => ({ ...a, id: `anomaly-${++anomalyId}` })));
    }

    // Detect new patterns (categories appearing for first time with significant amounts)
    if (categoryData && categoryNames) {
      const newPatterns = this.detectNewPatterns(categoryData, categoryNames);
      anomalies.push(...newPatterns.map(a => ({ ...a, id: `anomaly-${++anomalyId}` })));
    }

    // Sort by severity and amount
    anomalies.sort((a, b) => {
      const severityOrder = { high: 0, medium: 1, low: 2 };
      if (severityOrder[a.severity] !== severityOrder[b.severity]) {
        return severityOrder[a.severity] - severityOrder[b.severity];
      }
      return Math.abs(b.amount - b.expected) - Math.abs(a.amount - a.expected);
    });

    // Calculate summary
    const hasSignificant = anomalies.some(a => a.severity === 'high' || a.severity === 'medium');
    const totalAnomalousAmount = anomalies.reduce((sum, a) => sum + Math.abs(a.amount - a.expected), 0);
    
    let riskLevel: 'high' | 'medium' | 'low' | 'none' = 'none';
    if (anomalies.some(a => a.severity === 'high')) {
      riskLevel = 'high';
    } else if (anomalies.some(a => a.severity === 'medium')) {
      riskLevel = 'medium';
    } else if (anomalies.length > 0) {
      riskLevel = 'low';
    }

    return {
      anomalies,
      hasSignificantAnomalies: hasSignificant,
      summary: this.generateSummary(anomalies, riskLevel),
      riskLevel,
      totalAnomalousAmount: Math.round(totalAnomalousAmount * 100) / 100,
    };
  }

  /**
   * Detect anomalies in total monthly spending
   */
  private detectTotalSpendingAnomalies(monthlyData: Map<string, number>): Omit<Anomaly, 'id'>[] {
    const sortedEntries = Array.from(monthlyData.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    
    if (sortedEntries.length < AnomalyDetector.MIN_DATA_POINTS) {
      return [];
    }

    const values = sortedEntries.map(([_, v]) => v);
    const { mean, stdDev } = this.calculateStats(values);
    
    if (stdDev === 0) return [];

    const anomalies: Omit<Anomaly, 'id'>[] = [];

    for (const [period, amount] of sortedEntries) {
      const zScore = (amount - mean) / stdDev;
      const absZScore = Math.abs(zScore);

      if (absZScore >= AnomalyDetector.LOW_THRESHOLD) {
        const severity = this.getSeverity(absZScore);
        const type = zScore > 0 ? 'spike' : 'drop';
        const percentDeviation = ((amount - mean) / mean) * 100;

        anomalies.push({
          period,
          amount,
          expected: Math.round(mean * 100) / 100,
          deviation: Math.round(zScore * 100) / 100,
          percentDeviation: Math.round(percentDeviation * 100) / 100,
          type,
          severity,
          description: this.generateAnomalyDescription(type, period, percentDeviation, severity),
          possibleCauses: this.getPossibleCauses(type, severity),
        });
      }
    }

    return anomalies;
  }

  /**
   * Detect anomalies at category level
   */
  private detectCategoryAnomalies(
    categoryData: Map<string, Map<string, number>>,
    categoryNames: Map<string, string>
  ): Omit<Anomaly, 'id'>[] {
    const anomalies: Omit<Anomaly, 'id'>[] = [];

    for (const [categoryId, monthData] of categoryData) {
      const sortedEntries = Array.from(monthData.entries()).sort((a, b) => a[0].localeCompare(b[0]));
      
      if (sortedEntries.length < AnomalyDetector.MIN_DATA_POINTS) continue;

      const values = sortedEntries.map(([_, v]) => v);
      const { mean, stdDev } = this.calculateStats(values);
      
      if (stdDev === 0) continue;

      // Only check most recent month for category anomalies
      const [latestPeriod, latestAmount] = sortedEntries[sortedEntries.length - 1];
      const zScore = (latestAmount - mean) / stdDev;
      const absZScore = Math.abs(zScore);

      if (absZScore >= AnomalyDetector.MEDIUM_THRESHOLD) {
        const severity = this.getSeverity(absZScore);
        const type = zScore > 0 ? 'spike' : 'drop';
        const percentDeviation = ((latestAmount - mean) / mean) * 100;
        const categoryName = categoryNames.get(categoryId) || 'Unknown';

        anomalies.push({
          period: latestPeriod,
          amount: latestAmount,
          expected: Math.round(mean * 100) / 100,
          deviation: Math.round(zScore * 100) / 100,
          percentDeviation: Math.round(percentDeviation * 100) / 100,
          type: 'unusual_category',
          severity,
          category: categoryName,
          categoryId,
          description: `${categoryName} spending in ${latestPeriod} was ${Math.abs(percentDeviation).toFixed(0)}% ${type === 'spike' ? 'higher' : 'lower'} than usual`,
          possibleCauses: this.getCategoryCauses(categoryName, type),
        });
      }
    }

    return anomalies;
  }

  /**
   * Detect new spending patterns (categories appearing for first time)
   */
  private detectNewPatterns(
    categoryData: Map<string, Map<string, number>>,
    categoryNames: Map<string, string>
  ): Omit<Anomaly, 'id'>[] {
    const anomalies: Omit<Anomaly, 'id'>[] = [];
    
    // Get all periods
    const allPeriods = new Set<string>();
    for (const monthData of categoryData.values()) {
      for (const period of monthData.keys()) {
        allPeriods.add(period);
      }
    }
    
    const sortedPeriods = Array.from(allPeriods).sort();
    if (sortedPeriods.length < 2) return anomalies;
    
    const latestPeriod = sortedPeriods[sortedPeriods.length - 1];

    for (const [categoryId, monthData] of categoryData) {
      const periods = Array.from(monthData.keys()).sort();
      
      // Check if category only appears in latest period
      if (periods.length === 1 && periods[0] === latestPeriod) {
        const amount = monthData.get(latestPeriod) || 0;
        const categoryName = categoryNames.get(categoryId) || 'Unknown';
        
        // Only flag if amount is significant
        if (amount > 100) {
          anomalies.push({
            period: latestPeriod,
            amount,
            expected: 0,
            deviation: 0,
            percentDeviation: 100,
            type: 'new_pattern',
            severity: amount > 1000 ? 'medium' : 'low',
            category: categoryName,
            categoryId,
            description: `New spending category "${categoryName}" appeared in ${latestPeriod} with ₹${amount.toFixed(0)}`,
            possibleCauses: [
              'New subscription or service',
              'One-time purchase in new category',
              'Lifestyle change',
              'Seasonal purchase',
            ],
          });
        }
      }
    }

    return anomalies;
  }

  /**
   * Analyze a specific category for anomalies
   */
  analyzeCategoryForAnomalies(
    categoryId: string,
    categoryName: string,
    monthlyAmounts: Map<string, number>
  ): CategoryAnomaly[] {
    const sortedEntries = Array.from(monthlyAmounts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    
    if (sortedEntries.length < AnomalyDetector.MIN_DATA_POINTS) {
      return sortedEntries.map(([_period, amount]) => ({
        categoryId,
        categoryName,
        currentAmount: amount,
        expectedAmount: amount,
        percentDeviation: 0,
        isAnomaly: false,
        type: 'normal' as const,
      }));
    }

    const values = sortedEntries.map(([_, v]) => v);
    const { mean, stdDev } = this.calculateStats(values);

    return sortedEntries.map(([_period, amount]) => {
      const zScore = stdDev > 0 ? (amount - mean) / stdDev : 0;
      const absZScore = Math.abs(zScore);
      const percentDeviation = mean > 0 ? ((amount - mean) / mean) * 100 : 0;
      const isAnomaly = absZScore >= AnomalyDetector.LOW_THRESHOLD;
      
      let type: 'spike' | 'drop' | 'normal' = 'normal';
      if (isAnomaly) {
        type = zScore > 0 ? 'spike' : 'drop';
      }

      return {
        categoryId,
        categoryName,
        currentAmount: amount,
        expectedAmount: Math.round(mean * 100) / 100,
        percentDeviation: Math.round(percentDeviation * 100) / 100,
        isAnomaly,
        type,
      };
    });
  }

  /**
   * Calculate mean and standard deviation
   */
  private calculateStats(values: number[]): { mean: number; stdDev: number } {
    if (values.length === 0) return { mean: 0, stdDev: 0 };
    
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);
    
    return { mean, stdDev };
  }

  /**
   * Get severity based on z-score
   */
  private getSeverity(absZScore: number): 'high' | 'medium' | 'low' {
    if (absZScore >= AnomalyDetector.HIGH_THRESHOLD) return 'high';
    if (absZScore >= AnomalyDetector.MEDIUM_THRESHOLD) return 'medium';
    return 'low';
  }

  /**
   * Generate anomaly description
   */
  private generateAnomalyDescription(
    type: 'spike' | 'drop',
    period: string,
    percentDeviation: number,
    severity: string
  ): string {
    const direction = type === 'spike' ? 'higher' : 'lower';
    const severityWord = severity === 'high' ? 'significantly' : severity === 'medium' ? 'notably' : 'somewhat';
    
    return `Total spending in ${period} was ${severityWord} ${direction} than usual (${Math.abs(percentDeviation).toFixed(0)}% ${direction} than average)`;
  }

  /**
   * Get possible causes for total spending anomaly
   */
  private getPossibleCauses(type: 'spike' | 'drop', _severity: string): string[] {
    if (type === 'spike') {
      return [
        'Seasonal expenses (holidays, vacation)',
        'One-time large purchases',
        'Emergency expenses',
        'Price increases in regular expenses',
        'New subscriptions or services',
      ];
    } else {
      return [
        'Successful budgeting efforts',
        'Reduced activity or lifestyle changes',
        'Missing or delayed transactions',
        'Temporary reduction in expenses',
        'Changed spending categories',
      ];
    }
  }

  /**
   * Get possible causes for category-level anomaly
   */
  private getCategoryCauses(category: string, type: 'spike' | 'drop'): string[] {
    const lowerCategory = category.toLowerCase();
    
    if (type === 'spike') {
      if (lowerCategory.includes('food') || lowerCategory.includes('dining')) {
        return ['More dining out', 'Special occasions', 'Price increases', 'Guests or events'];
      }
      if (lowerCategory.includes('shopping')) {
        return ['Seasonal shopping', 'Large purchase', 'Sales or promotions', 'Gift purchases'];
      }
      if (lowerCategory.includes('transport')) {
        return ['Travel', 'Vehicle maintenance', 'Fuel price increase', 'Changed commute'];
      }
      if (lowerCategory.includes('entertainment')) {
        return ['Special events', 'New subscriptions', 'Vacation activities', 'Social gatherings'];
      }
      return ['Unusual purchase', 'Seasonal expense', 'Price change', 'Increased usage'];
    } else {
      return ['Reduced usage', 'Cancelled subscription', 'Lifestyle change', 'Missing transactions'];
    }
  }

  /**
   * Generate summary of anomalies
   */
  private generateSummary(anomalies: Anomaly[], riskLevel: string): string {
    if (anomalies.length === 0) {
      return 'No unusual spending patterns detected. Your spending appears consistent with historical patterns.';
    }

    const spikes = anomalies.filter(a => a.type === 'spike' || a.type === 'unusual_category');
    
    let summary = '';
    
    if (riskLevel === 'high') {
      summary = `⚠️ High Alert: Detected ${anomalies.length} unusual spending patterns requiring attention. `;
    } else if (riskLevel === 'medium') {
      summary = `⚡ Notice: Found ${anomalies.length} spending anomalies worth reviewing. `;
    } else {
      summary = `ℹ️ Minor: ${anomalies.length} small deviations from typical spending patterns. `;
    }

    if (spikes.length > 0) {
      const totalSpike = spikes.reduce((sum, a) => sum + (a.amount - a.expected), 0);
      summary += `Spending spikes total approximately ₹${Math.abs(totalSpike).toFixed(0)} above expected. `;
    }

    return summary;
  }
}

export const anomalyDetector = new AnomalyDetector();

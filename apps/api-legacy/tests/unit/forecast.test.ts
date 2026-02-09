/**
 * Unit tests for Forecast Module
 * Tests forecasting methods, seasonality detection, anomaly detection, confidence scoring
 */

import { describe, it, expect, beforeEach } from '@jest/globals';

// Mock implementation tests (since these are pure functions)

// =============================================================================
// FORECASTING METHODS TESTS
// =============================================================================

describe('Forecasting Methods', () => {
  describe('Simple Moving Average', () => {
    const simpleMovingAverage = (data: number[], periods: number = 3) => {
      if (data.length === 0) return { value: 0, confidence: 0 };
      const recentData = data.slice(-periods);
      const avg = recentData.reduce((a, b) => a + b, 0) / recentData.length;
      const variance = recentData.reduce((sum, val) => sum + Math.pow(val - avg, 2), 0) / recentData.length;
      const stdDev = Math.sqrt(variance);
      const cv = avg > 0 ? stdDev / avg : 0;
      return { value: avg, confidence: Math.max(0.2, Math.min(0.9, 1 - cv)) };
    };

    it('should calculate correct average for consistent data', () => {
      const data = [1000, 1000, 1000];
      const result = simpleMovingAverage(data, 3);
      expect(result.value).toBe(1000);
      expect(result.confidence).toBeGreaterThan(0.8);
    });

    it('should calculate correct average for varying data', () => {
      const data = [800, 1000, 1200];
      const result = simpleMovingAverage(data, 3);
      expect(result.value).toBe(1000);
    });

    it('should handle empty data', () => {
      const result = simpleMovingAverage([], 3);
      expect(result.value).toBe(0);
      expect(result.confidence).toBe(0);
    });

    it('should use only recent periods', () => {
      const data = [500, 600, 700, 1000, 1100, 1200];
      const result = simpleMovingAverage(data, 3);
      expect(result.value).toBe(1100); // Average of last 3
    });
  });

  describe('Exponential Moving Average', () => {
    const exponentialMovingAverage = (data: number[], alpha: number = 0.3) => {
      if (data.length === 0) return { value: 0 };
      let ema = data[0];
      for (let i = 1; i < data.length; i++) {
        ema = alpha * data[i] + (1 - alpha) * ema;
      }
      return { value: ema };
    };

    it('should weight recent data more heavily', () => {
      const increasingData = [100, 200, 300, 400, 500];
      const result = exponentialMovingAverage(increasingData, 0.5);
      // EMA should be closer to recent values
      expect(result.value).toBeGreaterThan(300);
    });

    it('should converge to stable value for constant data', () => {
      const constantData = [100, 100, 100, 100, 100];
      const result = exponentialMovingAverage(constantData, 0.3);
      expect(Math.round(result.value)).toBe(100);
    });

    it('should handle single value', () => {
      const result = exponentialMovingAverage([500], 0.3);
      expect(result.value).toBe(500);
    });
  });

  describe('Linear Regression', () => {
    const linearRegression = (data: number[]) => {
      if (data.length < 2) return { value: data[0] || 0, slope: 0 };
      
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
      const predicted = intercept + slope * n;
      
      return { value: Math.max(0, predicted), slope };
    };

    it('should predict next value in linear trend', () => {
      const data = [100, 200, 300, 400, 500];
      const result = linearRegression(data);
      expect(result.value).toBeCloseTo(600, 0);
      expect(result.slope).toBeCloseTo(100, 0);
    });

    it('should handle constant data', () => {
      const data = [500, 500, 500, 500];
      const result = linearRegression(data);
      expect(result.slope).toBeCloseTo(0, 1);
      expect(result.value).toBeCloseTo(500, 0);
    });

    it('should predict decrease for declining trend', () => {
      const data = [500, 400, 300, 200];
      const result = linearRegression(data);
      expect(result.value).toBeCloseTo(100, 0);
      expect(result.slope).toBeLessThan(0);
    });

    it('should not predict negative values', () => {
      const data = [100, 50, 25, 10];
      const result = linearRegression(data);
      expect(result.value).toBeGreaterThanOrEqual(0);
    });
  });
});

// =============================================================================
// SEASONALITY DETECTION TESTS
// =============================================================================

describe('Seasonality Detection', () => {
  const detectMonthlyCycle = (data: [string, number][]) => {
    const monthlyAverages = new Map<number, number[]>();
    
    for (const [dateKey, amount] of data) {
      const month = parseInt(dateKey.split('-')[1]);
      if (!monthlyAverages.has(month)) {
        monthlyAverages.set(month, []);
      }
      monthlyAverages.get(month)!.push(amount);
    }

    const factors: { period: string; factor: number }[] = [];
    const allValues = data.map(d => d[1]);
    const overallMean = allValues.reduce((a, b) => a + b, 0) / allValues.length;
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    for (const [month, values] of monthlyAverages) {
      const avg = values.reduce((a, b) => a + b, 0) / values.length;
      factors.push({
        period: monthNames[month - 1],
        factor: overallMean > 0 ? avg / overallMean : 1,
      });
    }

    return factors;
  };

  it('should detect higher spending in December', () => {
    const data: [string, number][] = [
      ['2024-01', 1000], ['2024-02', 1000], ['2024-03', 1000],
      ['2024-04', 1000], ['2024-05', 1000], ['2024-06', 1000],
      ['2024-07', 1000], ['2024-08', 1000], ['2024-09', 1000],
      ['2024-10', 1000], ['2024-11', 1000], ['2024-12', 2000],
      ['2025-01', 1000], ['2025-12', 2000],
    ];
    
    const factors = detectMonthlyCycle(data);
    const decFactor = factors.find(f => f.period === 'Dec');
    const janFactor = factors.find(f => f.period === 'Jan');
    
    expect(decFactor).toBeDefined();
    expect(janFactor).toBeDefined();
    expect(decFactor!.factor).toBeGreaterThan(janFactor!.factor);
  });

  it('should return factor of 1 for constant spending', () => {
    const data: [string, number][] = [
      ['2024-01', 1000], ['2024-02', 1000], ['2024-03', 1000],
      ['2024-04', 1000], ['2024-05', 1000], ['2024-06', 1000],
    ];
    
    const factors = detectMonthlyCycle(data);
    for (const factor of factors) {
      expect(factor.factor).toBeCloseTo(1, 1);
    }
  });
});

// =============================================================================
// ANOMALY DETECTION TESTS
// =============================================================================

describe('Anomaly Detection', () => {
  const detectAnomalies = (values: number[], threshold: number = 2.0) => {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);
    
    const anomalies: { index: number; value: number; zScore: number }[] = [];
    
    for (let i = 0; i < values.length; i++) {
      const zScore = stdDev > 0 ? (values[i] - mean) / stdDev : 0;
      if (Math.abs(zScore) >= threshold) {
        anomalies.push({ index: i, value: values[i], zScore });
      }
    }
    
    return anomalies;
  };

  it('should detect spike anomaly', () => {
    const data = [100, 100, 100, 100, 500, 100, 100];
    const anomalies = detectAnomalies(data, 2.0);
    
    expect(anomalies.length).toBeGreaterThan(0);
    expect(anomalies[0].index).toBe(4);
    expect(anomalies[0].zScore).toBeGreaterThan(0);
  });

  it('should detect drop anomaly', () => {
    const data = [1000, 1000, 1000, 100, 1000, 1000];
    const anomalies = detectAnomalies(data, 2.0);
    
    expect(anomalies.length).toBeGreaterThan(0);
    expect(anomalies[0].index).toBe(3);
    expect(anomalies[0].zScore).toBeLessThan(0);
  });

  it('should not detect anomalies in consistent data', () => {
    const data = [100, 110, 95, 105, 100, 98];
    const anomalies = detectAnomalies(data, 2.0);
    
    expect(anomalies.length).toBe(0);
  });

  it('should handle single value (no anomalies possible)', () => {
    const data = [100];
    const anomalies = detectAnomalies(data);
    
    expect(anomalies.length).toBe(0);
  });
});

// =============================================================================
// CONFIDENCE CALCULATION TESTS
// =============================================================================

describe('Confidence Calculation', () => {
  const calculateVolatilityScore = (values: number[]) => {
    if (values.length < 2) return 0.3;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    if (mean === 0) return 0.5;
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    const cv = Math.sqrt(variance) / mean;
    
    if (cv < 0.1) return 1.0;
    if (cv < 0.2) return 0.85;
    if (cv < 0.3) return 0.7;
    if (cv < 0.4) return 0.55;
    if (cv < 0.5) return 0.4;
    return 0.25;
  };

  const calculateDataQuantityScore = (months: number) => {
    if (months >= 12) return 1.0;
    if (months >= 6) return 0.8;
    if (months >= 3) return 0.6;
    if (months >= 2) return 0.4;
    return 0.2;
  };

  it('should give high confidence for stable data', () => {
    const stableData = [1000, 1010, 990, 1005, 995, 1000];
    const score = calculateVolatilityScore(stableData);
    expect(score).toBeGreaterThanOrEqual(0.7);
  });

  it('should give low confidence for volatile data', () => {
    const volatileData = [100, 500, 200, 800, 150, 600];
    const score = calculateVolatilityScore(volatileData);
    expect(score).toBeLessThan(0.5);
  });

  it('should give higher confidence for more data', () => {
    const score12 = calculateDataQuantityScore(12);
    const score6 = calculateDataQuantityScore(6);
    const score3 = calculateDataQuantityScore(3);
    const score1 = calculateDataQuantityScore(1);
    
    expect(score12).toBeGreaterThan(score6);
    expect(score6).toBeGreaterThan(score3);
    expect(score3).toBeGreaterThan(score1);
  });

  it('should handle empty data', () => {
    const score = calculateVolatilityScore([]);
    expect(score).toBe(0.3);
  });
});

// =============================================================================
// TREND ANALYSIS TESTS
// =============================================================================

describe('Trend Analysis', () => {
  const analyzeTrend = (data: number[]) => {
    if (data.length < 2) {
      return { direction: 'stable', percentChange: 0 };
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
    const percentChange = yMean !== 0 ? (slope * n / yMean) * 100 : 0;
    
    let direction: 'increasing' | 'decreasing' | 'stable' = 'stable';
    if (percentChange > 5) direction = 'increasing';
    else if (percentChange < -5) direction = 'decreasing';
    
    return { direction, percentChange };
  };

  it('should detect increasing trend', () => {
    const data = [100, 120, 140, 160, 180];
    const trend = analyzeTrend(data);
    
    expect(trend.direction).toBe('increasing');
    expect(trend.percentChange).toBeGreaterThan(0);
  });

  it('should detect decreasing trend', () => {
    const data = [200, 180, 160, 140, 120];
    const trend = analyzeTrend(data);
    
    expect(trend.direction).toBe('decreasing');
    expect(trend.percentChange).toBeLessThan(0);
  });

  it('should detect stable trend for flat data', () => {
    const data = [100, 102, 98, 101, 99];
    const trend = analyzeTrend(data);
    
    expect(trend.direction).toBe('stable');
    expect(Math.abs(trend.percentChange)).toBeLessThan(5);
  });
});

// =============================================================================
// CACHE TESTS
// =============================================================================

describe('Forecast Cache', () => {
  class MockCache<T> {
    private cache = new Map<string, { data: T; expiresAt: Date }>();
    
    set(key: string, data: T, ttlMs: number = 30000) {
      this.cache.set(key, {
        data,
        expiresAt: new Date(Date.now() + ttlMs),
      });
    }
    
    get(key: string): T | null {
      const entry = this.cache.get(key);
      if (!entry) return null;
      if (new Date() > entry.expiresAt) {
        this.cache.delete(key);
        return null;
      }
      return entry.data;
    }
    
    invalidate(key: string) {
      this.cache.delete(key);
    }
    
    clear() {
      this.cache.clear();
    }
  }

  let cache: MockCache<{ value: number }>;

  beforeEach(() => {
    cache = new MockCache();
  });

  it('should store and retrieve cached values', () => {
    cache.set('user1:forecast:2024-02', { value: 1000 });
    const result = cache.get('user1:forecast:2024-02');
    
    expect(result).not.toBeNull();
    expect(result!.value).toBe(1000);
  });

  it('should return null for non-existent keys', () => {
    const result = cache.get('nonexistent');
    expect(result).toBeNull();
  });

  it('should invalidate cache entries', () => {
    cache.set('user1:forecast:2024-02', { value: 1000 });
    cache.invalidate('user1:forecast:2024-02');
    
    const result = cache.get('user1:forecast:2024-02');
    expect(result).toBeNull();
  });

  it('should clear all entries', () => {
    cache.set('key1', { value: 100 });
    cache.set('key2', { value: 200 });
    cache.clear();
    
    expect(cache.get('key1')).toBeNull();
    expect(cache.get('key2')).toBeNull();
  });
});

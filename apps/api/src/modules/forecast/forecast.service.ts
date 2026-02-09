import { Injectable } from '@nestjs/common';
import { ForecastRepository } from './forecast.repository.js';

@Injectable()
export class ForecastService {
  constructor(private readonly repository: ForecastRepository) {}

  async getLatestForecast(userId: string) {
    return this.repository.findLatest(userId);
  }

  async generateForecast(userId: string, periodStart: string, periodEnd: string, method: string = 'ensemble') {
    // This is a placeholder - actual forecast generation would use ML models
    // For now, we'll create a simple forecast based on historical data
    const results = {
      total: 0,
      byCategory: {},
      confidence: 0.75,
      method,
    };

    const forecast = await this.repository.create(userId, {
      periodStart: new Date(periodStart),
      periodEnd: new Date(periodEnd),
      method,
      results,
    });

    return forecast;
  }
}

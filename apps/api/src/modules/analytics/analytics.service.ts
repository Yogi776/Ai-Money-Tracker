import { Injectable } from '@nestjs/common';
import { AnalyticsRepository } from './analytics.repository.js';

@Injectable()
export class AnalyticsService {
  constructor(private readonly repository: AnalyticsRepository) {}

  async getSummary(userId: string, startDate?: string, endDate?: string) {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date();

    return this.repository.getSummary(userId, start, end);
  }

  async getTrends(userId: string, startDate?: string, endDate?: string) {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), 0, 1);
    const end = endDate ? new Date(endDate) : new Date();

    return this.repository.getTrends(userId, start, end);
  }

  async getCategoryBreakdown(userId: string, startDate?: string, endDate?: string) {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date();

    return this.repository.getCategoryBreakdown(userId, start, end);
  }

  async getTopMerchants(userId: string, startDate?: string, endDate?: string, limit?: number) {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date();

    return this.repository.getTopMerchants(userId, start, end, limit);
  }
}

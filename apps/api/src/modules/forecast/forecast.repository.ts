import { Injectable } from '@nestjs/common';
import { prisma } from '@money-tracker/db';

@Injectable()
export class ForecastRepository {
  async findLatest(userId: string) {
    return prisma.forecast.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        accuracy: true,
      },
    });
  }

  async create(userId: string, data: {
    periodStart: Date;
    periodEnd: Date;
    method: string;
    results: any;
  }) {
    return prisma.forecast.create({
      data: {
        userId,
        periodStart: data.periodStart,
        periodEnd: data.periodEnd,
        method: data.method,
        results: data.results,
      },
      include: {
        accuracy: true,
      },
    });
  }

  async createAccuracy(forecastId: string, data: {
    predicted: number;
    actual: number;
    difference: number;
    percentError: number;
    accuracy: number;
    categoryAccuracy?: any;
  }) {
    return prisma.forecastAccuracy.create({
      data: {
        forecastId,
        predicted: data.predicted,
        actual: data.actual,
        difference: data.difference,
        percentError: data.percentError,
        accuracy: data.accuracy,
        categoryAccuracy: data.categoryAccuracy,
      },
    });
  }
}

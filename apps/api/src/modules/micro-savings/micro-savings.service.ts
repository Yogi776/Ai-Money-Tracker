import { Injectable, NotFoundException } from '@nestjs/common';
import { MicroSavingsRepository } from './micro-savings.repository.js';

@Injectable()
export class MicroSavingsService {
  constructor(private readonly repository: MicroSavingsRepository) {}

  async getRules(userId: string) {
    return this.repository.findAll(userId);
  }

  async createRule(userId: string, data: {
    type: string;
    roundTo?: number;
    percentage?: number;
    fixedAmount?: number;
    goalId?: string;
    isActive?: boolean;
  }) {
    return this.repository.create({
      userId,
      ...data,
    });
  }

  async updateRule(userId: string, id: string, data: {
    type?: string;
    roundTo?: number;
    percentage?: number;
    fixedAmount?: number;
    goalId?: string;
    isActive?: boolean;
  }) {
    const rule = await this.repository.findOne(userId, id);
    if (!rule) {
      throw new NotFoundException(`Micro savings rule with ID ${id} not found`);
    }

    return this.repository.update(userId, id, data);
  }

  async deleteRule(userId: string, id: string) {
    const rule = await this.repository.findOne(userId, id);
    if (!rule) {
      throw new NotFoundException(`Micro savings rule with ID ${id} not found`);
    }

    return this.repository.delete(userId, id);
  }
}

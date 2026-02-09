import { Injectable, NotFoundException } from '@nestjs/common';
import { RecurringRepository } from './recurring.repository.js';
import { CreateRecurringRuleDto, UpdateRecurringRuleDto } from '@money-tracker/contracts';

@Injectable()
export class RecurringService {
  constructor(private readonly repository: RecurringRepository) {}

  async findAll(userId: string) {
    return this.repository.findAll(userId);
  }

  async findOne(userId: string, id: string) {
    const rule = await this.repository.findOne(userId, id);
    if (!rule) {
      throw new NotFoundException(`Recurring rule with ID ${id} not found`);
    }
    return rule;
  }

  async create(userId: string, data: CreateRecurringRuleDto) {
    return this.repository.create(userId, data);
  }

  async update(userId: string, id: string, data: UpdateRecurringRuleDto) {
    await this.findOne(userId, id); // Ensure exists
    return this.repository.update(userId, id, data);
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id); // Ensure exists
    return this.repository.remove(userId, id);
  }
}

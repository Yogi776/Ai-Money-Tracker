import { Injectable, NotFoundException } from '@nestjs/common';
import { TransactionsRepository } from './transactions.repository.js';
import { CreateTransactionDto, UpdateTransactionDto, TransactionFilter, Pagination } from '@money-tracker/contracts';

@Injectable()
export class TransactionsService {
  constructor(private readonly repository: TransactionsRepository) {}

  async findAll(userId: string, filters: TransactionFilter, pagination: Pagination) {
    return this.repository.findAll(userId, filters, pagination);
  }

  async findOne(userId: string, id: string) {
    const transaction = await this.repository.findOne(userId, id);
    if (!transaction) {
      throw new NotFoundException(`Transaction with ID ${id} not found`);
    }
    return transaction;
  }

  async create(userId: string, data: CreateTransactionDto) {
    return this.repository.create(userId, data);
  }

  async update(userId: string, id: string, data: UpdateTransactionDto) {
    await this.findOne(userId, id); // Ensure exists
    return this.repository.update(userId, id, data);
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id); // Ensure exists
    return this.repository.remove(userId, id);
  }
}

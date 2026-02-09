import { Injectable, NotFoundException } from '@nestjs/common';
import { CategoriesRepository } from './categories.repository.js';
import { CreateCategoryDto, UpdateCategoryDto } from '@money-tracker/contracts';

@Injectable()
export class CategoriesService {
  constructor(private readonly repository: CategoriesRepository) {}

  async create(userId: string, data: CreateCategoryDto) {
    return this.repository.create(userId, data);
  }

  async findAll(userId: string) {
    return this.repository.findAll(userId);
  }

  async findOne(userId: string, id: string) {
    const category = await this.repository.findOne(userId, id);
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
    return category;
  }

  async update(userId: string, id: string, data: UpdateCategoryDto) {
    await this.findOne(userId, id); // Ensure exists
    return this.repository.update(userId, id, data);
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id); // Ensure exists
    return this.repository.remove(userId, id);
  }
}

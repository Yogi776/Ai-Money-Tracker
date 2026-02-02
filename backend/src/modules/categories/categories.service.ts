import { prisma } from '../../config/database.js';
import { AppError } from '../../utils/errors.js';
import { CreateCategoryInput, UpdateCategoryInput, CategoryResponse } from './categories.schema.js';

export class CategoriesService {
  // Get all categories for user
  async getAll(userId: string, type?: 'expense' | 'income'): Promise<CategoryResponse[]> {
    const where: { userId: string; type?: 'expense' | 'income' } = { userId };
    if (type) {
      where.type = type;
    }

    const categories = await prisma.category.findMany({
      where,
      orderBy: [{ isSystemDefault: 'desc' }, { name: 'asc' }],
    });

    return categories.map(this.toResponse);
  }

  // Get single category
  async getById(userId: string, id: string): Promise<CategoryResponse> {
    const category = await prisma.category.findFirst({
      where: { id, userId },
    });

    if (!category) {
      throw AppError.notFound('Category');
    }

    return this.toResponse(category);
  }

  // Create category
  async create(userId: string, input: CreateCategoryInput): Promise<CategoryResponse> {
    // Check for duplicate name (per user and type)
    const existing = await prisma.category.findFirst({
      where: {
        userId,
        name: input.name,
        type: input.type,
      },
    });

    if (existing) {
      throw AppError.conflict(`Category "${input.name}" already exists for ${input.type}`);
    }

    const category = await prisma.category.create({
      data: {
        userId,
        name: input.name,
        type: input.type,
        isSystemDefault: false,
      },
    });

    return this.toResponse(category);
  }

  // Update category
  async update(userId: string, id: string, input: UpdateCategoryInput): Promise<CategoryResponse> {
    // Check if category exists and belongs to user
    const existing = await prisma.category.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw AppError.notFound('Category');
    }

    // If name is being changed, check for duplicates
    if (input.name && input.name !== existing.name) {
      const duplicate = await prisma.category.findFirst({
        where: {
          userId,
          name: input.name,
          type: existing.type,
          id: { not: id },
        },
      });

      if (duplicate) {
        throw AppError.conflict(`Category "${input.name}" already exists for ${existing.type}`);
      }
    }

    const category = await prisma.category.update({
      where: { id },
      data: input,
    });

    return this.toResponse(category);
  }

  // Delete category
  async delete(userId: string, id: string): Promise<void> {
    // Check if category exists and belongs to user
    const existing = await prisma.category.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw AppError.notFound('Category');
    }

    // Check if category has transactions
    const transactionCount = await prisma.transaction.count({
      where: { categoryId: id, userId },
    });

    if (transactionCount > 0) {
      throw AppError.badRequest(
        `Cannot delete category with ${transactionCount} transaction(s). Reassign or delete them first.`
      );
    }

    // Check if category has recurring rules
    const recurringCount = await prisma.recurringRule.count({
      where: { categoryId: id, userId },
    });

    if (recurringCount > 0) {
      throw AppError.badRequest(
        `Cannot delete category with ${recurringCount} recurring rule(s). Reassign or delete them first.`
      );
    }

    await prisma.category.delete({
      where: { id },
    });
  }

  private toResponse(category: {
    id: string;
    name: string;
    type: 'expense' | 'income';
    isSystemDefault: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): CategoryResponse {
    return {
      id: category.id,
      name: category.name,
      type: category.type,
      isSystemDefault: category.isSystemDefault,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    };
  }
}

export const categoriesService = new CategoriesService();

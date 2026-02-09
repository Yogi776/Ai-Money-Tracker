import { Injectable } from '@nestjs/common';
import { prisma, Prisma } from '@money-tracker/db';
import { CreateCategoryDto, UpdateCategoryDto } from '@money-tracker/contracts';

@Injectable()
export class CategoriesRepository {
  async create(userId: string, data: CreateCategoryDto) {
    return prisma.category.create({
      data: {
        userId,
        name: data.name,
        type: data.type,
      },
    });
  }

  async findAll(userId: string) {
    return prisma.category.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, id: string) {
    return prisma.category.findFirst({
      where: {
        id,
        userId,
      },
    });
  }

  async update(userId: string, id: string, data: UpdateCategoryDto) {
    return prisma.category.update({
      where: {
        id,
        userId,
      },
      data,
    });
  }

  async remove(userId: string, id: string) {
    return prisma.category.delete({
      where: {
        id,
        userId,
      },
    });
  }
}

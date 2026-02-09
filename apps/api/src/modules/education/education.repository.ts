import { Injectable } from '@nestjs/common';
import { prisma } from '@money-tracker/db';

@Injectable()
export class EducationRepository {
  async findAllModules() {
    return prisma.educationModule.findMany({
      orderBy: { orderIndex: 'asc' },
    });
  }

  async findModuleBySlug(slug: string) {
    return prisma.educationModule.findUnique({
      where: { slug },
    });
  }

  async findModuleById(id: string) {
    return prisma.educationModule.findUnique({
      where: { id },
    });
  }

  async findUserProgress(userId: string) {
    return prisma.userEducationProgress.findMany({
      where: { userId },
      include: {
        module: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findProgressByModule(userId: string, moduleId: string) {
    return prisma.userEducationProgress.findUnique({
      where: {
        userId_moduleId: {
          userId,
          moduleId,
        },
      },
    });
  }

  async createProgress(userId: string, moduleId: string) {
    return prisma.userEducationProgress.create({
      data: {
        userId,
        moduleId,
        completed: true,
        completedAt: new Date(),
      },
    });
  }

  async updateProgress(
    userId: string,
    moduleId: string,
    data: { completed?: boolean; score?: number },
  ) {
    return prisma.userEducationProgress.upsert({
      where: {
        userId_moduleId: {
          userId,
          moduleId,
        },
      },
      create: {
        userId,
        moduleId,
        completed: data.completed ?? true,
        score: data.score,
        completedAt: data.completed ? new Date() : null,
      },
      update: {
        completed: data.completed,
        score: data.score,
        completedAt: data.completed ? new Date() : undefined,
      },
    });
  }
}

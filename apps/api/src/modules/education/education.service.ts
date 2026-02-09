import { Injectable, NotFoundException } from '@nestjs/common';
import { EducationRepository } from './education.repository.js';

@Injectable()
export class EducationService {
  constructor(private readonly repository: EducationRepository) {}

  async getModules() {
    return this.repository.findAllModules();
  }

  async getModuleBySlug(slug: string) {
    const module = await this.repository.findModuleBySlug(slug);
    if (!module) {
      throw new NotFoundException(`Module with slug ${slug} not found`);
    }
    return module;
  }

  async completeModule(userId: string, moduleId: string) {
    // Verify module exists
    const module = await this.repository.findModuleById(moduleId);
    if (!module) {
      throw new NotFoundException(`Module with ID ${moduleId} not found`);
    }

    return this.repository.updateProgress(userId, moduleId, {
      completed: true,
    });
  }

  async getProgress(userId: string) {
    return this.repository.findUserProgress(userId);
  }
}

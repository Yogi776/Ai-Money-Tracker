import { Injectable, NotFoundException } from '@nestjs/common';
import { ChallengesRepository } from './challenges.repository.js';

@Injectable()
export class ChallengesService {
  constructor(private readonly repository: ChallengesRepository) {}

  async getChallenges(userId: string) {
    return this.repository.findAll(userId);
  }

  async createChallenge(userId: string, data: {
    type: string;
    title: string;
    description?: string;
    targetAmount?: number;
    categoryId?: string;
    startDate: Date;
    endDate: Date;
    status?: string;
    progress?: number;
  }) {
    return this.repository.create({
      userId,
      ...data,
    });
  }

  async getChallenge(userId: string, id: string) {
    const challenge = await this.repository.findOne(userId, id);
    if (!challenge) {
      throw new NotFoundException(`Challenge with ID ${id} not found`);
    }
    return challenge;
  }

  async updateProgress(
    userId: string,
    id: string,
    progress: number,
  ) {
    const challenge = await this.getChallenge(userId, id);

    // Determine status based on progress
    let status = challenge.status;
    if (progress >= 100 && status === 'active') {
      status = 'completed';
    }

    return this.repository.update(userId, id, {
      progress,
      status,
    });
  }
}

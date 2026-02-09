import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { HouseholdRepository } from './household.repository.js';
import { randomBytes } from 'crypto';

@Injectable()
export class HouseholdService {
  constructor(private readonly repository: HouseholdRepository) {}

  async getHousehold(userId: string) {
    const household = await this.repository.findUserHousehold(userId);
    if (!household) {
      throw new NotFoundException('User is not a member of any household');
    }
    return household;
  }

  async createHousehold(userId: string, name: string) {
    // Check if user already has a household
    const existing = await this.repository.findUserHousehold(userId);
    if (existing) {
      throw new BadRequestException('User is already a member of a household');
    }

    return this.repository.createHousehold(name, userId);
  }

  async inviteMember(
    userId: string,
    email: string,
    role: string = 'member',
  ) {
    const household = await this.getHousehold(userId);

    // Generate invite token
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiry

    return this.repository.createInvite(
      household.id,
      email,
      role,
      token,
      expiresAt,
    );
  }

  async joinHousehold(userId: string, token: string) {
    const invite = await this.repository.findInviteByToken(token);
    if (!invite) {
      throw new NotFoundException('Invalid invite token');
    }

    if (invite.expiresAt < new Date()) {
      throw new BadRequestException('Invite token has expired');
    }

    if (invite.acceptedAt) {
      throw new BadRequestException('Invite has already been accepted');
    }

    return this.repository.acceptInvite(token, userId);
  }

  async getMembers(userId: string) {
    const household = await this.getHousehold(userId);
    return this.repository.findMembers(household.id);
  }
}

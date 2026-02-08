import { prisma } from '../../config/database.js';
import crypto from 'crypto';
import { AppError } from '../../utils/errors.js';

export interface CreateHouseholdInput {
  name: string;
}

export interface InviteMemberInput {
  email: string;
  role?: string;
}

export const householdService = {
  /**
   * Create a new household
   */
  async create(userId: string, input: CreateHouseholdInput) {
    return prisma.$transaction(async (tx) => {
      const household = await tx.household.create({
        data: {
          name: input.name,
          createdBy: userId,
        },
      });

      // Add creator as owner
      await tx.householdMember.create({
        data: {
          householdId: household.id,
          userId,
          role: 'owner',
        },
      });

      return household;
    });
  },

  /**
   * Get household for a user
   */
  async getForUser(userId: string) {
    const membership = await prisma.householdMember.findFirst({
      where: { userId },
      include: {
        household: {
          include: {
            members: {
              include: { user: { select: { id: true, email: true } } },
            },
            sharedBudgets: true,
            sharedGoals: true,
          },
        },
      },
    });

    return membership?.household || null;
  },

  /**
   * Invite a member to household
   */
  async invite(userId: string, householdId: string, input: InviteMemberInput) {
    // Verify user is owner or admin
    const membership = await prisma.householdMember.findFirst({
      where: { householdId, userId, role: { in: ['owner', 'admin'] } },
    });

    if (!membership) {
      throw AppError.forbidden('Only owners and admins can invite members');
    }

    // Check if already a member
    const existingUser = await prisma.user.findUnique({ where: { email: input.email } });
    if (existingUser) {
      const existingMember = await prisma.householdMember.findFirst({
        where: { householdId, userId: existingUser.id },
      });
      if (existingMember) {
        throw AppError.conflict('User is already a member of this household');
      }
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7-day expiry

    return prisma.householdInvite.create({
      data: {
        householdId,
        email: input.email,
        token,
        role: input.role || 'member',
        expiresAt,
      },
    });
  },

  /**
   * Accept an invitation
   */
  async acceptInvite(userId: string, token: string) {
    const invite = await prisma.householdInvite.findUnique({
      where: { token },
    });

    if (!invite) {
      throw AppError.notFound('Invite');
    }

    if (invite.acceptedAt) {
      throw AppError.badRequest('Invite has already been accepted');
    }

    if (invite.expiresAt < new Date()) {
      throw AppError.badRequest('Invite has expired');
    }

    // Verify user email matches invite
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.email !== invite.email) {
      throw AppError.forbidden('This invite is for a different email address');
    }

    return prisma.$transaction(async (tx) => {
      await tx.householdMember.create({
        data: {
          householdId: invite.householdId,
          userId,
          role: invite.role,
        },
      });

      await tx.householdInvite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      });

      return tx.household.findUnique({
        where: { id: invite.householdId },
        include: {
          members: {
            include: { user: { select: { id: true, email: true } } },
          },
        },
      });
    });
  },

  /**
   * Remove a member from household
   */
  async removeMember(userId: string, householdId: string, memberId: string) {
    const membership = await prisma.householdMember.findFirst({
      where: { householdId, userId, role: { in: ['owner', 'admin'] } },
    });

    if (!membership) {
      throw AppError.forbidden('Only owners and admins can remove members');
    }

    // Can't remove the owner
    const target = await prisma.householdMember.findFirst({
      where: { householdId, userId: memberId },
    });

    if (target?.role === 'owner') {
      throw AppError.forbidden('Cannot remove the household owner');
    }

    return prisma.householdMember.deleteMany({
      where: { householdId, userId: memberId },
    });
  },

  /**
   * Create a shared budget
   */
  async createSharedBudget(userId: string, householdId: string, data: {
    name: string;
    amountLimit: number;
    period?: string;
  }) {
    await this.verifyMembership(userId, householdId, ['owner', 'admin']);

    return prisma.sharedBudget.create({
      data: {
        householdId,
        name: data.name,
        amountLimit: data.amountLimit,
        period: (data.period as any) || 'monthly',
      },
    });
  },

  /**
   * Create a shared goal
   */
  async createSharedGoal(userId: string, householdId: string, data: {
    name: string;
    targetAmount: number;
    deadline?: string;
  }) {
    await this.verifyMembership(userId, householdId, ['owner', 'admin', 'member']);

    return prisma.sharedGoal.create({
      data: {
        householdId,
        name: data.name,
        targetAmount: data.targetAmount,
        deadline: data.deadline ? new Date(data.deadline) : undefined,
      },
    });
  },

  /**
   * Update shared goal contribution
   */
  async contributeToGoal(userId: string, householdId: string, goalId: string, amount: number) {
    await this.verifyMembership(userId, householdId, ['owner', 'admin', 'member']);

    const goal = await prisma.sharedGoal.findFirst({
      where: { id: goalId, householdId },
    });

    if (!goal) throw AppError.notFound('Shared goal');

    const newAmount = Number(goal.currentAmount) + amount;

    return prisma.sharedGoal.update({
      where: { id: goalId },
      data: {
        currentAmount: newAmount,
        status: newAmount >= Number(goal.targetAmount) ? 'completed' : 'active',
      },
    });
  },

  /**
   * Verify user membership in household with required role
   */
  async verifyMembership(userId: string, householdId: string, roles: string[]) {
    const membership = await prisma.householdMember.findFirst({
      where: { householdId, userId, role: { in: roles } },
    });

    if (!membership) {
      throw AppError.forbidden('Insufficient permissions for this household operation');
    }

    return membership;
  },
};

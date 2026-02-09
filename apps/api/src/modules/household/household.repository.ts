import { Injectable } from '@nestjs/common';
import { prisma } from '@money-tracker/db';

@Injectable()
export class HouseholdRepository {
  async findUserHousehold(userId: string) {
    const member = await prisma.householdMember.findFirst({
      where: { userId },
      include: {
        household: {
          include: {
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    email: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    return member?.household || null;
  }

  async findHousehold(id: string) {
    return prisma.household.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
              },
            },
          },
        },
      },
    });
  }

  async createHousehold(name: string, createdBy: string) {
    return prisma.household.create({
      data: {
        name,
        createdBy,
        members: {
          create: {
            userId: createdBy,
            role: 'owner',
          },
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
              },
            },
          },
        },
      },
    });
  }

  async findInviteByToken(token: string) {
    return prisma.householdInvite.findUnique({
      where: { token },
      include: {
        household: true,
      },
    });
  }

  async createInvite(
    householdId: string,
    email: string,
    role: string,
    token: string,
    expiresAt: Date,
  ) {
    return prisma.householdInvite.create({
      data: {
        householdId,
        email,
        role,
        token,
        expiresAt,
      },
    });
  }

  async acceptInvite(token: string, userId: string) {
    const invite = await this.findInviteByToken(token);
    if (!invite) {
      return null;
    }

    // Check if already a member
    const existingMember = await prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId: invite.householdId,
          userId,
        },
      },
    });

    if (existingMember) {
      // Update invite as accepted
      await prisma.householdInvite.update({
        where: { token },
        data: { acceptedAt: new Date() },
      });
      return existingMember;
    }

    // Create member and mark invite as accepted
    await prisma.$transaction([
      prisma.householdMember.create({
        data: {
          householdId: invite.householdId,
          userId,
          role: invite.role,
        },
      }),
      prisma.householdInvite.update({
        where: { token },
        data: { acceptedAt: new Date() },
      }),
    ]);

    return prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId: invite.householdId,
          userId,
        },
      },
    });
  }

  async findMembers(householdId: string) {
    return prisma.householdMember.findMany({
      where: { householdId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    });
  }
}

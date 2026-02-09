import type { PrismaClient } from '@money-tracker/db';
import { randomUUID } from 'crypto';

export interface CreateUserOptions {
  email?: string;
  passwordHash?: string;
}

/**
 * Factory for creating test users.
 * Uses a deterministic password hash for test accounts.
 */
export function createUserFactory(prisma: PrismaClient) {
  // Pre-computed bcrypt hash for 'TestPass123!'
  const defaultPasswordHash =
    '$2a$10$XQH3kFcY0vZz1qjJ0tH3GuACmq6D1VTe8xZLG0c/OUkC8nBxG9dQy';

  return {
    create: async (overrides?: CreateUserOptions) => {
      return prisma.user.create({
        data: {
          email: overrides?.email ?? `test-${randomUUID()}@test.com`,
          passwordHash: overrides?.passwordHash ?? defaultPasswordHash,
        },
      });
    },

    createMany: async (count: number) => {
      const users = [];
      for (let i = 0; i < count; i++) {
        const user = await prisma.user.create({
          data: {
            email: `test-${randomUUID()}@test.com`,
            passwordHash: defaultPasswordHash,
          },
        });
        users.push(user);
      }
      return users;
    },
  };
}

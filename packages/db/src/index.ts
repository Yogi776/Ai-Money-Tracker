export {
  prisma,
  setRLSContext,
  clearRLSContext,
  withRLSContext,
  disconnectDatabase,
} from './client.js';

export type { PrismaClient } from './client.js';

// Re-export all Prisma generated types
export * from '@prisma/client';

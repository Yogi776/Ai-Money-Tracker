import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma, disconnectDatabase } from './config/database.js';
import { logger } from './utils/logger.js';
import { schedulerService } from './services/scheduler.service.js';
import { securityService } from './services/security.service.js';

const app = createApp();

// Graceful shutdown handler
async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Received shutdown signal');

  try {
    // Stop the scheduler first
    schedulerService.stop();
    
    // Disconnect security service (Redis if connected)
    await securityService.disconnect();
    
    await disconnectDatabase();
    logger.info('Graceful shutdown completed');
    process.exit(0);
  } catch (error) {
    logger.error({ error }, 'Error during shutdown');
    process.exit(1);
  }
}

// Register shutdown handlers
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.fatal({ error }, 'Uncaught exception');
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error({ reason, promise }, 'Unhandled promise rejection');
});

// Start server
async function start(): Promise<void> {
  try {
    // Test database connection
    await prisma.$connect();
    logger.info('Database connected');

    // Initialize security service (connects to Redis if available)
    await securityService.initialize();

    // Start the scheduler for automated recurring transactions
    schedulerService.start();

    // Start HTTP server
    app.listen(env.PORT, () => {
      logger.info(
        {
          port: env.PORT,
          env: env.NODE_ENV,
          docs: `http://localhost:${env.PORT}/api/docs`,
          scheduler: 'running',
        },
        'Server started with scheduled recurring transaction processing'
      );
    });
  } catch (error) {
    logger.fatal({ error }, 'Failed to start server');
    process.exit(1);
  }
}

start();

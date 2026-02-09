import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';

import { env, isProduction, isDevelopment } from './config/env.js';
import { requestIdMiddleware, httpLogger } from './middleware/requestContext.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { standardRateLimiter } from './middleware/rateLimiter.js';
import { csrfTokenSetter, csrfProtection } from './middleware/csrf.js';
import { swaggerSpec } from './config/swagger.js';

// Routes
import { authRoutes } from './modules/auth/auth.routes.js';
import { categoriesRoutes } from './modules/categories/categories.routes.js';
import { transactionsRoutes } from './modules/transactions/transactions.routes.js';
import { recurringRoutes } from './modules/recurring/recurring.routes.js';
import { analyticsRoutes } from './modules/analytics/analytics.routes.js';
import { forecastRoutes } from './modules/forecast/forecast.routes.js';
import { searchRoutes } from './modules/search/search.routes.js';
import { assistantRoutes } from './modules/assistant/assistant.routes.js';
import budgetsRoutes from './modules/budgets/budgets.routes.js';
import gamificationRoutes from './modules/gamification/gamification.routes.js';
import notificationsRoutes from './modules/notifications/notifications.routes.js';
import challengesRoutes from './modules/challenges/challenges.routes.js';
import householdRoutes from './modules/household/household.routes.js';
import onboardingRoutes from './modules/onboarding/onboarding.routes.js';
import educationRoutes from './modules/education/education.routes.js';
import microSavingsRoutes from './modules/micro-savings/micro-savings.routes.js';
import reviewsRoutes from './modules/notifications/reviews.routes.js';
import chatRoutes from './modules/assistant/expense-tracker/chat.routes.js';
import loanRoutes from './modules/loans/loans.routes.js';

export function createApp(): Express {
  const app = express();

  // Security middleware
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
        },
      },
    })
  );

  // CORS - supports multiple origins and Vercel preview deployments
  const allowedOrigins = env.CORS_ORIGIN.split(',').map(o => o.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, curl, etc.)
        if (!origin) return callback(null, true);
        
        // Check if origin is in allowed list
        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        
        // Allow only YOUR Vercel preview deployments (project-specific pattern)
        // SECURITY FIX: Previously allowed ANY .vercel.app domain including attacker-controlled
        if (/^https:\/\/ai-money-tracker[a-z0-9-]*\.vercel\.app$/.test(origin)) {
          return callback(null, true);
        }
        
        // Allow localhost for development (exact match to prevent subdomain attacks)
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
          return callback(null, true);
        }
        
        callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'X-CSRF-Token'],
    })
  );

  // Request parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());

  // Request context
  app.use(requestIdMiddleware);
  app.use(httpLogger);

  // Rate limiting (applies to all routes)
  app.use(standardRateLimiter);

  // CSRF protection (sets token cookie + validates on state-changing requests)
  app.use(csrfTokenSetter);
  app.use(csrfProtection);

  // Health check - basic (always available)
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Detailed health check for monitoring
  // SECURITY FIX: In production, only expose minimal status (healthy/degraded).
  // Detailed info (memory, uptime, DB timing) is only available in development.
  app.get('/health/detailed', async (_req, res) => {
    // In production, return only healthy/degraded status
    if (isProduction) {
      let dbOk = false;
      try {
        const { prisma } = await import('./config/database.js');
        await prisma.$queryRaw`SELECT 1`;
        dbOk = true;
      } catch {
        // DB unreachable
      }
      
      res.json({
        status: dbOk ? 'healthy' : 'degraded',
        timestamp: new Date().toISOString(),
      });
      return;
    }
    
    // In development, return detailed information
    const startTime = Date.now();
    let dbStatus = 'unknown';
    
    try {
      const { prisma } = await import('./config/database.js');
      await prisma.$queryRaw`SELECT 1`;
      dbStatus = 'connected';
    } catch {
      dbStatus = 'disconnected';
    }
    
    const responseTime = Date.now() - startTime;
    const memoryUsage = process.memoryUsage();
    res.json({
      status: dbStatus === 'connected' ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      database: dbStatus,
      responseTime: `${responseTime}ms`,
      memory: {
        heapUsed: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB`,
        heapTotal: `${Math.round(memoryUsage.heapTotal / 1024 / 1024)}MB`,
        rss: `${Math.round(memoryUsage.rss / 1024 / 1024)}MB`,
      },
      env: env.NODE_ENV,
    });
  });

  // API Documentation - only enabled in development
  if (isDevelopment) {
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
    app.get('/api/docs.json', (_req, res) => {
      res.json(swaggerSpec);
    });
  }

  // API Routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/categories', categoriesRoutes);
  app.use('/api/v1/transactions', transactionsRoutes);
  app.use('/api/v1/recurring', recurringRoutes);
  app.use('/api/v1/analytics', analyticsRoutes);
  app.use('/api/v1/forecast', forecastRoutes);
  app.use('/api/v1/search', searchRoutes);
  app.use('/api/v1/assistant', assistantRoutes);
  app.use('/api/v1/budgets', budgetsRoutes);
  app.use('/api/v1/gamification', gamificationRoutes);
  app.use('/api/v1/notifications', notificationsRoutes);
  app.use('/api/v1/challenges', challengesRoutes);
  app.use('/api/v1/household', householdRoutes);
  app.use('/api/v1/onboarding', onboardingRoutes);
  app.use('/api/v1/education', educationRoutes);
  app.use('/api/v1/micro-savings', microSavingsRoutes);
  app.use('/api/v1/reviews', reviewsRoutes);
  app.use('/api/v1/chat', chatRoutes);
  app.use('/api/v1/loans', loanRoutes);

  // 404 handler
  app.use(notFoundHandler);

  // Error handler
  app.use(errorHandler);

  return app;
}

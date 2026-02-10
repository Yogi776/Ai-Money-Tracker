import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { createLogger } from '@money-tracker/logger';
import { initTracing, shutdownTracing } from '@money-tracker/observability';
import { initSentry } from '@money-tracker/observability';
import * as fs from 'fs';

// Initialize tracing before anything else (OTel must patch before imports)
initTracing({
  serviceName: 'api',
  serviceVersion: process.env.APP_VERSION,
  environment: process.env.NODE_ENV,
});

const logger = createLogger({ service: 'api' });

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      logger: false, // We use our own Pino logger
      trustProxy: true, // Behind ALB
      bodyLimit: 10 * 1024 * 1024, // 10MB
    }),
  );

  // ---------------------------------------------------------------------------
  // Sentry
  // ---------------------------------------------------------------------------
  initSentry({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    release: process.env.APP_VERSION,
  });

  // ---------------------------------------------------------------------------
  // CORS
  // ---------------------------------------------------------------------------
  const allowedOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim());

  await app.register((await import('@fastify/cors')).default, {
    origin: (origin: string | undefined) => {
      if (!origin) return true;
      if (allowedOrigins.includes(origin)) return true;
      if (/^https:\/\/ai-money-tracker[a-z0-9-]*\.vercel\.app$/.test(origin)) {
        return true;
      }
      if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return true;
      }
      return false;
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'X-CSRF-Token'],
  });

  // ---------------------------------------------------------------------------
  // Helmet (security headers)
  // ---------------------------------------------------------------------------
  await app.register((await import('@fastify/helmet')).default, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
      },
    },
  });

  // ---------------------------------------------------------------------------
  // Cookie parsing
  // ---------------------------------------------------------------------------
  await app.register((await import('@fastify/cookie')).default);

  // ---------------------------------------------------------------------------
  // Rate limiting
  // ---------------------------------------------------------------------------
  await app.register((await import('@fastify/rate-limit')).default, {
    max: Number(process.env.RATE_LIMIT_MAX_REQUESTS ?? 200),
    timeWindow: Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000),
    keyGenerator: (req: any) => {
      // Use user ID if authenticated, otherwise IP
      return (req as any).userId ?? req.ip;
    },
  });

  // ---------------------------------------------------------------------------
  // Global prefix
  // ---------------------------------------------------------------------------
  app.setGlobalPrefix('api/v1');

  // ---------------------------------------------------------------------------
  // OpenAPI / Swagger
  // ---------------------------------------------------------------------------
  const config = new DocumentBuilder()
    .setTitle('AI Money Tracker API')
    .setDescription('Production-grade personal finance API')
    .setVersion('2.0.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'access-token',
    )
    .addCookieAuth('refresh_token')
    .addServer('http://localhost:4002', 'Local Development')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  // Export OpenAPI spec to file at startup (for contract generation)
  if (process.env.NODE_ENV !== 'production') {
    fs.writeFileSync('./openapi.json', JSON.stringify(document, null, 2));
    logger.info('OpenAPI spec written to openapi.json');
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 4002);
  await app.listen(port, '0.0.0.0');
  logger.info({ port, env: process.env.NODE_ENV }, 'NestJS API server started');

  // ---------------------------------------------------------------------------
  // Graceful shutdown
  // ---------------------------------------------------------------------------
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Received shutdown signal');
    await shutdownTracing();
    await app.close();
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Failed to start API');
  process.exit(1);
});

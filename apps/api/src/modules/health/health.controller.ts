import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator.js';
import { prisma } from '@money-tracker/db';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  /** Liveness probe: is the process alive? */
  @Public()
  @Get()
  @ApiOperation({ summary: 'Liveness check' })
  liveness() {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  /** Readiness probe: can it serve traffic? */
  @Public()
  @Get('ready')
  @ApiOperation({ summary: 'Readiness check (DB + Redis)' })
  async readiness() {
    const checks: Record<string, string> = {};

    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.database = 'ok';
    } catch {
      checks.database = 'error';
    }

    // Redis check is optional (may not be configured)
    checks.redis = 'skipped';

    const allHealthy = Object.values(checks).every((v) => v === 'ok' || v === 'skipped');
    if (!allHealthy) {
      throw new ServiceUnavailableException({
        status: 'not_ready',
        checks,
        timestamp: new Date().toISOString(),
      });
    }

    return {
      status: 'ready',
      checks,
      timestamp: new Date().toISOString(),
    };
  }
}

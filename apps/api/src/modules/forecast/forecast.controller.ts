import {
  Controller,
  Get,
  Post,
  Body,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ForecastService } from './forecast.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';

@ApiTags('Forecast')
@Controller('forecast')
export class ForecastController {
  constructor(private readonly forecastService: ForecastService) {}

  @Get()
  @ApiOperation({ summary: 'Get latest forecast' })
  @ApiResponse({ status: 200, description: 'Latest forecast retrieved' })
  getLatest(@CurrentUser() user: RequestUser) {
    return this.forecastService.getLatestForecast(user.id);
  }

  @Post('generate')
  @ApiOperation({ summary: 'Generate a new forecast' })
  @ApiResponse({ status: 201, description: 'Forecast generated' })
  generateForecast(
    @CurrentUser() user: RequestUser,
    @Body() data: {
      periodStart: string;
      periodEnd: string;
      method?: string;
    },
  ) {
    return this.forecastService.generateForecast(
      user.id,
      data.periodStart,
      data.periodEnd,
      data.method,
    );
  }
}

import {
  Controller,
  Get,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';

@ApiTags('Analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Get financial summary (income/expenses/net) for a period' })
  @ApiResponse({ status: 200, description: 'Summary retrieved' })
  getSummary(
    @CurrentUser() user: RequestUser,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.analyticsService.getSummary(user.id, startDate, endDate);
  }

  @Get('trends')
  @ApiOperation({ summary: 'Get monthly trends (income/expenses over time)' })
  @ApiResponse({ status: 200, description: 'Trends retrieved' })
  getTrends(
    @CurrentUser() user: RequestUser,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.analyticsService.getTrends(user.id, startDate, endDate);
  }

  @Get('category-breakdown')
  @ApiOperation({ summary: 'Get spending breakdown by category' })
  @ApiResponse({ status: 200, description: 'Category breakdown retrieved' })
  getCategoryBreakdown(
    @CurrentUser() user: RequestUser,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.analyticsService.getCategoryBreakdown(user.id, startDate, endDate);
  }

  @Get('top-merchants')
  @ApiOperation({ summary: 'Get top merchants by spending amount' })
  @ApiResponse({ status: 200, description: 'Top merchants retrieved' })
  getTopMerchants(
    @CurrentUser() user: RequestUser,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('limit') limit?: string,
  ) {
    return this.analyticsService.getTopMerchants(
      user.id,
      startDate,
      endDate,
      limit ? parseInt(limit, 10) : undefined,
    );
  }
}

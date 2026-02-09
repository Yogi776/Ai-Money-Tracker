import { Controller, Get, Post } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { GamificationService } from './gamification.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';

@ApiTags('Gamification')
@Controller('gamification')
export class GamificationController {
  constructor(private readonly gamificationService: GamificationService) {}

  @Get('streak')
  @ApiOperation({ summary: 'Get user streak information' })
  @ApiResponse({ status: 200, description: 'Streak information' })
  getStreak(@CurrentUser() user: RequestUser) {
    return this.gamificationService.getStreak(user.id);
  }

  @Get('badges')
  @ApiOperation({ summary: 'Get user badges' })
  @ApiResponse({ status: 200, description: 'User badges' })
  getBadges(@CurrentUser() user: RequestUser) {
    return this.gamificationService.getBadges(user.id);
  }

  @Post('streak/freeze')
  @ApiOperation({ summary: 'Use streak freeze' })
  @ApiResponse({ status: 200, description: 'Streak freeze used' })
  @ApiResponse({ status: 400, description: 'No freeze available' })
  useStreakFreeze(@CurrentUser() user: RequestUser) {
    return this.gamificationService.useStreakFreeze(user.id);
  }

  @Post('streak/restore')
  @ApiOperation({ summary: 'Restore lost streak' })
  @ApiResponse({ status: 200, description: 'Streak restored' })
  @ApiResponse({ status: 400, description: 'Cannot restore streak' })
  restoreStreak(@CurrentUser() user: RequestUser) {
    return this.gamificationService.restoreStreak(user.id);
  }
}

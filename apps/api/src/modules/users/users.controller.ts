import {
  Controller,
  Get,
  Put,
  Body,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { UsersService } from './users.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get user financial profile' })
  @ApiResponse({ status: 200, description: 'Financial profile retrieved' })
  getProfile(@CurrentUser() user: RequestUser) {
    return this.usersService.getProfile(user.id);
  }

  @Put('profile')
  @ApiOperation({ summary: 'Update user financial profile' })
  @ApiResponse({ status: 200, description: 'Financial profile updated' })
  updateProfile(
    @CurrentUser() user: RequestUser,
    @Body() data: {
      monthlyIncome?: number;
      savingsGoal?: number;
      emergencyFundTarget?: number;
      preferredBudgetRule?: string;
      riskTolerance?: string;
      spendingPatterns?: any;
      preferences?: any;
      privacyMode?: boolean;
    },
  ) {
    return this.usersService.updateProfile(user.id, data);
  }

  @Get('onboarding')
  @ApiOperation({ summary: 'Get user onboarding progress' })
  @ApiResponse({ status: 200, description: 'Onboarding progress retrieved' })
  getOnboarding(@CurrentUser() user: RequestUser) {
    return this.usersService.getOnboarding(user.id);
  }

  @Put('onboarding')
  @ApiOperation({ summary: 'Update user onboarding progress' })
  @ApiResponse({ status: 200, description: 'Onboarding progress updated' })
  updateOnboarding(
    @CurrentUser() user: RequestUser,
    @Body() data: {
      currentDay?: number;
      completedSteps?: any;
    },
  ) {
    return this.usersService.updateOnboarding(user.id, data);
  }
}

import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { HouseholdService } from './household.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';

@ApiTags('Household')
@Controller('household')
export class HouseholdController {
  constructor(private readonly householdService: HouseholdService) {}

  @Get()
  @ApiOperation({ summary: 'Get user household' })
  @ApiResponse({ status: 200, description: 'Household information' })
  @ApiResponse({ status: 404, description: 'No household found' })
  getHousehold(@CurrentUser() user: RequestUser) {
    return this.householdService.getHousehold(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new household' })
  @ApiResponse({ status: 201, description: 'Household created' })
  @ApiResponse({ status: 400, description: 'User already has a household' })
  createHousehold(
    @CurrentUser() user: RequestUser,
    @Body('name') name: string,
  ) {
    return this.householdService.createHousehold(user.id, name);
  }

  @Post('invite')
  @ApiOperation({ summary: 'Invite a member to household' })
  @ApiResponse({ status: 201, description: 'Invite created' })
  @ApiResponse({ status: 404, description: 'Household not found' })
  inviteMember(
    @CurrentUser() user: RequestUser,
    @Body('email') email: string,
    @Body('role') role?: string,
  ) {
    return this.householdService.inviteMember(user.id, email, role);
  }

  @Post('join')
  @ApiOperation({ summary: 'Join household with invite token' })
  @ApiResponse({ status: 200, description: 'Joined household' })
  @ApiResponse({ status: 400, description: 'Invalid or expired token' })
  joinHousehold(
    @CurrentUser() user: RequestUser,
    @Body('token') token: string,
  ) {
    return this.householdService.joinHousehold(user.id, token);
  }

  @Get('members')
  @ApiOperation({ summary: 'Get household members' })
  @ApiResponse({ status: 200, description: 'List of members' })
  @ApiResponse({ status: 404, description: 'Household not found' })
  getMembers(@CurrentUser() user: RequestUser) {
    return this.householdService.getMembers(user.id);
  }
}

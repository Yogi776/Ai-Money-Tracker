import { Controller, Get, Post, Patch, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ChallengesService } from './challenges.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';

@ApiTags('Challenges')
@Controller('challenges')
export class ChallengesController {
  constructor(private readonly challengesService: ChallengesService) {}

  @Get()
  @ApiOperation({ summary: 'Get all challenges' })
  @ApiResponse({ status: 200, description: 'List of challenges' })
  getChallenges(@CurrentUser() user: RequestUser) {
    return this.challengesService.getChallenges(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new challenge' })
  @ApiResponse({ status: 201, description: 'Challenge created' })
  createChallenge(
    @CurrentUser() user: RequestUser,
    @Body() data: {
      type: string;
      title: string;
      description?: string;
      targetAmount?: number;
      categoryId?: string;
      startDate: string;
      endDate: string;
      status?: string;
      progress?: number;
    },
  ) {
    return this.challengesService.createChallenge(user.id, {
      ...data,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get challenge by ID' })
  @ApiResponse({ status: 200, description: 'Challenge found' })
  @ApiResponse({ status: 404, description: 'Challenge not found' })
  getChallenge(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.challengesService.getChallenge(user.id, id);
  }

  @Patch(':id/progress')
  @ApiOperation({ summary: 'Update challenge progress' })
  @ApiResponse({ status: 200, description: 'Progress updated' })
  @ApiResponse({ status: 404, description: 'Challenge not found' })
  updateProgress(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body('progress') progress: number,
  ) {
    return this.challengesService.updateProgress(user.id, id, progress);
  }
}

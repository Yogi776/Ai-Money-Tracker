import { Controller, Get, Post, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { EducationService } from './education.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';

@ApiTags('Education')
@Controller('education')
export class EducationController {
  constructor(private readonly educationService: EducationService) {}

  @Get('modules')
  @ApiOperation({ summary: 'Get all education modules' })
  @ApiResponse({ status: 200, description: 'List of education modules' })
  getModules() {
    return this.educationService.getModules();
  }

  @Get('modules/:slug')
  @ApiOperation({ summary: 'Get education module by slug' })
  @ApiResponse({ status: 200, description: 'Module found' })
  @ApiResponse({ status: 404, description: 'Module not found' })
  getModuleBySlug(@Param('slug') slug: string) {
    return this.educationService.getModuleBySlug(slug);
  }

  @Post('modules/:id/complete')
  @ApiOperation({ summary: 'Mark a module as completed' })
  @ApiResponse({ status: 200, description: 'Module marked as completed' })
  @ApiResponse({ status: 404, description: 'Module not found' })
  completeModule(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
  ) {
    return this.educationService.completeModule(user.id, id);
  }

  @Get('progress')
  @ApiOperation({ summary: 'Get user education progress' })
  @ApiResponse({ status: 200, description: 'User progress' })
  getProgress(@CurrentUser() user: RequestUser) {
    return this.educationService.getProgress(user.id);
  }
}

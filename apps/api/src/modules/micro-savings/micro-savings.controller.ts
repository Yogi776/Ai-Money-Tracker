import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { MicroSavingsService } from './micro-savings.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';

@ApiTags('Micro Savings')
@Controller('micro-savings')
export class MicroSavingsController {
  constructor(private readonly microSavingsService: MicroSavingsService) {}

  @Get('rules')
  @ApiOperation({ summary: 'Get all micro savings rules' })
  @ApiResponse({ status: 200, description: 'List of rules' })
  getRules(@CurrentUser() user: RequestUser) {
    return this.microSavingsService.getRules(user.id);
  }

  @Post('rules')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new micro savings rule' })
  @ApiResponse({ status: 201, description: 'Rule created' })
  createRule(
    @CurrentUser() user: RequestUser,
    @Body() data: {
      type: string;
      roundTo?: number;
      percentage?: number;
      fixedAmount?: number;
      goalId?: string;
      isActive?: boolean;
    },
  ) {
    return this.microSavingsService.createRule(user.id, data);
  }

  @Put('rules/:id')
  @ApiOperation({ summary: 'Update a micro savings rule' })
  @ApiResponse({ status: 200, description: 'Rule updated' })
  @ApiResponse({ status: 404, description: 'Rule not found' })
  updateRule(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() data: {
      type?: string;
      roundTo?: number;
      percentage?: number;
      fixedAmount?: number;
      goalId?: string;
      isActive?: boolean;
    },
  ) {
    return this.microSavingsService.updateRule(user.id, id, data);
  }

  @Delete('rules/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a micro savings rule' })
  @ApiResponse({ status: 204, description: 'Rule deleted' })
  @ApiResponse({ status: 404, description: 'Rule not found' })
  deleteRule(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.microSavingsService.deleteRule(user.id, id);
  }
}

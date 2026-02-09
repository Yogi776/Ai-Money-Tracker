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
import { BudgetsService } from './budgets.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import {
  CreateBudgetSchema,
  UpdateBudgetSchema,
} from '@money-tracker/contracts';

@ApiTags('Budgets')
@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all budgets' })
  @ApiResponse({ status: 200, description: 'List of budgets' })
  findAll(@CurrentUser() user: RequestUser) {
    return this.budgetsService.findAll(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get budget by ID' })
  @ApiResponse({ status: 200, description: 'Budget found' })
  @ApiResponse({ status: 404, description: 'Budget not found' })
  findOne(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.budgetsService.findOne(user.id, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new budget' })
  @ApiResponse({ status: 201, description: 'Budget created' })
  create(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(CreateBudgetSchema)) data: unknown,
  ) {
    return this.budgetsService.create(user.id, data as any);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a budget' })
  @ApiResponse({ status: 200, description: 'Budget updated' })
  @ApiResponse({ status: 404, description: 'Budget not found' })
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateBudgetSchema)) data: unknown,
  ) {
    return this.budgetsService.update(user.id, id, data as any);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a budget' })
  @ApiResponse({ status: 204, description: 'Budget deleted' })
  @ApiResponse({ status: 404, description: 'Budget not found' })
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.budgetsService.remove(user.id, id);
  }

  @Get(':id/status')
  @ApiOperation({ summary: 'Get budget status (spending vs limit)' })
  @ApiResponse({ status: 200, description: 'Budget status retrieved' })
  @ApiResponse({ status: 404, description: 'Budget not found' })
  getStatus(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.budgetsService.getStatus(user.id, id);
  }
}

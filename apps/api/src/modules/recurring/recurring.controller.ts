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
import { RecurringService } from './recurring.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import {
  CreateRecurringRuleSchema,
  UpdateRecurringRuleSchema,
} from '@money-tracker/contracts';

@ApiTags('Recurring')
@Controller('recurring')
export class RecurringController {
  constructor(private readonly recurringService: RecurringService) {}

  @Get()
  @ApiOperation({ summary: 'Get all recurring rules' })
  @ApiResponse({ status: 200, description: 'List of recurring rules' })
  findAll(@CurrentUser() user: RequestUser) {
    return this.recurringService.findAll(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get recurring rule by ID' })
  @ApiResponse({ status: 200, description: 'Recurring rule found' })
  @ApiResponse({ status: 404, description: 'Recurring rule not found' })
  findOne(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.recurringService.findOne(user.id, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new recurring rule' })
  @ApiResponse({ status: 201, description: 'Recurring rule created' })
  create(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(CreateRecurringRuleSchema)) data: unknown,
  ) {
    return this.recurringService.create(user.id, data as any);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a recurring rule' })
  @ApiResponse({ status: 200, description: 'Recurring rule updated' })
  @ApiResponse({ status: 404, description: 'Recurring rule not found' })
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateRecurringRuleSchema)) data: unknown,
  ) {
    return this.recurringService.update(user.id, id, data as any);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a recurring rule' })
  @ApiResponse({ status: 204, description: 'Recurring rule deleted' })
  @ApiResponse({ status: 404, description: 'Recurring rule not found' })
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.recurringService.remove(user.id, id);
  }
}

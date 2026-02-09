import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { TransactionsService } from './transactions.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import {
  CreateTransactionSchema,
  UpdateTransactionSchema,
  TransactionFilterSchema,
  PaginationSchema,
} from '@money-tracker/contracts';

@ApiTags('Transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all transactions with filtering and pagination' })
  @ApiResponse({ status: 200, description: 'List of transactions' })
  findAll(
    @CurrentUser() user: RequestUser,
    @Query(new ZodValidationPipe(TransactionFilterSchema)) filters: unknown,
    @Query(new ZodValidationPipe(PaginationSchema)) pagination: unknown,
  ) {
    return this.transactionsService.findAll(
      user.id,
      filters as any,
      pagination as any,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get transaction by ID' })
  @ApiResponse({ status: 200, description: 'Transaction found' })
  @ApiResponse({ status: 404, description: 'Transaction not found' })
  findOne(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.transactionsService.findOne(user.id, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new transaction' })
  @ApiResponse({ status: 201, description: 'Transaction created' })
  create(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(CreateTransactionSchema)) data: unknown,
  ) {
    return this.transactionsService.create(user.id, data as any);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a transaction' })
  @ApiResponse({ status: 200, description: 'Transaction updated' })
  @ApiResponse({ status: 404, description: 'Transaction not found' })
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateTransactionSchema)) data: unknown,
  ) {
    return this.transactionsService.update(user.id, id, data as any);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a transaction' })
  @ApiResponse({ status: 204, description: 'Transaction deleted' })
  @ApiResponse({ status: 404, description: 'Transaction not found' })
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.transactionsService.remove(user.id, id);
  }
}

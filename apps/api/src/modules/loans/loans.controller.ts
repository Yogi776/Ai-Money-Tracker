import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { LoansService } from './loans.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import {
  CreateLoanSchema,
  CreateLoanPaymentSchema,
} from '@money-tracker/contracts';

@ApiTags('Loans')
@Controller('loans')
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  @Get()
  @ApiOperation({ summary: 'Get all loans' })
  @ApiResponse({ status: 200, description: 'List of loans' })
  findAll(@CurrentUser() user: RequestUser) {
    return this.loansService.findAll(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get loan by ID' })
  @ApiResponse({ status: 200, description: 'Loan found' })
  @ApiResponse({ status: 404, description: 'Loan not found' })
  findOne(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.loansService.findOne(user.id, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new loan' })
  @ApiResponse({ status: 201, description: 'Loan created' })
  create(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(CreateLoanSchema)) data: unknown,
  ) {
    return this.loansService.create(user.id, data as any);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a loan' })
  @ApiResponse({ status: 204, description: 'Loan deleted' })
  @ApiResponse({ status: 404, description: 'Loan not found' })
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.loansService.remove(user.id, id);
  }

  @Post(':id/payments')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a payment to a loan' })
  @ApiResponse({ status: 201, description: 'Payment added' })
  @ApiResponse({ status: 404, description: 'Loan not found' })
  addPayment(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(CreateLoanPaymentSchema)) data: unknown,
  ) {
    return this.loansService.addPayment(user.id, id, data as any);
  }

  @Get(':id/schedule')
  @ApiOperation({ summary: 'Get loan EMI schedule (amortization table)' })
  @ApiResponse({ status: 200, description: 'Loan schedule retrieved' })
  @ApiResponse({ status: 404, description: 'Loan not found' })
  getSchedule(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.loansService.getSchedule(user.id, id);
  }
}

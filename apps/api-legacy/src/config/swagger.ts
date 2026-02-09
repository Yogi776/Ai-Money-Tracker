import swaggerJsdoc from 'swagger-jsdoc';
import { env } from './env.js';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AI Money Tracker API',
      version: '1.0.0',
      description: 'REST API for AI-powered expense tracking and financial analytics',
      contact: {
        name: 'API Support',
      },
    },
    servers: [
      {
        url: `http://localhost:${env.PORT}`,
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'auth_token',
        },
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            code: {
              type: 'string',
              description: 'Error code',
            },
            message: {
              type: 'string',
              description: 'Error message',
            },
            details: {
              type: 'object',
              description: 'Additional error details',
            },
            traceId: {
              type: 'string',
              description: 'Request trace ID for debugging',
            },
          },
        },
        User: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
            },
            email: {
              type: 'string',
              format: 'email',
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
            },
            updatedAt: {
              type: 'string',
              format: 'date-time',
            },
          },
        },
        Category: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
            },
            name: {
              type: 'string',
            },
            type: {
              type: 'string',
              enum: ['expense', 'income'],
            },
            isSystemDefault: {
              type: 'boolean',
            },
          },
        },
        Transaction: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
            },
            type: {
              type: 'string',
              enum: ['expense', 'income'],
            },
            amount: {
              type: 'number',
            },
            currency: {
              type: 'string',
            },
            occurredAt: {
              type: 'string',
              format: 'date-time',
            },
            categoryId: {
              type: 'string',
              format: 'uuid',
            },
            merchant: {
              type: 'string',
            },
            notes: {
              type: 'string',
            },
            paymentMethod: {
              type: 'string',
            },
            tags: {
              type: 'array',
              items: {
                type: 'string',
              },
            },
          },
        },
        Pagination: {
          type: 'object',
          properties: {
            page: {
              type: 'integer',
            },
            limit: {
              type: 'integer',
            },
            total: {
              type: 'integer',
            },
            totalPages: {
              type: 'integer',
            },
          },
        },
        Loan: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            loanName: { type: 'string' },
            lenderName: { type: 'string', nullable: true },
            loanType: { type: 'string', enum: ['personal', 'home', 'home_topup', 'lap', 'auto', 'two_wheeler', 'education', 'business', 'msme', 'gold', 'credit_card', 'consumer', 'medical', 'other'] },
            principalAmount: { type: 'number' },
            interestRateAnnual: { type: 'number', description: 'APR %' },
            interestType: { type: 'string', enum: ['reducing_balance', 'simple_interest'] },
            tenureMonths: { type: 'integer' },
            startDate: { type: 'string', format: 'date' },
            emiDayOfMonth: { type: 'integer', nullable: true, minimum: 1, maximum: 28 },
            prepaymentAllowed: { type: 'boolean' },
            prepaymentPenaltyPercent: { type: 'number' },
            foreclosureFeeFlat: { type: 'number' },
            notes: { type: 'string', nullable: true },
            status: { type: 'string', enum: ['active', 'closed'] },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        LoanPayment: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            loanId: { type: 'string', format: 'uuid' },
            paymentDate: { type: 'string', format: 'date' },
            amount: { type: 'number' },
            paymentType: { type: 'string', enum: ['emi', 'prepayment', 'fee'] },
            notes: { type: 'string', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        LoanDashboard: {
          type: 'object',
          properties: {
            emi: { type: 'number' },
            totalPayable: { type: 'number' },
            totalInterest: { type: 'number' },
            totalPrincipalPaidToDate: { type: 'number' },
            totalInterestPaidToDate: { type: 'number' },
            totalPaidToDate: { type: 'number' },
            remainingPrincipal: { type: 'number' },
            remainingInterestEstimate: { type: 'number' },
            remainingBalance: { type: 'number' },
            progressPercent: { type: 'number' },
            nextPaymentDate: { type: 'string', format: 'date', nullable: true },
            nextPaymentAmount: { type: 'number' },
            estimatedCloseDate: { type: 'string', format: 'date' },
          },
        },
      },
    },
    tags: [
      { name: 'Auth', description: 'Authentication endpoints' },
      { name: 'Categories', description: 'Category management' },
      { name: 'Transactions', description: 'Transaction management' },
      { name: 'Recurring', description: 'Recurring transaction rules' },
      { name: 'Analytics', description: 'Financial analytics' },
      { name: 'Forecast', description: 'Expense forecasting' },
      { name: 'Search', description: 'Transaction search' },
      { name: 'Assistant', description: 'AI Assistant' },
      { name: 'Loans', description: 'Loan management, payments, and optimization' },
    ],
  },
  apis: ['./src/modules/**/*.routes.ts', './src/modules/**/*.routes.js'],
};

export const swaggerSpec = swaggerJsdoc(options);

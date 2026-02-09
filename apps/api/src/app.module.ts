import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR, APP_FILTER, APP_PIPE } from '@nestjs/core';

// Common infrastructure
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { CorrelationIdInterceptor } from './common/interceptors/correlation-id.interceptor.js';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { ZodValidationPipe } from './common/pipes/zod-validation.pipe.js';

// Domain modules
import { HealthModule } from './modules/health/health.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { TransactionsModule } from './modules/transactions/transactions.module.js';
import { BudgetsModule } from './modules/budgets/budgets.module.js';
import { RecurringModule } from './modules/recurring/recurring.module.js';
import { AnalyticsModule } from './modules/analytics/analytics.module.js';
import { ForecastModule } from './modules/forecast/forecast.module.js';
import { SearchModule } from './modules/search/search.module.js';
import { LoansModule } from './modules/loans/loans.module.js';
import { GamificationModule } from './modules/gamification/gamification.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { AssistantModule } from './modules/assistant/assistant.module.js';
import { HouseholdModule } from './modules/household/household.module.js';
import { EducationModule } from './modules/education/education.module.js';
import { MicroSavingsModule } from './modules/micro-savings/micro-savings.module.js';
import { ChallengesModule } from './modules/challenges/challenges.module.js';
import { AuditModule } from './modules/audit/audit.module.js';

@Module({
  imports: [
    // Platform modules (no auth required)
    HealthModule,

    // Core domain modules
    AuthModule,
    UsersModule,
    CategoriesModule,
    TransactionsModule,
    BudgetsModule,
    RecurringModule,
    AnalyticsModule,
    ForecastModule,
    SearchModule,
    LoansModule,

    // Feature modules
    GamificationModule,
    NotificationsModule,
    AssistantModule,
    HouseholdModule,
    EducationModule,
    MicroSavingsModule,
    ChallengesModule,

    // Platform modules
    AuditModule,
  ],
  providers: [
    // Global exception filter
    { provide: APP_FILTER, useClass: AllExceptionsFilter },

    // Global interceptors (order matters: correlation first, then logging)
    { provide: APP_INTERCEPTOR, useClass: CorrelationIdInterceptor },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },

    // Global auth guard (controllers can opt-out with @Public())
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}

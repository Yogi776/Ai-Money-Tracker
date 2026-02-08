/**
 * Agents Module Index
 * Exports all MCP agents
 */

// Base agent class
export * from './base-agent.js';

// Individual agents
export { dataAnalystAgent, DataAnalystAgent, QueryIntent, QueryResult } from './data-analyst.js';
export { financeAssistantAgent, FinanceAssistantAgent } from './finance-assistant.js';
export { costSavingAgent, CostSavingAgent, SavingsAnalysis, SavingSuggestion } from './cost-saving.js';
export { costOptimizationAgent, CostOptimizationAgent, OptimizationPlan } from './cost-optimization.js';
export { forecastAgent } from './forecast-agent.js';
export { goalAgent } from './goal-agent.js';
export { scenarioAgent } from './scenario-agent.js';
export { advisorAgent } from './advisor-agent.js';
export { benchmarkAgent } from './benchmark-agent.js';
export { investmentAgent, InvestmentAgent } from './investment-agent.js';
export * from './investment-agent.schema.js';
export * from './investment-agent.constants.js';
export { subscriptionAgent, SubscriptionAgent } from './subscription-agent.js';
export * from './subscription-agent.schema.js';
// Export subscription constants with prefix to avoid conflicts
export {
  CADENCE_RANGES,
  AMOUNT_VARIANCE,
  MIN_OCCURRENCES,
  CONFIDENCE_WEIGHTS,
  CONFIDENCE_THRESHOLDS,
  KNOWN_SERVICES,
  NOTIFICATION_CONFIG,
  formatAmount,
} from './subscription-agent.constants.js';
export { adminAgent, AdminAgent } from './admin-agent.js';
export * from './admin-agent.schema.js';

// New Feature Agents
export { anomalyAgent, AnomalyAgent } from './anomaly-agent.js';
export { debtAgent, DebtAgent } from './debt-agent.js';
export { incomeAgent, IncomeAgent } from './income-agent.js';
export { coachingAgent, CoachingAgent } from './coaching-agent.js';
export { educationAgent, EducationAgent } from './education-agent.js';
// Export admin constants with prefix to avoid conflicts
export {
  LANGUAGE_SCRIPT_PATTERNS,
  HINGLISH_KEYWORDS,
  STAGE_INDICATORS,
  INDIAN_TERMS,
  QUESTION_RULES,
  AGENT_ROUTING_PRIORITY,
  FALLBACK_AGENTS,
  enforceWordLimit,
} from './admin-agent.constants.js';

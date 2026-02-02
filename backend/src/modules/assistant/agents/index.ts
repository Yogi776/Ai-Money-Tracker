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

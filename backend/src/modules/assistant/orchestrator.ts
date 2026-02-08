import { dataAnalystAgent, QueryIntent } from './agents/data-analyst.js';
import { financeAssistantAgent } from './agents/finance-assistant.js';
import { costSavingAgent, SavingsAnalysis } from './agents/cost-saving.js';
import { costOptimizationAgent, OptimizationPlan } from './agents/cost-optimization.js';
import { forecastAgent } from './agents/forecast-agent.js';
import { goalAgent } from './agents/goal-agent.js';
import { scenarioAgent } from './agents/scenario-agent.js';
import { advisorAgent } from './agents/advisor-agent.js';
import { benchmarkAgent } from './agents/benchmark-agent.js';
import { investmentAgent } from './agents/investment-agent.js';
import { subscriptionAgent } from './agents/subscription-agent.js';
import { anomalyAgent } from './agents/anomaly-agent.js';
import { debtAgent } from './agents/debt-agent.js';
import { incomeAgent } from './agents/income-agent.js';
import { coachingAgent } from './agents/coaching-agent.js';
import { educationAgent } from './agents/education-agent.js';
import { expenseAgent } from './expense-tracker/expense-agent.js';
import { ForecastAnalysis } from '../forecast/forecast.schema.js';
import { openaiService, AIModelId, AVAILABLE_MODELS } from '../../services/openai.service.js';
import { smartErrorHandler } from './services/error-handler.js';
import { intentClassifier, ClassifiedIntent } from './intent-classifier.js';
import { logger } from '../../utils/logger.js';
import { cacheService } from '../../services/cache.service.js';
import crypto from 'crypto';

// Cache TTL
const OPENAI_RESPONSE_CACHE_TTL = 300; // 5 minutes for OpenAI responses

/**
 * Create a hash for cache key generation
 */
function hashString(str: string): string {
  return crypto.createHash('sha256').update(str).digest('hex').substring(0, 16);
}

// MCP Orchestrator - Routes queries to appropriate agents using Intent Classification
export class AssistantOrchestrator {
  async processQuery(
    userId: string,
    query: string,
    context: ConversationContext,
    model?: AIModelId
  ): Promise<OrchestratorResponse> {
    // Try OpenAI first if available
    if (openaiService.isAvailable()) {
      try {
        const messages = [
          ...context.messages.slice(-10).map(m => ({
            role: m.role as 'user' | 'assistant' | 'system',
            content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
          })),
          { role: 'user' as const, content: query },
        ];

        // Create cache key from query + recent context hash
        const contextHash = hashString(messages.slice(-3).map(m => m.content).join('|'));
        const queryHash = hashString(query);
        const cacheKey = `openai:${userId}:${model || 'default'}:${queryHash}:${contextHash}`;

        // Try to get cached response (5 min TTL)
        const cachedResponse = await cacheService.get<OrchestratorResponse>(cacheKey);
        if (cachedResponse) {
          logger.debug({ userId, cacheKey }, 'OpenAI response cache hit');
          return cachedResponse;
        }

        const response = await openaiService.chat(userId, messages, model);
        
        const result: OrchestratorResponse = {
          text: response.text,
          data: response.data,
          suggestions: this.generateSuggestions(query),
        };

        // Cache the response
        await cacheService.set(cacheKey, result, OPENAI_RESPONSE_CACHE_TTL);
        
        return result;
      } catch (error) {
        logger.warn({ error }, 'OpenAI error, falling back to keyword-based system');
        // Fall through to keyword-based system
      }
    }

    // Fallback to keyword-based system
    return this.processQueryFallback(userId, query, context);
  }

  // Fallback keyword-based processing using Intent Classifier
  private async processQueryFallback(
    userId: string,
    query: string,
    _context: ConversationContext
  ): Promise<OrchestratorResponse> {
    // Use enhanced intent classifier
    const classifiedIntent = intentClassifier.classify(query);
    const entities = classifiedIntent.extractedEntities;
    
    // Log classification for debugging
    logger.debug({ query, primaryAgent: classifiedIntent.primaryAgent, confidence: classifiedIntent.confidence }, 'Intent classified');
    
    // Route to appropriate agent based on classification
    switch (classifiedIntent.primaryAgent) {
      case 'data_analyst':
        const dataIntent = this.buildDataQueryIntent(query, entities);
        return this.handleDataQuery(userId, dataIntent, query);
      
      case 'cost_saving':
        return this.handleSavingsQuery(userId);
      
      case 'cost_optimization':
        return this.handleOptimizationQuery(userId);

      case 'forecast':
        // Check if multi-month forecast
        if (entities.numberOfMonths && entities.numberOfMonths > 1) {
          return this.handleMultiMonthForecastQuery(userId, entities.numberOfMonths);
        }
        return this.handleForecastQuery(userId);

      case 'goal':
        // Check if affordability check or goal query
        if (query.toLowerCase().includes('afford') || query.toLowerCase().includes('can i buy')) {
          return this.handleAffordabilityQuery(userId, entities.amount || 0);
        }
        return this.handleGoalQuery(userId, entities.amount);

      case 'scenario':
        return this.handleScenarioQuery(userId, query);

      case 'advisor':
        return this.handleAdvisorQuery(userId);

      case 'benchmark':
        return this.handleBenchmarkQuery(userId, entities.category);
      
      case 'investment':
        return this.handleInvestmentQuery(userId, query, entities);
      
      case 'subscription':
        return this.handleSubscriptionQuery(userId, query);
      
      case 'anomaly':
        return this.handleAnomalyQuery(userId, query);
      
      case 'debt':
        return this.handleDebtQuery(userId, query);
      
      case 'income':
        return this.handleIncomeQuery(userId, query);
      
      case 'coaching':
        return this.handleCoachingQuery(userId, query);
      
      case 'education':
        return this.handleEducationQuery(userId, query);

      case 'expense_tracking':
        return this.handleExpenseTrackingQuery(userId, query);
      
      default:
        // Check confidence - if too low, show help
        if (classifiedIntent.confidence < 20) {
          return this.handleGeneralQuery(query);
        }
        
        // Try to help with suggestions based on detected intents
        const suggestions = intentClassifier.suggestFollowUps(classifiedIntent);
        return {
          text: this.buildUncertainResponse(classifiedIntent),
          data: null,
          suggestions: suggestions.length > 0 ? suggestions : [
            'How much did I spend last month?',
            'Forecast next 3 months',
            'Can I afford a ₹10,000 purchase?',
            'How does my spending compare?',
          ],
        };
    }
  }

  /**
   * Build response when intent is uncertain
   */
  private buildUncertainResponse(intent: ClassifiedIntent): string {
    let response = `I'm not quite sure what you're asking about. `;
    
    if (intent.detectedIntents.length > 0 && intent.detectedIntents[0] !== 'general') {
      response += `It seems like you might be interested in **${intent.detectedIntents.join(' or ')}**. `;
    }
    
    response += `\n\nHere's what I can help you with:\n`;
    response += `- **Spending data**: "How much did I spend last month?"\n`;
    response += `- **Forecasts**: "What will I spend next month?"\n`;
    response += `- **Goals**: "Can I afford a ₹10,000 purchase?"\n`;
    response += `- **Scenarios**: "What if I reduce dining by 20%?"\n`;
    response += `- **Benchmarks**: "Am I spending too much on food?"\n`;
    response += `- **Advice**: "Give me financial advice"\n`;
    response += `- **Investments**: "Where should I invest ₹25,000/month?"\n`;
    response += `- **Subscriptions**: "Show my subscriptions"\n`;
    
    return response;
  }

  /**
   * Build data query intent from entities
   */
  private buildDataQueryIntent(query: string, entities: ClassifiedIntent['extractedEntities']): QueryIntent {
    const lowerQuery = query.toLowerCase();
    
    // Determine query type
    let type: QueryIntent['type'] = 'total_spent';
    
    if (lowerQuery.includes('breakdown') || lowerQuery.includes('category')) {
      type = 'category_breakdown';
    } else if (lowerQuery.includes('trend')) {
      type = 'spending_trend';
    } else if (lowerQuery.includes('top') || lowerQuery.includes('biggest') || lowerQuery.includes('largest')) {
      type = 'top_expenses';
    } else if (lowerQuery.includes('compare')) {
      type = 'compare_periods';
    }
    
    // Build params
    const params: QueryIntent['params'] = {};
    
    // Set date range based on timeframe
    const now = new Date();
    switch (entities.timeframe) {
      case 'this_month':
        params.from = new Date(now.getFullYear(), now.getMonth(), 1);
        params.to = now;
        break;
      case 'last_month':
        params.from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        params.to = new Date(now.getFullYear(), now.getMonth(), 0);
        break;
      default:
        // Default to last month
        params.from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        params.to = new Date(now.getFullYear(), now.getMonth(), 0);
    }
    
    if (entities.category) {
      params.category = entities.category;
    }
    
    return { type, params };
  }

  private generateSuggestions(query: string): string[] {
    // Use intent classifier for smart suggestions
    const classifiedIntent = intentClassifier.classify(query);
    const suggestions = intentClassifier.suggestFollowUps(classifiedIntent);
    
    if (suggestions.length > 0) {
      return suggestions;
    }
    
    // Fallback to basic suggestions based on query keywords
    const lowerQuery = query.toLowerCase();
    
    if (lowerQuery.includes('spend') || lowerQuery.includes('spent')) {
      return ['Show breakdown by category', 'How does my spending compare?', 'What if I reduce by 10%?'];
    }
    if (lowerQuery.includes('save') || lowerQuery.includes('saving')) {
      return ['How long to save ₹50,000?', 'Get financial health score', 'Create a budget plan'];
    }
    if (lowerQuery.includes('category') || lowerQuery.includes('breakdown')) {
      return ['Am I spending too much on food?', 'What if I reduce dining?', 'Show reasonable budgets'];
    }
    if (lowerQuery.includes('trend') || lowerQuery.includes('monthly')) {
      return ['Forecast next 3 months', 'Compare to benchmarks', 'What if I cut 20%?'];
    }
    if (lowerQuery.includes('budget') || lowerQuery.includes('plan') || lowerQuery.includes('optimize')) {
      return ['Get financial health score', 'What should my emergency fund be?', 'Create savings goals'];
    }
    if (lowerQuery.includes('forecast') || lowerQuery.includes('predict')) {
      return ['Can I afford a major purchase?', 'What if I save more?', 'Compare to benchmarks'];
    }
    if (lowerQuery.includes('goal') || lowerQuery.includes('afford')) {
      return ['Create a savings plan', 'What if I reduce expenses?', 'Show financial health'];
    }
    if (lowerQuery.includes('compare') || lowerQuery.includes('benchmark')) {
      return ['Get financial advice', 'What if I reduce spending?', 'Show improvement areas'];
    }
    if (lowerQuery.includes('advice') || lowerQuery.includes('health')) {
      return ['How does my spending compare?', 'Set financial goals', 'Create optimization plan'];
    }
    
    return ['Show my spending this month', 'Forecast next 3 months', 'Get financial health score'];
  }

  getAvailableModels() {
    return AVAILABLE_MODELS;
  }

  private async handleDataQuery(
    userId: string,
    queryIntent: QueryIntent,
    originalQuery: string
  ): Promise<OrchestratorResponse> {
    // Build cache key based on user, query type, and params
    const cacheKey = `assistant:data:${userId}:${queryIntent.type}:${JSON.stringify(queryIntent.params)}`;
    
    // Try to get cached response (5 minute TTL for assistant queries - reduces Neon latency)
    const cachedResponse = await cacheService.getOrSet<OrchestratorResponse>(
      cacheKey,
      async () => {
        // Query data using Data Analyst agent
        const queryResult = await dataAnalystAgent.query(userId, queryIntent);

        // Format response using Finance Assistant agent
        const formatted = financeAssistantAgent.formatResponse(queryResult, originalQuery);

        return {
          text: formatted.text,
          data: formatted.dataVisualization,
          insights: formatted.insights,
          suggestions: this.getSuggestions(queryIntent.type),
        };
      },
      300 // 5 minute cache TTL (helps with Neon cold starts)
    );
    
    return cachedResponse;
  }

  private async handleSavingsQuery(userId: string): Promise<OrchestratorResponse> {
    // Cache key for savings analysis
    const cacheKey = `assistant:savings:${userId}`;
    
    return cacheService.getOrSet<OrchestratorResponse>(
      cacheKey,
      async () => {
        // Analyze savings using Cost Saving agent
        const analysis = await costSavingAgent.analyzeSavings(userId);

        return {
          text: this.formatSavingsResponse(analysis),
          data: {
            type: 'savings',
            analysis,
          },
          suggestions: [
            'Create an optimization plan',
            'Show my spending trend',
            'What are my top expenses?',
          ],
        };
      },
      300 // 5 minute cache (helps with Neon cold starts)
    );
  }

  private async handleOptimizationQuery(userId: string): Promise<OrchestratorResponse> {
    // Get savings analysis
    const analysis = await costSavingAgent.analyzeSavings(userId);
    
    // Create optimization plan
    const plan = costOptimizationAgent.createPlan(analysis);

    return {
      text: this.formatOptimizationResponse(plan),
      data: {
        type: 'optimization',
        plan,
      },
      suggestions: [
        'Show my spending breakdown',
        'How much can I save on food?',
        'Compare this month to last month',
      ],
    };
  }

  private async handleForecastQuery(userId: string): Promise<OrchestratorResponse> {
    // Cache key for single-month forecast
    const cacheKey = `assistant:forecast:${userId}:single`;
    
    return cacheService.getOrSet<OrchestratorResponse>(
      cacheKey,
      async () => {
        // Generate forecast analysis using Forecast Agent
        const forecastAnalysis = await forecastAgent.analyzeForecast(userId, {
          includeRecommendations: true,
          includeRiskAssessment: true,
        });

        return {
          text: this.formatForecastResponse(forecastAnalysis),
          data: {
            type: 'forecast',
            forecast: forecastAnalysis.forecast,
            insights: forecastAnalysis.insights,
            recommendations: forecastAnalysis.recommendations,
            riskAssessment: forecastAnalysis.riskAssessment,
            actionPlan: forecastAnalysis.actionPlan,
          },
          suggestions: [
            'Forecast next 3 months',
            'Get budget recommendations',
            'Show my spending by category',
          ],
        };
      },
      300 // 5 minute cache (helps with Neon cold starts)
    );
  }

  private async handleMultiMonthForecastQuery(userId: string, numberOfMonths: number): Promise<OrchestratorResponse> {
    // Cache key for multi-month forecast
    const cacheKey = `assistant:forecast:${userId}:multi:${numberOfMonths}`;
    
    return cacheService.getOrSet<OrchestratorResponse>(
      cacheKey,
      async () => {
        // Generate multi-month forecast analysis using Forecast Agent
        const multiMonthAnalysis = await forecastAgent.analyzeMultiMonthForecast(userId, numberOfMonths);

        return {
          text: this.formatMultiMonthForecastResponse(multiMonthAnalysis, numberOfMonths),
          data: {
            type: 'multi_month_forecast',
            monthlyForecasts: multiMonthAnalysis.monthlyForecasts,
            totalPredicted: multiMonthAnalysis.totalPredicted,
            averageMonthly: multiMonthAnalysis.averageMonthly,
            averageConfidence: multiMonthAnalysis.averageConfidence,
            trend: multiMonthAnalysis.trend,
            insights: multiMonthAnalysis.insights,
            recommendations: multiMonthAnalysis.recommendations,
            riskAssessment: multiMonthAnalysis.riskAssessment,
          },
          suggestions: [
            'Get budget recommendations',
            'Show my spending breakdown',
            'How can I save money over the next months?',
          ],
        };
      },
      300 // 5 minute cache (helps with Neon cold starts)
    );
  }

  private formatMultiMonthForecastResponse(
    analysis: {
      monthlyForecasts: Array<{ month: string; monthName: string; forecast: { totalPredicted: number; confidence: number; trend: { direction: string } } }>;
      totalPredicted: number;
      averageMonthly: number;
      averageConfidence: number;
      trend: { direction: string; percentChange: number; description: string };
      insights: Array<{ type: string; title: string; description: string; impact: string }>;
      recommendations: Array<{ title: string; description: string; potentialSavings?: number }>;
      riskAssessment?: { overallRisk: string; riskScore: number; summary: string };
      summary: string;
    },
    numberOfMonths: number
  ): string {
    const avgConfidence = Math.round(analysis.averageConfidence * 100);

    let response = `## ${numberOfMonths}-Month Spending Forecast\n\n`;
    response += `${analysis.summary}\n\n`;

    // Confidence indicator
    const confidenceIcon = avgConfidence >= 80 ? '🟢' : avgConfidence >= 60 ? '🟡' : '🔴';
    response += `${confidenceIcon} **Average Confidence**: ${avgConfidence}%\n\n`;

    // Monthly breakdown
    response += `### Monthly Predictions\n\n`;
    for (const month of analysis.monthlyForecasts) {
      const trendIcon = month.forecast.trend.direction === 'increasing' ? '📈' : 
                        month.forecast.trend.direction === 'decreasing' ? '📉' : '➡️';
      const confidence = Math.round(month.forecast.confidence * 100);
      response += `- **${month.monthName}**: ₹${month.forecast.totalPredicted.toLocaleString()} (${confidence}% confidence) ${trendIcon}\n`;
    }
    response += `\n`;

    // Totals section
    response += `### Summary\n`;
    response += `- **Total Predicted**: ₹${analysis.totalPredicted.toLocaleString()}\n`;
    response += `- **Average Monthly**: ₹${analysis.averageMonthly.toLocaleString()}\n`;
    response += `- **Trend**: ${analysis.trend.description}\n\n`;

    // Key insights
    if (analysis.insights.length > 0) {
      response += `### Key Insights\n`;
      for (const insight of analysis.insights.slice(0, 3)) {
        const impactIcon = insight.impact === 'high' ? '🔴' : insight.impact === 'medium' ? '🟡' : '🟢';
        response += `${impactIcon} **${insight.title}**: ${insight.description}\n`;
      }
      response += `\n`;
    }

    // Recommendations
    if (analysis.recommendations.length > 0) {
      response += `### Recommendations\n`;
      for (const rec of analysis.recommendations.slice(0, 3)) {
        response += `- **${rec.title}**: ${rec.description}`;
        if (rec.potentialSavings) {
          response += ` 💰 Save up to ₹${rec.potentialSavings.toLocaleString()}`;
        }
        response += `\n`;
      }
      response += `\n`;
    }

    // Risk assessment
    if (analysis.riskAssessment) {
      const riskIcon = analysis.riskAssessment.overallRisk === 'high' ? '⚠️' :
                       analysis.riskAssessment.overallRisk === 'medium' ? '🟡' : '✅';
      response += `### Risk Assessment\n`;
      response += `${riskIcon} ${analysis.riskAssessment.summary}\n`;
    }

    return response;
  }

  private handleGeneralQuery(_query: string): OrchestratorResponse {
    return {
      text: `**🤖 AI Finance Assistant**

I can help you understand your finances better. Here are some things you can ask me:

**📊 Spending Analysis:**
• "How much did I spend last month?"
• "Show spending by category"
• "What's my spending trend?"

**🔮 Forecasting:**
• "Forecast next month spending"
• "Forecast next 3 months"
• "What will I spend in the coming quarter?"

**💡 Savings & Optimization:**
• "How can I save money?"
• "What are my biggest expenses?"
• "Create a budget plan"

**🎯 Financial Goals:**
• "How long to save ₹50,000?"
• "Can I afford a ₹10,000 purchase?"
• "Show my goal progress"

**🔄 What-If Scenarios:**
• "What if I reduce dining by 20%?"
• "What if I cancel my subscriptions?"
• "What if I save ₹5,000 more per month?"

**📈 Comparisons & Benchmarks:**
• "Am I spending too much on food?"
• "How does my spending compare to average?"
• "What's a reasonable entertainment budget?"

**💼 Financial Advice:**
• "Get my financial health score"
• "What should my emergency fund be?"
• "Give me personalized financial advice"

**💹 Investment Suggestions:**
• "Where should I invest ₹25,000/month?"
• "Suggest investment allocation for medium risk"
• "What returns can I expect from SIP in 7 years?"

What would you like to know?`,
      data: null,
      suggestions: [
        'How much did I spend this month?',
        'Forecast next 3 months',
        'Can I afford a ₹10,000 purchase?',
        'How does my spending compare?',
      ],
    };
  }

  private extractCategory(query: string): string | undefined {
    const categories = ['food', 'transport', 'shopping', 'bills', 'entertainment', 
                        'healthcare', 'education', 'dining', 'groceries', 'utilities'];
    const lowerQuery = query.toLowerCase();
    
    for (const cat of categories) {
      if (lowerQuery.includes(cat)) {
        return cat;
      }
    }
    return undefined;
  }

  private getSuggestions(queryType: string): string[] {
    const suggestionMap: Record<string, string[]> = {
      'total_spent': ['Show breakdown by category 📊', 'Compare to last month ↔️', 'What were my top expenses? 💸', 'How can I save money? 💡'],
      'category_breakdown': ['Which category should I reduce?', 'Show spending trend', 'Create a budget', 'Am I spending too much on food?'],
      'spending_trend': ['Why did spending increase?', 'Compare to previous period', 'How to reduce spending?', 'Forecast next month'],
      'top_expenses': ['Show by category', 'Find savings opportunities', 'Create optimization plan', 'Can I reduce these?'],
      'compare_periods': ['What caused the change?', 'Show category breakdown', 'How to improve?', 'Set a budget goal'],
    };
    return suggestionMap[queryType] || ['Show my spending', 'Help me save', 'Create a budget'];
  }

  private formatSavingsResponse(analysis: SavingsAnalysis): string {
    let response = `**💰 Savings Analysis Report**

`;
    
    // Health Score
    const healthEmoji = analysis.healthScore >= 70 ? '🟢' : analysis.healthScore >= 40 ? '🟡' : '🔴';
    response += `**Financial Health Score:** ${healthEmoji} ${analysis.healthScore}/100\n\n`;
    
    // Summary Stats
    response += `**📊 Summary:**\n`;
    response += `• Monthly spend: ₹${analysis.totalMonthlySpend.toLocaleString('en-IN')}\n`;
    response += `• Potential savings: ₹${analysis.potentialMonthlySavings.toLocaleString('en-IN')}/month\n\n`;

    // Category Analysis
    if (analysis.categoryAnalysis && analysis.categoryAnalysis.length > 0) {
      response += `**📈 Top Categories:**\n`;
      for (const cat of analysis.categoryAnalysis.slice(0, 3)) {
        const trendIcon = cat.trend === 'increasing' ? '↑' : cat.trend === 'decreasing' ? '↓' : '→';
        response += `• ${cat.category}: ₹${cat.currentSpend.toLocaleString('en-IN')}/mo (${cat.percentage}%) ${trendIcon}\n`;
      }
      response += '\n';
    }

    // Recommendations
    if (analysis.suggestions.length > 0) {
      response += `**💡 Recommendations (${analysis.suggestions.length}):**\n\n`;
      for (const suggestion of analysis.suggestions.slice(0, 3)) {
        const icon = suggestion.priority === 'high' ? '🔴' : suggestion.priority === 'medium' ? '🟡' : '🟢';
        response += `${icon} **${suggestion.category}**\n`;
        response += `   ${suggestion.suggestion}\n`;
        response += `   *Potential savings: ₹${suggestion.potentialSavings.toLocaleString('en-IN')}/month*\n\n`;
      }
    } else {
      response += `✅ ${analysis.summary}`;
    }

    return response;
  }

  private formatOptimizationResponse(plan: OptimizationPlan): string {
    let response = `**🎯 Your Personalized Optimization Plan**

`;
    
    // Overview
    response += `**📊 Overview:**\n`;
    response += `• Current spend: ₹${plan.currentMonthlySpend.toLocaleString('en-IN')}/month\n`;
    response += `• Target spend: ₹${plan.targetMonthlySpend.toLocaleString('en-IN')}/month\n`;
    response += `• Potential savings: ₹${plan.potentialSavings.toLocaleString('en-IN')}/month (${plan.savingsRate}%)\n\n`;

    // Budget Breakdown (50/30/20 rule)
    response += `**💵 Recommended Budget Split:**\n`;
    for (const cat of plan.budgetBreakdown) {
      response += `• ${cat.category}: ₹${cat.recommended.toLocaleString('en-IN')} (${cat.percentage}%)\n`;
    }
    response += '\n';

    // Action Items
    if (plan.actionItems.length > 0) {
      response += `**✅ Action Items (Top ${Math.min(3, plan.actionItems.length)}):**\n\n`;
      for (const item of plan.actionItems.slice(0, 3)) {
        const difficultyIcon = item.difficulty === 'easy' ? '🟢' : item.difficulty === 'medium' ? '🟡' : '🔴';
        response += `${difficultyIcon} **${item.title}**\n`;
        response += `   ${item.description}\n`;
        response += `   *Save ₹${item.potentialSavings.toLocaleString('en-IN')}/month*\n`;
        if (item.steps && item.steps.length > 0) {
          response += `   Steps:\n`;
          for (const step of item.steps.slice(0, 2)) {
            response += `   → ${step}\n`;
          }
        }
        response += '\n';
      }
    }

    // Weekly Goals
    if (plan.weeklyGoals.length > 0) {
      response += `**📅 4-Week Plan:**\n`;
      for (const goal of plan.weeklyGoals) {
        response += `• Week ${goal.week}: ${goal.goal}\n`;
      }
      response += '\n';
    }

    response += `\n📝 ${plan.summary}`;

    return response;
  }

  private formatForecastResponse(analysis: ForecastAnalysis): string {
    const { forecast, insights, recommendations, riskAssessment, actionPlan } = analysis;
    
    let response = `### 📊 Next Month Spending Forecast\n\n`;
    
    // Main prediction
    const confidenceLevel = forecast.confidence >= 0.8 ? 'High' : forecast.confidence >= 0.6 ? 'Moderate' : 'Lower';
    const confidenceEmoji = forecast.confidence >= 0.8 ? '🟢' : forecast.confidence >= 0.6 ? '🟡' : '🔴';
    
    response += `**Predicted Spending:** ₹${forecast.totalPredicted.toLocaleString('en-IN')}\n`;
    response += `**Expected Range:** ₹${forecast.confidenceInterval.lower.toLocaleString('en-IN')} - ₹${forecast.confidenceInterval.upper.toLocaleString('en-IN')}\n`;
    response += `**Confidence:** ${confidenceEmoji} ${confidenceLevel} (${Math.round(forecast.confidence * 100)}%)\n\n`;

    // Trend
    if (forecast.trend) {
      const trendIcon = forecast.trend.direction === 'increasing' ? '📈' : forecast.trend.direction === 'decreasing' ? '📉' : '➡️';
      response += `### ${trendIcon} Trend Analysis\n`;
      response += `${forecast.trend.description}\n\n`;
    }

    // Comparison
    if (forecast.vsLastMonth) {
      const changeDir = forecast.vsLastMonth.amount > 0 ? 'more' : 'less';
      const changeIcon = forecast.vsLastMonth.amount > 0 ? '↑' : '↓';
      response += `**vs Last Month:** ${changeIcon} ₹${Math.abs(forecast.vsLastMonth.amount).toLocaleString('en-IN')} ${changeDir} (${forecast.vsLastMonth.percentChange > 0 ? '+' : ''}${forecast.vsLastMonth.percentChange}%)\n\n`;
    }

    // Top categories
    if (forecast.byCategory && forecast.byCategory.length > 0) {
      response += `### 📑 Predicted by Category\n`;
      for (const cat of forecast.byCategory.slice(0, 5)) {
        const catTrend = cat.trend === 'increasing' ? '↑' : cat.trend === 'decreasing' ? '↓' : '→';
        response += `- **${cat.categoryName}:** ₹${cat.predicted.toLocaleString('en-IN')} ${catTrend}\n`;
      }
      response += '\n';
    }

    // Key Insights
    if (insights && insights.length > 0) {
      response += `### 💡 Key Insights\n`;
      for (const insight of insights.slice(0, 3)) {
        const impactIcon = insight.impact === 'high' ? '🔴' : insight.impact === 'medium' ? '🟡' : '🟢';
        response += `${impactIcon} **${insight.title}**\n`;
        response += `   ${insight.description}\n\n`;
      }
    }

    // Risk Assessment
    if (riskAssessment) {
      const riskIcon = riskAssessment.overallRisk === 'high' ? '⚠️' : riskAssessment.overallRisk === 'medium' ? '⚡' : 'ℹ️';
      response += `### ${riskIcon} Risk Assessment\n`;
      response += `${riskAssessment.summary}\n\n`;
    }

    // Recommendations
    if (recommendations && recommendations.length > 0) {
      response += `### 🎯 Recommendations\n`;
      for (const rec of recommendations.slice(0, 3)) {
        const prioIcon = rec.priority === 'high' ? '🔴' : rec.priority === 'medium' ? '🟡' : '🟢';
        response += `${prioIcon} **${rec.title}**\n`;
        response += `   ${rec.description}\n`;
        if (rec.potentialSavings) {
          response += `   *Potential savings: ₹${rec.potentialSavings.toLocaleString('en-IN')}*\n`;
        }
        response += '\n';
      }
    }

    // Action Plan Summary
    if (actionPlan) {
      response += `### 📅 Budget Plan\n`;
      response += `- **Weekly Budget:** ₹${actionPlan.weeklyBudget.toLocaleString('en-IN')}\n`;
      response += `- **Daily Budget:** ₹${actionPlan.dailyBudget.toLocaleString('en-IN')}\n`;
      response += `- **Target Savings:** ₹${actionPlan.totalTargetSavings.toLocaleString('en-IN')}\n\n`;
    }

    return response;
  }

  // =============================================================================
  // NEW AGENT HANDLERS
  // =============================================================================

  private async handleGoalQuery(userId: string, amount?: number): Promise<OrchestratorResponse> {
    try {
      if (amount && amount > 0) {
        const projection = await goalAgent.calculateTimeToGoal(userId, amount);
        
        let text = `## 🎯 Savings Goal Analysis\n\n`;
        text += `**Target Amount:** ₹${projection.targetAmount.toLocaleString()}\n`;
        text += `**Current Savings Rate:** ₹${projection.currentSavingsRate.toLocaleString()}/month\n\n`;
        
        if (projection.isAchievable) {
          text += `### Timeline\n`;
          text += `- **Months to Goal:** ${projection.monthsToReach} months\n`;
          text += `- **Target Date:** ${projection.projectedDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}\n\n`;
        } else {
          text += `### ⚠️ Challenge Detected\n`;
          text += `With your current savings rate, this goal may take longer than expected.\n\n`;
        }

        text += `### 💡 Suggestions\n`;
        for (const suggestion of projection.suggestions) {
          text += `- ${suggestion}\n`;
        }

        return {
          text,
          data: { type: 'goal_projection', ...projection },
          suggestions: ['Check my goal progress', 'Can I afford a major purchase?', 'How can I save more?'],
        };
      } else {
        const analysis = await goalAgent.analyzeGoals(userId);
        const text = await goalAgent.explainGoalStatus(userId);

        return {
          text,
          data: { type: 'goal_analysis', ...analysis },
          suggestions: ['How long to save ₹50000?', 'Create a savings plan', 'Show my spending breakdown'],
        };
      }
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'goals' });
      return {
        text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`,
        data: null,
        suggestions: errorResponse.alternativeQueries,
      };
    }
  }

  private async handleAffordabilityQuery(userId: string, amount: number): Promise<OrchestratorResponse> {
    try {
      const analysis = await goalAgent.checkAffordability(userId, amount);
      
      let text = `## 💰 Affordability Analysis\n\n`;
      text += `**Purchase Amount:** ₹${analysis.requestedAmount.toLocaleString()}\n`;
      text += `**Available Funds:** ₹${analysis.availableFunds.toLocaleString()}\n\n`;

      const canAffordIcon = analysis.canAfford ? '✅' : '⚠️';
      text += `### ${canAffordIcon} ${analysis.canAfford ? 'Yes, you can afford this!' : 'This may stretch your budget'}\n\n`;
      text += `${analysis.recommendation}\n\n`;

      text += `### Financial Context\n`;
      text += `- Monthly Income: ₹${analysis.monthlyIncome.toLocaleString()}\n`;
      text += `- Monthly Expenses: ₹${analysis.monthlyExpenses.toLocaleString()}\n`;
      text += `- Monthly Savings: ₹${analysis.monthlySavings.toLocaleString()}\n\n`;

      text += `### Impact on Goals\n`;
      text += `${analysis.impactOnGoals}\n\n`;

      text += `### Options\n`;
      for (const option of analysis.alternativeOptions) {
        text += `- ${option}\n`;
      }

      return {
        text,
        data: { type: 'affordability_analysis', ...analysis },
        suggestions: ['Show my savings goals', 'How can I save more?', 'What if I wait a month?'],
      };
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'affordability' });
      return {
        text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`,
        data: null,
        suggestions: errorResponse.alternativeQueries,
      };
    }
  }

  private async handleScenarioQuery(userId: string, originalQuery: string): Promise<OrchestratorResponse> {
    try {
      // Parse the scenario from the query
      const scenario = this.parseScenarioFromQuery(originalQuery);
      const result = await scenarioAgent.simulateScenario(userId, scenario);
      const explanation = await scenarioAgent.explainScenario(userId, scenario);

      return {
        text: explanation,
        data: { type: 'scenario_result', ...result },
        suggestions: [
          'What if I reduce all spending by 10%?',
          'Compare to benchmarks',
          'Show my savings forecast',
        ],
      };
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'scenario' });
      return {
        text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`,
        data: null,
        suggestions: errorResponse.alternativeQueries,
      };
    }
  }

  private parseScenarioFromQuery(query: string): {
    type: 'reduce_category' | 'reduce_percentage' | 'set_budget' | 'cancel_subscription' | 'add_savings';
    category?: string;
    amount?: number;
    percentage?: number;
    description?: string;
  } {
    const lowerQuery = query.toLowerCase();
    
    // Extract percentage
    const percentMatch = lowerQuery.match(/(\d+)\s*%/);
    const percentage = percentMatch ? parseInt(percentMatch[1]) : undefined;

    // Extract amount
    const amountMatch = lowerQuery.match(/(\d+(?:,\d+)*(?:\.\d+)?)/);
    const amount = amountMatch ? parseFloat(amountMatch[1].replace(/,/g, '')) : undefined;

    // Extract category
    const category = this.extractCategory(lowerQuery);

    // Determine scenario type
    if (lowerQuery.includes('cancel') || lowerQuery.includes('subscription')) {
      return { type: 'cancel_subscription', amount, description: query };
    }
    if (percentage && category) {
      return { type: 'reduce_percentage', category, percentage, description: query };
    }
    if (percentage) {
      return { type: 'reduce_percentage', percentage, description: query };
    }
    if (category && amount) {
      return { type: 'reduce_category', category, amount, description: query };
    }
    if (lowerQuery.includes('save') && amount) {
      return { type: 'add_savings', amount, description: query };
    }

    // Default to percentage reduction
    return { type: 'reduce_percentage', percentage: 10, description: query };
  }

  private async handleAdvisorQuery(userId: string): Promise<OrchestratorResponse> {
    try {
      const comprehensiveAdvice = await advisorAgent.getComprehensiveAdvice(userId);
      const explanation = await advisorAgent.explainFinancialAdvice(userId);

      return {
        text: explanation,
        data: { type: 'comprehensive_advice', ...comprehensiveAdvice },
        suggestions: [
          'How does my spending compare?',
          'Show my emergency fund status',
          'Create a savings plan',
        ],
      };
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'advisor' });
      return {
        text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`,
        data: null,
        suggestions: errorResponse.alternativeQueries,
      };
    }
  }

  private async handleBenchmarkQuery(userId: string, category?: string): Promise<OrchestratorResponse> {
    try {
      if (category) {
        const benchmark = await benchmarkAgent.isCategorySpendingAppropriate(userId, category);
        
        let text = `## 📊 ${benchmark.category} Spending Analysis\n\n`;
        
        const statusIcon = benchmark.status === 'excellent' ? '🟢' : 
                          benchmark.status === 'good' ? '👍' :
                          benchmark.status === 'high' ? '🟡' : '🔴';
        
        text += `**Your Spending:** ${benchmark.userPercentage}% of income (₹${benchmark.userSpending.toLocaleString()})\n`;
        text += `**Recommended:** ${benchmark.benchmark.min}-${benchmark.benchmark.max}% (ideal: ${benchmark.benchmark.ideal}%)\n`;
        text += `**Status:** ${statusIcon} ${benchmark.status}\n\n`;
        text += `${benchmark.recommendation}\n\n`;

        if (benchmark.tips.length > 0) {
          text += `### 💡 Tips\n`;
          for (const tip of benchmark.tips) {
            text += `- ${tip}\n`;
          }
        }

        return {
          text,
          data: { type: 'category_benchmark', ...benchmark },
          suggestions: ['Compare all categories', 'How\'s my savings rate?', 'Get budget recommendation'],
        };
      } else {
        const benchmarkResult = await benchmarkAgent.compareTooBenchmarks(userId);
        const explanation = await benchmarkAgent.explainBenchmarks(userId);

        return {
          text: explanation,
          data: { type: 'benchmark_comparison', ...benchmarkResult },
          suggestions: [
            'Am I spending too much on food?',
            'Get financial health score',
            'How can I improve?',
          ],
        };
      }
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'comparison' });
      return {
        text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`,
        data: null,
        suggestions: errorResponse.alternativeQueries,
      };
    }
  }

  private async handleInvestmentQuery(
    _userId: string,
    originalQuery: string,
    entities: ClassifiedIntent['extractedEntities']
  ): Promise<OrchestratorResponse> {
    try {
      const lowerQuery = originalQuery.toLowerCase();
      
      // Check if user is asking for specific fund recommendations
      const isAskingForSpecificFunds = /(?:best|top|good|recommended|suggest|which)\s+(?:mutual\s+)?funds?|fund\s+names?|specific\s+funds?|fund\s+recommendation/i.test(lowerQuery);
      
      if (isAskingForSpecificFunds && !lowerQuery.includes('category') && !lowerQuery.includes('type')) {
        return this.handleSpecificFundQuery();
      }
      
      // Parse investment-related parameters from query and entities
      const params = this.parseInvestmentParams(originalQuery, entities);
      
      // Get full investment recommendation
      const recommendation = investmentAgent.getFullRecommendation(params);
      
      // Format the response
      const text = this.formatInvestmentResponse(recommendation);
      
      return {
        text,
        data: { type: 'investment_recommendation', ...recommendation },
        suggestions: [
          'What if I increase my monthly investment?',
          'Show returns for different risk levels',
          'How should I rebalance my portfolio?',
        ],
      };
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'investment' });
      return {
        text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`,
        data: null,
        suggestions: errorResponse.alternativeQueries,
      };
    }
  }

  /**
   * Handle queries asking for specific fund recommendations
   * Explains why we can't recommend specific funds and provides guidance
   */
  private handleSpecificFundQuery(): OrchestratorResponse {
    const response = `## 🔒 About Specific Fund Recommendations

I cannot recommend **specific mutual fund names** (like "HDFC Top 100" or "SBI Bluechip") because:

1. **Regulatory Compliance**: Only SEBI-registered Investment Advisors (RIAs) can provide specific security recommendations
2. **Personalization**: The "best" fund depends on your unique financial situation, goals, and risk tolerance
3. **Dynamic Markets**: Fund performance changes constantly - what's best today may not be best tomorrow

---

### ✅ What I CAN Help You With

**1. Asset Allocation Strategy**
- How much to put in equity vs debt vs gold
- Risk-adjusted allocation based on your age and goals

**2. Fund Category Guidance**
I can suggest **types/categories** of funds to consider:
- 📈 Large Cap (stable, top 100 companies)
- 📊 Index Funds (low cost, tracks Nifty/Sensex)
- 🏦 Debt Funds (stable returns, lower risk)
- ⚖️ Hybrid/Balanced Funds (mix of equity and debt)

**3. Fund Selection Criteria**
When YOU select funds, look for:
- ✅ Expense ratio < 1% (or < 0.2% for index funds)
- ✅ AUM > ₹500 Cr for equity, > ₹1000 Cr for debt
- ✅ Fund age > 3 years with consistent track record
- ✅ Fund manager tenure > 2 years
- ✅ Top quartile category rank over 3-5 years

---

### 🛠️ Helpful Resources for Fund Research
- **Value Research**: valueresearchonline.com
- **Morningstar India**: morningstar.in
- **MoneyControl**: moneycontrol.com/mutual-funds
- **AMFI India**: amfiindia.com

---

### 💡 Recommended Next Steps

Tell me your monthly investment amount and I'll provide:
- Personalized asset allocation
- Fund category suggestions
- Return projections for different horizons

> 📋 **Example**: "I want to invest ₹20,000/month with medium risk for 7 years"

⚠️ **Disclaimer**: This is educational information, not financial advice. Please consult a SEBI-registered advisor for personalized recommendations.`;

    return {
      text: response,
      data: { 
        type: 'fund_recommendation_guidance',
        reason: 'regulatory_compliance',
        canProvide: ['asset_allocation', 'fund_categories', 'selection_criteria', 'return_projections'],
        cannotProvide: ['specific_fund_names', 'buy_sell_signals', 'market_timing'],
      },
      suggestions: [
        'Suggest allocation for ₹20,000/month with medium risk',
        'What fund categories should I consider?',
        'How do I compare mutual funds?',
        'Show me return projections for 7 years',
      ],
    };
  }

  private parseInvestmentParams(query: string, entities: ClassifiedIntent['extractedEntities']): {
    monthlyInvestableAmount: number;
    age?: number;
    riskTolerance?: 'low' | 'medium' | 'high';
    investmentHorizons?: (3 | 5 | 7 | 11)[];
    emergencyFundStatus?: 'none' | 'partial' | 'adequate';
    goals?: ('wealth_building' | 'house' | 'education' | 'retirement' | 'emergency_fund')[];
  } {
    const lowerQuery = query.toLowerCase();
    
    // Extract amount from query or entities
    let amount = entities.amount || 10000; // Default to ₹10,000
    const amountMatch = lowerQuery.match(/(?:rs\.?|₹|inr)?\s*(\d+(?:,\d+)*(?:\.\d+)?)/i);
    if (amountMatch) {
      amount = parseFloat(amountMatch[1].replace(/,/g, ''));
    }
    
    // Extract age
    let age: number | undefined;
    const ageMatch = lowerQuery.match(/(\d+)\s*(?:years?\s*old|yo)/i);
    if (ageMatch) {
      age = parseInt(ageMatch[1]);
    }
    
    // Extract risk tolerance
    let riskTolerance: 'low' | 'medium' | 'high' | undefined;
    if (lowerQuery.includes('low risk') || lowerQuery.includes('conservative') || lowerQuery.includes('safe')) {
      riskTolerance = 'low';
    } else if (lowerQuery.includes('high risk') || lowerQuery.includes('aggressive')) {
      riskTolerance = 'high';
    } else if (lowerQuery.includes('medium risk') || lowerQuery.includes('moderate') || lowerQuery.includes('balanced')) {
      riskTolerance = 'medium';
    }
    
    // Extract horizons
    const horizons: (3 | 5 | 7 | 11)[] = [];
    if (lowerQuery.includes('3 year') || lowerQuery.includes('three year')) horizons.push(3);
    if (lowerQuery.includes('5 year') || lowerQuery.includes('five year')) horizons.push(5);
    if (lowerQuery.includes('7 year') || lowerQuery.includes('seven year')) horizons.push(7);
    if (lowerQuery.includes('11 year') || lowerQuery.includes('eleven year') || lowerQuery.includes('10 year') || lowerQuery.includes('long term')) horizons.push(11);
    
    // Extract goals
    const goals: ('wealth_building' | 'house' | 'education' | 'retirement' | 'emergency_fund')[] = [];
    if (lowerQuery.includes('retirement')) goals.push('retirement');
    if (lowerQuery.includes('house') || lowerQuery.includes('home')) goals.push('house');
    if (lowerQuery.includes('education') || lowerQuery.includes('child')) goals.push('education');
    if (lowerQuery.includes('wealth') || lowerQuery.includes('grow')) goals.push('wealth_building');
    
    // Extract emergency fund status
    let emergencyFundStatus: 'none' | 'partial' | 'adequate' | undefined;
    if (lowerQuery.includes('no emergency') || lowerQuery.includes('no savings')) {
      emergencyFundStatus = 'none';
    } else if (lowerQuery.includes('some emergency') || lowerQuery.includes('partial')) {
      emergencyFundStatus = 'partial';
    } else if (lowerQuery.includes('have emergency') || lowerQuery.includes('adequate')) {
      emergencyFundStatus = 'adequate';
    }
    
    return {
      monthlyInvestableAmount: amount,
      age,
      riskTolerance,
      investmentHorizons: horizons.length > 0 ? horizons : undefined,
      emergencyFundStatus,
      goals: goals.length > 0 ? goals : undefined,
    };
  }

  private formatInvestmentResponse(recommendation: {
    profileSummary: { age: number; monthlyInvestableAmount: number; riskTolerance: string; investmentHorizons: number[]; assumptions: string[] };
    emergencyFundCheck: { status: string; recommendedAmount: number; recommendation: string; warning?: string };
    allocation: { totalMonthlyInvestment: number; allocations: { assetClass: string; percentage: number; amountINR: number; rationale: string; subCategories?: { name: string; percentage: number; amountINR: number }[] }[]; allocationRationale: string };
    projections: { horizonProjections: { horizonYears: number; projections: { conservative: { futureValue: number }; base: { futureValue: number }; aggressive: { futureValue: number } } }[]; disclaimer: string };
    mutualFundBuckets: { equityBuckets: { name: string; amountINR: number }[]; debtBuckets: { name: string; amountINR: number }[]; selectionChecklist: string[] };
    actionPlan: { immediateActions: { action: string; priority: string }[]; sipSetupOrder: string[]; marketCrashGuidance: string[] };
    risksAndDisclaimers: { mainDisclaimer: string; regulatoryNote: string };
  }): string {
    let response = `## 💹 Investment Recommendation\n\n`;
    
    // Profile Summary
    response += `### 📋 Profile Summary\n`;
    response += `- **Age:** ${recommendation.profileSummary.age} years\n`;
    response += `- **Monthly Investment:** ₹${recommendation.profileSummary.monthlyInvestableAmount.toLocaleString('en-IN')}\n`;
    response += `- **Risk Tolerance:** ${recommendation.profileSummary.riskTolerance.charAt(0).toUpperCase() + recommendation.profileSummary.riskTolerance.slice(1)}\n`;
    response += `- **Investment Horizons:** ${recommendation.profileSummary.investmentHorizons.join(', ')} years\n\n`;
    
    if (recommendation.profileSummary.assumptions.length > 0) {
      response += `**Assumptions Made:** ${recommendation.profileSummary.assumptions.slice(0, 3).join('; ')}\n\n`;
    }
    
    // Emergency Fund Check
    if (recommendation.emergencyFundCheck.warning) {
      response += `### ⚠️ Emergency Fund Alert\n`;
      response += `${recommendation.emergencyFundCheck.warning}\n`;
      response += `**Recommended:** ₹${recommendation.emergencyFundCheck.recommendedAmount.toLocaleString('en-IN')}\n\n`;
    }
    
    // Allocation
    response += `### 📊 Recommended Allocation\n`;
    response += `**Total Monthly Investment:** ₹${recommendation.allocation.totalMonthlyInvestment.toLocaleString('en-IN')}\n\n`;
    
    for (const alloc of recommendation.allocation.allocations) {
      const icon = alloc.assetClass === 'equity' ? '📈' : 
                   alloc.assetClass === 'debt' ? '🏦' :
                   alloc.assetClass === 'gold' ? '🪙' : '💵';
      response += `${icon} **${alloc.assetClass.charAt(0).toUpperCase() + alloc.assetClass.slice(1)}:** ${alloc.percentage}% (₹${alloc.amountINR.toLocaleString('en-IN')})\n`;
      
      if (alloc.subCategories && alloc.subCategories.length > 0) {
        for (const sub of alloc.subCategories.slice(0, 3)) {
          response += `   • ${sub.name}: ₹${sub.amountINR.toLocaleString('en-IN')}\n`;
        }
      }
    }
    response += `\n`;
    
    // Projections
    response += `### 📅 Return Projections\n`;
    response += `| Horizon | Conservative | Base | Aggressive |\n`;
    response += `|---------|--------------|------|------------|\n`;
    
    for (const proj of recommendation.projections.horizonProjections) {
      response += `| ${proj.horizonYears} years | ₹${(proj.projections.conservative.futureValue / 100000).toFixed(1)}L | ₹${(proj.projections.base.futureValue / 100000).toFixed(1)}L | ₹${(proj.projections.aggressive.futureValue / 100000).toFixed(1)}L |\n`;
    }
    response += `\n`;
    
    // Mutual Fund Buckets
    if (recommendation.mutualFundBuckets.equityBuckets.length > 0) {
      response += `### 🏦 Mutual Fund Buckets\n`;
      response += `**Equity:**\n`;
      for (const bucket of recommendation.mutualFundBuckets.equityBuckets.slice(0, 3)) {
        response += `- ${bucket.name}: ₹${bucket.amountINR.toLocaleString('en-IN')}\n`;
      }
      if (recommendation.mutualFundBuckets.debtBuckets.length > 0) {
        response += `\n**Debt:**\n`;
        for (const bucket of recommendation.mutualFundBuckets.debtBuckets.slice(0, 2)) {
          response += `- ${bucket.name}: ₹${bucket.amountINR.toLocaleString('en-IN')}\n`;
        }
      }
      response += `\n`;
    }
    
    // Action Plan
    response += `### ✅ Action Plan\n`;
    for (const action of recommendation.actionPlan.immediateActions.slice(0, 4)) {
      const prioIcon = action.priority === 'high' ? '🔴' : action.priority === 'medium' ? '🟡' : '🟢';
      response += `${prioIcon} ${action.action}\n`;
    }
    response += `\n`;
    
    // Disclaimer
    response += `---\n`;
    response += `### ⚠️ Important Disclaimer\n`;
    response += `${recommendation.risksAndDisclaimers.mainDisclaimer}\n\n`;
    response += `_${recommendation.risksAndDisclaimers.regulatoryNote}_\n`;
    
    return response;
  }

  /**
   * Handle subscription detection queries
   */
  private async handleSubscriptionQuery(
    userId: string,
    _query: string
  ): Promise<OrchestratorResponse> {
    try {
      // Get subscription analysis
      const result = await subscriptionAgent.detectRecurringPayments(userId, {
        months: 6,
        includeNotifications: true,
      });
      
      // Format the response
      const text = this.formatSubscriptionResponse(result);
      
      return {
        text,
        data: { type: 'subscription_analysis', ...result },
        suggestions: [
          'Show potential savings from subscriptions',
          'When are my upcoming renewals?',
          'Which subscriptions should I review?',
        ],
      };
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'subscription' });
      return {
        text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`,
        data: null,
        suggestions: errorResponse.alternativeQueries,
      };
    }
  }

  /**
   * Format subscription analysis response
   */
  private formatSubscriptionResponse(result: {
    detectedRecurringPayments: Array<{
      name: string;
      type: string;
      cadence: string;
      confidence: number;
      monthlyEquivalent: number;
      recommendedAction: string;
      messageToUser: string;
      questionsToAsk: string[];
      renewalRisk: string;
      usageRisk: string;
      nextExpectedDate: { expected: Date };
    }>;
    userSummary: {
      totalMonthlyRecurringEstimate: number;
      top5Recurring: Array<{ name: string; amount: number; cadence: string }>;
      potentialSavingsEstimate: number;
      totalDetected: number;
      anomalies: Array<{ type: string; description: string }>;
      recommendationBreakdown: { keep: number; cancel: number; downgrade: number; pause: number; review: number };
    };
    notifications: Array<{ type: string; title: string; message: string }>;
    disclaimer: string;
  }): string {
    let response = `## 📱 Subscription Analysis\n\n`;
    
    const summary = result.userSummary;
    
    // Summary Section
    response += `### 📊 Overview\n`;
    response += `- **Total Recurring:** ₹${summary.totalMonthlyRecurringEstimate.toLocaleString('en-IN')}/month\n`;
    response += `- **Subscriptions Found:** ${summary.totalDetected}\n`;
    if (summary.potentialSavingsEstimate > 0) {
      response += `- **Potential Savings:** ₹${summary.potentialSavingsEstimate.toLocaleString('en-IN')}/month 💡\n`;
    }
    response += `\n`;
    
    // Recommendation Breakdown
    const rec = summary.recommendationBreakdown;
    response += `**Quick Summary:**\n`;
    if (rec.keep > 0) response += `✅ ${rec.keep} to keep\n`;
    if (rec.cancel > 0) response += `❌ ${rec.cancel} to cancel\n`;
    if (rec.downgrade > 0) response += `⬇️ ${rec.downgrade} to downgrade\n`;
    if (rec.review > 0) response += `🔍 ${rec.review} to review\n`;
    response += `\n`;
    
    // Top 5 Subscriptions
    if (summary.top5Recurring.length > 0) {
      response += `### 💰 Top Recurring Payments\n`;
      for (let i = 0; i < Math.min(5, summary.top5Recurring.length); i++) {
        const sub = summary.top5Recurring[i];
        response += `${i + 1}. **${sub.name}** - ₹${sub.amount.toLocaleString('en-IN')}/${sub.cadence}\n`;
      }
      response += `\n`;
    }
    
    // Detected Subscriptions with Actions
    const payments = result.detectedRecurringPayments;
    if (payments.length > 0) {
      response += `### 📋 Detected Subscriptions\n\n`;
      
      // Group by recommendation
      const toCancel = payments.filter(p => p.recommendedAction === 'cancel');
      const toReview = payments.filter(p => p.recommendedAction === 'review');
      const toKeep = payments.filter(p => p.recommendedAction === 'keep');
      
      if (toCancel.length > 0) {
        response += `**🚫 Consider Canceling:**\n`;
        for (const p of toCancel.slice(0, 3)) {
          response += `- ${p.name} (₹${Math.round(p.monthlyEquivalent).toLocaleString('en-IN')}/mo) - ${p.messageToUser}\n`;
        }
        response += `\n`;
      }
      
      if (toReview.length > 0) {
        response += `**🔍 Needs Review:**\n`;
        for (const p of toReview.slice(0, 3)) {
          response += `- ${p.name} (₹${Math.round(p.monthlyEquivalent).toLocaleString('en-IN')}/mo) - ${p.messageToUser}\n`;
        }
        response += `\n`;
      }
      
      if (toKeep.length > 0) {
        response += `**✅ Worth Keeping:**\n`;
        for (const p of toKeep.slice(0, 3)) {
          response += `- ${p.name} (₹${Math.round(p.monthlyEquivalent).toLocaleString('en-IN')}/mo)\n`;
        }
        response += `\n`;
      }
    }
    
    // Upcoming Notifications
    if (result.notifications.length > 0) {
      response += `### 🔔 Upcoming Alerts\n`;
      for (const notif of result.notifications.slice(0, 3)) {
        response += `- ${notif.title}: ${notif.message}\n`;
      }
      response += `\n`;
    }
    
    // Anomalies
    if (summary.anomalies.length > 0) {
      response += `### ⚠️ Anomalies Detected\n`;
      for (const anomaly of summary.anomalies.slice(0, 3)) {
        response += `- ${anomaly.description}\n`;
      }
      response += `\n`;
    }
    
    // Disclaimer
    response += `---\n`;
    response += `_${result.disclaimer}_\n`;
    
    return response;
  }

  // =========================================================================
  // NEW AGENT HANDLERS
  // =========================================================================

  private async handleAnomalyQuery(
    userId: string,
    _query: string
  ): Promise<OrchestratorResponse> {
    try {
      const result = await anomalyAgent.query(userId, {
        type: 'detect_anomalies',
        params: { days: 30, threshold: 2 },
      });
      return {
        text: result.message,
        data: { type: 'anomaly_detection', ...result.data as object },
        suggestions: [
          'Show me my spending baseline',
          'Explain the unusual charges',
          'Check the last 7 days for anomalies',
        ],
      };
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'anomaly' });
      return { text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`, data: null, suggestions: errorResponse.alternativeQueries };
    }
  }

  private async handleDebtQuery(
    userId: string,
    query: string
  ): Promise<OrchestratorResponse> {
    try {
      const lq = query.toLowerCase();
      let intentType: 'debt_overview' | 'payoff_simulation' | 'compare_strategies' | 'debt_free_date' = 'debt_overview';
      const params: Record<string, unknown> = {};

      if (lq.includes('compare') || lq.includes('snowball') || lq.includes('avalanche')) {
        intentType = 'compare_strategies';
      } else if (lq.includes('payoff') || lq.includes('pay off') || lq.includes('simulation')) {
        intentType = 'payoff_simulation';
      } else if (lq.includes('debt free') || lq.includes('when')) {
        intentType = 'debt_free_date';
      }

      // Extract extra monthly amount
      const amountMatch = query.match(/(\d[\d,]*)/);
      if (amountMatch && intentType !== 'debt_overview') {
        params.extraMonthly = parseFloat(amountMatch[1].replace(/,/g, ''));
      }

      const result = await debtAgent.query(userId, { type: intentType, params });
      return {
        text: result.message,
        data: { type: 'debt_analysis', ...result.data as object },
        suggestions: [
          'Compare snowball vs avalanche strategies',
          'When will I be debt-free?',
          'What if I pay ₹5000 extra per month?',
        ],
      };
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'debt' });
      return { text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`, data: null, suggestions: errorResponse.alternativeQueries };
    }
  }

  private async handleIncomeQuery(
    userId: string,
    query: string
  ): Promise<OrchestratorResponse> {
    try {
      const lq = query.toLowerCase();
      let intentType: 'income_prediction' | 'income_trend' | 'low_balance_risk' | 'income_sources' = 'income_prediction';

      if (lq.includes('trend') || lq.includes('over time') || lq.includes('history')) {
        intentType = 'income_trend';
      } else if (lq.includes('low') || lq.includes('balance') || lq.includes('risk') || lq.includes('run out')) {
        intentType = 'low_balance_risk';
      } else if (lq.includes('source') || lq.includes('breakdown') || lq.includes('where')) {
        intentType = 'income_sources';
      }

      const result = await incomeAgent.query(userId, { type: intentType, params: {} });
      return {
        text: result.message,
        data: { type: 'income_analysis', ...result.data as object },
        suggestions: [
          'When will my next income arrive?',
          'Will my balance get low soon?',
          'Show my income sources breakdown',
        ],
      };
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'income' });
      return { text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`, data: null, suggestions: errorResponse.alternativeQueries };
    }
  }

  private async handleCoachingQuery(
    userId: string,
    query: string
  ): Promise<OrchestratorResponse> {
    try {
      const lq = query.toLowerCase();
      let intentType: 'emotional_support' | 'motivation' | 'celebrate_win' = 'emotional_support';

      if (lq.includes('motivat') || lq.includes('encourage')) {
        intentType = 'motivation';
      } else if (lq.includes('celebrate') || lq.includes('win') || lq.includes('proud') || lq.includes('progress')) {
        intentType = 'celebrate_win';
      }

      const result = await coachingAgent.query(userId, { type: intentType, params: { message: query } });
      return {
        text: result.message,
        data: { type: 'coaching', ...result.data as object },
        suggestions: [
          'Give me some motivation',
          'Celebrate my financial wins!',
          'I need help feeling better about my finances',
        ],
      };
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'coaching' });
      return { text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`, data: null, suggestions: errorResponse.alternativeQueries };
    }
  }

  private async handleEducationQuery(
    userId: string,
    query: string
  ): Promise<OrchestratorResponse> {
    try {
      const lq = query.toLowerCase();
      let intentType: 'learn_topic' | 'take_quiz' | 'get_tip' = 'learn_topic';
      const params: Record<string, unknown> = {};

      if (lq.includes('quiz') || lq.includes('test')) {
        intentType = 'take_quiz';
      } else if (lq.includes('tip') || lq.includes('suggestion') || lq.includes('advice')) {
        intentType = 'get_tip';
      }

      // Extract topic from query
      const topicPatterns = [
        /(?:about|on|learn|teach|explain)\s+(.+?)(?:\?|$)/i,
        /what is (.+?)(?:\?|$)/i,
        /how does (.+?) work/i,
      ];
      for (const pattern of topicPatterns) {
        const match = query.match(pattern);
        if (match) {
          params.topic = match[1].trim();
          break;
        }
      }

      const result = await educationAgent.query(userId, { type: intentType, params });
      return {
        text: result.message,
        data: { type: 'education', ...result.data as object },
        suggestions: [
          'Teach me about compound interest',
          'Quiz me on budgeting',
          'Give me a personalized financial tip',
        ],
      };
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'education' });
      return { text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`, data: null, suggestions: errorResponse.alternativeQueries };
    }
  }

  /**
   * Handle expense tracking queries via the two-way conversational agent.
   */
  private async handleExpenseTrackingQuery(
    userId: string,
    query: string
  ): Promise<OrchestratorResponse> {
    try {
      const result = await expenseAgent.processMessage(userId, query);
      return {
        text: result.text,
        data: {
          type: 'expense_tracking',
          conversationState: result.state,
          ...result.data,
        },
        suggestions: result.data?.quickReplies || [
          'Add expense',
          'Show today\'s expenses',
          'Log lunch 200 and coffee 50',
        ],
      };
    } catch (error) {
      const errorResponse = smartErrorHandler.handleError(error, { queryType: 'expense_tracking' });
      return { text: `${errorResponse.userMessage}\n\n${errorResponse.suggestion}`, data: null, suggestions: errorResponse.alternativeQueries };
    }
  }
}

interface ConversationContext {
  messages: { role: string; content: string }[];
}

export interface OrchestratorResponse {
  text: string;
  data: unknown;
  insights?: string[];
  suggestions?: string[];
}

export const assistantOrchestrator = new AssistantOrchestrator();

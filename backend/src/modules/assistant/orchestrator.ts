import { dataAnalystAgent, QueryIntent } from './agents/data-analyst.js';
import { financeAssistantAgent } from './agents/finance-assistant.js';
import { costSavingAgent, SavingsAnalysis } from './agents/cost-saving.js';
import { costOptimizationAgent, OptimizationPlan } from './agents/cost-optimization.js';
import { forecastAgent } from './agents/forecast-agent.js';
import { goalAgent } from './agents/goal-agent.js';
import { scenarioAgent } from './agents/scenario-agent.js';
import { advisorAgent } from './agents/advisor-agent.js';
import { benchmarkAgent } from './agents/benchmark-agent.js';
import { ForecastAnalysis } from '../forecast/forecast.schema.js';
import { openaiService, AIModelId, AVAILABLE_MODELS } from '../../services/openai.service.js';
import { smartErrorHandler } from './services/error-handler.js';
import { intentClassifier, ClassifiedIntent } from './intent-classifier.js';
import { logger } from '../../utils/logger.js';
import { cacheService } from '../../services/cache.service.js';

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

        const response = await openaiService.chat(userId, messages, model);
        
        return {
          text: response.text,
          data: response.data,
          suggestions: this.generateSuggestions(query),
        };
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

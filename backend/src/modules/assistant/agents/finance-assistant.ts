// Finance Assistant Agent - Explains patterns and provides insights
export class FinanceAssistantAgent {
  formatResponse(queryResult: QueryResult, userQuery: string): FormattedResponse {
    switch (queryResult.type) {
      case 'total':
        return this.formatTotalResponse(queryResult.data as TotalData, userQuery);
      case 'breakdown':
        return this.formatBreakdownResponse(queryResult.data as BreakdownData[], userQuery);
      case 'trend':
        return this.formatTrendResponse(queryResult.data as TrendData, userQuery);
      case 'list':
        return this.formatListResponse(queryResult.data as ExpenseItem[], userQuery);
      case 'comparison':
        return this.formatComparisonResponse(queryResult.data as ComparisonData, userQuery);
      default:
        return {
          text: queryResult.message,
          insights: [],
          dataVisualization: null,
        };
    }
  }

  private formatTotalResponse(data: TotalData, _query: string): FormattedResponse {
    const amount = data.amount;
    const formatted = `₹${amount.toLocaleString('en-IN')}`;

    let insight = '';
    let recommendation = '';
    if (amount > 100000) {
      insight = '⚠️ High spending detected. This is above average monthly expense.';
      recommendation = 'Consider setting a budget limit and tracking daily expenses.';
    } else if (amount > 50000) {
      insight = '📊 Moderate spending level. Room for optimization.';
      recommendation = 'Review your top categories to find potential savings.';
    } else if (amount < 20000) {
      insight = '✅ Excellent! Low spending maintained.';
      recommendation = 'Great job! Consider investing the savings.';
    }

    return {
      text: `**💰 Total Spending Analysis**

You spent **${formatted}** during ${data.period} across **${data.count} transactions**.

${insight}

${recommendation ? `💡 **Recommendation:** ${recommendation}` : ''}`,
      insights: insight ? [insight] : [],
      dataVisualization: {
        type: 'total',
        data: {
          amount: amount,
          count: data.count,
          period: data.period,
        },
      },
    };
  }

  private formatBreakdownResponse(data: BreakdownData[], _query: string): FormattedResponse {
    const top5 = data.slice(0, 5);
    
    const summary = top5
      .map((d, i) => `${i + 1}. **${d.category}**: ₹${d.amount.toLocaleString('en-IN')} (${d.percentage}%)`)
      .join('\n');

    const insights: string[] = [];
    const recommendations: string[] = [];
    
    // Analyze spending patterns
    if (top5[0]?.percentage > 40) {
      insights.push(`⚠️ **${top5[0].category}** dominates your spending at ${top5[0].percentage}%.`);
      recommendations.push(`Consider reducing ${top5[0].category} expenses by 15-20%.`);
    }
    
    if (top5[0]?.percentage + (top5[1]?.percentage || 0) > 60) {
      insights.push('📊 Top 2 categories account for over 60% of spending.');
      recommendations.push('Diversify your spending or set category-specific budgets.');
    }

    return {
      text: `**📊 Category Breakdown Analysis**

Your spending is distributed across categories:

${summary}

${insights.length > 0 ? `\n**Key Insights:**\n${insights.join('\n')}\n` : ''}
${recommendations.length > 0 ? `\n**💡 Recommendations:**\n${recommendations.map(r => `• ${r}`).join('\n')}` : ''}`,
      insights,
      dataVisualization: {
        type: 'breakdown',
        data: data.map(d => ({
          category: d.category,
          amount: d.amount,
          percentage: d.percentage,
          count: d.count,
        })),
      },
    };
  }

  private formatTrendResponse(data: TrendData, _query: string): FormattedResponse {
    const { trend, direction } = data;
    
    // Calculate statistics
    const amounts = trend.map(t => t.amount);
    const average = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const max = Math.max(...amounts);
    const min = Math.min(...amounts);
    const latestMonth = trend[trend.length - 1];
    const previousMonth = trend[trend.length - 2];
    const monthChange = previousMonth 
      ? Math.round(((latestMonth.amount - previousMonth.amount) / previousMonth.amount) * 100) 
      : 0;

    let summary = '';
    let insight = '';
    let recommendation = '';
    
    if (direction === 'increasing') {
      summary = '📈 Your spending has been **increasing** over time.';
      insight = `Spending rose by ${monthChange > 0 ? monthChange : 'N/A'}% compared to last month.`;
      recommendation = 'Set spending alerts and review your recent purchases.';
    } else if (direction === 'decreasing') {
      summary = '📉 Great news! Your spending has been **decreasing**.';
      insight = `You saved ${monthChange < 0 ? Math.abs(monthChange) : 'N/A'}% compared to last month.`;
      recommendation = 'Keep up the good work! Consider investing the savings.';
    } else {
      summary = '➡️ Your spending has been **stable**.';
      insight = 'Your expenses are consistent month-over-month.';
      recommendation = 'Look for opportunities to reduce in high-spending categories.';
    }

    return {
      text: `**📈 Spending Trend Analysis**

${summary}

**Statistics:**
• Average monthly: ₹${Math.round(average).toLocaleString('en-IN')}
• Highest month: ₹${max.toLocaleString('en-IN')}
• Lowest month: ₹${min.toLocaleString('en-IN')}
• Latest month: ₹${latestMonth.amount.toLocaleString('en-IN')}

**Key Insight:** ${insight}

**💡 Recommendation:** ${recommendation}`,
      insights: [insight],
      dataVisualization: {
        type: 'trend',
        data: {
          trend: trend,
          direction: direction,
          average: average,
          max: max,
          min: min,
        },
      },
    };
  }

  private formatListResponse(data: ExpenseItem[], _query: string): FormattedResponse {
    const total = data.reduce((sum, item) => sum + item.amount, 0);
    const categories = [...new Set(data.map(d => d.category))];
    
    const list = data
      .slice(0, 5)
      .map((item, i) => `${i + 1}. **₹${item.amount.toLocaleString('en-IN')}** at ${item.merchant || 'Unknown'} (${item.category})`)
      .join('\n');

    const insights: string[] = [];
    
    // Analyze patterns
    if (data[0]?.amount > total * 0.3) {
      insights.push(`⚠️ Your largest expense is ${Math.round((data[0].amount / total) * 100)}% of top 5 total.`);
    }
    
    const merchantCounts = data.reduce((acc, item) => {
      acc[item.merchant] = (acc[item.merchant] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const repeatedMerchants = Object.entries(merchantCounts).filter(([, count]) => count > 1);
    if (repeatedMerchants.length > 0) {
      insights.push(`📊 Multiple transactions at: ${repeatedMerchants.map(([m]) => m).join(', ')}`);
    }

    return {
      text: `**🏆 Top Expenses Analysis**

Your highest expenses:

${list}

**Summary:**
• Total of top 5: ₹${total.toLocaleString('en-IN')}
• Categories involved: ${categories.join(', ')}

${insights.length > 0 ? `\n**Key Insights:**\n${insights.join('\n')}` : ''}`,
      insights,
      dataVisualization: {
        type: 'list',
        data: data.slice(0, 5).map(item => ({
          amount: item.amount,
          merchant: item.merchant || 'Unknown',
          category: item.category,
          date: item.date,
        })),
      },
    };
  }

  private formatComparisonResponse(data: ComparisonData, _query: string): FormattedResponse {
    const { period1, period2, difference, percentChange } = data;
    const direction = difference > 0 ? 'increased' : 'decreased';
    const isIncrease = difference > 0;
    
    let insight = '';
    let recommendation = '';
    
    if (percentChange > 30) {
      insight = '🔴 Significant spending increase detected!';
      recommendation = 'Review your recent transactions and identify areas to cut back.';
    } else if (percentChange > 10) {
      insight = '🟡 Moderate increase in spending.';
      recommendation = 'Monitor your spending patterns closely this month.';
    } else if (percentChange < -20) {
      insight = '🟢 Excellent! Major reduction in spending.';
      recommendation = 'Great job! Consider maintaining this level or investing the savings.';
    } else if (percentChange < -5) {
      insight = '🟢 Good progress on reducing expenses.';
      recommendation = 'Keep up the momentum!';
    } else {
      insight = '⚪ Spending is relatively stable.';
      recommendation = 'Look for opportunities to optimize in specific categories.';
    }

    return {
      text: `**📊 Period Comparison Analysis**

Your spending has **${direction}** by **${Math.abs(percentChange)}%**

**Breakdown:**
• Previous period: ₹${period1.amount.toLocaleString('en-IN')}
• Current period: ₹${period2.amount.toLocaleString('en-IN')}
• Difference: ${isIncrease ? '+' : '-'}₹${Math.abs(difference).toLocaleString('en-IN')}

**Status:** ${insight}

**💡 Recommendation:** ${recommendation}`,
      insights: [insight],
      dataVisualization: {
        type: 'comparison',
        data: {
          period1: { amount: period1.amount },
          period2: { amount: period2.amount },
          difference: difference,
          percentChange: percentChange,
        },
      },
    };
  }
}

interface QueryResult {
  type: string;
  data: unknown;
  message: string;
}

interface TotalData {
  amount: number;
  count: number;
  period: string;
}

interface BreakdownData {
  category: string;
  amount: number;
  count: number;
  percentage: number;
}

interface TrendData {
  trend: { month: string; amount: number }[];
  direction: string;
}

interface ExpenseItem {
  amount: number;
  merchant: string;
  category: string;
  date: Date;
}

interface ComparisonData {
  period1: { amount: number };
  period2: { amount: number };
  difference: number;
  percentChange: number;
}

export interface FormattedResponse {
  text: string;
  insights: string[];
  dataVisualization: {
    type: string;
    data?: unknown;
    value?: number;
    label?: string;
  } | null;
}

export const financeAssistantAgent = new FinanceAssistantAgent();

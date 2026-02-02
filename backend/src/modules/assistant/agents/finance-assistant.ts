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

  private formatTotalResponse(data: TotalData, userQuery: string): FormattedResponse {
    const amount = data.amount;
    const formatted = `₹${amount.toLocaleString('en-IN')}`;
    
    // Parse period to calculate accurate metrics
    const periodParts = data.period.split(' to ');
    let daysInPeriod = 30; // Default
    let monthsInPeriod = 1;
    
    if (periodParts.length === 2) {
      const startDate = new Date(periodParts[0]);
      const endDate = new Date(periodParts[1]);
      daysInPeriod = Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)));
      monthsInPeriod = Math.max(1, Math.round(daysInPeriod / 30));
    } else if (userQuery.toLowerCase().includes('3 month') || userQuery.toLowerCase().includes('last 3')) {
      daysInPeriod = 90;
      monthsInPeriod = 3;
    } else if (userQuery.toLowerCase().includes('6 month')) {
      daysInPeriod = 180;
      monthsInPeriod = 6;
    } else if (userQuery.toLowerCase().includes('year') || userQuery.toLowerCase().includes('12 month')) {
      daysInPeriod = 365;
      monthsInPeriod = 12;
    }
    
    // Calculate comprehensive metrics
    const dailyAverage = Math.round(amount / daysInPeriod);
    const weeklyAverage = Math.round(amount / Math.max(1, Math.ceil(daysInPeriod / 7)));
    const monthlyAverage = Math.round(amount / monthsInPeriod);
    const avgPerTransaction = data.count > 0 ? Math.round(amount / data.count) : 0;
    const transactionsPerDay = data.count / daysInPeriod;
    const transactionsPerMonth = Math.round(data.count / monthsInPeriod);
    
    // Calculate projected annual spending
    const projectedAnnual = Math.round((amount / daysInPeriod) * 365);
    
    // Determine spending level based on monthly average (normalized)
    let spendingLevel = '';
    let spendingIcon = '';
    let insight = '';
    let healthStatus = '';
    let healthScore = 0;
    
    if (monthlyAverage > 100000) {
      spendingLevel = 'Very High';
      spendingIcon = '🔴';
      insight = 'Your monthly average spending is significantly above typical expenses. Consider reviewing large recurring costs.';
      healthStatus = 'Needs Immediate Attention';
      healthScore = 40;
    } else if (monthlyAverage > 75000) {
      spendingLevel = 'High';
      spendingIcon = '🟠';
      insight = 'Your spending is elevated. There are likely opportunities to optimize without major lifestyle changes.';
      healthStatus = 'Fair';
      healthScore = 55;
    } else if (monthlyAverage > 50000) {
      spendingLevel = 'Moderate';
      spendingIcon = '🟡';
      insight = 'Your spending is at a manageable level with room for strategic savings.';
      healthStatus = 'Good';
      healthScore = 70;
    } else if (monthlyAverage > 30000) {
      spendingLevel = 'Balanced';
      spendingIcon = '🟢';
      insight = 'You\'re maintaining a healthy spending pattern. Focus on maintaining and optimizing.';
      healthStatus = 'Very Good';
      healthScore = 85;
    } else {
      spendingLevel = 'Excellent';
      spendingIcon = '✅';
      insight = 'Outstanding spending discipline! You\'re well-positioned for savings and investments.';
      healthStatus = 'Excellent';
      healthScore = 95;
    }

    // Build comprehensive insights
    const insights: string[] = [];
    const warnings: string[] = [];
    const positives: string[] = [];
    
    // Transaction frequency analysis
    if (transactionsPerDay > 5) {
      warnings.push(`⚠️ High transaction frequency (${transactionsPerDay.toFixed(1)}/day) - frequent small purchases add up quickly`);
    } else if (transactionsPerDay > 3) {
      insights.push(`📊 Moderate transaction frequency (${transactionsPerDay.toFixed(1)}/day) - consider batching purchases`);
    } else if (transactionsPerDay < 1 && monthlyAverage > 40000) {
      warnings.push(`💳 Low frequency but high spending - large individual purchases may need review`);
    } else {
      positives.push(`✅ Healthy transaction pattern - averaging ${transactionsPerDay.toFixed(1)} transactions/day`);
    }
    
    // Average transaction size analysis
    if (avgPerTransaction > 5000) {
      insights.push(`💰 Large average transaction size (₹${avgPerTransaction.toLocaleString('en-IN')}) - review necessity of big purchases`);
    } else if (avgPerTransaction < 200 && data.count > 50) {
      insights.push(`🛒 Many small purchases detected - consider if these add up unnecessarily`);
    }
    
    // Projected annual analysis
    if (projectedAnnual > 1200000) {
      warnings.push(`📈 At this rate, annual spending would be ₹${(projectedAnnual/100000).toFixed(1)} lakhs - consider long-term impact`);
    }
    
    // Savings potential calculation
    const savingsPotential10 = Math.round(monthlyAverage * 0.10);
    const savingsPotential20 = Math.round(monthlyAverage * 0.20);
    const annualSavings10 = savingsPotential10 * 12;
    const annualSavings20 = savingsPotential20 * 12;

    // Period-specific messaging
    const periodLabel = monthsInPeriod === 1 ? 'this month' : 
                        monthsInPeriod === 3 ? 'the last 3 months' :
                        monthsInPeriod === 6 ? 'the last 6 months' :
                        monthsInPeriod === 12 ? 'the past year' :
                        `the last ${monthsInPeriod} months`;

    return {
      text: `## 💰 Comprehensive Spending Analysis

### 📋 Executive Summary
In **${periodLabel}** (${data.period}), you spent a total of **${formatted}** across **${data.count} transactions**.

${spendingIcon} **Status:** ${spendingLevel} Spending | **Health Score:** ${healthScore}/100

---

### 📊 Detailed Breakdown

| Metric | Value | Insight |
|--------|-------|---------|
| **Total Spent** | ${formatted} | Over ${daysInPeriod} days |
| **Monthly Average** | ₹${monthlyAverage.toLocaleString('en-IN')} | ${monthsInPeriod > 1 ? `Based on ${monthsInPeriod} months` : 'Current month'} |
| **Daily Average** | ₹${dailyAverage.toLocaleString('en-IN')} | ${dailyAverage > 2500 ? '⚠️ Above ideal' : '✅ Reasonable'} |
| **Weekly Average** | ₹${weeklyAverage.toLocaleString('en-IN')} | Budget planning reference |
| **Per Transaction** | ₹${avgPerTransaction.toLocaleString('en-IN')} | Average purchase size |
| **Transactions/Month** | ${transactionsPerMonth} | ${transactionsPerMonth > 60 ? 'High frequency' : 'Normal frequency'} |

---

### 📈 Financial Projections

| Projection | Amount |
|------------|--------|
| **Projected Annual** | ₹${projectedAnnual.toLocaleString('en-IN')} |
| **10% Savings Potential** | ₹${savingsPotential10.toLocaleString('en-IN')}/month (₹${annualSavings10.toLocaleString('en-IN')}/year) |
| **20% Savings Potential** | ₹${savingsPotential20.toLocaleString('en-IN')}/month (₹${annualSavings20.toLocaleString('en-IN')}/year) |

---

### 🔍 Key Analysis

**Overall Assessment:** ${insight}

${warnings.length > 0 ? `\n**⚠️ Areas of Concern:**\n${warnings.map(w => `- ${w}`).join('\n')}\n` : ''}
${positives.length > 0 ? `\n**✅ Positive Indicators:**\n${positives.map(p => `- ${p}`).join('\n')}\n` : ''}
${insights.length > 0 ? `\n**💡 Observations:**\n${insights.map(i => `- ${i}`).join('\n')}\n` : ''}

---

### 🎯 Personalized Recommendations

1. **Set a Daily Budget** - Aim for ₹${Math.round(dailyAverage * 0.85).toLocaleString('en-IN')}/day to save 15%
2. **Review Category Spending** - Identify where the bulk of ₹${formatted} went
3. **Track Large Purchases** - Flag any transactions over ₹${Math.round(avgPerTransaction * 3).toLocaleString('en-IN')}
4. **Monthly Review** - Compare each month's ₹${monthlyAverage.toLocaleString('en-IN')} average to goals
5. **Emergency Fund** - With this spending, aim for ${Math.round(monthlyAverage * 6 / 100000 * 10) / 10} lakhs emergency fund

---

### 🔮 What Would You Like to Know?

- 📊 **"Show category breakdown"** - See where your money went
- 📈 **"Compare to last period"** - Track your progress
- 💡 **"Get savings suggestions"** - Personalized tips to reduce spending
- 🎯 **"Set a budget goal"** - Create spending targets
- 📉 **"Show spending trend"** - Visualize patterns over time`,
      insights: [...warnings, ...insights, ...positives, insight],
      dataVisualization: {
        type: 'total',
        data: {
          amount: amount,
          count: data.count,
          period: data.period,
          daysInPeriod: daysInPeriod,
          monthsInPeriod: monthsInPeriod,
          dailyAverage: dailyAverage,
          weeklyAverage: weeklyAverage,
          monthlyAverage: monthlyAverage,
          avgPerTransaction: avgPerTransaction,
          transactionsPerMonth: transactionsPerMonth,
          projectedAnnual: projectedAnnual,
          savingsPotential10: savingsPotential10,
          savingsPotential20: savingsPotential20,
          spendingLevel: spendingLevel,
          healthStatus: healthStatus,
          healthScore: healthScore,
        },
        tableData: {
          headers: ['Metric', 'Value', 'Insight'],
          rows: [
            ['Total Spent', formatted, `Over ${daysInPeriod} days`],
            ['Monthly Average', `₹${monthlyAverage.toLocaleString('en-IN')}`, monthsInPeriod > 1 ? `Based on ${monthsInPeriod} months` : 'Current month'],
            ['Daily Average', `₹${dailyAverage.toLocaleString('en-IN')}`, dailyAverage > 2500 ? '⚠️ Above ideal' : '✅ Reasonable'],
            ['Weekly Average', `₹${weeklyAverage.toLocaleString('en-IN')}`, 'Budget planning reference'],
            ['Per Transaction', `₹${avgPerTransaction.toLocaleString('en-IN')}`, 'Average purchase size'],
            ['Transactions/Month', `${transactionsPerMonth}`, transactionsPerMonth > 60 ? 'High frequency' : 'Normal frequency'],
            ['Projected Annual', `₹${projectedAnnual.toLocaleString('en-IN')}`, 'Based on current rate'],
            ['10% Savings', `₹${savingsPotential10.toLocaleString('en-IN')}/mo`, `₹${annualSavings10.toLocaleString('en-IN')}/year`],
            ['20% Savings', `₹${savingsPotential20.toLocaleString('en-IN')}/mo`, `₹${annualSavings20.toLocaleString('en-IN')}/year`],
          ],
          summary: [
            { label: 'Status', value: `${spendingIcon} ${spendingLevel} Spending` },
            { label: 'Health Score', value: `${healthScore}/100` },
            { label: 'Health Status', value: healthStatus },
          ],
        },
      },
    };
  }

  private formatBreakdownResponse(data: BreakdownData[], _query: string): FormattedResponse {
    const top5 = data.slice(0, 5);
    const totalAmount = data.reduce((sum, d) => sum + d.amount, 0);
    const totalTransactions = data.reduce((sum, d) => sum + d.count, 0);
    
    const insights: string[] = [];
    const recommendations: string[] = [];
    
    // Analyze spending patterns
    if (top5[0]?.percentage > 40) {
      insights.push(`⚠️ **${top5[0].category}** dominates at ${top5[0].percentage}% - this is high concentration.`);
      recommendations.push(`Set a budget cap for ${top5[0].category} at ₹${Math.round(top5[0].amount * 0.8).toLocaleString('en-IN')}/month.`);
    }
    
    if (top5[0]?.percentage + (top5[1]?.percentage || 0) > 60) {
      insights.push('📊 Top 2 categories account for over 60% of spending.');
      recommendations.push('Diversify spending or set category-specific budgets.');
    }

    // Find potential savings
    const discretionaryCategories = ['Entertainment', 'Dining', 'Shopping', 'Subscriptions'];
    const discretionarySpend = data.filter(d => 
      discretionaryCategories.some(cat => d.category.toLowerCase().includes(cat.toLowerCase()))
    ).reduce((sum, d) => sum + d.amount, 0);
    
    if (discretionarySpend > totalAmount * 0.3) {
      insights.push(`💡 Discretionary spending is ${Math.round((discretionarySpend / totalAmount) * 100)}% of total.`);
      recommendations.push(`Reducing discretionary spending by 20% could save ₹${Math.round(discretionarySpend * 0.2).toLocaleString('en-IN')}/month.`);
    }

    return {
      text: `## 📊 Category Breakdown Analysis

### Overview
Your spending is distributed across **${data.length} categories** totaling **₹${totalAmount.toLocaleString('en-IN')}** in **${totalTransactions} transactions**.

---

### 🏆 Top Categories

| Rank | Category | Amount | % of Total | Transactions |
|------|----------|--------|------------|--------------|
${top5.map((d, i) => `| ${i + 1} | **${d.category}** | ₹${d.amount.toLocaleString('en-IN')} | ${d.percentage}% | ${d.count} |`).join('\n')}

---

### 📈 Spending Distribution

${top5[0] ? `🥇 **${top5[0].category}** leads with ₹${top5[0].amount.toLocaleString('en-IN')} (${top5[0].percentage}%)` : ''}
${top5[1] ? `\n🥈 **${top5[1].category}** follows with ₹${top5[1].amount.toLocaleString('en-IN')} (${top5[1].percentage}%)` : ''}
${top5[2] ? `\n🥉 **${top5[2].category}** at ₹${top5[2].amount.toLocaleString('en-IN')} (${top5[2].percentage}%)` : ''}

---

### 💡 Key Insights

${insights.length > 0 ? insights.map(i => `- ${i}`).join('\n') : '- Your spending distribution looks balanced.'}

---

### 🎯 Recommendations

${recommendations.length > 0 ? recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n') : '1. Continue monitoring your top categories.\n2. Consider setting category budgets.\n3. Track discretionary spending.'}

---

### 🔍 Quick Actions

Would you like to:
- 📉 **Analyze trends** for any specific category
- 💰 **Get savings tips** for your top spending areas
- 📊 **Compare** this to industry benchmarks
- 🎯 **Set budgets** for each category`,
      insights,
      dataVisualization: {
        type: 'breakdown',
        data: data.map(d => ({
          category: d.category,
          amount: d.amount,
          percentage: d.percentage,
          count: d.count,
        })),
        tableData: {
          headers: ['Rank', 'Category', 'Amount', '% of Total', 'Transactions'],
          rows: top5.map((d, i) => [
            `${i + 1}`,
            d.category,
            `₹${d.amount.toLocaleString('en-IN')}`,
            `${d.percentage}%`,
            `${d.count}`,
          ]),
          summary: [
            { label: 'Total Categories', value: `${data.length}` },
            { label: 'Total Amount', value: `₹${totalAmount.toLocaleString('en-IN')}` },
            { label: 'Total Transactions', value: `${totalTransactions}` },
          ],
        },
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
        tableData: {
          headers: ['Month', 'Amount', 'Status'],
          rows: trend.map((t, i) => [
            t.month,
            `₹${t.amount.toLocaleString('en-IN')}`,
            i === trend.length - 1 ? 'Latest' : (t.amount > average ? '📈 Above avg' : '📉 Below avg'),
          ]),
          summary: [
            { label: 'Trend', value: direction === 'increasing' ? '📈 Increasing' : (direction === 'decreasing' ? '📉 Decreasing' : '➡️ Stable') },
            { label: 'Average', value: `₹${Math.round(average).toLocaleString('en-IN')}` },
            { label: 'Range', value: `₹${min.toLocaleString('en-IN')} - ₹${max.toLocaleString('en-IN')}` },
            { label: 'Month Change', value: `${monthChange > 0 ? '+' : ''}${monthChange}%` },
          ],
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
        tableData: {
          headers: ['#', 'Amount', 'Merchant', 'Category'],
          rows: data.slice(0, 5).map((item, i) => [
            `${i + 1}`,
            `₹${item.amount.toLocaleString('en-IN')}`,
            item.merchant || 'Unknown',
            item.category,
          ]),
          summary: [
            { label: 'Top 5 Total', value: `₹${total.toLocaleString('en-IN')}` },
            { label: 'Categories', value: categories.join(', ') },
          ],
        },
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
        tableData: {
          headers: ['Period', 'Amount', 'Change'],
          rows: [
            ['Previous', `₹${period1.amount.toLocaleString('en-IN')}`, '-'],
            ['Current', `₹${period2.amount.toLocaleString('en-IN')}`, `${isIncrease ? '+' : ''}${percentChange}%`],
          ],
          summary: [
            { label: 'Difference', value: `${isIncrease ? '+' : '-'}₹${Math.abs(difference).toLocaleString('en-IN')}` },
            { label: 'Status', value: insight },
          ],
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

export interface TableData {
  headers: string[];
  rows: string[][];
  summary?: { label: string; value: string }[];
}

export interface FormattedResponse {
  text: string;
  insights: string[];
  dataVisualization: {
    type: string;
    data?: unknown;
    value?: number;
    label?: string;
    tableData?: TableData;  // Structured table data for consistent rendering
  } | null;
}

export const financeAssistantAgent = new FinanceAssistantAgent();

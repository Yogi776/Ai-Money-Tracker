'use client';

import { useState, useRef, useEffect, useMemo, useCallback, memo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, Message, Conversation, AIModel, AIModelInfo, AssistantResponse } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { queryKeys } from '@/lib/query-keys';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { 
  Send, 
  Plus, 
  MessageSquare, 
  Bot, 
  User, 
  Sparkles,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Zap,
  Brain,
  Gauge,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  AlertTriangle,
  CheckCircle,
  Target,
  Lightbulb,
  BarChart3,
  PieChart as PieChartIcon,
  Calendar,
  Receipt,
  Wallet,
  Trash2,
  Square,
  StopCircle,
  Settings2,
  MoreHorizontal,
  Search,
  Pencil
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

// Memoized inline formatting parser - extracted for reuse
// Note: React automatically handles XSS protection when rendering text in JSX,
// so we don't need manual HTML escaping here
const parseInlineFormatting = (content: string): React.ReactNode[] => {
  const result: React.ReactNode[] = [];
  let remaining = content;
  let keyIndex = 0;
  
  while (remaining.length > 0) {
    const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
    
    if (boldMatch && boldMatch.index !== undefined) {
      if (boldMatch.index > 0) {
        result.push(<span key={keyIndex++}>{remaining.slice(0, boldMatch.index)}</span>);
      }
      result.push(
        <strong key={keyIndex++} className="font-semibold text-slate-900 dark:text-slate-100">
          {boldMatch[1]}
        </strong>
      );
      remaining = remaining.slice(boldMatch.index + boldMatch[0].length);
    } else {
      result.push(<span key={keyIndex++}>{remaining}</span>);
      break;
    }
  }
  
  return result;
};

// Enhanced markdown renderer component with table support - MEMOIZED
const MarkdownText = memo(function MarkdownText({ text }: { text: string }) {

  // Parse markdown table
  const parseTable = (tableLines: string[], startIdx: number): { element: React.ReactNode; endIdx: number } => {
    const rows: string[][] = [];
    let currentIdx = startIdx;
    
    // Parse all table rows
    while (currentIdx < tableLines.length) {
      const line = tableLines[currentIdx].trim();
      if (!line.startsWith('|')) break;
      
      // Skip separator row (|---|---|)
      if (line.match(/^\|[\s\-:|]+\|$/)) {
        currentIdx++;
        continue;
      }
      
      // Parse cells
      const cells = line
        .split('|')
        .filter((_, i, arr) => i > 0 && i < arr.length - 1)
        .map(cell => cell.trim());
      
      if (cells.length > 0) {
        rows.push(cells);
      }
      currentIdx++;
    }
    
    if (rows.length === 0) {
      return { element: null, endIdx: startIdx };
    }
    
    const headers = rows[0];
    const dataRows = rows.slice(1);
    
    const element = (
      <div key={`table-${startIdx}`} className="my-4 overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gradient-to-r from-violet-50 to-purple-50 dark:from-violet-900/30 dark:to-purple-900/30">
              {headers.map((header, i) => (
                <th 
                  key={i} 
                  className="px-4 py-3 text-left text-xs font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wide border-b-2 border-violet-200 dark:border-violet-700"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dataRows.map((row, rowIdx) => (
              <tr 
                key={rowIdx} 
                className={`${rowIdx % 2 === 0 ? 'bg-white dark:bg-slate-800' : 'bg-slate-50 dark:bg-slate-800/50'} hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors`}
              >
                {row.map((cell, cellIdx) => (
                  <td 
                    key={cellIdx} 
                    className="px-4 py-3 text-sm border-b border-slate-200 dark:border-slate-700"
                  >
                    {parseInlineFormatting(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    
    return { element, endIdx: currentIdx };
  };

  // Parse forecast-like bullet points into a table
  // Detects patterns like: - **March 2026**: ₹36,756.52 (Trend: 📈)
  const parseForecastBullets = (lines: string[], startIdx: number): { element: React.ReactNode; endIdx: number } => {
    const forecastPattern = /^-\s*\*\*(.+?)\*\*:\s*₹?([\d,]+\.?\d*)\s*\((?:Trend:\s*)?(📈|📉|➡️|Increasing|Decreasing|Stable|[^)]+)\)/i;
    const rows: { month: string; amount: string; trend: string }[] = [];
    let currentIdx = startIdx;
    
    // Check consecutive lines for forecast patterns
    while (currentIdx < lines.length) {
      const line = lines[currentIdx].trim();
      const match = line.match(forecastPattern);
      
      if (match) {
        rows.push({
          month: match[1],
          amount: match[2],
          trend: match[3]
        });
        currentIdx++;
      } else {
        break;
      }
    }
    
    // Need at least 2 rows to make a table
    if (rows.length < 2) {
      return { element: null, endIdx: startIdx };
    }

    const getTrendDisplay = (trend: string) => {
      if (trend === '📈' || trend.toLowerCase().includes('increas')) return <span className="text-red-500">📈 Increasing</span>;
      if (trend === '📉' || trend.toLowerCase().includes('decreas')) return <span className="text-green-500">📉 Decreasing</span>;
      if (trend === '➡️' || trend.toLowerCase().includes('stable')) return <span className="text-slate-500">➡️ Stable</span>;
      return <span>{trend}</span>;
    };
    
    const element = (
      <div key={`forecast-table-${startIdx}`} className="my-4 overflow-x-auto">
        <div className="bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-950 dark:to-purple-950 rounded-xl border border-violet-200 dark:border-violet-800 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-violet-100/50 dark:bg-violet-900/30">
                <th className="px-4 py-3 text-left text-xs font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wide">Month</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wide">Predicted</th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wide">Trend</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIdx) => (
                <tr 
                  key={rowIdx} 
                  className={`${rowIdx % 2 === 0 ? 'bg-white/50 dark:bg-slate-800/50' : 'bg-violet-50/30 dark:bg-violet-900/20'} hover:bg-violet-100/50 dark:hover:bg-violet-800/30 transition-colors`}
                >
                  <td className="px-4 py-3 text-sm font-medium">{row.month}</td>
                  <td className="px-4 py-3 text-sm text-right font-semibold text-violet-700 dark:text-violet-300">₹{row.amount}</td>
                  <td className="px-4 py-3 text-sm text-center">{getTrendDisplay(row.trend)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
    
    return { element, endIdx: currentIdx };
  };

  // Memoize the parsed text to avoid re-parsing on every render
  const parsedContent = useMemo(() => {
    const lines = text.split('\n');
    const elements: React.ReactNode[] = [];
    let idx = 0;
    
    while (idx < lines.length) {
      const line = lines[idx];
      const trimmedLine = line.trim();
      
      // Check for markdown table start
      if (trimmedLine.startsWith('|') && trimmedLine.endsWith('|')) {
        const { element, endIdx } = parseTable(lines, idx);
        if (element) {
          elements.push(element);
          idx = endIdx;
          continue;
        }
      }
      
      // Check for forecast-like bullet points (- **Month 2026**: ₹XX,XXX (Trend: 📈))
      if (trimmedLine.match(/^-\s*\*\*[A-Z][a-z]+\s+\d{4}\*\*:\s*₹?[\d,]+/i)) {
        const { element, endIdx } = parseForecastBullets(lines, idx);
        if (element) {
          elements.push(element);
          idx = endIdx;
          continue;
        }
      }
      
      if (trimmedLine.startsWith('### ')) {
        elements.push(
          <div key={idx} className="flex items-center gap-2 mt-4 mb-2">
            <div className="w-1 h-5 bg-emerald-500 rounded-full"></div>
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200">
              {parseInlineFormatting(trimmedLine.slice(4))}
            </h3>
          </div>
        );
      } else if (trimmedLine.startsWith('## ')) {
        elements.push(
          <div key={idx} className="flex items-center gap-2 mt-4 mb-2">
            <div className="w-1.5 h-6 bg-emerald-500 rounded-full"></div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {parseInlineFormatting(trimmedLine.slice(3))}
            </h2>
          </div>
        );
      } else if (trimmedLine.startsWith('# ')) {
        elements.push(
          <div key={idx} className="flex items-center gap-2 mt-4 mb-3">
            <div className="w-2 h-7 bg-emerald-500 rounded-full"></div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {parseInlineFormatting(trimmedLine.slice(2))}
            </h1>
          </div>
        );
      }
      else if (trimmedLine.startsWith('- ')) {
        elements.push(
          <div key={idx} className="flex items-start gap-3 ml-3 my-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-2 flex-shrink-0"></span>
            <span className="flex-1">{parseInlineFormatting(trimmedLine.slice(2))}</span>
          </div>
        );
      }
      else if (/^\d+\.\s/.test(trimmedLine)) {
        const match = trimmedLine.match(/^(\d+)\.\s(.*)$/);
        if (match) {
          elements.push(
            <div key={idx} className="flex items-start gap-3 ml-3 my-1.5">
              <span className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-xs font-semibold flex-shrink-0">
                {match[1]}
              </span>
              <span className="flex-1 pt-0.5">{parseInlineFormatting(match[2])}</span>
            </div>
          );
        }
      }
      else if (trimmedLine === '') {
        elements.push(<div key={idx} className="h-2" />);
      }
      else {
        elements.push(
          <p key={idx} className="my-1.5 leading-relaxed">
            {parseInlineFormatting(trimmedLine)}
          </p>
        );
      }
      
      idx++;
    }
    
    return elements;
  }, [text]);
  
  return <div className="text-sm">{parsedContent}</div>;
});

// Chart colors
const CHART_COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

// =============================================================================
// LOADING STATE COMPONENTS
// =============================================================================

// Table skeleton for loading states
const TableSkeleton = memo(function TableSkeleton() {
  return (
    <div className="animate-pulse space-y-3 my-4">
      <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded-lg w-full" />
      <div className="h-6 bg-slate-100 dark:bg-slate-800 rounded w-full" />
      <div className="h-6 bg-slate-100 dark:bg-slate-800 rounded w-full" />
      <div className="h-6 bg-slate-100 dark:bg-slate-800 rounded w-full" />
      <div className="h-6 bg-slate-100 dark:bg-slate-800 rounded w-3/4" />
    </div>
  );
});

// Typing indicator with animated dots
const TypingIndicator = memo(function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
      <span className="text-sm">Analyzing</span>
      <span className="flex gap-0.5">
        <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
        <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
        <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
      </span>
    </div>
  );
});

// =============================================================================
// QUICK SUMMARY CARD - Shows immediate key metrics before detailed analysis
// =============================================================================

interface SummaryData {
  amount?: number;
  count?: number;
  healthScore?: number;
  spendingLevel?: string;
  dailyAverage?: number;
  monthlyAverage?: number;
  trend?: string;
}

const QuickSummaryCard = memo(function QuickSummaryCard({ data }: { data: SummaryData }) {
  if (!data || !data.amount) return null;

  const getHealthColor = (score: number) => {
    if (score >= 80) return 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30';
    if (score >= 60) return 'text-amber-600 bg-amber-50 dark:bg-amber-900/30';
    return 'text-red-600 bg-red-50 dark:bg-red-900/30';
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 my-4">
      {/* Total Amount */}
      <div className="bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-950 dark:to-orange-950 rounded-xl p-4 border border-red-200 dark:border-red-800">
        <div className="flex items-center gap-2 mb-2">
          <Wallet className="h-4 w-4 text-red-500" />
          <span className="text-xs text-slate-600 dark:text-slate-400">Total</span>
        </div>
        <p className="text-xl font-bold text-red-600 dark:text-red-400">{formatCurrency(data.amount)}</p>
      </div>

      {/* Daily Average */}
      {data.dailyAverage && (
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950 rounded-xl p-4 border border-blue-200 dark:border-blue-800">
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="h-4 w-4 text-blue-500" />
            <span className="text-xs text-slate-600 dark:text-slate-400">Daily Avg</span>
          </div>
          <p className="text-xl font-bold text-blue-600 dark:text-blue-400">{formatCurrency(data.dailyAverage)}</p>
        </div>
      )}

      {/* Transactions */}
      {data.count && (
        <div className="bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-950 dark:to-violet-950 rounded-xl p-4 border border-purple-200 dark:border-purple-800">
          <div className="flex items-center gap-2 mb-2">
            <Receipt className="h-4 w-4 text-purple-500" />
            <span className="text-xs text-slate-600 dark:text-slate-400">Transactions</span>
          </div>
          <p className="text-xl font-bold text-purple-600 dark:text-purple-400">{data.count}</p>
        </div>
      )}

      {/* Health Score */}
      {data.healthScore && (
        <div className={`rounded-xl p-4 border ${getHealthColor(data.healthScore)}`}>
          <div className="flex items-center gap-2 mb-2">
            <Gauge className="h-4 w-4" />
            <span className="text-xs">Health Score</span>
          </div>
          <p className="text-xl font-bold">{data.healthScore}/100</p>
          {data.spendingLevel && <p className="text-xs mt-1">{data.spendingLevel}</p>}
        </div>
      )}
    </div>
  );
});

// =============================================================================
// STRUCTURED TABLE RENDERER - Renders tableData from backend
// =============================================================================

interface TableDataProps {
  headers: string[];
  rows: string[][];
  summary?: { label: string; value: string }[];
}

const StructuredTable = memo(function StructuredTable({ tableData, title }: { tableData: TableDataProps; title?: string }) {
  if (!tableData || !tableData.headers || !tableData.rows || tableData.rows.length === 0) return null;

  return (
    <div className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 rounded-xl p-5 my-4 border border-slate-200 dark:border-slate-700 shadow-sm">
      {title && (
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="h-5 w-5 text-emerald-500" />
          <h4 className="font-semibold text-slate-800 dark:text-slate-200">{title}</h4>
        </div>
      )}

      {/* Summary Cards */}
      {tableData.summary && tableData.summary.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
          {tableData.summary.map((item, idx) => (
            <div key={idx} className="bg-white dark:bg-slate-800 rounded-lg p-3 text-center border border-slate-200 dark:border-slate-700">
              <p className="text-xs text-muted-foreground mb-1">{item.label}</p>
              <p className="font-semibold text-sm">{item.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/30 dark:to-teal-900/30">
              {tableData.headers.map((header, idx) => (
                <th 
                  key={idx} 
                  className={`px-4 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wide border-b-2 border-emerald-200 dark:border-emerald-700 ${idx === 0 ? 'text-left' : 'text-right'}`}
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableData.rows.map((row, rowIdx) => (
              <tr 
                key={rowIdx} 
                className={`${rowIdx % 2 === 0 ? 'bg-white dark:bg-slate-800' : 'bg-slate-50 dark:bg-slate-800/50'} hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors`}
              >
                {row.map((cell, cellIdx) => (
                  <td 
                    key={cellIdx} 
                    className={`px-4 py-3 text-sm border-b border-slate-200 dark:border-slate-700 ${cellIdx === 0 ? 'text-left font-medium' : 'text-right'}`}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});

// =============================================================================
// CONTEXTUAL SUGGESTIONS HELPER
// =============================================================================

const getContextualSuggestions = (responseType: string, _data?: unknown): string[] => {
  switch (responseType) {
    case 'total':
      return [
        'Show category breakdown',
        'Compare to last month',
        'Get savings suggestions',
        'Show spending trend',
      ];
    case 'breakdown':
      return [
        'How can I reduce spending?',
        'Compare to benchmarks',
        'Show monthly trend',
        'Create a budget plan',
      ];
    case 'trend':
      return [
        'Forecast next month',
        'Find savings opportunities',
        'Show category breakdown',
        'Set budget goals',
      ];
    case 'savings':
      return [
        'Create action plan',
        'Show spending breakdown',
        'Simulate 20% reduction',
        'Get financial advice',
      ];
    case 'forecast':
      return [
        'How to reduce forecast?',
        'Show current spending',
        'Create savings plan',
        'Compare to last month',
      ];
    default:
      return [
        'Show spending summary',
        'Find savings opportunities',
        'Analyze my trends',
        'Get financial advice',
      ];
  }
};

// Model icons and colors - ordered by speed
const MODEL_CONFIG: Record<AIModel, { icon: typeof Brain; color: string; badge: string; speed: string }> = {
  'gpt-4o-mini': { icon: Zap, color: 'text-green-500', badge: 'Recommended', speed: '~3-5s' },
  'gpt-4o': { icon: Sparkles, color: 'text-blue-500', badge: 'Balanced', speed: '~5-10s' },
  'gpt-4-turbo-preview': { icon: Brain, color: 'text-purple-500', badge: 'Most Capable', speed: '~10-20s' },
  'gpt-3.5-turbo': { icon: Gauge, color: 'text-orange-500', badge: 'Legacy', speed: '~3-5s' },
};

// Structured data visualization interfaces
interface ForecastItem {
  month: string;
  predicted: number;
  confidence: number;
  trend: string;
}

// TableData structure from backend
interface BackendTableData {
  headers: string[];
  rows: string[][];
  summary?: { label: string; value: string }[];
}

interface AssistantResponseData {
  type?: string;
  data?: {
    amount?: number;
    count?: number;
    period?: string;
    trend?: { month: string; amount: number }[];
    direction?: string;
    healthScore?: number;
    spendingLevel?: string;
    dailyAverage?: number;
    monthlyAverage?: number;
    avgPerTransaction?: number;
    transactionsPerMonth?: number;
    projectedAnnual?: number;
  } | unknown[];
  breakdown?: { category: string; amount: number; percentage: number; count: number }[];
  analysis?: {
    totalMonthlySpend: number;
    potentialMonthlySavings: number;
    suggestions: { category: string; suggestion: string; potentialSavings: number; priority: string }[];
    summary: string;
    categoryAnalysis: { category: string; currentSpend: number; average: number; trend: string }[];
  };
  plan?: {
    currentMonthlySpend: number;
    targetMonthlySpend: number;
    potentialSavings: number;
    savingsRate: number;
    actionItems: { title: string; description: string; potentialSavings: number; difficulty: string }[];
    summary: string;
  };
  comparison?: {
    period1: { amount: number };
    period2: { amount: number };
    difference: number;
    percentChange: number;
  };
  forecast?: {
    predictions: ForecastItem[];
    summary?: string;
    averageConfidence?: number;
    overallTrend?: string;
  };
  table?: {
    headers: string[];
    rows: (string | number)[][];
    title?: string;
  };
  // New structured tableData from backend for consistent rendering
  tableData?: BackendTableData;
  message?: string;
}

// Memoized data visualization component
const DataVisualization = memo(function DataVisualization({ data }: { data: AssistantResponseData }) {
  if (!data || !data.type) return null;

  // Extract summary data for QuickSummaryCard
  const summaryData = data.data && !Array.isArray(data.data) ? data.data as SummaryData : undefined;

  // Check if we have tableData from backend for structured rendering
  const tableData = data.tableData;

  switch (data.type) {
    case 'total':
      return (
        <>
          {/* Quick summary cards for immediate visual feedback */}
          {summaryData && <QuickSummaryCard data={summaryData} />}
          {/* Structured table if available, otherwise fall back to card */}
          {tableData ? (
            <StructuredTable tableData={tableData} title="Detailed Metrics" />
          ) : (
            <TotalSpendingCard data={data} />
          )}
        </>
      );
    case 'breakdown':
      return (
        <>
          {tableData && <StructuredTable tableData={tableData} title="Category Breakdown" />}
          <CategoryBreakdownChart data={data} />
        </>
      );
    case 'trend':
      return (
        <>
          {tableData && <StructuredTable tableData={tableData} title="Trend Data" />}
          <SpendingTrendChart data={data} />
        </>
      );
    case 'list':
      return (
        <>
          {tableData ? (
            <StructuredTable tableData={tableData} title="Top Expenses" />
          ) : (
            <TopExpensesList data={data} />
          )}
        </>
      );
    case 'comparison':
      return (
        <>
          {tableData && <StructuredTable tableData={tableData} title="Period Comparison" />}
          <PeriodComparisonCard data={data} />
        </>
      );
    case 'savings':
      return <SavingsAnalysisCard data={data} />;
    case 'optimization':
      return <OptimizationPlanCard data={data} />;
    case 'forecast':
      return <ForecastTableCard data={data} />;
    case 'table':
      return <GenericTableCard data={data} />;
    default:
      // Fallback: render tableData if available
      if (tableData) {
        return <StructuredTable tableData={tableData} />;
      }
      return null;
  }
});

const TotalSpendingCard = memo(function TotalSpendingCard({ data }: { data: AssistantResponseData }) {
  const spendData = data.data as { amount?: number; count?: number; period?: string };
  return (
    <div className="bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-950 dark:to-orange-950 rounded-xl p-5 my-4 border border-red-200 dark:border-red-800 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <Wallet className="h-5 w-5 text-red-500" />
        <h4 className="font-semibold text-red-800 dark:text-red-200">Spending Summary</h4>
      </div>
      <div className="text-center mb-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Total Spent</p>
        <p className="text-4xl font-bold text-red-600 dark:text-red-400">{formatCurrency(spendData?.amount || 0)}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white dark:bg-slate-800 rounded-lg p-3 text-center">
          <div className="flex items-center justify-center gap-2 mb-1">
            <Receipt className="h-4 w-4 text-blue-500" />
            <span className="text-xs text-muted-foreground">Transactions</span>
          </div>
          <p className="text-lg font-semibold">{spendData?.count || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-lg p-3 text-center">
          <div className="flex items-center justify-center gap-2 mb-1">
            <Calendar className="h-4 w-4 text-purple-500" />
            <span className="text-xs text-muted-foreground">Period</span>
          </div>
          <p className="text-sm font-medium truncate">{spendData?.period || 'Last 30 days'}</p>
        </div>
      </div>
    </div>
  );
});

const CategoryBreakdownChart = memo(function CategoryBreakdownChart({ data }: { data: AssistantResponseData }) {
  const chartData = Array.isArray(data.data) ? data.data as { category: string; amount: number; percentage: number; count?: number }[] : [];
  if (chartData.length === 0) return null;

  return (
    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950 rounded-xl p-5 my-4 border border-blue-200 dark:border-blue-800 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <PieChartIcon className="h-5 w-5 text-blue-500" />
        <h4 className="font-semibold text-blue-800 dark:text-blue-200">Spending by Category</h4>
      </div>
      <div className="h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="amount"
              nameKey="category"
              cx="50%"
              cy="50%"
              innerRadius={45}
              outerRadius={75}
              paddingAngle={2}
              label={({ category, percentage }) => `${category} (${percentage}%)`}
              labelLine={false}
            >
              {chartData.map((_, index) => (
                <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip 
              formatter={(value: number) => formatCurrency(value)} 
              contentStyle={{ backgroundColor: 'white', borderRadius: '8px', border: '1px solid #e5e7eb' }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-4 space-y-2">
        {chartData.slice(0, 6).map((item, idx) => (
          <div key={item.category} className="flex items-center justify-between p-2 bg-white dark:bg-slate-800 rounded-lg">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: CHART_COLORS[idx] }} />
              <span className="text-sm font-medium truncate">{item.category}</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-muted-foreground">{item.percentage}%</span>
              <span className="font-semibold">{formatCurrency(item.amount)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});

const SpendingTrendChart = memo(function SpendingTrendChart({ data }: { data: AssistantResponseData }) {
  const trendInfo = data.data as { trend?: { month: string; amount: number }[]; direction?: string };
  const chartData = trendInfo?.trend || [];
  const direction = trendInfo?.direction || 'stable';
  if (chartData.length === 0) return null;

  return (
    <div className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 rounded-xl p-4 my-3">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-emerald-500" />
          <h4 className="font-semibold">Spending Trend</h4>
        </div>
        <span className={`text-xs px-2 py-1 rounded-full ${
          direction === 'increasing' ? 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300' :
          direction === 'decreasing' ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' :
          'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
        }`}>
          {direction === 'increasing' ? '↑ Increasing' : direction === 'decreasing' ? '↓ Decreasing' : '→ Stable'}
        </span>
      </div>
      <div className="h-[200px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} />
            <Tooltip formatter={(value: number) => formatCurrency(value)} />
            <Bar dataKey="amount" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

const TopExpensesList = memo(function TopExpensesList({ data }: { data: AssistantResponseData }) {
  const expenses = Array.isArray(data.data) ? data.data as { amount: number; merchant: string; category: string; date: string }[] : [];
  if (expenses.length === 0) return null;

  return (
    <div className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 rounded-xl p-4 my-3">
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp className="h-5 w-5 text-orange-500" />
        <h4 className="font-semibold">Top Expenses</h4>
      </div>
      <div className="space-y-2">
        {expenses.slice(0, 5).map((expense, idx) => (
          <div key={idx} className="flex items-center justify-between p-2 bg-white dark:bg-slate-800 rounded-lg">
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-orange-100 dark:bg-orange-900 flex items-center justify-center text-xs font-medium text-orange-700 dark:text-orange-300">
                {idx + 1}
              </span>
              <div>
                <p className="font-medium text-sm">{expense.merchant || 'Unknown'}</p>
                <p className="text-xs text-muted-foreground">{expense.category}</p>
              </div>
            </div>
            <span className="font-semibold text-red-600">{formatCurrency(expense.amount)}</span>
          </div>
        ))}
      </div>
    </div>
  );
});

const PeriodComparisonCard = memo(function PeriodComparisonCard({ data }: { data: AssistantResponseData }) {
  const comparison = data.data as { period1: { amount: number }; period2: { amount: number }; difference: number; percentChange: number };
  if (!comparison) return null;
  const isIncrease = comparison.difference > 0;

  return (
    <div className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 rounded-xl p-4 my-3">
      <div className="flex items-center gap-2 mb-4">
        <Target className="h-5 w-5 text-purple-500" />
        <h4 className="font-semibold">Period Comparison</h4>
      </div>
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="text-center p-3 bg-white dark:bg-slate-800 rounded-lg">
          <p className="text-xs text-muted-foreground mb-1">Previous Period</p>
          <p className="text-lg font-bold">{formatCurrency(comparison.period1?.amount || 0)}</p>
        </div>
        <div className="text-center p-3 bg-white dark:bg-slate-800 rounded-lg">
          <p className="text-xs text-muted-foreground mb-1">Current Period</p>
          <p className="text-lg font-bold">{formatCurrency(comparison.period2?.amount || 0)}</p>
        </div>
      </div>
      <div className={`flex items-center justify-center gap-2 p-3 rounded-lg ${
        isIncrease ? 'bg-red-50 dark:bg-red-950' : 'bg-green-50 dark:bg-green-950'
      }`}>
        {isIncrease ? <TrendingUp className="h-5 w-5 text-red-500" /> : <TrendingDown className="h-5 w-5 text-green-500" />}
        <span className={`font-semibold ${isIncrease ? 'text-red-600' : 'text-green-600'}`}>
          {isIncrease ? '+' : ''}{comparison.percentChange}% ({formatCurrency(Math.abs(comparison.difference))})
        </span>
      </div>
    </div>
  );
});

const SavingsAnalysisCard = memo(function SavingsAnalysisCard({ data }: { data: AssistantResponseData }) {
  const analysis = data.analysis;
  if (!analysis) return null;
  const savingsPercent = analysis.totalMonthlySpend > 0 ? Math.round((analysis.potentialMonthlySavings / analysis.totalMonthlySpend) * 100) : 0;

  return (
    <div className="bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950 dark:to-teal-950 rounded-xl p-5 my-4 border border-emerald-200 dark:border-emerald-800 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <PiggyBank className="h-5 w-5 text-emerald-500" />
          <h4 className="font-semibold text-emerald-800 dark:text-emerald-200">Savings Analysis</h4>
        </div>
        <span className="text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300 px-2 py-1 rounded-full">
          {savingsPercent}% potential savings
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="p-4 bg-white dark:bg-slate-800 rounded-lg text-center">
          <p className="text-xs text-muted-foreground mb-1">Monthly Spend</p>
          <p className="text-2xl font-bold text-red-600">{formatCurrency(analysis.totalMonthlySpend)}</p>
        </div>
        <div className="p-4 bg-white dark:bg-slate-800 rounded-lg text-center">
          <p className="text-xs text-muted-foreground mb-1">Potential Savings</p>
          <p className="text-2xl font-bold text-emerald-600">{formatCurrency(analysis.potentialMonthlySavings)}</p>
          <p className="text-xs text-muted-foreground">per month</p>
        </div>
      </div>
      {analysis.suggestions && analysis.suggestions.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <Lightbulb className="h-4 w-4" />
            Top Recommendations ({analysis.suggestions.length})
          </p>
          {analysis.suggestions.slice(0, 4).map((suggestion, idx) => (
            <div key={idx} className={`p-4 rounded-lg ${
              suggestion.priority === 'high' ? 'bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800' :
              suggestion.priority === 'medium' ? 'bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800' :
              'bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800'
            }`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 flex-1">
                  {suggestion.priority === 'high' ? <AlertTriangle className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" /> :
                   suggestion.priority === 'medium' ? <Target className="h-5 w-5 text-amber-500 mt-0.5 flex-shrink-0" /> :
                   <CheckCircle className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />}
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-sm">{suggestion.category}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        suggestion.priority === 'high' ? 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300' :
                        suggestion.priority === 'medium' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300' :
                        'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                      }`}>{suggestion.priority} priority</span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{suggestion.suggestion}</p>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-lg font-bold text-emerald-600">{formatCurrency(suggestion.potentialSavings)}</p>
                  <p className="text-xs text-muted-foreground">/month</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});

const OptimizationPlanCard = memo(function OptimizationPlanCard({ data }: { data: AssistantResponseData }) {
  const plan = data.plan;
  if (!plan) return null;

  return (
    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950 rounded-xl p-4 my-3 border border-blue-200 dark:border-blue-800">
      <div className="flex items-center gap-2 mb-4">
        <Target className="h-5 w-5 text-blue-500" />
        <h4 className="font-semibold text-blue-800 dark:text-blue-200">Optimization Plan</h4>
      </div>
      <div className="mb-4">
        <div className="flex justify-between text-sm mb-2">
          <span className="text-muted-foreground">Current: {formatCurrency(plan.currentMonthlySpend)}</span>
          <span className="text-emerald-600 font-medium">Target: {formatCurrency(plan.targetMonthlySpend)}</span>
        </div>
        <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-blue-500 to-emerald-500 rounded-full" style={{ width: `${100 - plan.savingsRate}%` }} />
        </div>
        <p className="text-center text-sm mt-2 font-medium text-emerald-600">
          Potential: {formatCurrency(plan.potentialSavings)}/month ({plan.savingsRate}% savings)
        </p>
      </div>
      {plan.actionItems && plan.actionItems.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-blue-800 dark:text-blue-200">Action Items</p>
          {plan.actionItems.slice(0, 3).map((item, idx) => (
            <div key={idx} className="p-3 bg-white dark:bg-slate-800 rounded-lg">
              <div className="flex items-center justify-between mb-1">
                <span className="font-medium text-sm">{item.title}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  item.difficulty === 'easy' ? 'bg-green-100 text-green-700' :
                  item.difficulty === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                }`}>{item.difficulty}</span>
              </div>
              <p className="text-xs text-muted-foreground">{item.description}</p>
              <p className="text-xs text-emerald-600 font-medium mt-1">Save {formatCurrency(item.potentialSavings)}/month</p>
            </div>
          ))}
        </div>
      )}
      <p className="mt-4 text-sm text-muted-foreground italic">{plan.summary}</p>
    </div>
  );
});

const ForecastTableCard = memo(function ForecastTableCard({ data }: { data: AssistantResponseData }) {
  const forecast = data.forecast;
  if (!forecast || !forecast.predictions || forecast.predictions.length === 0) return null;

  const getTrendIcon = (trend: string) => {
    if (trend.includes('up') || trend.includes('increase') || trend === '📈') return <TrendingUp className="h-4 w-4 text-red-500" />;
    if (trend.includes('down') || trend.includes('decrease') || trend === '📉') return <TrendingDown className="h-4 w-4 text-green-500" />;
    return <span className="text-slate-500">→</span>;
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 80) return 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30';
    if (confidence >= 60) return 'text-amber-600 bg-amber-50 dark:bg-amber-900/30';
    return 'text-red-600 bg-red-50 dark:bg-red-900/30';
  };

  return (
    <div className="bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-950 dark:to-purple-950 rounded-xl p-5 my-4 border border-violet-200 dark:border-violet-800 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-violet-500" />
          <h4 className="font-semibold text-violet-800 dark:text-violet-200">Monthly Forecast</h4>
        </div>
        {forecast.averageConfidence && (
          <span className={`text-xs px-2 py-1 rounded-full ${getConfidenceColor(forecast.averageConfidence)}`}>
            Avg. {forecast.averageConfidence}% confidence
          </span>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-violet-200 dark:border-violet-700">
              <th className="text-left py-3 px-4 text-xs font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wide">Month</th>
              <th className="text-right py-3 px-4 text-xs font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wide">Predicted</th>
              <th className="text-center py-3 px-4 text-xs font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wide">Confidence</th>
              <th className="text-center py-3 px-4 text-xs font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wide">Trend</th>
            </tr>
          </thead>
          <tbody>
            {forecast.predictions.map((item, idx) => (
              <tr 
                key={idx} 
                className={`${idx % 2 === 0 ? 'bg-white/50 dark:bg-slate-800/50' : 'bg-violet-50/50 dark:bg-violet-900/20'} hover:bg-violet-100/50 dark:hover:bg-violet-800/30 transition-colors`}
              >
                <td className="py-3 px-4">
                  <span className="font-medium text-sm">{item.month}</span>
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="font-semibold text-violet-700 dark:text-violet-300">{formatCurrency(item.predicted)}</span>
                </td>
                <td className="py-3 px-4 text-center">
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${getConfidenceColor(item.confidence)}`}>
                    {item.confidence}%
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center justify-center">
                    {getTrendIcon(item.trend)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Summary */}
      {forecast.summary && (
        <p className="mt-4 text-sm text-muted-foreground border-t border-violet-200 dark:border-violet-700 pt-3">
          {forecast.summary}
        </p>
      )}
    </div>
  );
});

const GenericTableCard = memo(function GenericTableCard({ data }: { data: AssistantResponseData }) {
  const table = data.table;
  if (!table || !table.headers || !table.rows || table.rows.length === 0) return null;

  return (
    <div className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 rounded-xl p-5 my-4 border border-slate-200 dark:border-slate-700 shadow-sm">
      {table.title && (
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="h-5 w-5 text-slate-500" />
          <h4 className="font-semibold text-slate-800 dark:text-slate-200">{table.title}</h4>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-300 dark:border-slate-600">
              {table.headers.map((header, idx) => (
                <th 
                  key={idx} 
                  className={`py-3 px-4 text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide ${idx === 0 ? 'text-left' : 'text-right'}`}
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIdx) => (
              <tr 
                key={rowIdx} 
                className={`${rowIdx % 2 === 0 ? 'bg-white dark:bg-slate-800' : 'bg-slate-50 dark:bg-slate-800/50'} hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors`}
              >
                {row.map((cell, cellIdx) => (
                  <td 
                    key={cellIdx} 
                    className={`py-3 px-4 text-sm ${cellIdx === 0 ? 'text-left font-medium' : 'text-right'}`}
                  >
                    {typeof cell === 'number' ? formatCurrency(cell) : cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});

// Main component
export default function AssistantPage() {
  const [activeConversation, setActiveConversation] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [selectedModel, setSelectedModel] = useState<AIModel>('gpt-4o-mini'); // Default to fastest model
  const [showModelSelector, setShowModelSelector] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastResponse, setLastResponse] = useState<AssistantResponse | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [wasStopped, setWasStopped] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  // Lock state to prevent UI interactions during message processing
  const [pendingConversationId, setPendingConversationId] = useState<string | null>(null);
  const [showDeleteAllDialog, setShowDeleteAllDialog] = useState(false);
  // Error handling states
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  // Processing time tracking
  const [processingStartTime, setProcessingStartTime] = useState<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const modelSelectorRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const queryClient = useQueryClient();

  // Prevent page navigation during processing
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isGenerating || pendingConversationId) {
        e.preventDefault();
        e.returnValue = 'You have a message being processed. Are you sure you want to leave?';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isGenerating, pendingConversationId]);

  // Track elapsed time during processing
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (processingStartTime && isGenerating) {
      interval = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - processingStartTime) / 1000));
      }, 1000);
    } else {
      setElapsedTime(0);
    }
    return () => clearInterval(interval);
  }, [processingStartTime, isGenerating]);

  // Fetch available models - cached for 5 minutes (rarely changes)
  const { data: modelsData } = useQuery({
    queryKey: queryKeys.assistant.models(),
    queryFn: () => api.getModels(),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  // Fetch conversations - cached for 30 seconds
  const { data: conversationsData, refetch: refetchConversations } = useQuery({
    queryKey: queryKeys.assistant.conversations(),
    queryFn: () => api.getConversations(),
    staleTime: 30 * 1000, // 30 seconds
    refetchOnReconnect: true, // Refetch on network reconnect
    retry: 2,
    // refetchOnWindowFocus defaults to false (set in providers.tsx) to reduce unnecessary requests
  });

  // Fetch messages for active conversation - cached for 1 minute
  const { data: messagesData, isLoading: messagesLoading, refetch: refetchMessages } = useQuery({
    queryKey: activeConversation ? queryKeys.assistant.messages(activeConversation) : ['messages', null],
    queryFn: () => activeConversation ? api.getMessages(activeConversation) : Promise.resolve({ messages: [] }),
    enabled: !!activeConversation,
    staleTime: 60 * 1000, // 1 minute
    refetchOnReconnect: true,
    retry: 2,
    // refetchOnWindowFocus defaults to false (set in providers.tsx) to reduce unnecessary requests
  });

  // Note: React Query automatically refetches when queryKey (activeConversation) changes
  // No need for manual refetchMessages() - it was causing duplicate network requests

  const createConversationMutation = useMutation({
    mutationFn: () => api.createConversation(),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.assistant.conversations() });
      setActiveConversation(data.conversation.id);
    },
  });

  const deleteAllConversationsMutation = useMutation({
    mutationFn: () => api.deleteAllConversations(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.assistant.conversations() });
      setActiveConversation(null);
      setLastResponse(null);
    },
  });

  // Track which conversation the pending request belongs to (sync check)
  const pendingRequestConversationRef = useRef<string | null>(null);
  
  // Mutex to prevent concurrent conversation creation (prevents duplicate chats)
  const isCreatingConversationRef = useRef(false);

  const sendMessageMutation = useMutation({
    mutationFn: ({ text, conversationId }: { text: string; conversationId: string }) => {
      abortControllerRef.current = new AbortController();
      // Note: isGenerating, pendingConversationId, and ref are already set by handleSend
      setWasStopped(false);
      setErrorMessage(null);
      setProcessingStartTime(Date.now());
      
      // Create a promise with timeout handling (60s for faster feedback)
      const timeoutMs = 60000; // 1 minute max timeout  
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Request timed out. Try a simpler question or switch to a faster model.')), timeoutMs);
      });
      
      const apiPromise = api.sendMessage(conversationId, text, selectedModel, abortControllerRef.current.signal);
      
      return Promise.race([apiPromise, timeoutPromise]);
    },
    onSuccess: (response, variables) => {
      const targetConversationId = variables.conversationId;
      setLastResponse(response);
      setIsGenerating(false);
      setProcessingStartTime(null);
      setPendingConversationId(null); // Release lock
      pendingRequestConversationRef.current = null;
      setErrorMessage(null);
      setRetryCount(0);
      setLastFailedMessage(null);
      abortControllerRef.current = null;
      
      // IMMEDIATE cache update - add both user message and assistant message
      // This eliminates the lag caused by invalidateQueries triggering a refetch
      queryClient.setQueryData(
        queryKeys.assistant.messages(targetConversationId),
        (old: { messages: Message[] } | undefined) => {
          // Filter out temp messages but keep real ones
          const existingMessages = old?.messages?.filter(m => !m.id.startsWith('temp-')) || [];
          
          return {
            messages: [
              ...existingMessages,
              // Add user message (reconstructed from mutation variables)
              {
                id: `user-${Date.now()}`, // Temporary ID until cache refresh
                role: 'user' as const,
                content: variables.text,
                createdAt: new Date().toISOString(),
              },
              // Add assistant message from response
              response.message,
            ],
          };
        }
      );
      
      // Only invalidate conversations (for sidebar title update) - lightweight
      queryClient.invalidateQueries({ queryKey: queryKeys.assistant.conversations() });
      
      // If user switched away, switch back to the conversation that got the response
      if (activeConversation !== targetConversationId) {
        setActiveConversation(targetConversationId);
      }
    },
    onError: (error: Error, variables) => {
      const targetConversationId = variables.conversationId;
      setIsGenerating(false);
      setProcessingStartTime(null);
      setPendingConversationId(null); // Release lock on error
      pendingRequestConversationRef.current = null;
      abortControllerRef.current = null;
      
      if (error.name === 'AbortError' || error.message.includes('aborted')) {
        setWasStopped(true);
        queryClient.invalidateQueries({ queryKey: queryKeys.assistant.messages(targetConversationId) });
        queryClient.invalidateQueries({ queryKey: queryKeys.assistant.conversations() }); // Update sidebar after stop
        return;
      }
      
      if (error.message.includes('404') || error.message.includes('not found')) {
        setActiveConversation(null);
        setLastResponse(null);
        setErrorMessage('Conversation not found. Please start a new chat.');
        queryClient.invalidateQueries({ queryKey: queryKeys.assistant.conversations() });
        return;
      }
      
      // Store failed message for retry
      setLastFailedMessage(variables.text);
      
      // Set user-friendly error messages
      if (error.message.includes('timed out')) {
        setErrorMessage('The request took too long. Please try again or ask a simpler question.');
      } else if (error.message.includes('network') || error.message.includes('fetch')) {
        setErrorMessage('Network error. Please check your connection and try again.');
      } else if (error.message.includes('500') || error.message.includes('server')) {
        setErrorMessage('Server error. Please wait a moment and try again.');
      } else {
        setErrorMessage(error.message || 'Something went wrong. Please try again.');
      }
    },
    retry: 1, // Auto-retry once on failure
    retryDelay: 2000, // Wait 2 seconds before retry
  });

  const handleStopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsGenerating(false);
      setProcessingStartTime(null);
      setPendingConversationId(null); // Release lock when stopped
      setWasStopped(true);
    }
  }, []);

  // Manual retry function
  const handleRetry = useCallback(() => {
    if (lastFailedMessage && activeConversation) {
      setErrorMessage(null);
      setRetryCount(prev => prev + 1);
      sendMessageMutation.mutate({ text: lastFailedMessage, conversationId: activeConversation });
    }
  }, [lastFailedMessage, activeConversation, sendMessageMutation]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + 'px';
    }
  }, [input]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modelSelectorRef.current && !modelSelectorRef.current.contains(event.target as Node)) {
        setShowModelSelector(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messagesData?.messages, lastResponse]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    // Block if already processing or no input
    if (!input.trim() || isGenerating || pendingRequestConversationRef.current) return;
    
    setWasStopped(false);
    // Set generating state immediately to block UI
    setIsGenerating(true);
    
    if (!activeConversation) {
      // Prevent concurrent conversation creation (mutex pattern)
      if (isCreatingConversationRef.current) {
        setIsGenerating(false);
        return; // Already creating a conversation, don't duplicate
      }
      isCreatingConversationRef.current = true;
      
      try {
        const savedInput = input;
        setInput('');
        const result = await api.createConversation();
        const newConversationId = result.conversation.id;
        setActiveConversation(newConversationId);
        // Set ref immediately to block "New chat" clicks
        pendingRequestConversationRef.current = newConversationId;
        setPendingConversationId(newConversationId);
        // Add optimistic message for the new conversation
        queryClient.setQueryData(queryKeys.assistant.messages(newConversationId), {
          messages: [
            { id: 'temp-' + Date.now(), role: 'user', content: savedInput, createdAt: new Date().toISOString() },
          ],
        });
        setLastResponse(null);
        sendMessageMutation.mutate({ text: savedInput, conversationId: newConversationId });
        return;
      } catch (error) {
        setIsGenerating(false);
        pendingRequestConversationRef.current = null;
        setPendingConversationId(null);
        return;
      } finally {
        isCreatingConversationRef.current = false;
      }
    }

    // activeConversation is set - trust it exists (it was just created or selected by user)
    // If it was deleted, the backend will return 404 and onError handler will reset state
    
    // Capture the current conversation ID before any state changes
    const currentConversationId = activeConversation;
    const savedInput = input;
    setInput('');
    
    // Set ref immediately to block "New chat" clicks
    pendingRequestConversationRef.current = currentConversationId;
    setPendingConversationId(currentConversationId);
    
    queryClient.setQueryData(queryKeys.assistant.messages(currentConversationId), (old: { messages: Message[] } | undefined) => ({
      messages: [
        ...(old?.messages || []),
        { id: 'temp-' + Date.now(), role: 'user', content: savedInput, createdAt: new Date().toISOString() },
      ],
    }));

    setLastResponse(null);
    sendMessageMutation.mutate({ text: savedInput, conversationId: currentConversationId });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSuggestion = useCallback((suggestion: string) => {
    setInput(suggestion);
    textareaRef.current?.focus();
  }, []);

  const handleCopy = useCallback(async (content: string, id: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }, []);

  // Memoized message content parser
  const parseMessageContent = useCallback((content: string | object): { text: string; data?: AssistantResponseData } => {
    const extractFromObject = (obj: Record<string, unknown>): { text: string; data?: AssistantResponseData } => {
      let text = (obj.text as string) || '';
      const data = obj.data as AssistantResponseData | undefined;
      
      // If text is empty but data exists, try to extract readable text from data
      if (!text && data && typeof data === 'object') {
        const dataObj = data as Record<string, unknown>;
        
        // Handle different data types - extract summary or meaningful text
        if (dataObj.type === 'savings_plan' && dataObj.plan) {
          const plan = dataObj.plan as Record<string, unknown>;
          text = (plan.summary as string) || 'Here is your savings plan:';
        } else if (dataObj.type === 'optimization' && dataObj.summary) {
          text = dataObj.summary as string;
        } else if (dataObj.type === 'comprehensive_advice' && dataObj.summary) {
          text = dataObj.summary as string;
        } else if (dataObj.type === 'scenario_result' && dataObj.summary) {
          text = dataObj.summary as string;
        } else if (dataObj.summary) {
          text = dataObj.summary as string;
        } else if (dataObj.text) {
          text = dataObj.text as string;
        } else if (dataObj.type) {
          // Fallback: generate generic message based on type
          text = `Here are the results for your ${String(dataObj.type).replace(/_/g, ' ')} request:`;
        }
      }
      
      // Final fallback: if still no text, show a generic message
      if (!text && data) {
        text = 'Here are the results:';
      }
      
      return { text, data };
    };

    if (typeof content === 'object' && content !== null) {
      return extractFromObject(content as Record<string, unknown>);
    }

    if (typeof content === 'string') {
      const trimmed = content.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          let parsed = JSON.parse(trimmed);
          if (typeof parsed === 'string' && (parsed.startsWith('{') || parsed.startsWith('['))) {
            try { parsed = JSON.parse(parsed); } catch { /* ignore */ }
          }
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return extractFromObject(parsed as Record<string, unknown>);
          }
        } catch {
          const jsonMatch = trimmed.match(/^(.+?)(\{[\s\S]*\})\s*$/);
          if (jsonMatch) {
            try {
              const embeddedJson = JSON.parse(jsonMatch[2]);
              if (embeddedJson && typeof embeddedJson === 'object') {
                return extractFromObject(embeddedJson as Record<string, unknown>);
              }
            } catch { /* ignore */ }
          }
        }
      }
      return { text: content };
    }
    return { text: String(content) };
  }, []);

  // Memoize parsed messages to avoid re-parsing on every render
  const parsedMessages = useMemo(() => {
    return messagesData?.messages?.map((msg: Message) => ({
      ...msg,
      parsed: parseMessageContent(msg.content)
    })) || [];
  }, [messagesData?.messages, parseMessageContent]);

  const models = modelsData?.models || [
    { id: 'gpt-4-turbo-preview' as AIModel, name: 'GPT-4 Turbo', description: 'Most capable' },
    { id: 'gpt-4o' as AIModel, name: 'GPT-4o', description: 'Fast and capable' },
    { id: 'gpt-4o-mini' as AIModel, name: 'GPT-4o Mini', description: 'Fast and affordable' },
    { id: 'gpt-3.5-turbo' as AIModel, name: 'GPT-3.5 Turbo', description: 'Fastest' },
  ];

  const selectedModelInfo = models.find(m => m.id === selectedModel) || models[0];
  const SelectedModelIcon = MODEL_CONFIG[selectedModel]?.icon || Brain;

  // Quick prompts for welcome screen
  const quickPrompts = [
    { icon: '💰', text: 'How much did I spend last month?', color: 'hover:bg-amber-50 hover:border-amber-200 dark:hover:bg-amber-950 dark:hover:border-amber-800' },
    { icon: '📊', text: 'Show my spending breakdown', color: 'hover:bg-blue-50 hover:border-blue-200 dark:hover:bg-blue-950 dark:hover:border-blue-800' },
    { icon: '💡', text: 'How can I save more money?', color: 'hover:bg-emerald-50 hover:border-emerald-200 dark:hover:bg-emerald-950 dark:hover:border-emerald-800' },
    { icon: '📈', text: 'Analyze my spending trends', color: 'hover:bg-purple-50 hover:border-purple-200 dark:hover:bg-purple-950 dark:hover:border-purple-800' },
  ];

  return (
    <div className="h-[calc(100vh-4rem)] flex bg-white dark:bg-slate-950">
      {/* Sidebar */}
      <div className={`${sidebarCollapsed ? 'w-0' : 'w-64'} flex-shrink-0 transition-all duration-300 overflow-hidden border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 relative`}>
        <div className="h-full flex flex-col p-3">
          {/* New Chat Button - Completely disabled during processing */}
          <button
            onClick={() => {
              // Use ref for immediate sync check + state for UI
              if (pendingRequestConversationRef.current || pendingConversationId || isGenerating) return;
              // Just reset UI state - handleSend will create conversation when user sends first message
              // This prevents race condition that caused duplicate conversations
              setActiveConversation(null);
              setLastResponse(null);
            }}
            disabled={!!pendingConversationId || isGenerating || !!pendingRequestConversationRef.current}
            className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg border transition-colors mb-3 ${
              (pendingConversationId || isGenerating) 
                ? 'opacity-40 cursor-not-allowed pointer-events-none bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600' 
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Plus className="h-4 w-4" />
            <span className="text-sm font-medium">New chat</span>
          </button>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto space-y-1">
            {conversationsData?.conversations?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No conversations</p>
              </div>
            ) : (
              conversationsData?.conversations?.map((conv: Conversation) => {
                const isProcessingThisConv = pendingConversationId === conv.id || pendingRequestConversationRef.current === conv.id;
                const isAnyProcessing = !!pendingConversationId || !!pendingRequestConversationRef.current || isGenerating;
                const isActive = activeConversation === conv.id;
                return (
                  <button
                    key={conv.id}
                    onClick={() => {
                      // Block switching away from processing conversation (use ref for sync check)
                      if (isAnyProcessing || pendingRequestConversationRef.current) return;
                      setActiveConversation(conv.id);
                      setLastResponse(null); // Clear response when switching
                    }}
                    disabled={isAnyProcessing && !isActive}
                    className={`w-full group flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors text-left ${
                      isProcessingThisConv
                        ? 'bg-amber-100 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700'
                        : isActive
                        ? 'bg-emerald-100 dark:bg-emerald-900/30 border border-emerald-300 dark:border-emerald-700'
                        : isAnyProcessing 
                          ? 'opacity-40 cursor-not-allowed pointer-events-none' 
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <MessageSquare className={`h-4 w-4 flex-shrink-0 ${isActive || isProcessingThisConv ? 'text-emerald-600' : 'opacity-60'}`} />
                    <span className={`flex-1 truncate text-sm ${isActive ? 'font-medium text-emerald-700 dark:text-emerald-300' : ''}`}>
                      {conv.title || 'New conversation'}
                    </span>
                    {isProcessingThisConv && (
                      <div className="animate-spin h-3 w-3 border-2 border-amber-500 border-t-transparent rounded-full" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Bottom Actions */}
          {conversationsData?.conversations && conversationsData.conversations.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
              <button
                onClick={() => {
                  if (pendingConversationId) return; // Block during processing
                  setShowDeleteAllDialog(true);
                }}
                disabled={!!pendingConversationId || deleteAllConversationsMutation.isPending}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-red-600 transition-colors ${
                  pendingConversationId || deleteAllConversationsMutation.isPending
                    ? 'opacity-50 cursor-not-allowed'
                    : 'hover:bg-red-50 dark:hover:bg-red-950'
                }`}
              >
                <Trash2 className="h-4 w-4" />
                <span className="text-sm">Clear all chats</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sidebar Toggle */}
      <button
        onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
        className="absolute left-0 top-1/2 -translate-y-1/2 z-10 p-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-r-lg shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        style={{ marginLeft: sidebarCollapsed ? 0 : '256px' }}
      >
        {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
      </button>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center">
              <Bot className="h-4 w-4 text-white" />
            </div>
            <div>
              <h1 className="font-semibold text-sm">Finance Assistant</h1>
              <p className="text-xs text-muted-foreground">Powered by AI agents</p>
            </div>
          </div>

          {/* Model Selector */}
          <div className="relative" ref={modelSelectorRef}>
            <button
              onClick={() => setShowModelSelector(!showModelSelector)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <SelectedModelIcon className={`h-4 w-4 ${MODEL_CONFIG[selectedModel]?.color}`} />
              <span className="text-sm hidden sm:inline">{selectedModelInfo?.name}</span>
              <ChevronDown className={`h-3 w-3 transition-transform ${showModelSelector ? 'rotate-180' : ''}`} />
            </button>

            {showModelSelector && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 z-50 overflow-hidden">
                <div className="p-1.5">
                  {models.map((model: AIModelInfo) => {
                    const config = MODEL_CONFIG[model.id];
                    const ModelIcon = config?.icon || Brain;
                    return (
                      <button
                        key={model.id}
                        onClick={() => { setSelectedModel(model.id); setShowModelSelector(false); }}
                        className={`w-full flex items-center gap-3 p-2.5 rounded-lg transition-colors ${
                          selectedModel === model.id ? 'bg-emerald-50 dark:bg-emerald-900/30' : 'hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        <ModelIcon className={`h-4 w-4 ${config?.color}`} />
                        <div className="flex-1 text-left">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{model.name}</span>
                            {config?.badge === 'Recommended' && (
                              <span className="text-[10px] px-1.5 py-0.5 bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 rounded-full">Fast</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>{model.description}</span>
                            {config?.speed && <span className="text-emerald-600">• {config.speed}</span>}
                          </div>
                        </div>
                        {selectedModel === model.id && <Check className="h-4 w-4 text-emerald-500" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-4 py-6">
            {/* Show welcome screen only if: no conversation AND not processing */}
            {(!activeConversation && !isGenerating && !pendingConversationId) || 
             (parsedMessages.length === 0 && !messagesLoading && !isGenerating && !pendingConversationId) ? (
              /* Welcome Screen */
              <div className="flex flex-col items-center justify-center min-h-[60vh]">
                <div className="w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center mb-6 shadow-lg">
                  <Sparkles className="h-8 w-8 text-white" />
                </div>
                <h2 className="text-2xl font-semibold mb-2">How can I help you today?</h2>
                <p className="text-muted-foreground text-center mb-8 max-w-md">
                  I can analyze your spending, find savings opportunities, and help you make smarter financial decisions.
                </p>

                {/* Quick Prompts */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt.text}
                      onClick={() => {
                        if (pendingConversationId || isGenerating) return; // Block during processing
                        // Don't create conversation here - handleSend will do it when user presses Enter
                        handleSuggestion(prompt.text);
                      }}
                      disabled={!!pendingConversationId || isGenerating}
                      className={`flex items-center gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-700 transition-all ${
                        pendingConversationId || isGenerating ? 'opacity-50 cursor-not-allowed' : prompt.color
                      }`}
                    >
                      <span className="text-2xl">{prompt.icon}</span>
                      <span className="text-sm text-left">{prompt.text}</span>
                    </button>
                  ))}
                </div>

                {/* Capabilities */}
                <div className="mt-10 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-blue-500" />
                    <span>Spending Analysis</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <PiggyBank className="h-4 w-4 text-emerald-500" />
                    <span>Savings Tips</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-purple-500" />
                    <span>Budget Planning</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Lightbulb className="h-4 w-4 text-amber-500" />
                    <span>Smart Insights</span>
                  </div>
                </div>
              </div>
            ) : messagesLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce" />
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                </div>
              </div>
            ) : (
              /* Messages - using memoized parsed messages for performance */
              <div className="space-y-6">
                {parsedMessages.map((msg) => {
                  const { text, data } = msg.parsed;
                  return (
                    <div key={msg.id} className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : ''}`}>
                      {msg.role === 'assistant' && (
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center flex-shrink-0">
                          <Bot className="h-4 w-4 text-white" />
                        </div>
                      )}
                      <div className={`group relative ${msg.role === 'user' ? 'max-w-[80%]' : 'flex-1 max-w-[calc(100%-3rem)]'}`}>
                        <div className={`rounded-2xl px-4 py-3 ${
                          msg.role === 'user'
                            ? 'bg-emerald-500 text-white rounded-br-md'
                            : 'bg-slate-100 dark:bg-slate-800 rounded-bl-md'
                        }`}>
                          {msg.role === 'assistant' ? (
                            <MarkdownText text={text} />
                          ) : (
                            <div className="text-sm whitespace-pre-wrap">{text}</div>
                          )}
                        </div>
                        {msg.role === 'assistant' && data && <DataVisualization data={data} />}
                        {msg.role === 'assistant' && (
                          <button
                            onClick={() => handleCopy(text, msg.id)}
                            className="absolute -bottom-6 left-0 text-xs text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1"
                          >
                            {copiedId === msg.id ? <><Check className="h-3 w-3" /> Copied</> : <><Copy className="h-3 w-3" /> Copy</>}
                          </button>
                        )}
                      </div>
                      {msg.role === 'user' && (
                        <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                          <User className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Loading with Enhanced Typing Indicator and Elapsed Time */}
                {(sendMessageMutation.isPending || isGenerating) && (
                  <div className="flex gap-4">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center flex-shrink-0">
                      <Bot className="h-4 w-4 text-white" />
                    </div>
                    <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-2xl rounded-bl-md px-4 py-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <TypingIndicator />
                          {elapsedTime > 0 && (
                            <span className="text-xs text-muted-foreground">
                              {elapsedTime}s
                              {elapsedTime > 10 && elapsedTime <= 30 && ' - Processing your data...'}
                              {elapsedTime > 30 && elapsedTime <= 60 && ' - Still working, please wait...'}
                              {elapsedTime > 60 && ' - Almost there...'}
                            </span>
                          )}
                        </div>
                        <button
                          onClick={handleStopGeneration}
                          className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 rounded-md transition-colors"
                        >
                          <Square className="h-3 w-3 fill-current" />
                          Stop
                        </button>
                      </div>
                      {/* Progress indicator for long operations */}
                      {elapsedTime > 5 && (
                        <div className="mt-2 mb-2">
                          <div className="h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-1000"
                              style={{ width: `${Math.min(elapsedTime * 1.5, 95)}%` }}
                            />
                          </div>
                        </div>
                      )}
                      {/* Table skeleton while loading */}
                      <TableSkeleton />
                    </div>
                  </div>
                )}

                {/* Error Message with Retry Option */}
                {errorMessage && !isGenerating && (
                  <div className="flex gap-4">
                    <div className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-900 flex items-center justify-center flex-shrink-0">
                      <AlertTriangle className="h-4 w-4 text-red-500" />
                    </div>
                    <div className="flex-1 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-2xl rounded-bl-md px-4 py-3">
                      <p className="text-sm text-red-700 dark:text-red-300 mb-3">{errorMessage}</p>
                      <div className="flex items-center gap-2">
                        {lastFailedMessage && (
                          <button
                            onClick={handleRetry}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-red-100 dark:bg-red-900 hover:bg-red-200 dark:hover:bg-red-800 text-red-700 dark:text-red-300 rounded-md transition-colors"
                          >
                            <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M1 4v6h6M23 20v-6h-6M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" />
                            </svg>
                            Retry {retryCount > 0 && `(${retryCount})`}
                          </button>
                        )}
                        <button
                          onClick={() => setErrorMessage(null)}
                          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Stopped */}
                {wasStopped && !isGenerating && (
                  <div className="flex gap-4">
                    <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                      <StopCircle className="h-4 w-4 text-slate-500" />
                    </div>
                    <div className="bg-slate-100 dark:bg-slate-800 rounded-2xl rounded-bl-md px-4 py-3">
                      <span className="text-sm text-muted-foreground">Response stopped</span>
                    </div>
                  </div>
                )}

                {/* Contextual Suggestions - Use response type for smarter suggestions */}
                {!isGenerating && !pendingConversationId && parsedMessages.length > 0 && (
                  <div className="flex flex-wrap gap-2 ml-12">
                    {/* Use backend suggestions if available, otherwise use contextual ones */}
                    {(lastResponse?.suggestions && lastResponse.suggestions.length > 0 
                      ? lastResponse.suggestions 
                      : getContextualSuggestions(
                          parsedMessages[parsedMessages.length - 1]?.parsed?.data?.type || 'default',
                          parsedMessages[parsedMessages.length - 1]?.parsed?.data
                        )
                    ).slice(0, 4).map((suggestion) => (
                      <button
                        key={suggestion}
                        onClick={() => handleSuggestion(suggestion)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-full hover:bg-emerald-50 hover:border-emerald-200 dark:hover:bg-emerald-950 dark:hover:border-emerald-800 transition-all"
                      >
                        <Lightbulb className="h-3 w-3 text-amber-500" />
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* Input Area */}
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4">
          <div className="max-w-3xl mx-auto">
            <form onSubmit={handleSend} className="relative">
              <div className="relative flex items-end bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500 transition-all">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about your finances..."
                  disabled={isGenerating}
                  rows={1}
                  className="flex-1 bg-transparent px-4 py-3 text-sm resize-none focus:outline-none max-h-[200px] disabled:opacity-50"
                  style={{ minHeight: '44px' }}
                />
                <div className="flex items-center gap-2 p-2">
                  {isGenerating ? (
                    <button
                      type="button"
                      onClick={handleStopGeneration}
                      className="p-2 bg-slate-600 hover:bg-slate-700 text-white rounded-lg transition-colors"
                    >
                      <Square className="h-4 w-4 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim()}
                      className="p-2 bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-300 disabled:dark:bg-slate-600 text-white rounded-lg transition-colors disabled:cursor-not-allowed"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs text-center text-muted-foreground mt-2">
                Press Enter to send, Shift+Enter for new line
              </p>
            </form>
          </div>
        </div>
      </div>

      {/* Delete All Conversations Confirmation Dialog */}
      <AlertDialog open={showDeleteAllDialog} onOpenChange={setShowDeleteAllDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all conversations?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all your conversations. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={() => {
                deleteAllConversationsMutation.mutate();
                setShowDeleteAllDialog(false);
              }}
            >
              Delete All
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

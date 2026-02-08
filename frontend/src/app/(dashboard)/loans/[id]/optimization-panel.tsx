'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Calculator, TrendingUp, Calendar, Target, Zap, BarChart3,
  Sparkles, Lightbulb, AlertTriangle, Award, ChevronRight,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import { api, type LoanScenario, type RecommendationParams } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';

function fmt(n: number | string): string {
  return Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

function fmtDate(d: string): string {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ─── Tab types ──────────────────────────────────────────────

type TabId = 'extra' | 'lumpsum' | 'tenure' | 'target' | 'increase' | 'compare';

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'extra', label: 'Extra Monthly', icon: <TrendingUp className="h-4 w-4" /> },
  { id: 'lumpsum', label: 'Lump Sum', icon: <Zap className="h-4 w-4" /> },
  { id: 'tenure', label: 'Reduce Tenure', icon: <Calendar className="h-4 w-4" /> },
  { id: 'target', label: 'Target Close', icon: <Target className="h-4 w-4" /> },
  { id: 'increase', label: 'Increase EMI', icon: <Calculator className="h-4 w-4" /> },
  { id: 'compare', label: 'Compare All', icon: <BarChart3 className="h-4 w-4" /> },
];

// ─── Main Component ─────────────────────────────────────────

export function LoanOptimizationPanel({ loanId }: { loanId: string }) {
  const [activeTab, setActiveTab] = useState<TabId>('extra');

  // Inputs for each calculator
  const [extraPerMonth, setExtraPerMonth] = useState(2000);
  const [lumpSum, setLumpSum] = useState(50000);
  const [lumpSumMonth, setLumpSumMonth] = useState(0);
  const [reduceMonths, setReduceMonths] = useState(12);
  const [targetCloseDate, setTargetCloseDate] = useState('');
  const [increaseEmiBy, setIncreaseEmiBy] = useState(1000);

  // Build params based on active tab or compare-all
  const params = useMemo((): RecommendationParams => {
    if (activeTab === 'compare') {
      return {
        extraPerMonth: extraPerMonth > 0 ? extraPerMonth : undefined,
        lumpSum: lumpSum > 0 ? lumpSum : undefined,
        lumpSumMonth: lumpSumMonth,
        reduceMonths: reduceMonths > 0 ? reduceMonths : undefined,
        increaseEmiBy: increaseEmiBy > 0 ? increaseEmiBy : undefined,
        targetCloseDate: targetCloseDate || undefined,
      };
    }
    switch (activeTab) {
      case 'extra': return { extraPerMonth };
      case 'lumpsum': return { lumpSum, lumpSumMonth };
      case 'tenure': return { reduceMonths };
      case 'target': return targetCloseDate ? { targetCloseDate } : {};
      case 'increase': return { increaseEmiBy };
      default: return {};
    }
  }, [activeTab, extraPerMonth, lumpSum, lumpSumMonth, reduceMonths, targetCloseDate, increaseEmiBy]);

  const hasParams = Object.values(params).some(v => v !== undefined && v !== '' && v !== 0);

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.loans.recommendations(loanId, params as Record<string, unknown>),
    queryFn: () => api.getLoanRecommendations(loanId, params),
    enabled: hasParams,
  });

  return (
    <div className="bg-card rounded-xl border">
      {/* Header */}
      <div className="px-4 py-3 border-b">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" /> Loan Optimization — Finish Early
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">Explore scenarios to save interest and pay off faster</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b overflow-x-auto">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="p-4">
        {activeTab === 'extra' && (
          <CalculatorInput
            label="Extra Payment per Month"
            value={extraPerMonth}
            onChange={setExtraPerMonth}
            min={500} max={100000} step={500}
            prefix="₹"
          />
        )}
        {activeTab === 'lumpsum' && (
          <div className="space-y-3">
            <CalculatorInput label="Lump Sum Amount" value={lumpSum} onChange={setLumpSum} min={1000} max={10000000} step={5000} prefix="₹" />
            <div>
              <label className="text-xs font-medium text-muted-foreground">Apply at month</label>
              <input type="number" min={0} max={480} value={lumpSumMonth} onChange={e => setLumpSumMonth(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" />
            </div>
          </div>
        )}
        {activeTab === 'tenure' && (
          <CalculatorInput label="Reduce Tenure by (months)" value={reduceMonths} onChange={setReduceMonths} min={1} max={360} step={6} />
        )}
        {activeTab === 'target' && (
          <div>
            <label className="text-xs font-medium text-muted-foreground">Target Close Date</label>
            <input type="date" value={targetCloseDate} onChange={e => setTargetCloseDate(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" />
          </div>
        )}
        {activeTab === 'increase' && (
          <CalculatorInput label="Increase EMI by" value={increaseEmiBy} onChange={setIncreaseEmiBy} min={500} max={100000} step={500} prefix="₹" />
        )}
        {activeTab === 'compare' && (
          <div className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-3 mb-3">
            Adjust values in other tabs, then switch here to compare all scenarios side-by-side.
          </div>
        )}

        {/* Results */}
        {isLoading && (
          <div className="mt-4 space-y-3">
            <div className="h-20 rounded-lg bg-muted animate-pulse" />
            <div className="h-20 rounded-lg bg-muted animate-pulse" />
          </div>
        )}

        {data && !isLoading && (
          <div className="mt-4 space-y-4">
            {/* Scenario Results */}
            {data.scenarios.length > 0 ? (
              <>
                {activeTab !== 'compare' ? (
                  // Single scenario result
                  <ScenarioCard scenario={data.scenarios[0]} baseline={data.baseline} />
                ) : (
                  // Comparison table
                  <ComparisonTable baseline={data.baseline} scenarios={data.scenarios} />
                )}

                {/* Best Option */}
                {data.bestScenario && (
                  <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-1">
                      <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Best Option</span>
                    </div>
                    <p className="text-sm text-emerald-700 dark:text-emerald-300">{data.bestScenario.scenarioName}</p>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">{data.bestExplanation}</p>
                  </div>
                )}
              </>
            ) : (
              <div className="text-sm text-muted-foreground text-center py-4">Enter values above to see optimization results.</div>
            )}

            {/* Tips */}
            {data.tips && data.tips.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold flex items-center gap-1.5 text-muted-foreground">
                  <Lightbulb className="h-3.5 w-3.5" /> Personalized Tips
                </h4>
                {data.tips.map((tip, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                    <ChevronRight className="h-3 w-3 shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Disclaimer */}
            <div className="flex items-start gap-2 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700 dark:text-amber-400">Estimates only. Actual lender calculations may differ due to rounding and compounding methods.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Sub-components ─────────────────────────────────────────

function CalculatorInput({
  label, value, onChange, min, max, step, prefix,
}: {
  label: string; value: number; onChange: (v: number) => void;
  min: number; max: number; step: number; prefix?: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="text-xs font-medium text-muted-foreground">{label}</label>
        <span className="text-sm font-bold">{prefix}{fmt(value)}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
      <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
        <span>{prefix}{fmt(min)}</span>
        <span>{prefix}{fmt(max)}</span>
      </div>
    </div>
  );
}

function ScenarioCard({ scenario, baseline }: { scenario: LoanScenario; baseline: LoanScenario }) {
  const monthsSaved = baseline.tenureMonths - scenario.tenureMonths;

  return (
    <div className="bg-muted/50 rounded-lg p-4 space-y-3">
      <h4 className="text-sm font-semibold">{scenario.scenarioName}</h4>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <MiniStat label="New EMI" value={`₹${fmt(scenario.emi)}`} />
        <MiniStat label="New Tenure" value={`${scenario.tenureMonths} mo`} />
        <MiniStat label="Close Date" value={fmtDate(scenario.closeDate)} />
        <MiniStat label="Interest Saved" value={`₹${fmt(scenario.interestSaved)}`} highlight />
        <MiniStat label="Months Saved" value={`${monthsSaved}`} />
        <MiniStat label="Net Savings" value={`₹${fmt(scenario.netSavings)}`} highlight />
      </div>
    </div>
  );
}

function MiniStat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className={`text-sm font-semibold ${highlight ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>{value}</p>
    </div>
  );
}

function ComparisonTable({ baseline, scenarios }: { baseline: LoanScenario; scenarios: LoanScenario[] }) {
  const rows = [baseline, ...scenarios];

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-3 py-2 text-left">Scenario</th>
            <th className="px-3 py-2 text-right">EMI</th>
            <th className="px-3 py-2 text-right">Tenure</th>
            <th className="px-3 py-2 text-right">Close Date</th>
            <th className="px-3 py-2 text-right">Total Interest</th>
            <th className="px-3 py-2 text-right">Interest Saved</th>
            <th className="px-3 py-2 text-right">Extra/mo</th>
            <th className="px-3 py-2 text-right">Net Savings</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s, i) => (
            <tr key={i} className={`border-b hover:bg-muted/30 ${i === 0 ? 'font-medium bg-muted/20' : ''}`}>
              <td className="px-3 py-2 max-w-[140px] truncate">{s.scenarioName}</td>
              <td className="px-3 py-2 text-right">₹{fmt(s.emi)}</td>
              <td className="px-3 py-2 text-right">{s.tenureMonths} mo</td>
              <td className="px-3 py-2 text-right">{fmtDate(s.closeDate)}</td>
              <td className="px-3 py-2 text-right">₹{fmt(s.totalInterest)}</td>
              <td className="px-3 py-2 text-right text-emerald-600 dark:text-emerald-400">₹{fmt(s.interestSaved)}</td>
              <td className="px-3 py-2 text-right">₹{fmt(s.extraOutflowPerMonth)}</td>
              <td className="px-3 py-2 text-right font-semibold text-emerald-600 dark:text-emerald-400">₹{fmt(s.netSavings)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

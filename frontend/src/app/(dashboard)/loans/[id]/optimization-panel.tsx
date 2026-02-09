'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Calculator, TrendingUp, Calendar, Target, Zap, BarChart3, GitCompareArrows,
  Sparkles, Lightbulb, AlertTriangle, Award, ChevronRight,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import { api, type LoanScenario, type RecommendationParams, type TenureComparison } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';

function fmt(n: number | string): string {
  return Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

function fmtDate(d: string): string {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ─── Tab types ──────────────────────────────────────────────

type TabId = 'extra' | 'lumpsum' | 'tenure' | 'target' | 'increase' | 'compareTenure' | 'compare';

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'extra', label: 'Extra Monthly', icon: <TrendingUp className="h-4 w-4" /> },
  { id: 'lumpsum', label: 'Lump Sum', icon: <Zap className="h-4 w-4" /> },
  { id: 'tenure', label: 'Reduce Tenure', icon: <Calendar className="h-4 w-4" /> },
  { id: 'target', label: 'Target Close', icon: <Target className="h-4 w-4" /> },
  { id: 'increase', label: 'Increase EMI', icon: <Calculator className="h-4 w-4" /> },
  { id: 'compareTenure', label: 'Compare Tenures', icon: <GitCompareArrows className="h-4 w-4" /> },
  { id: 'compare', label: 'Compare All', icon: <BarChart3 className="h-4 w-4" /> },
];

// ─── Main Component ─────────────────────────────────────────

export function LoanOptimizationPanel({ loanId, currentTenure = 240 }: { loanId: string; currentTenure?: number }) {
  const [activeTab, setActiveTab] = useState<TabId>('extra');

  // Inputs for each calculator
  const [extraPerMonth, setExtraPerMonth] = useState(2000);
  const [lumpSum, setLumpSum] = useState(50000);
  const [lumpSumMonth, setLumpSumMonth] = useState(0);
  const [reduceMonths, setReduceMonths] = useState(12);
  const [targetCloseDate, setTargetCloseDate] = useState('');
  const [increaseEmiBy, setIncreaseEmiBy] = useState(1000);

  // Tenure comparison inputs
  const [tenureAValue, setTenureAValue] = useState(currentTenure);
  const [tenureAUnit, setTenureAUnit] = useState<'months' | 'years'>(currentTenure % 12 === 0 ? 'years' : 'months');
  const [tenureBValue, setTenureBValue] = useState(Math.max(12, currentTenure - 60));
  const [tenureBUnit, setTenureBUnit] = useState<'months' | 'years'>((currentTenure - 60) % 12 === 0 ? 'years' : 'months');

  const tenureAMonths = tenureAUnit === 'years' ? tenureAValue * 12 : tenureAValue;
  const tenureBMonths = tenureBUnit === 'years' ? tenureBValue * 12 : tenureBValue;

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
    if (activeTab === 'compareTenure') {
      return { tenureA: tenureAMonths, tenureB: tenureBMonths };
    }
    switch (activeTab) {
      case 'extra': return { extraPerMonth };
      case 'lumpsum': return { lumpSum, lumpSumMonth };
      case 'tenure': return { reduceMonths };
      case 'target': return targetCloseDate ? { targetCloseDate } : {};
      case 'increase': return { increaseEmiBy };
      default: return {};
    }
  }, [activeTab, extraPerMonth, lumpSum, lumpSumMonth, reduceMonths, targetCloseDate, increaseEmiBy, tenureAMonths, tenureBMonths]);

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
        {activeTab === 'compareTenure' && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">Enter two tenure options to see a side-by-side comparison of EMI, total interest, and more.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TenureInput label="Tenure A" value={tenureAValue} unit={tenureAUnit} onValueChange={setTenureAValue} onUnitChange={setTenureAUnit} />
              <TenureInput label="Tenure B" value={tenureBValue} unit={tenureBUnit} onValueChange={setTenureBValue} onUnitChange={setTenureBUnit} />
            </div>
          </div>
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
            {/* Tenure Comparison Results */}
            {activeTab === 'compareTenure' && data.tenureComparison && (
              <TenureComparisonResult comparison={data.tenureComparison} />
            )}

            {/* Scenario Results */}
            {activeTab !== 'compareTenure' && data.scenarios.length > 0 ? (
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
            ) : activeTab !== 'compareTenure' ? (
              <div className="text-sm text-muted-foreground text-center py-4">Enter values above to see optimization results.</div>
            ) : null}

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

function TenureInput({
  label, value, unit, onValueChange, onUnitChange,
}: {
  label: string; value: number; unit: 'months' | 'years';
  onValueChange: (v: number) => void; onUnitChange: (u: 'months' | 'years') => void;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <div className="flex gap-2">
        <input
          type="number"
          min={1}
          max={unit === 'years' ? 40 : 480}
          value={value}
          onChange={e => onValueChange(Math.max(1, Number(e.target.value)))}
          className="flex-1 px-3 py-2 rounded-md border bg-background text-sm"
        />
        <div className="flex rounded-md border overflow-hidden">
          <button
            onClick={() => {
              if (unit !== 'months') {
                onUnitChange('months');
                onValueChange(value * 12);
              }
            }}
            className={`px-3 py-2 text-xs font-medium transition-colors ${unit === 'months' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted'}`}
          >Mo</button>
          <button
            onClick={() => {
              if (unit !== 'years') {
                onUnitChange('years');
                onValueChange(Math.max(1, Math.round(value / 12)));
              }
            }}
            className={`px-3 py-2 text-xs font-medium transition-colors ${unit === 'years' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted'}`}
          >Yr</button>
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground">
        {unit === 'years' ? `${value * 12} months` : value % 12 === 0 ? `${value / 12} years` : `${Math.floor(value / 12)}y ${value % 12}m`}
      </p>
    </div>
  );
}

function TenureComparisonResult({ comparison }: { comparison: TenureComparison }) {
  const { tenureA, tenureB, emiDifference, interestSaved, monthsSaved, recommendation } = comparison;

  return (
    <div className="space-y-4">
      {/* Side-by-side cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TenureSideCard label="Tenure A" side={tenureA} />
        <TenureSideCard label="Tenure B" side={tenureB} />
      </div>

      {/* Delta summary */}
      <div className="bg-muted/50 rounded-lg p-4">
        <h4 className="text-xs font-semibold text-muted-foreground mb-3">Difference Summary</h4>
        <div className="grid grid-cols-3 gap-3">
          <MiniStat label="EMI Difference" value={`₹${fmt(emiDifference)}`} />
          <MiniStat label="Interest Saved" value={`₹${fmt(interestSaved)}`} highlight />
          <MiniStat label="Months Saved" value={`${monthsSaved}`} />
        </div>
      </div>

      {/* Recommendation */}
      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
        <div className="flex items-center gap-2 mb-1">
          <Lightbulb className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span className="text-sm font-semibold text-blue-700 dark:text-blue-300">Recommendation</span>
        </div>
        <p className="text-sm text-blue-700 dark:text-blue-300">{recommendation}</p>
      </div>
    </div>
  );
}

function TenureSideCard({ label, side }: { label: string; side: TenureComparison['tenureA'] }) {
  return (
    <div className="bg-card border rounded-lg p-4 space-y-3">
      <h4 className="text-sm font-semibold">{label} — {side.tenureMonths} months {side.tenureMonths % 12 === 0 ? `(${side.tenureMonths / 12} years)` : ''}</h4>
      <div className="grid grid-cols-2 gap-3">
        <MiniStat label="EMI" value={`₹${fmt(side.emi)}`} />
        <MiniStat label="Total Interest" value={`₹${fmt(side.totalInterest)}`} />
        <MiniStat label="Total Payable" value={`₹${fmt(side.totalPayable)}`} />
        <MiniStat label="Close Date" value={fmtDate(side.closeDate)} />
      </div>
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

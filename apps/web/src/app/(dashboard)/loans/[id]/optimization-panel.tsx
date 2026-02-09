'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Calculator, TrendingUp, Calendar, Target, Zap, BarChart3, GitCompareArrows,
  Sparkles, Lightbulb, AlertTriangle, Award, ChevronRight, ChevronLeft, Clock,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import { api, type LoanScenario, type RecommendationParams, type TenureComparison, type TenureSavingsGrid } from '@/lib/api';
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
  const tabsRef = useRef<HTMLDivElement>(null);
  const [showLeftFade, setShowLeftFade] = useState(false);
  const [showRightFade, setShowRightFade] = useState(false);

  // Scroll indicators for tabs
  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return;
    const check = () => {
      setShowLeftFade(el.scrollLeft > 8);
      setShowRightFade(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
    };
    check();
    el.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => { el.removeEventListener('scroll', check); window.removeEventListener('resize', check); };
  }, []);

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

      {/* Tabs — scrollable with gradient fades */}
      <div className="relative">
        {showLeftFade && (
          <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-card to-transparent z-10 pointer-events-none" />
        )}
        {showRightFade && (
          <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-card to-transparent z-10 pointer-events-none" />
        )}
        <div ref={tabsRef} className="flex border-b overflow-x-auto scrollbar-none">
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
      </div>

      {/* Tab Content */}
      <div className="p-4">
        {activeTab === 'extra' && (
          <div className="space-y-3">
            <CalculatorInput
              label="Extra Payment per Month"
              value={extraPerMonth}
              onChange={setExtraPerMonth}
              min={500} max={100000} step={500}
              prefix="₹"
            />
            <div className="flex flex-wrap gap-1.5">
              <span className="text-[10px] text-muted-foreground self-center mr-1">Quick:</span>
              {[1000, 2000, 5000, 10000, 25000].map(amt => (
                <button
                  key={amt}
                  onClick={() => setExtraPerMonth(amt)}
                  className={`px-2.5 py-1 text-[10px] font-medium rounded-full transition-colors ${
                    extraPerMonth === amt
                      ? 'bg-primary/10 text-primary border border-primary/30'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  ₹{fmt(amt)}
                </button>
              ))}
            </div>
          </div>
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

            {/* Quick Savings: Finish Early Grid */}
            {activeTab === 'compareTenure' && data.tenureSavingsGrid && data.tenureSavingsGrid.rows.length > 0 && (
              <TenureSavingsGridCards grid={data.tenureSavingsGrid} />
            )}

            {/* Scenario Results */}
            {activeTab !== 'compareTenure' && data.scenarios.length > 0 ? (
              <>
                {activeTab !== 'compare' ? (
                  // Single scenario result with visual bars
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
  const [editing, setEditing] = useState(false);
  const [rawValue, setRawValue] = useState(String(value));
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync rawValue when value changes externally
  useEffect(() => {
    if (!editing) setRawValue(String(value));
  }, [value, editing]);

  const handleBlur = () => {
    setEditing(false);
    const num = Number(rawValue.replace(/,/g, ''));
    if (isNaN(num)) {
      setRawValue(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(num / step) * step));
    onChange(clamped);
    setRawValue(String(clamped));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="text-xs font-medium text-muted-foreground">{label}</label>
        {editing ? (
          <div className="flex items-center gap-1">
            {prefix && <span className="text-sm font-bold">{prefix}</span>}
            <input
              ref={inputRef}
              type="text"
              value={rawValue}
              onChange={e => setRawValue(e.target.value)}
              onBlur={handleBlur}
              onKeyDown={e => { if (e.key === 'Enter') handleBlur(); }}
              className="w-28 text-right text-sm font-bold bg-muted rounded px-2 py-0.5 border outline-none focus:ring-1 ring-primary"
              autoFocus
            />
          </div>
        ) : (
          <button
            onClick={() => { setEditing(true); setTimeout(() => inputRef.current?.select(), 50); }}
            className="text-sm font-bold hover:bg-muted px-2 py-0.5 rounded transition-colors cursor-text"
            title="Click to type a value"
          >
            {prefix}{fmt(value)}
          </button>
        )}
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

      {/* Visual comparison bars */}
      <div className="space-y-2 pt-2 border-t">
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Baseline vs Optimized</p>
        <ComparisonBar label="Tenure" baselineValue={baseline.tenureMonths} newValue={scenario.tenureMonths} unit="mo" />
        <ComparisonBar label="Total Interest" baselineValue={baseline.totalInterest} newValue={scenario.totalInterest} unit="₹" isCurrency />
        <ComparisonBar label="EMI" baselineValue={baseline.emi} newValue={scenario.emi} unit="₹" isCurrency invertColor />
      </div>
    </div>
  );
}

function ComparisonBar({
  label, baselineValue, newValue, unit, isCurrency, invertColor,
}: {
  label: string; baselineValue: number; newValue: number; unit: string; isCurrency?: boolean; invertColor?: boolean;
}) {
  const maxVal = Math.max(baselineValue, newValue);
  const baselinePct = maxVal > 0 ? (baselineValue / maxVal) * 100 : 0;
  const newPct = maxVal > 0 ? (newValue / maxVal) * 100 : 0;
  const isBetter = invertColor ? newValue >= baselineValue : newValue <= baselineValue;

  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">
          {isCurrency ? `₹${fmt(baselineValue)}` : `${fmt(baselineValue)} ${unit}`}
          {' → '}
          <span className={isBetter ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
            {isCurrency ? `₹${fmt(newValue)}` : `${fmt(newValue)} ${unit}`}
          </span>
        </span>
      </div>
      <div className="flex gap-1 h-1.5">
        <div className="flex-1 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-muted-foreground/30 rounded-full" style={{ width: `${baselinePct}%` }} />
        </div>
        <div className="flex-1 bg-muted rounded-full overflow-hidden">
          <div className={`h-full rounded-full ${isBetter ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${newPct}%` }} />
        </div>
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
  const [rawInput, setRawInput] = useState(String(value));
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync rawInput when value or unit changes externally
  useEffect(() => {
    setRawInput(String(value));
  }, [value]);

  const commitValue = () => {
    const num = Number(rawInput);
    if (isNaN(num) || num <= 0) {
      // Reset to previous value
      setRawInput(String(value));
      return;
    }
    const maxVal = unit === 'years' ? 40 : 480;
    const clamped = Math.min(maxVal, Math.max(1, Math.round(num)));
    onValueChange(clamped);
    setRawInput(String(clamped));
  };

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          value={rawInput}
          onChange={e => setRawInput(e.target.value)}
          onBlur={commitValue}
          onKeyDown={e => { if (e.key === 'Enter') commitValue(); }}
          onFocus={e => e.target.select()}
          className="flex-1 px-3 py-2 rounded-md border bg-background text-sm"
        />
        <div className="flex rounded-md border overflow-hidden">
          <button
            onClick={() => {
              if (unit !== 'months') {
                const newVal = value * 12;
                onUnitChange('months');
                onValueChange(newVal);
                setRawInput(String(newVal));
              }
            }}
            className={`px-3 py-2 text-xs font-medium transition-colors ${unit === 'months' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted'}`}
          >Mo</button>
          <button
            onClick={() => {
              if (unit !== 'years') {
                const newVal = Math.max(1, Math.round(value / 12));
                onUnitChange('years');
                onValueChange(newVal);
                setRawInput(String(newVal));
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

function TenureSavingsGridCards({ grid }: { grid: TenureSavingsGrid }) {
  const { baseline, rows } = grid;
  const maxSaved = Math.max(...rows.map(r => r.interestSaved));
  const originalYears = baseline.tenureMonths / 12;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 text-primary" />
        <h4 className="text-sm font-semibold">Quick Savings: Finish Early</h4>
      </div>
      <p className="text-xs text-muted-foreground">
        See how much interest you save by finishing your loan {Math.round(originalYears)}-year loan early.
      </p>

      {/* Baseline reference */}
      <div className="bg-muted/40 rounded-lg px-4 py-2.5 flex items-center justify-between">
        <div className="text-xs">
          <span className="text-muted-foreground">Current Tenure:</span>{' '}
          <span className="font-semibold">{baseline.tenureMonths} months ({Math.round(originalYears)} years)</span>
        </div>
        <div className="text-xs">
          <span className="text-muted-foreground">EMI:</span>{' '}
          <span className="font-semibold">₹{fmt(baseline.emi)}</span>
        </div>
        <div className="text-xs">
          <span className="text-muted-foreground">Total Interest:</span>{' '}
          <span className="font-semibold">₹{fmt(baseline.totalInterest)}</span>
        </div>
      </div>

      {/* Savings cards grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {rows.map(row => {
          const isBest = row.interestSaved === maxSaved;
          const reducedYears = Math.round(originalYears) - row.offsetYears;
          const savingsPct = baseline.totalInterest > 0
            ? Math.round((row.interestSaved / baseline.totalInterest) * 100)
            : 0;

          return (
            <div
              key={row.offsetYears}
              className={`relative rounded-lg border p-4 space-y-2.5 transition-colors ${
                isBest
                  ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-900/10'
                  : 'bg-card hover:bg-muted/30'
              }`}
            >
              {isBest && (
                <span className="absolute -top-2.5 right-3 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  Max Savings
                </span>
              )}

              {/* Header: N-X label */}
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm font-bold">N &minus; {row.offsetYears} years</span>
                  <span className="text-xs text-muted-foreground ml-2">= {reducedYears} years ({row.tenureMonths} mo)</span>
                </div>
              </div>

              {/* Stats grid */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                <div>
                  <p className="text-[10px] text-muted-foreground">New EMI</p>
                  <p className="text-sm font-semibold">₹{fmt(row.emi)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">EMI Increase</p>
                  <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">+₹{fmt(row.emiIncrease)}/mo</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">Interest Saved</p>
                  <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">₹{fmt(row.interestSaved)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">Savings %</p>
                  <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">{savingsPct}%</p>
                </div>
              </div>

              {/* Savings bar */}
              <div className="space-y-0.5">
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${savingsPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>Close: {fmtDate(row.closeDate)}</span>
                  <span>Total: ₹{fmt(row.totalPayable)}</span>
                </div>
              </div>
            </div>
          );
        })}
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

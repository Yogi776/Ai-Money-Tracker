'use client';

import React, { useState, useMemo, use, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, IndianRupee, Calendar, TrendingDown, Percent,
  BarChart3, Clock, Target, Plus, Trash2, ChevronLeft, ChevronRight, Edit, Pencil,
  Hash, Hourglass, PieChart as PieChartIcon, Activity, Filter,
} from 'lucide-react';
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  ReferenceLine,
} from 'recharts';
import { api, type AmortizationRow, type Loan, type LoanPayment, type CreatePaymentInput } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { LoanOptimizationPanel } from './optimization-panel';
import { LoanFormDialog } from '../page';

function fmt(n: number | string): string {
  return Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

function fmtDate(d: string): string {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function fmtTenure(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y === 0) return `${m} mo`;
  if (m === 0) return `${y} yr`;
  return `${y}y ${m}m`;
}

// ─── Payment Dialog (Add + Edit) ────────────────────────────

function PaymentDialog({
  open, onOpenChange, loanId, editPayment,
}: {
  open: boolean; onOpenChange: (v: boolean) => void; loanId: string;
  editPayment?: LoanPayment | null;
}) {
  const qc = useQueryClient();
  const isEdit = !!editPayment;

  const [form, setForm] = useState<CreatePaymentInput>({
    paymentDate: new Date().toISOString().split('T')[0],
    amount: 0,
    paymentType: 'emi',
    notes: '',
  });

  // Populate form when editing
  React.useEffect(() => {
    if (editPayment) {
      const dateStr = typeof editPayment.paymentDate === 'string'
        ? editPayment.paymentDate.split('T')[0]
        : editPayment.paymentDate;
      setForm({
        paymentDate: dateStr,
        amount: editPayment.amount,
        paymentType: editPayment.paymentType,
        notes: editPayment.notes ?? '',
      });
    } else {
      setForm({
        paymentDate: new Date().toISOString().split('T')[0],
        amount: 0,
        paymentType: 'emi',
        notes: '',
      });
    }
  }, [editPayment]);

  const addMutation = useMutation({
    mutationFn: (data: CreatePaymentInput) => api.addLoanPayment(loanId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) });
      qc.invalidateQueries({ queryKey: queryKeys.loans.payments(loanId) });
      qc.invalidateQueries({ queryKey: queryKeys.loans.recommendations(loanId) });
      onOpenChange(false);
    },
    onError: (err: Error) => { alert(err.message || 'Failed to add payment'); },
  });

  const updateMutation = useMutation({
    mutationFn: (data: CreatePaymentInput) => api.updateLoanPayment(loanId, editPayment!.id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) });
      qc.invalidateQueries({ queryKey: queryKeys.loans.payments(loanId) });
      qc.invalidateQueries({ queryKey: queryKeys.loans.recommendations(loanId) });
      onOpenChange(false);
    },
    onError: (err: Error) => { alert(err.message || 'Failed to update payment'); },
  });

  const isPending = addMutation.isPending || updateMutation.isPending;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.amount <= 0) return;
    if (isEdit) {
      updateMutation.mutate(form);
    } else {
      addMutation.mutate(form);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Payment' : 'Add Payment'}</DialogTitle>
          <DialogDescription>{isEdit ? 'Update the payment details below.' : 'Record an EMI, prepayment, or fee.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium">Date</label>
              <input type="date" className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.paymentDate} onChange={e => setForm(p => ({ ...p, paymentDate: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm font-medium">Amount</label>
              <input type="number" className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.amount || ''} onChange={e => setForm(p => ({ ...p, amount: Number(e.target.value) }))} />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">Type</label>
            <select className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.paymentType} onChange={e => setForm(p => ({ ...p, paymentType: e.target.value }))}>
              <option value="emi">EMI</option>
              <option value="prepayment">Prepayment</option>
              <option value="fee">Fee</option>
            </select>
          </div>
          <div>
            <label className="text-sm font-medium">Notes</label>
            <input className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.notes ?? ''} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />
          </div>
          <button type="submit" disabled={isPending} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-medium text-sm hover:bg-primary/90 disabled:opacity-50">
            {isPending ? 'Saving...' : isEdit ? 'Update Payment' : 'Add Payment'}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Chart Filter Bar ────────────────────────────────────────

type ChartView = 'monthly' | 'yearly';
type ChartRange = 'all' | '5y' | '10y' | '15y' | '20y';

const YEAR_PRESETS: { id: ChartRange; label: string; years: number }[] = [
  { id: '5y', label: '5Y', years: 5 },
  { id: '10y', label: '10Y', years: 10 },
  { id: '15y', label: '15Y', years: 15 },
  { id: '20y', label: '20Y', years: 20 },
];

function ChartFilterBar({
  view, onViewChange, range, onRangeChange, totalYears,
}: {
  view: ChartView; onViewChange: (v: ChartView) => void;
  range: ChartRange; onRangeChange: (r: ChartRange) => void;
  totalYears: number;
}) {
  // Only show year presets that fit within the loan's total duration
  const visiblePresets = YEAR_PRESETS.filter(p => p.years <= totalYears + 1);

  const handleRangeClick = (r: ChartRange) => {
    onRangeChange(r);
    // Auto-switch to yearly view when a year preset is clicked
    if (r !== 'all') {
      onViewChange('yearly');
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <Filter className="h-3.5 w-3.5" />
        <span className="font-medium">View:</span>
      </div>
      <div className="flex rounded-md border overflow-hidden">
        <button
          onClick={() => onViewChange('monthly')}
          className={`px-3 py-1.5 text-xs font-medium transition-colors ${view === 'monthly' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted'}`}
        >Monthly</button>
        <button
          onClick={() => onViewChange('yearly')}
          className={`px-3 py-1.5 text-xs font-medium transition-colors ${view === 'yearly' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted'}`}
        >Yearly</button>
      </div>
      <div className="w-px h-5 bg-border mx-1" />
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <span className="font-medium">Range:</span>
      </div>
      <div className="flex flex-wrap gap-1">
        <button
          onClick={() => handleRangeClick('all')}
          className={`px-2.5 py-1 text-xs font-medium rounded-full transition-colors ${
            range === 'all'
              ? 'bg-primary/10 text-primary border border-primary/30'
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
          }`}
        >All ({totalYears}Y)</button>
        {visiblePresets.map(p => (
          <button
            key={p.id}
            onClick={() => handleRangeClick(p.id)}
            className={`px-2.5 py-1 text-xs font-medium rounded-full transition-colors ${
              range === p.id
                ? 'bg-primary/10 text-primary border border-primary/30'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Custom Yearly Tooltip ──────────────────────────────────

function YearlyChartTooltip({ active, payload, label }: any) {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0]?.payload;
  if (!data) return null;

  const total = (data.principal ?? 0) + (data.interest ?? 0);
  const principalPct = total > 0 ? ((data.principal / total) * 100).toFixed(1) : '0';

  return (
    <div className="bg-card border rounded-lg shadow-lg p-3 text-xs space-y-1.5 min-w-[180px]">
      <p className="font-semibold text-sm">{label}</p>
      <div className="flex justify-between">
        <span className="text-muted-foreground">Principal</span>
        <span className="font-medium text-primary">₹{fmt(data.principal ?? 0)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-muted-foreground">Interest</span>
        <span className="font-medium text-destructive">₹{fmt(data.interest ?? 0)}</span>
      </div>
      <div className="border-t pt-1.5 flex justify-between">
        <span className="text-muted-foreground">Total Outflow</span>
        <span className="font-semibold">₹{fmt(total)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-muted-foreground">Principal %</span>
        <span className="font-medium">{principalPct}%</span>
      </div>
      {data.remaining !== undefined && (
        <div className="flex justify-between">
          <span className="text-muted-foreground">Balance</span>
          <span className="font-medium">₹{fmt(data.remaining)}</span>
        </div>
      )}
    </div>
  );
}

function YearlyBarTooltip({ active, payload, label }: any) {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0]?.payload;
  if (!data) return null;

  return (
    <div className="bg-card border rounded-lg shadow-lg p-3 text-xs space-y-1.5 min-w-[180px]">
      <p className="font-semibold text-sm">{label}</p>
      <div className="flex justify-between">
        <span className="text-muted-foreground">Principal</span>
        <span className="font-medium text-primary">₹{fmt(data.principal ?? 0)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-muted-foreground">Interest</span>
        <span className="font-medium text-destructive">₹{fmt(data.interest ?? 0)}</span>
      </div>
      <div className="border-t pt-1.5 flex justify-between">
        <span className="text-muted-foreground">Total Outflow</span>
        <span className="font-semibold">₹{fmt(data.total ?? 0)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-muted-foreground">Principal %</span>
        <span className="font-medium">{data.principalPct ?? 0}%</span>
      </div>
      {data.remaining !== undefined && data.remaining > 0 && (
        <div className="flex justify-between">
          <span className="text-muted-foreground">Balance</span>
          <span className="font-medium">₹{fmt(data.remaining)}</span>
        </div>
      )}
    </div>
  );
}

// ─── Donut Colors ────────────────────────────────────────────

const CHART_COLORS = ['hsl(var(--primary))', 'hsl(var(--destructive))', '#10b981', '#f59e0b', '#8b5cf6'];

// ─── Main Page ───────────────────────────────────────────────

export default function LoanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const qc = useQueryClient();
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<LoanPayment | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [amortPage, setAmortPage] = useState(0);
  const AMORT_PAGE_SIZE = 12;

  // Chart filter state
  const [chartView, setChartView] = useState<ChartView>('monthly');
  const [chartRange, setChartRange] = useState<ChartRange>('all');

  // Fetch loan detail + dashboard + schedule
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.loans.detail(id),
    queryFn: () => api.getLoanDetail(id),
  });

  // Fetch payments
  const { data: paymentsData } = useQuery({
    queryKey: queryKeys.loans.payments(id),
    queryFn: () => api.getLoanPayments(id),
  });

  const deletePaymentMutation = useMutation({
    mutationFn: (paymentId: string) => api.deleteLoanPayment(id, paymentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.loans.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.loans.payments(id) });
      qc.invalidateQueries({ queryKey: queryKeys.loans.recommendations(id) });
    },
    onError: (err: Error) => { alert(err.message || 'Failed to delete payment'); },
  });

  // ─── Derived data (memoised) ─────────────────────────────

  const loan = data?.loan;
  const dashboard = data?.dashboard;
  const schedule = data?.schedule ?? [];
  const payments = paymentsData?.payments ?? [];

  // Monthly chart data
  const monthlyChartData = useMemo(() => schedule.map(row => ({
    label: `M${row.monthNumber}`,
    monthNumber: row.monthNumber,
    principal: row.principalComponent,
    interest: row.interestComponent,
    remaining: row.closingPrincipal,
    cumPrincipal: row.cumulativePrincipalPaid,
    cumInterest: row.cumulativeInterestPaid,
    ratio: row.principalComponent > 0 ? +(row.interestComponent / row.principalComponent).toFixed(2) : 0,
  })), [schedule]);

  // Yearly chart data — enriched with total outflow and principal %
  const yearlyChartData = useMemo(() => {
    if (schedule.length === 0) return [];
    const years: Record<number, {
      label: string; monthNumber: number;
      principal: number; interest: number; remaining: number;
      cumPrincipal: number; cumInterest: number; ratio: number;
      total: number; principalPct: number; _count: number;
    }> = {};
    for (const row of monthlyChartData) {
      const yr = Math.ceil(row.monthNumber / 12);
      if (!years[yr]) {
        years[yr] = {
          label: `Y${yr}`, monthNumber: yr * 12,
          principal: 0, interest: 0, remaining: 0,
          cumPrincipal: 0, cumInterest: 0, ratio: 0,
          total: 0, principalPct: 0, _count: 0,
        };
      }
      years[yr].principal += row.principal;
      years[yr].interest += row.interest;
      years[yr].remaining = row.remaining; // take last month of year
      years[yr].cumPrincipal = row.cumPrincipal;
      years[yr].cumInterest = row.cumInterest;
      years[yr]._count++;
    }
    return Object.values(years).map(y => {
      const total = y.principal + y.interest;
      return {
        ...y,
        total: +total.toFixed(0),
        principalPct: total > 0 ? +((y.principal / total) * 100).toFixed(1) : 0,
        ratio: y.principal > 0 ? +(y.interest / y.principal).toFixed(2) : 0,
      };
    });
  }, [monthlyChartData, schedule.length]);

  // Apply view + range filter
  const rangeYears = useMemo(() => {
    if (chartRange === '5y') return 5;
    if (chartRange === '10y') return 10;
    if (chartRange === '15y') return 15;
    if (chartRange === '20y') return 20;
    return Infinity;
  }, [chartRange]);

  const chartData = useMemo(() => {
    if (chartRange !== 'all') {
      // Year presets always use yearly data, sliced to the year count
      return yearlyChartData.slice(0, rangeYears);
    }
    // "All" uses whichever view mode is active
    return chartView === 'yearly' ? yearlyChartData : monthlyChartData;
  }, [chartView, chartRange, rangeYears, monthlyChartData, yearlyChartData]);

  const totalYears = Math.ceil(schedule.length / 12);

  // Dynamic KPIs — derive from schedule status when available
  const paidRows = useMemo(() => schedule.filter(r => r.status === 'paid'), [schedule]);
  const projectedRows = useMemo(() => schedule.filter(r => r.status === 'projected'), [schedule]);
  const emisPaid = paidRows.length;
  const totalEMIs = schedule.length; // payment-aware total (may be shorter than original tenure)
  const emisLeft = projectedRows.length;
  const remainingMonths = emisLeft;
  const interestPaidPct = dashboard && dashboard.totalInterest > 0
    ? Math.min(100, +((dashboard.totalInterestPaidToDate / dashboard.totalInterest) * 100).toFixed(1))
    : 0;

  // Actual payment overlay data for cumulative chart
  const actualChartData = useMemo(() => {
    if (!loan || !dashboard || payments.length === 0) return [];
    const sorted = [...payments]
      .filter(p => p.paymentType === 'emi' || p.paymentType === 'prepayment')
      .sort((a, b) => {
        const da = typeof a.paymentDate === 'string' ? a.paymentDate : a.paymentDate;
        const db = typeof b.paymentDate === 'string' ? b.paymentDate : b.paymentDate;
        return String(da).localeCompare(String(db));
      });

    let cumPrincipal = 0;
    let cumInterest = 0;
    let remaining = loan.principalAmount;
    const r = loan.interestRateAnnual / 12 / 100;

    return sorted.map((p, i) => {
      const interestDue = remaining * r;
      const principalPart = Math.max(0, p.amount - interestDue);
      cumInterest += Math.min(p.amount, interestDue);
      cumPrincipal += principalPart;
      remaining = Math.max(0, remaining - principalPart);

      return {
        label: `P${i + 1}`,
        actCumPrincipal: +cumPrincipal.toFixed(0),
        actCumInterest: +cumInterest.toFixed(0),
        actRemaining: +remaining.toFixed(0),
      };
    });
  }, [payments, loan, dashboard]);

  // Cost breakdown donut data
  const costDonutData = useMemo(() => {
    if (!loan || !dashboard) return [];
    return [
      { name: 'Principal', value: loan.principalAmount },
      { name: 'Interest', value: dashboard.totalInterest },
    ];
  }, [loan, dashboard]);

  // Yearly summary bar data — respects chart range filter
  const yearlySummaryData = useMemo(() => {
    if (schedule.length === 0) return [];
    const years: Record<number, { year: string; principal: number; interest: number; total: number; principalPct: number; remaining: number }> = {};
    for (const row of schedule) {
      const yr = Math.ceil(row.monthNumber / 12);
      if (!years[yr]) years[yr] = { year: `Y${yr}`, principal: 0, interest: 0, total: 0, principalPct: 0, remaining: 0 };
      years[yr].principal += row.principalComponent;
      years[yr].interest += row.interestComponent;
      years[yr].remaining = row.closingPrincipal;
    }
    const all = Object.values(years).map(y => {
      const total = y.principal + y.interest;
      return {
        ...y,
        principal: +y.principal.toFixed(0),
        interest: +y.interest.toFixed(0),
        total: +total.toFixed(0),
        principalPct: total > 0 ? +((y.principal / total) * 100).toFixed(1) : 0,
      };
    });
    // Apply range filter
    return rangeYears === Infinity ? all : all.slice(0, rangeYears);
  }, [schedule, rangeYears]);

  // Loan health score
  const healthScore = useMemo(() => {
    if (!dashboard || !loan) return 0;
    const progressWeight = dashboard.progressPercent * 0.4;
    const principalRatio = dashboard.totalPaidToDate > 0
      ? (dashboard.totalPrincipalPaidToDate / dashboard.totalPaidToDate) * 30
      : 0;
    const timeElapsed = loan.tenureMonths > 0
      ? (emisPaid / loan.tenureMonths) * 30
      : 0;
    return Math.min(100, Math.round(progressWeight + principalRatio + timeElapsed));
  }, [dashboard, loan, emisPaid]);

  // ─── Paginated amortization ──────────────────────────────
  const totalAmortPages = Math.ceil(schedule.length / AMORT_PAGE_SIZE);
  const amortSlice = schedule.slice(amortPage * AMORT_PAGE_SIZE, (amortPage + 1) * AMORT_PAGE_SIZE);

  // Tick interval for chart X axis
  const tickInterval = useMemo(() => Math.max(1, Math.floor(chartData.length / 12)), [chartData.length]);

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="h-8 w-48 bg-muted rounded animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />)}
        </div>
        <div className="h-64 rounded-xl bg-muted animate-pulse" />
      </div>
    );
  }

  if (error || !data || !loan || !dashboard) {
    return (
      <div className="p-6">
        <button onClick={() => router.back()} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <div className="bg-destructive/10 text-destructive rounded-lg p-4 text-sm">Loan not found or could not be loaded.</div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/loans')} className="p-2 rounded-lg hover:bg-muted">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold">{loan.loanName}</h1>
            <p className="text-sm text-muted-foreground">
              {loan.lenderName ? `${loan.lenderName} · ` : ''}{loan.loanType} · {loan.tenureMonths} months ({(loan.tenureMonths / 12).toFixed(1)} yr) · {loan.status}
            </p>
          </div>
        </div>
        <button
          onClick={() => setEditDialogOpen(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium hover:bg-muted transition-colors"
        >
          <Edit className="h-4 w-4" /> Edit Loan
        </button>
      </div>

      {/* KPI Cards — Loan Overview */}
      <div>
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Loan Overview</p>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <KPICard label="EMI" value={`₹${fmt(dashboard.emi)}`} icon={<IndianRupee className="h-4 w-4" />} />
          <KPICard label="Total Payable" value={`₹${fmt(dashboard.totalPayable)}`} icon={<Target className="h-4 w-4" />} />
          <KPICard label="Total Interest" value={`₹${fmt(dashboard.totalInterest)}`} icon={<Percent className="h-4 w-4" />} />
          <KPICard label="Total EMIs" value={`${totalEMIs}`} icon={<Hash className="h-4 w-4" />} />
          <KPICard label="Total Tenure" value={fmtTenure(loan.tenureMonths)} icon={<Calendar className="h-4 w-4" />} />
          <KPICard label="Close Date" value={fmtDate(dashboard.estimatedCloseDate)} icon={<Calendar className="h-4 w-4" />} />
        </div>
      </div>

      {/* KPI Cards — Payment Progress */}
      <div>
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Payment Progress</p>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <KPICard label="Paid to Date" value={`₹${fmt(dashboard.totalPaidToDate)}`} icon={<IndianRupee className="h-4 w-4" />} />
          <KPICard label="EMIs Paid" value={`${emisPaid}`} icon={<Hash className="h-4 w-4" />} />
          <KPICard label="Remaining" value={`₹${fmt(dashboard.remainingPrincipal)}`} icon={<TrendingDown className="h-4 w-4" />} />
          <KPICard label="EMIs Left" value={`${emisLeft}`} icon={<Hourglass className="h-4 w-4" />} />
          <KPICard label="Remaining Time" value={fmtTenure(remainingMonths)} icon={<Clock className="h-4 w-4" />} />
          <KPICard label="Progress" value={`${dashboard.progressPercent}%`} icon={<BarChart3 className="h-4 w-4" />} highlight />
        </div>
      </div>

      {/* Progress bar */}
      <div className="bg-card rounded-xl border p-4">
        <div className="flex justify-between text-sm mb-2">
          <span className="text-muted-foreground">Repayment Progress</span>
          <span className="font-semibold">{dashboard.progressPercent}%</span>
        </div>
        <div className="h-3 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${Math.min(100, dashboard.progressPercent)}%` }} />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground mt-2">
          <span>₹{fmt(dashboard.totalPaidToDate)} paid</span>
          <span>₹{fmt(dashboard.remainingBalance)} remaining</span>
        </div>
        {/* Interest paid progress */}
        <div className="flex justify-between text-sm mb-1 mt-3">
          <span className="text-muted-foreground text-xs">Interest Paid</span>
          <span className="font-semibold text-xs">{interestPaidPct}%</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-destructive/70 rounded-full transition-all duration-500" style={{ width: `${interestPaidPct}%` }} />
        </div>
      </div>

      {/* Chart Filter */}
      <ChartFilterBar
        view={chartView}
        onViewChange={setChartView}
        range={chartRange}
        onRangeChange={setChartRange}
        totalYears={totalYears}
      />

      {/* Existing Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Stacked Area: Principal vs Interest */}
        <div className="bg-card rounded-xl border p-4">
          <h3 className="text-sm font-semibold mb-3">Principal vs Interest Components</h3>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={tickInterval} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
              {chartView === 'yearly' || chartRange !== 'all'
                ? <Tooltip content={<YearlyChartTooltip />} />
                : <Tooltip formatter={(v: number) => `₹${fmt(v)}`} />
              }
              <Legend />
              <Area type="monotone" dataKey="principal" stackId="1" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.6} name="Principal" />
              <Area type="monotone" dataKey="interest" stackId="1" stroke="hsl(var(--destructive))" fill="hsl(var(--destructive))" fillOpacity={0.3} name="Interest" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Remaining Balance Trend */}
        <div className="bg-card rounded-xl border p-4">
          <h3 className="text-sm font-semibold mb-3">Remaining Balance Trend</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={tickInterval} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: number) => `₹${fmt(v)}`} />
              <Legend />
              <Line type="monotone" dataKey="remaining" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} name="Planned Balance" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Cumulative Chart with actual overlay */}
        <div className="bg-card rounded-xl border p-4 lg:col-span-2">
          <h3 className="text-sm font-semibold mb-1">Cumulative Principal vs Interest Paid</h3>
          {actualChartData.length > 0 && (
            <p className="text-[10px] text-muted-foreground mb-2">Dashed lines show your actual payment progress</p>
          )}
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={tickInterval} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: number) => `₹${fmt(v)}`} />
              <Legend />
              <Line type="monotone" dataKey="cumPrincipal" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} name="Planned Principal" />
              <Line type="monotone" dataKey="cumInterest" stroke="hsl(var(--destructive))" strokeWidth={2} dot={false} name="Planned Interest" />
              {/* Paid-to-date marker */}
              {paidRows.length > 0 && chartView === 'monthly' && (
                <ReferenceLine x={`M${paidRows.length}`} stroke="hsl(var(--primary))" strokeDasharray="4 4" strokeWidth={1.5} label={{ value: 'Now', position: 'top', fontSize: 10 }} />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ─── Loan Analytics Section ──────────────────────────── */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Activity className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">Loan Analytics</h2>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Chart A: Interest-to-Principal Ratio */}
          <div className="bg-card rounded-xl border p-4">
            <h3 className="text-sm font-semibold mb-1">Interest-to-Principal Ratio</h3>
            <p className="text-[10px] text-muted-foreground mb-3">When ratio drops below 1.0, you pay more principal than interest</p>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={tickInterval} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => v.toFixed(2)} />
                <ReferenceLine y={1} stroke="hsl(var(--destructive))" strokeDasharray="6 3" strokeWidth={1.5} label={{ value: 'Crossover', position: 'right', fontSize: 10 }} />
                <Line type="monotone" dataKey="ratio" stroke="#8b5cf6" strokeWidth={2} dot={false} name="Interest/Principal" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Chart B: Cost Breakdown Donut */}
          <div className="bg-card rounded-xl border p-4">
            <h3 className="text-sm font-semibold mb-3">Cost Breakdown</h3>
            <div className="flex items-center justify-center">
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={costDonutData}
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={4}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {costDonutData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => `₹${fmt(v)}`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="text-center -mt-2">
              <p className="text-xs text-muted-foreground">Total Payable</p>
              <p className="text-lg font-bold">₹{fmt(dashboard.totalPayable)}</p>
            </div>
          </div>

          {/* Chart C: Yearly Summary Bar */}
          <div className="bg-card rounded-xl border p-4">
            <h3 className="text-sm font-semibold mb-3">
              Yearly Principal vs Interest
              {chartRange !== 'all' && <span className="text-xs font-normal text-muted-foreground ml-2">({chartRange.toUpperCase()})</span>}
            </h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={yearlySummaryData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="year" tick={{ fontSize: 10 }} interval={Math.max(0, Math.floor(yearlySummaryData.length / 12))} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
                <Tooltip content={<YearlyBarTooltip />} />
                <Legend />
                <Bar dataKey="principal" fill="hsl(var(--primary))" name="Principal" radius={[2, 2, 0, 0]} />
                <Bar dataKey="interest" fill="hsl(var(--destructive))" name="Interest" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Chart D: Loan Health Gauge */}
          <div className="bg-card rounded-xl border p-4">
            <h3 className="text-sm font-semibold mb-3">Loan Health Score</h3>
            <div className="flex flex-col items-center justify-center py-4">
              <LoanHealthGauge score={healthScore} />
              <p className="text-2xl font-bold mt-3">{healthScore}<span className="text-sm text-muted-foreground font-normal">/100</span></p>
              <p className="text-xs text-muted-foreground mt-1">
                {healthScore >= 70 ? 'Excellent repayment progress' : healthScore >= 40 ? 'On track — consider extra payments' : 'Early stage — keep up with EMIs'}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-2 border-t pt-3">
              <div className="text-center">
                <p className="text-[10px] text-muted-foreground">Progress</p>
                <p className="text-xs font-semibold">{dashboard.progressPercent}%</p>
              </div>
              <div className="text-center">
                <p className="text-[10px] text-muted-foreground">EMIs Done</p>
                <p className="text-xs font-semibold">{emisPaid}/{totalEMIs}</p>
              </div>
              <div className="text-center">
                <p className="text-[10px] text-muted-foreground">Int. Paid</p>
                <p className="text-xs font-semibold">{interestPaidPct}%</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Amortization Table */}
      <div className="bg-card rounded-xl border overflow-hidden">
        <div className="px-4 py-3 border-b flex items-center justify-between">
          <h3 className="text-sm font-semibold">Amortization Schedule</h3>
          <div className="flex items-center gap-3">
            {emisPaid > 0 && (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">{emisPaid} paid</span>
            )}
            {emisLeft > 0 && (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{emisLeft} projected</span>
            )}
            <span className="text-xs text-muted-foreground">{schedule.length} total</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-3 py-2 text-left">#</th>
                <th className="px-3 py-2 text-left">Status</th>
                <th className="px-3 py-2 text-left">Date</th>
                <th className="px-3 py-2 text-right">Opening</th>
                <th className="px-3 py-2 text-right">EMI</th>
                <th className="px-3 py-2 text-right">Interest</th>
                <th className="px-3 py-2 text-right">Principal</th>
                <th className="px-3 py-2 text-right">Closing</th>
              </tr>
            </thead>
            <tbody>
              {amortSlice.map((row, idx) => {
                const isPaid = row.status === 'paid';
                const isFirstProjected = row.status === 'projected' &&
                  (idx === 0 ? true : amortSlice[idx - 1]?.status === 'paid');

                return (
                  <React.Fragment key={row.monthNumber}>
                    {isFirstProjected && (
                      <tr className="bg-amber-50 dark:bg-amber-900/10">
                        <td colSpan={8} className="px-3 py-1.5 text-center text-[10px] font-semibold text-amber-700 dark:text-amber-400 tracking-wider uppercase">
                          Projected from remaining principal ₹{fmt(row.openingPrincipal)}
                        </td>
                      </tr>
                    )}
                    <tr className={`border-b hover:bg-muted/30 ${isPaid ? 'bg-primary/5' : ''}`}>
                      <td className="px-3 py-2">{row.monthNumber}</td>
                      <td className="px-3 py-2">
                        {isPaid ? (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded-full">Paid</span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">Est.</span>
                        )}
                      </td>
                      <td className="px-3 py-2">{fmtDate(row.paymentDate)}</td>
                      <td className="px-3 py-2 text-right">₹{fmt(row.openingPrincipal)}</td>
                      <td className="px-3 py-2 text-right font-medium">₹{fmt(row.emiAmount)}</td>
                      <td className="px-3 py-2 text-right text-destructive">₹{fmt(row.interestComponent)}</td>
                      <td className="px-3 py-2 text-right text-primary">₹{fmt(row.principalComponent)}</td>
                      <td className="px-3 py-2 text-right">₹{fmt(row.closingPrincipal)}</td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {totalAmortPages > 1 && (
          <div className="px-4 py-2 border-t flex items-center justify-between">
            <button disabled={amortPage === 0} onClick={() => setAmortPage(p => p - 1)} className="p-1.5 rounded hover:bg-muted disabled:opacity-30">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs text-muted-foreground">Page {amortPage + 1} of {totalAmortPages}</span>
            <button disabled={amortPage >= totalAmortPages - 1} onClick={() => setAmortPage(p => p + 1)} className="p-1.5 rounded hover:bg-muted disabled:opacity-30">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Payment History */}
      <div className="bg-card rounded-xl border">
        <div className="px-4 py-3 border-b flex items-center justify-between">
          <h3 className="text-sm font-semibold">Payment History</h3>
          <button onClick={() => { setEditingPayment(null); setPaymentDialogOpen(true); }} className="flex items-center gap-1 px-3 py-1.5 text-xs bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90">
            <Plus className="h-3 w-3" /> Add Payment
          </button>
        </div>
        {payments.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">No payments recorded yet.</div>
        ) : (
          <div className="divide-y">
            {payments.map(p => (
              <div key={p.id} className="px-4 py-3 flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">₹{fmt(p.amount)}</p>
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                      p.paymentType === 'emi' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                      p.paymentType === 'prepayment' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                      'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                    }`}>
                      {p.paymentType === 'emi' ? 'EMI' : p.paymentType === 'prepayment' ? 'Prepayment' : 'Fee'}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{fmtDate(typeof p.paymentDate === 'string' ? p.paymentDate.split('T')[0] : p.paymentDate)}</p>
                  {p.notes && <p className="text-xs text-muted-foreground mt-0.5 italic">{p.notes}</p>}
                </div>
                <div className="flex items-center gap-1 ml-2">
                  <button
                    onClick={() => { setEditingPayment(p); setPaymentDialogOpen(true); }}
                    className="p-1.5 rounded hover:bg-primary/10 text-primary"
                    title="Edit payment"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => { if (confirm('Delete this payment?')) deletePaymentMutation.mutate(p.id); }}
                    className="p-1.5 rounded hover:bg-destructive/10 text-destructive"
                    title="Delete payment"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Loan Optimization Panel */}
      <LoanOptimizationPanel loanId={id} currentTenure={loan.tenureMonths} />

      {/* Payment Dialog */}
      <PaymentDialog
        open={paymentDialogOpen}
        onOpenChange={(v) => { setPaymentDialogOpen(v); if (!v) setEditingPayment(null); }}
        loanId={id}
        editPayment={editingPayment}
      />

      {/* Edit Loan Dialog */}
      <LoanFormDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        editLoan={loan as Loan}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: queryKeys.loans.all });
          qc.invalidateQueries({ queryKey: queryKeys.loans.detail(id) });
          qc.invalidateQueries({ queryKey: queryKeys.loans.recommendations(id) });
        }}
      />
    </div>
  );
}

// ─── KPI Card ───────────────────────────────────────────────

function KPICard({ label, value, icon, highlight }: { label: string; value: string; icon: React.ReactNode; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${highlight ? 'bg-primary/10 border-primary/30' : 'bg-card'}`}>
      <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <p className={`text-sm font-bold ${highlight ? 'text-primary' : ''}`}>{value}</p>
    </div>
  );
}

// ─── Loan Health Gauge (SVG semi-circle) ─────────────────────

function LoanHealthGauge({ score }: { score: number }) {
  const size = 160;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = Math.PI * radius; // semi-circle
  const pct = Math.min(100, Math.max(0, score)) / 100;
  const dashLen = pct * circumference;

  const color = score >= 70 ? '#10b981' : score >= 40 ? '#f59e0b' : '#ef4444';

  return (
    <svg width={size} height={size / 2 + 10} viewBox={`0 0 ${size} ${size / 2 + 10}`}>
      {/* Background arc */}
      <path
        d={`M ${strokeWidth / 2} ${size / 2} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${size / 2}`}
        fill="none"
        stroke="hsl(var(--muted))"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {/* Filled arc */}
      <path
        d={`M ${strokeWidth / 2} ${size / 2} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${size / 2}`}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={`${dashLen} ${circumference}`}
        className="transition-all duration-700"
      />
    </svg>
  );
}

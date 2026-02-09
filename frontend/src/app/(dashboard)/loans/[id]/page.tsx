'use client';

import { useState, useMemo, use } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, IndianRupee, Calendar, TrendingDown, Percent,
  BarChart3, Clock, Target, Plus, Trash2, ChevronLeft, ChevronRight, Edit,
} from 'lucide-react';
import {
  AreaChart, Area, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import { api, type AmortizationRow, type LoanPayment, type CreatePaymentInput } from '@/lib/api';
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

// ─── Payment Dialog ─────────────────────────────────────────

function AddPaymentDialog({
  open, onOpenChange, loanId, startDate,
}: {
  open: boolean; onOpenChange: (v: boolean) => void; loanId: string; startDate: string;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<CreatePaymentInput>({
    paymentDate: new Date().toISOString().split('T')[0],
    amount: 0,
    paymentType: 'emi',
    notes: '',
  });

  const mutation = useMutation({
    mutationFn: (data: CreatePaymentInput) => api.addLoanPayment(loanId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) });
      qc.invalidateQueries({ queryKey: queryKeys.loans.payments(loanId) });
      onOpenChange(false);
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.amount <= 0) return;
    mutation.mutate(form);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add Payment</DialogTitle>
          <DialogDescription>Record an EMI, prepayment, or fee.</DialogDescription>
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
          <button type="submit" disabled={mutation.isPending} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-medium text-sm hover:bg-primary/90 disabled:opacity-50">
            {mutation.isPending ? 'Saving...' : 'Add Payment'}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ───────────────────────────────────────────────

export default function LoanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const qc = useQueryClient();
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [amortPage, setAmortPage] = useState(0);
  const AMORT_PAGE_SIZE = 12;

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
    },
  });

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

  if (error || !data) {
    return (
      <div className="p-6">
        <button onClick={() => router.back()} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <div className="bg-destructive/10 text-destructive rounded-lg p-4 text-sm">Loan not found or could not be loaded.</div>
      </div>
    );
  }

  const { loan, dashboard, schedule } = data;
  const payments = paymentsData?.payments ?? [];

  // Chart data
  const chartData = schedule.map(row => ({
    month: `M${row.monthNumber}`,
    principal: row.principalComponent,
    interest: row.interestComponent,
    remaining: row.closingPrincipal,
    cumPrincipal: row.cumulativePrincipalPaid,
    cumInterest: row.cumulativeInterestPaid,
  }));

  // Paginated amortization
  const totalAmortPages = Math.ceil(schedule.length / AMORT_PAGE_SIZE);
  const amortSlice = schedule.slice(amortPage * AMORT_PAGE_SIZE, (amortPage + 1) * AMORT_PAGE_SIZE);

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

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        <KPICard label="EMI" value={`₹${fmt(dashboard.emi)}`} icon={<IndianRupee className="h-4 w-4" />} />
        <KPICard label="Total Payable" value={`₹${fmt(dashboard.totalPayable)}`} icon={<Target className="h-4 w-4" />} />
        <KPICard label="Total Interest" value={`₹${fmt(dashboard.totalInterest)}`} icon={<Percent className="h-4 w-4" />} />
        <KPICard label="Paid to Date" value={`₹${fmt(dashboard.totalPaidToDate)}`} icon={<IndianRupee className="h-4 w-4" />} />
        <KPICard label="Remaining" value={`₹${fmt(dashboard.remainingPrincipal)}`} icon={<TrendingDown className="h-4 w-4" />} />
        <KPICard label="Close Date" value={fmtDate(dashboard.estimatedCloseDate)} icon={<Calendar className="h-4 w-4" />} />
        <KPICard label="Progress" value={`${dashboard.progressPercent}%`} icon={<BarChart3 className="h-4 w-4" />} highlight />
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
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Stacked Area: Principal vs Interest */}
        <div className="bg-card rounded-xl border p-4">
          <h3 className="text-sm font-semibold mb-3">Principal vs Interest Components</h3>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} interval={Math.floor(schedule.length / 10)} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: number) => `₹${fmt(v)}`} />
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
              <XAxis dataKey="month" tick={{ fontSize: 10 }} interval={Math.floor(schedule.length / 10)} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: number) => `₹${fmt(v)}`} />
              <Line type="monotone" dataKey="remaining" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} name="Balance" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Cumulative Chart */}
        <div className="bg-card rounded-xl border p-4 lg:col-span-2">
          <h3 className="text-sm font-semibold mb-3">Cumulative Principal vs Interest Paid</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} interval={Math.floor(schedule.length / 10)} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: number) => `₹${fmt(v)}`} />
              <Legend />
              <Line type="monotone" dataKey="cumPrincipal" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} name="Cum. Principal" />
              <Line type="monotone" dataKey="cumInterest" stroke="hsl(var(--destructive))" strokeWidth={2} dot={false} name="Cum. Interest" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Amortization Table */}
      <div className="bg-card rounded-xl border overflow-hidden">
        <div className="px-4 py-3 border-b flex items-center justify-between">
          <h3 className="text-sm font-semibold">Amortization Schedule</h3>
          <span className="text-xs text-muted-foreground">{schedule.length} months</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-3 py-2 text-left">#</th>
                <th className="px-3 py-2 text-left">Date</th>
                <th className="px-3 py-2 text-right">Opening</th>
                <th className="px-3 py-2 text-right">EMI</th>
                <th className="px-3 py-2 text-right">Interest</th>
                <th className="px-3 py-2 text-right">Principal</th>
                <th className="px-3 py-2 text-right">Closing</th>
              </tr>
            </thead>
            <tbody>
              {amortSlice.map(row => (
                <tr key={row.monthNumber} className="border-b hover:bg-muted/30">
                  <td className="px-3 py-2">{row.monthNumber}</td>
                  <td className="px-3 py-2">{fmtDate(row.paymentDate)}</td>
                  <td className="px-3 py-2 text-right">₹{fmt(row.openingPrincipal)}</td>
                  <td className="px-3 py-2 text-right font-medium">₹{fmt(row.emiAmount)}</td>
                  <td className="px-3 py-2 text-right text-destructive">₹{fmt(row.interestComponent)}</td>
                  <td className="px-3 py-2 text-right text-primary">₹{fmt(row.principalComponent)}</td>
                  <td className="px-3 py-2 text-right">₹{fmt(row.closingPrincipal)}</td>
                </tr>
              ))}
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
          <button onClick={() => setPaymentDialogOpen(true)} className="flex items-center gap-1 px-3 py-1.5 text-xs bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90">
            <Plus className="h-3 w-3" /> Add Payment
          </button>
        </div>
        {payments.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">No payments recorded yet.</div>
        ) : (
          <div className="divide-y">
            {payments.map(p => (
              <div key={p.id} className="px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">₹{fmt(p.amount)}</p>
                  <p className="text-xs text-muted-foreground">{fmtDate(typeof p.paymentDate === 'string' ? p.paymentDate.split('T')[0] : p.paymentDate)} &middot; {p.paymentType}</p>
                  {p.notes && <p className="text-xs text-muted-foreground mt-0.5">{p.notes}</p>}
                </div>
                <button onClick={() => { if (confirm('Delete this payment?')) deletePaymentMutation.mutate(p.id); }} className="p-1.5 rounded hover:bg-destructive/10 text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Loan Optimization Panel */}
      <LoanOptimizationPanel loanId={id} currentTenure={loan.tenureMonths} />

      {/* Payment Dialog */}
      <AddPaymentDialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen} loanId={id} startDate={typeof loan.startDate === 'string' ? loan.startDate : ''} />

      {/* Edit Loan Dialog */}
      <LoanFormDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        editLoan={loan as any}
        onSuccess={() => {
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

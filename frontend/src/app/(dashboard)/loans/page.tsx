'use client';

import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
  Landmark, Plus, Filter, IndianRupee, Clock, Percent,
  TrendingDown, MoreVertical, Trash2, Edit, Eye
} from 'lucide-react';
import { api, type Loan, type CreateLoanInput } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription,
} from '@/components/ui/dialog';

// ─── Helpers ────────────────────────────────────────────────────

export const LOAN_TYPES = [
  { value: 'personal', label: 'Personal' },
  { value: 'home', label: 'Home' },
  { value: 'auto', label: 'Auto' },
  { value: 'education', label: 'Education' },
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'other', label: 'Other' },
];

function fmt(n: number | string): string {
  return Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

function calculateEMIPreview(principal: number, apr: number, months: number, type: string): number {
  if (principal <= 0 || months <= 0) return 0;
  if (type === 'simple_interest') {
    const ti = principal * (apr / 100) * (months / 12);
    return Math.round((principal + ti) / months);
  }
  if (apr === 0) return Math.round(principal / months);
  const r = apr / 12 / 100;
  const f = Math.pow(1 + r, months);
  return Math.round((principal * r * f) / (f - 1));
}

// ─── Create/Edit Loan Dialog ─────────────────────────────────

export function LoanFormDialog({
  open,
  onOpenChange,
  editLoan,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editLoan?: Loan;
  onSuccess?: () => void;
}) {
  const qc = useQueryClient();
  const [tenureUnit, setTenureUnit] = useState<'months' | 'years'>(
    editLoan && editLoan.tenureMonths >= 12 && editLoan.tenureMonths % 12 === 0 ? 'years' : 'months'
  );
  const [tenureDisplay, setTenureDisplay] = useState(
    editLoan
      ? (editLoan.tenureMonths >= 12 && editLoan.tenureMonths % 12 === 0
          ? editLoan.tenureMonths / 12
          : editLoan.tenureMonths)
      : 1
  );
  const [form, setForm] = useState<CreateLoanInput>({
    loanName: editLoan?.loanName ?? '',
    lenderName: editLoan?.lenderName ?? '',
    loanType: editLoan?.loanType ?? 'personal',
    principalAmount: editLoan ? Number(editLoan.principalAmount) : 0,
    interestRateAnnual: editLoan ? Number(editLoan.interestRateAnnual) : 0,
    interestType: editLoan?.interestType ?? 'reducing_balance',
    tenureMonths: editLoan?.tenureMonths ?? 12,
    startDate: editLoan?.startDate?.split('T')[0] ?? new Date().toISOString().split('T')[0],
    emiDayOfMonth: editLoan?.emiDayOfMonth ?? undefined,
    prepaymentAllowed: editLoan?.prepaymentAllowed ?? true,
    prepaymentPenaltyPercent: editLoan ? Number(editLoan.prepaymentPenaltyPercent) : 0,
    foreclosureFeeFlat: editLoan ? Number(editLoan.foreclosureFeeFlat) : 0,
    notes: editLoan?.notes ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Reset form whenever the dialog opens or the loan changes
  useEffect(() => {
    if (open) {
      const isYears = editLoan && editLoan.tenureMonths >= 12 && editLoan.tenureMonths % 12 === 0;
      setTenureUnit(isYears ? 'years' : 'months');
      setTenureDisplay(
        editLoan
          ? (isYears ? editLoan.tenureMonths / 12 : editLoan.tenureMonths)
          : 1
      );
      setForm({
        loanName: editLoan?.loanName ?? '',
        lenderName: editLoan?.lenderName ?? '',
        loanType: editLoan?.loanType ?? 'personal',
        principalAmount: editLoan ? Number(editLoan.principalAmount) : 0,
        interestRateAnnual: editLoan ? Number(editLoan.interestRateAnnual) : 0,
        interestType: editLoan?.interestType ?? 'reducing_balance',
        tenureMonths: editLoan?.tenureMonths ?? 12,
        startDate: editLoan?.startDate?.split('T')[0] ?? new Date().toISOString().split('T')[0],
        emiDayOfMonth: editLoan?.emiDayOfMonth ?? undefined,
        prepaymentAllowed: editLoan?.prepaymentAllowed ?? true,
        prepaymentPenaltyPercent: editLoan ? Number(editLoan.prepaymentPenaltyPercent) : 0,
        foreclosureFeeFlat: editLoan ? Number(editLoan.foreclosureFeeFlat) : 0,
        notes: editLoan?.notes ?? '',
      });
      setErrors({});
    }
  }, [open, editLoan]);

  function handleTenureChange(val: number, unit: 'months' | 'years') {
    setTenureDisplay(val);
    setTenureUnit(unit);
    setForm(p => ({ ...p, tenureMonths: unit === 'years' ? val * 12 : val }));
  }

  const createMutation = useMutation({
    mutationFn: (data: CreateLoanInput) => api.createLoan(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.loans.all }); onOpenChange(false); onSuccess?.(); },
  });
  const updateMutation = useMutation({
    mutationFn: (data: Partial<CreateLoanInput>) => api.updateLoan(editLoan!.id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.loans.all }); onOpenChange(false); onSuccess?.(); },
  });

  const emiPreview = calculateEMIPreview(form.principalAmount, form.interestRateAnnual, form.tenureMonths, form.interestType);

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!form.loanName.trim()) e.loanName = 'Name is required';
    if (form.principalAmount <= 0) e.principalAmount = 'Must be > 0';
    if (form.interestRateAnnual < 0 || form.interestRateAnnual > 60) e.interestRateAnnual = '0-60%';
    if (form.tenureMonths < 1 || form.tenureMonths > 480) e.tenureMonths = '1-480 months';
    if (!form.startDate) e.startDate = 'Required';
    if (form.emiDayOfMonth !== undefined && (form.emiDayOfMonth < 1 || form.emiDayOfMonth > 28)) e.emiDayOfMonth = '1-28';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!validate()) return;
    if (editLoan) updateMutation.mutate(form);
    else createMutation.mutate(form);
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editLoan ? 'Edit Loan' : 'Add New Loan'}</DialogTitle>
          <DialogDescription>
            {editLoan ? 'Update the loan details below.' : 'Enter your loan details to get started.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Loan Name */}
          <div>
            <label className="text-sm font-medium">Loan Name *</label>
            <input className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.loanName} onChange={e => setForm(p => ({ ...p, loanName: e.target.value }))} />
            {errors.loanName && <p className="text-xs text-destructive mt-1">{errors.loanName}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Lender */}
            <div>
              <label className="text-sm font-medium">Lender</label>
              <input className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.lenderName ?? ''} onChange={e => setForm(p => ({ ...p, lenderName: e.target.value }))} />
            </div>
            {/* Loan Type */}
            <div>
              <label className="text-sm font-medium">Loan Type</label>
              <select className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.loanType} onChange={e => setForm(p => ({ ...p, loanType: e.target.value }))}>
                {LOAN_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Principal */}
            <div>
              <label className="text-sm font-medium">Principal Amount *</label>
              <input type="number" className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.principalAmount || ''} onChange={e => setForm(p => ({ ...p, principalAmount: Number(e.target.value) }))} />
              {errors.principalAmount && <p className="text-xs text-destructive mt-1">{errors.principalAmount}</p>}
            </div>
            {/* APR */}
            <div>
              <label className="text-sm font-medium">Interest Rate (APR %) *</label>
              <input type="number" step="0.01" className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.interestRateAnnual || ''} onChange={e => setForm(p => ({ ...p, interestRateAnnual: Number(e.target.value) }))} />
              {errors.interestRateAnnual && <p className="text-xs text-destructive mt-1">{errors.interestRateAnnual}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Interest Type */}
            <div>
              <label className="text-sm font-medium">Interest Type</label>
              <select className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.interestType} onChange={e => setForm(p => ({ ...p, interestType: e.target.value }))}>
                <option value="reducing_balance">Reducing Balance</option>
                <option value="simple_interest">Simple Interest</option>
              </select>
            </div>
            {/* Tenure with years/months toggle */}
            <div>
              <label className="text-sm font-medium">Tenure *</label>
              <div className="flex mt-1 gap-1">
                <input
                  type="number"
                  min={1}
                  className="flex-1 px-3 py-2 rounded-l-md border bg-background text-sm"
                  value={tenureDisplay || ''}
                  onChange={e => handleTenureChange(Number(e.target.value), tenureUnit)}
                />
                <div className="flex border rounded-r-md overflow-hidden">
                  <button
                    type="button"
                    onClick={() => handleTenureChange(tenureUnit === 'years' ? tenureDisplay * 12 : tenureDisplay, 'months')}
                    className={`px-2.5 py-2 text-xs font-medium transition-colors ${tenureUnit === 'months' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
                  >
                    Mo
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTenureChange(tenureUnit === 'months' ? Math.max(1, Math.round(tenureDisplay / 12)) : tenureDisplay, 'years')}
                    className={`px-2.5 py-2 text-xs font-medium transition-colors ${tenureUnit === 'years' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
                  >
                    Yr
                  </button>
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {form.tenureMonths} months ({(form.tenureMonths / 12).toFixed(1)} years)
              </p>
              {errors.tenureMonths && <p className="text-xs text-destructive mt-1">{errors.tenureMonths}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Start Date */}
            <div>
              <label className="text-sm font-medium">Start Date *</label>
              <input type="date" className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.startDate} onChange={e => setForm(p => ({ ...p, startDate: e.target.value }))} />
              {errors.startDate && <p className="text-xs text-destructive mt-1">{errors.startDate}</p>}
            </div>
            {/* EMI Day */}
            <div>
              <label className="text-sm font-medium">EMI Day (1-28)</label>
              <input type="number" min={1} max={28} className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.emiDayOfMonth ?? ''} onChange={e => setForm(p => ({ ...p, emiDayOfMonth: e.target.value ? Number(e.target.value) : undefined }))} />
              {errors.emiDayOfMonth && <p className="text-xs text-destructive mt-1">{errors.emiDayOfMonth}</p>}
            </div>
          </div>

          {/* Prepayment */}
          <div className="flex items-center gap-3">
            <input type="checkbox" checked={form.prepaymentAllowed ?? true} onChange={e => setForm(p => ({ ...p, prepaymentAllowed: e.target.checked }))} className="accent-primary" />
            <label className="text-sm font-medium">Prepayment Allowed</label>
          </div>

          {form.prepaymentAllowed && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Prepayment Penalty %</label>
                <input type="number" step="0.01" className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.prepaymentPenaltyPercent ?? 0} onChange={e => setForm(p => ({ ...p, prepaymentPenaltyPercent: Number(e.target.value) }))} />
              </div>
              <div>
                <label className="text-sm font-medium">Foreclosure Fee (flat)</label>
                <input type="number" className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.foreclosureFeeFlat ?? 0} onChange={e => setForm(p => ({ ...p, foreclosureFeeFlat: Number(e.target.value) }))} />
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="text-sm font-medium">Notes</label>
            <textarea className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" rows={2} value={form.notes ?? ''} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />
          </div>

          {/* EMI Preview */}
          {form.principalAmount > 0 && form.tenureMonths > 0 && (
            <div className="bg-primary/10 rounded-lg p-3 flex items-center justify-between">
              <span className="text-sm font-medium text-primary">EMI Preview</span>
              <span className="text-lg font-bold text-primary">₹{fmt(emiPreview)}/mo</span>
            </div>
          )}

          <button type="submit" disabled={isPending} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-medium text-sm hover:bg-primary/90 disabled:opacity-50">
            {isPending ? 'Saving...' : editLoan ? 'Update Loan' : 'Create Loan'}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Loans Page ──────────────────────────────────────────────

export default function LoansPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterType, setFilterType] = useState<string>('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editLoan, setEditLoan] = useState<Loan | undefined>();

  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.loans.list({ status: filterStatus || undefined, loanType: filterType || undefined }),
    queryFn: () => api.getLoans({ status: filterStatus || undefined, loanType: filterType || undefined }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteLoan(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.loans.all }),
  });

  const loans = data?.loans ?? [];

  const summary = useMemo(() => {
    if (!loans.length) return null;
    const totalPrincipal = loans.reduce((s, l) => s + Number(l.principalAmount), 0);
    const totalRemaining = totalPrincipal; // Rough estimate; detailed from dashboard
    const avgAPR = loans.reduce((s, l) => s + Number(l.interestRateAnnual), 0) / loans.length;
    return { totalPrincipal, totalRemaining, avgAPR, count: loans.length };
  }, [loans]);

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Landmark className="h-6 w-6 text-primary" /> Loan Tracker
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Manage, track, and optimize your loans</p>
        </div>
        <button
          onClick={() => { setEditLoan(undefined); setDialogOpen(true); }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" /> Add Loan
        </button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <SummaryCard icon={<Landmark className="h-5 w-5" />} label="Active Loans" value={String(summary.count)} />
          <SummaryCard icon={<IndianRupee className="h-5 w-5" />} label="Total Principal" value={`₹${fmt(summary.totalPrincipal)}`} />
          <SummaryCard icon={<Percent className="h-5 w-5" />} label="Avg APR" value={`${summary.avgAPR.toFixed(1)}%`} />
          <SummaryCard icon={<Clock className="h-5 w-5" />} label="Total Loans" value={String(loans.length)} />
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="px-3 py-2 text-sm rounded-lg border bg-background">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="closed">Closed</option>
        </select>
        <select value={filterType} onChange={e => setFilterType(e.target.value)} className="px-3 py-2 text-sm rounded-lg border bg-background">
          <option value="">All Types</option>
          {LOAN_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>

      {/* Loading & Error */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <div key={i} className="h-48 rounded-xl bg-muted animate-pulse" />)}
        </div>
      )}
      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg p-4 text-sm">Something went wrong loading loans.</div>
      )}

      {/* Empty State */}
      {!isLoading && !error && loans.length === 0 && (
        <div className="text-center py-16 bg-muted/30 rounded-xl">
          <Landmark className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
          <h3 className="font-semibold text-lg">No loans yet</h3>
          <p className="text-muted-foreground text-sm mt-1">Add your first loan to start tracking and optimizing.</p>
          <button onClick={() => { setEditLoan(undefined); setDialogOpen(true); }} className="mt-4 px-4 py-2 bg-primary text-primary-foreground text-sm rounded-lg font-medium hover:bg-primary/90">
            <Plus className="h-4 w-4 inline mr-1" /> Add Loan
          </button>
        </div>
      )}

      {/* Loan Cards */}
      {!isLoading && loans.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loans.map(loan => (
            <LoanCard
              key={loan.id}
              loan={loan}
              onView={() => router.push(`/loans/${loan.id}`)}
              onEdit={() => { setEditLoan(loan); setDialogOpen(true); }}
              onDelete={() => { if (confirm('Delete this loan?')) deleteMutation.mutate(loan.id); }}
            />
          ))}
        </div>
      )}

      {/* Form Dialog */}
      <LoanFormDialog open={dialogOpen} onOpenChange={setDialogOpen} editLoan={editLoan} />
    </div>
  );
}

// ─── Sub-components ─────────────────────────────────────────

function SummaryCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="bg-card rounded-xl border p-4 flex items-center gap-3">
      <div className="p-2 rounded-lg bg-primary/10 text-primary">{icon}</div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-lg font-bold">{value}</p>
      </div>
    </div>
  );
}

function LoanCard({ loan, onView, onEdit, onDelete }: { loan: Loan; onView: () => void; onEdit: () => void; onDelete: () => void }) {
  const emi = calculateEMIPreview(Number(loan.principalAmount), Number(loan.interestRateAnnual), loan.tenureMonths, loan.interestType);
  const typeLabel = LOAN_TYPES.find(t => t.value === loan.loanType)?.label ?? loan.loanType;

  return (
    <div className="bg-card rounded-xl border p-4 hover:shadow-md transition-shadow cursor-pointer" onClick={onView}>
      <div className="flex justify-between items-start">
        <div>
          <h3 className="font-semibold text-base">{loan.loanName}</h3>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">{typeLabel}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${loan.status === 'active' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
              {loan.status === 'active' ? 'Active' : 'Closed'}
            </span>
          </div>
        </div>
        <div className="flex gap-1" onClick={e => e.stopPropagation()}>
          <button onClick={onEdit} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"><Edit className="h-4 w-4" /></button>
          <button onClick={onDelete} className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>

      {loan.lenderName && <p className="text-xs text-muted-foreground mt-2">{loan.lenderName}</p>}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Principal</p>
          <p className="font-semibold">₹{fmt(loan.principalAmount)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">EMI</p>
          <p className="font-semibold">₹{fmt(emi)}/mo</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">APR</p>
          <p className="font-semibold">{Number(loan.interestRateAnnual).toFixed(1)}%</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Tenure</p>
          <p className="font-semibold">
            {loan.tenureMonths >= 12
              ? `${(loan.tenureMonths / 12).toFixed(loan.tenureMonths % 12 === 0 ? 0 : 1)} yr`
              : `${loan.tenureMonths} mo`}
          </p>
        </div>
      </div>

      {/* Simple progress bar placeholder */}
      <div className="mt-4">
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-primary rounded-full transition-all" style={{ width: '0%' }} />
        </div>
        <p className="text-xs text-muted-foreground mt-1">View details for progress</p>
      </div>
    </div>
  );
}

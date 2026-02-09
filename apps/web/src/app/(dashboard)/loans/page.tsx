'use client';

import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
  Landmark, Plus, Filter, IndianRupee, Clock, Percent,
  TrendingDown, MoreVertical, Trash2, Edit, Eye,
  User, Home, Car, GraduationCap, CreditCard, Briefcase,
  Store, Coins, Heart, ShoppingBag, Bike, Building2, HelpCircle, ChevronDown, ChevronUp, Sparkles,
} from 'lucide-react';
import { api, type Loan, type CreateLoanInput } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription,
} from '@/components/ui/dialog';

// ─── Loan Type Metadata (2025 India market data) ────────────────

interface LoanTypePreset {
  label: string;
  principal: number;
  apr: number;
  tenureMonths: number;
}

interface LoanTypeMeta {
  value: string;
  label: string;
  icon: React.ReactNode;
  description: string;
  secured: boolean;
  popular: boolean;
  defaults: {
    interestType: 'reducing_balance' | 'simple_interest';
    typicalAprRange: [number, number];
    typicalTenureRange: [number, number]; // months
    prepaymentAllowed: boolean;
  };
  presets: LoanTypePreset[];
}

export const LOAN_TYPES_META: LoanTypeMeta[] = [
  {
    value: 'personal', label: 'Personal Loan', icon: <User className="h-4 w-4" />,
    description: 'Unsecured loan for any personal need', secured: false, popular: true,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [10.5, 24], typicalTenureRange: [12, 84], prepaymentAllowed: true },
    presets: [
      { label: '2L / 3yr / 12%', principal: 200000, apr: 12, tenureMonths: 36 },
      { label: '5L / 5yr / 14%', principal: 500000, apr: 14, tenureMonths: 60 },
      { label: '10L / 5yr / 16%', principal: 1000000, apr: 16, tenureMonths: 60 },
    ],
  },
  {
    value: 'home', label: 'Home Loan', icon: <Home className="h-4 w-4" />,
    description: 'Mortgage secured against property', secured: true, popular: true,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [7.5, 9.5], typicalTenureRange: [60, 360], prepaymentAllowed: true },
    presets: [
      { label: '30L / 20yr / 8.5%', principal: 3000000, apr: 8.5, tenureMonths: 240 },
      { label: '50L / 25yr / 8.75%', principal: 5000000, apr: 8.75, tenureMonths: 300 },
      { label: '75L / 30yr / 9%', principal: 7500000, apr: 9, tenureMonths: 360 },
    ],
  },
  {
    value: 'home_topup', label: 'Home Top-Up', icon: <Building2 className="h-4 w-4" />,
    description: 'Extra funds on an existing home loan', secured: true, popular: false,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [8.5, 11], typicalTenureRange: [60, 240], prepaymentAllowed: true },
    presets: [
      { label: '5L / 10yr / 9.5%', principal: 500000, apr: 9.5, tenureMonths: 120 },
      { label: '10L / 15yr / 10%', principal: 1000000, apr: 10, tenureMonths: 180 },
    ],
  },
  {
    value: 'lap', label: 'Loan Against Property', icon: <Landmark className="h-4 w-4" />,
    description: 'Secured against owned property', secured: true, popular: false,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [9.4, 18], typicalTenureRange: [60, 180], prepaymentAllowed: true },
    presets: [
      { label: '15L / 10yr / 10%', principal: 1500000, apr: 10, tenureMonths: 120 },
      { label: '30L / 15yr / 11%', principal: 3000000, apr: 11, tenureMonths: 180 },
    ],
  },
  {
    value: 'auto', label: 'Car Loan', icon: <Car className="h-4 w-4" />,
    description: 'Vehicle financing, secured against car', secured: true, popular: true,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [8.5, 9.5], typicalTenureRange: [12, 96], prepaymentAllowed: true },
    presets: [
      { label: '5L / 5yr / 8.75%', principal: 500000, apr: 8.75, tenureMonths: 60 },
      { label: '10L / 7yr / 9%', principal: 1000000, apr: 9, tenureMonths: 84 },
      { label: '15L / 7yr / 9.25%', principal: 1500000, apr: 9.25, tenureMonths: 84 },
    ],
  },
  {
    value: 'two_wheeler', label: 'Two-Wheeler Loan', icon: <Bike className="h-4 w-4" />,
    description: 'Bike or scooter financing', secured: true, popular: false,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [10, 20], typicalTenureRange: [12, 60], prepaymentAllowed: true },
    presets: [
      { label: '80K / 3yr / 12%', principal: 80000, apr: 12, tenureMonths: 36 },
      { label: '1.5L / 4yr / 14%', principal: 150000, apr: 14, tenureMonths: 48 },
    ],
  },
  {
    value: 'education', label: 'Education Loan', icon: <GraduationCap className="h-4 w-4" />,
    description: 'Student financing with moratorium', secured: false, popular: true,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [8, 12], typicalTenureRange: [60, 180], prepaymentAllowed: true },
    presets: [
      { label: '10L / 10yr / 8.5%', principal: 1000000, apr: 8.5, tenureMonths: 120 },
      { label: '20L / 12yr / 9%', principal: 2000000, apr: 9, tenureMonths: 144 },
      { label: '40L / 15yr / 9.5%', principal: 4000000, apr: 9.5, tenureMonths: 180 },
    ],
  },
  {
    value: 'business', label: 'Business Loan', icon: <Briefcase className="h-4 w-4" />,
    description: 'Working capital for businesses', secured: false, popular: true,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [14, 24], typicalTenureRange: [12, 84], prepaymentAllowed: true },
    presets: [
      { label: '10L / 3yr / 16%', principal: 1000000, apr: 16, tenureMonths: 36 },
      { label: '25L / 5yr / 18%', principal: 2500000, apr: 18, tenureMonths: 60 },
    ],
  },
  {
    value: 'msme', label: 'MSME / Mudra Loan', icon: <Store className="h-4 w-4" />,
    description: 'Govt-backed small business loan', secured: false, popular: false,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [8, 16], typicalTenureRange: [12, 84], prepaymentAllowed: true },
    presets: [
      { label: '1L / 3yr / 10%', principal: 100000, apr: 10, tenureMonths: 36 },
      { label: '5L / 5yr / 12%', principal: 500000, apr: 12, tenureMonths: 60 },
      { label: '10L / 5yr / 14%', principal: 1000000, apr: 14, tenureMonths: 60 },
    ],
  },
  {
    value: 'gold', label: 'Gold Loan', icon: <Coins className="h-4 w-4" />,
    description: 'Secured against gold, quick disbursal', secured: true, popular: false,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [8, 11], typicalTenureRange: [3, 60], prepaymentAllowed: true },
    presets: [
      { label: '2L / 1yr / 9%', principal: 200000, apr: 9, tenureMonths: 12 },
      { label: '5L / 2yr / 9.5%', principal: 500000, apr: 9.5, tenureMonths: 24 },
    ],
  },
  {
    value: 'credit_card', label: 'Credit Card Debt', icon: <CreditCard className="h-4 w-4" />,
    description: 'High-APR revolving credit balance', secured: false, popular: false,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [24, 42], typicalTenureRange: [6, 60], prepaymentAllowed: true },
    presets: [
      { label: '50K / 1yr / 36%', principal: 50000, apr: 36, tenureMonths: 12 },
      { label: '1L / 2yr / 36%', principal: 100000, apr: 36, tenureMonths: 24 },
      { label: '2L / 3yr / 30%', principal: 200000, apr: 30, tenureMonths: 36 },
    ],
  },
  {
    value: 'consumer', label: 'Consumer / Appliance', icon: <ShoppingBag className="h-4 w-4" />,
    description: 'EMI on electronics & appliances', secured: false, popular: false,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [12, 24], typicalTenureRange: [3, 36], prepaymentAllowed: true },
    presets: [
      { label: '30K / 1yr / 14%', principal: 30000, apr: 14, tenureMonths: 12 },
      { label: '1L / 2yr / 16%', principal: 100000, apr: 16, tenureMonths: 24 },
    ],
  },
  {
    value: 'medical', label: 'Medical Loan', icon: <Heart className="h-4 w-4" />,
    description: 'Healthcare & medical expenses', secured: false, popular: false,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [10, 18], typicalTenureRange: [12, 60], prepaymentAllowed: true },
    presets: [
      { label: '2L / 3yr / 12%', principal: 200000, apr: 12, tenureMonths: 36 },
      { label: '5L / 5yr / 14%', principal: 500000, apr: 14, tenureMonths: 60 },
    ],
  },
  {
    value: 'other', label: 'Other', icon: <HelpCircle className="h-4 w-4" />,
    description: 'Any other loan type', secured: false, popular: false,
    defaults: { interestType: 'reducing_balance', typicalAprRange: [8, 24], typicalTenureRange: [12, 360], prepaymentAllowed: true },
    presets: [],
  },
];

// Backward-compatible simple array for filters/dropdowns
export const LOAN_TYPES = LOAN_TYPES_META.map(t => ({ value: t.value, label: t.label }));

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

// ─── Loan Type Picker Sub-component ──────────────────────────

function LoanTypePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (type: string, meta: LoanTypeMeta) => void;
}) {
  const [showMore, setShowMore] = useState(false);
  const popular = LOAN_TYPES_META.filter(t => t.popular);
  const more = LOAN_TYPES_META.filter(t => !t.popular);

  function TypeCard({ t }: { t: LoanTypeMeta }) {
    const isSelected = value === t.value;
    return (
      <button
        type="button"
        onClick={() => onChange(t.value, t)}
        className={`flex items-start gap-2.5 p-2.5 rounded-lg border-2 text-left transition-all ${
          isSelected
            ? 'border-primary bg-primary/5 shadow-sm'
            : 'border-transparent bg-muted/40 hover:bg-muted/70 hover:border-muted-foreground/20'
        }`}
      >
        <div className={`p-1.5 rounded-md shrink-0 ${isSelected ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'}`}>
          {t.icon}
        </div>
        <div className="min-w-0">
          <p className={`text-xs font-semibold truncate ${isSelected ? 'text-primary' : ''}`}>{t.label}</p>
          <p className="text-[10px] text-muted-foreground leading-tight truncate">{t.description}</p>
        </div>
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">Loan Type</label>
      {/* Popular types */}
      <div className="grid grid-cols-2 gap-1.5">
        {popular.map(t => <TypeCard key={t.value} t={t} />)}
      </div>
      {/* More types toggle */}
      <button
        type="button"
        onClick={() => setShowMore(p => !p)}
        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        {showMore ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showMore ? 'Show less' : `More types (${more.length})`}
      </button>
      {showMore && (
        <div className="grid grid-cols-2 gap-1.5">
          {more.map(t => <TypeCard key={t.value} t={t} />)}
        </div>
      )}
    </div>
  );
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

  // Current type metadata
  const selectedMeta = useMemo(
    () => LOAN_TYPES_META.find(t => t.value === form.loanType) ?? LOAN_TYPES_META[LOAN_TYPES_META.length - 1],
    [form.loanType]
  );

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

  /** When the user picks a loan type from the card grid, apply smart defaults (only for new loans). */
  function handleTypeChange(typeValue: string, meta: LoanTypeMeta) {
    const isNew = !editLoan;
    setForm(p => ({
      ...p,
      loanType: typeValue,
      // Only auto-fill defaults when creating a new loan
      ...(isNew ? {
        interestType: meta.defaults.interestType,
        prepaymentAllowed: meta.defaults.prepaymentAllowed,
      } : {}),
    }));
  }

  /** Apply a quick preset to fill principal, APR, and tenure. */
  function applyPreset(preset: LoanTypePreset) {
    const months = preset.tenureMonths;
    const isYears = months >= 12 && months % 12 === 0;
    setTenureUnit(isYears ? 'years' : 'months');
    setTenureDisplay(isYears ? months / 12 : months);
    setForm(p => ({
      ...p,
      principalAmount: preset.principal,
      interestRateAnnual: preset.apr,
      tenureMonths: months,
    }));
  }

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

  // Hint helpers
  const aprHint = `Typical: ${selectedMeta.defaults.typicalAprRange[0]}–${selectedMeta.defaults.typicalAprRange[1]}% for ${selectedMeta.label}`;
  const tenureMinYr = (selectedMeta.defaults.typicalTenureRange[0] / 12).toFixed(selectedMeta.defaults.typicalTenureRange[0] < 12 ? 1 : 0);
  const tenureMaxYr = (selectedMeta.defaults.typicalTenureRange[1] / 12).toFixed(0);
  const tenureHint = `Typical: ${tenureMinYr}–${tenureMaxYr} years for ${selectedMeta.label}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editLoan ? 'Edit Loan' : 'Add New Loan'}</DialogTitle>
          <DialogDescription>
            {editLoan ? 'Update the loan details below.' : 'Select a loan type and fill in the details.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">

          {/* ── Loan Type Picker (visual cards) ── */}
          <LoanTypePicker value={form.loanType} onChange={handleTypeChange} />

          {/* ── Quick Presets ── */}
          {selectedMeta.presets.length > 0 && !editLoan && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> Quick Presets
              </label>
              <div className="flex flex-wrap gap-1.5">
                {selectedMeta.presets.map((preset, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="px-2.5 py-1.5 text-[11px] font-medium rounded-md border bg-muted/50 hover:bg-primary/10 hover:border-primary/30 hover:text-primary transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Loan Name */}
          <div>
            <label className="text-sm font-medium">Loan Name *</label>
            <input className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.loanName} onChange={e => setForm(p => ({ ...p, loanName: e.target.value }))} />
            {errors.loanName && <p className="text-xs text-destructive mt-1">{errors.loanName}</p>}
          </div>

          {/* Lender */}
          <div>
            <label className="text-sm font-medium">Lender</label>
            <input className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm" value={form.lenderName ?? ''} onChange={e => setForm(p => ({ ...p, lenderName: e.target.value }))} />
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
              <p className="text-[10px] text-muted-foreground mt-0.5">{aprHint}</p>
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
                {form.tenureMonths} months ({(form.tenureMonths / 12).toFixed(1)} years) &middot; {tenureHint}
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
            {selectedMeta.secured && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 font-medium">Secured</span>
            )}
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
  const typeMeta = LOAN_TYPES_META.find(t => t.value === loan.loanType);
  const typeLabel = typeMeta?.label ?? loan.loanType;

  return (
    <div className="bg-card rounded-xl border p-4 hover:shadow-md transition-shadow cursor-pointer" onClick={onView}>
      <div className="flex justify-between items-start">
        <div>
          <h3 className="font-semibold text-base">{loan.loanName}</h3>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium inline-flex items-center gap-1">
                  {typeMeta?.icon}{typeLabel}
                </span>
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

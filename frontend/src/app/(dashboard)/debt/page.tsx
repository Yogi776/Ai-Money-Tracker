'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, DebtAccount, CreateDebtInput, PayoffSimulation } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageSpinner } from '@/components/ui/spinner';
import { ErrorState } from '@/components/ui/error-state';
import {
  CreditCard,
  Plus,
  TrendingDown,
  Calendar,
  Percent,
  X,
  Pencil,
  IndianRupee,
  CheckCircle2,
  Target,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

// ─── Helpers ────────────────────────────────────────────────────

function getPercentPaid(debt: DebtAccount) {
  const principal = Number(debt.principalAmount);
  const balance = Number(debt.currentBalance);
  if (principal <= 0) return 0;
  return Math.min(100, Math.round(((principal - balance) / principal) * 100));
}

/** Aggregate monthlyBreakdown into per-month total remaining balance */
function buildChartData(sim: PayoffSimulation) {
  const monthMap = new Map<number, number>();
  for (const row of sim.monthlyBreakdown) {
    const existing = monthMap.get(row.month) ?? 0;
    monthMap.set(row.month, existing + row.remainingBalance);
  }
  return Array.from(monthMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([month, balance]) => ({ month, balance: Math.round(balance) }));
}

// ─── Component ──────────────────────────────────────────────────

export default function DebtPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // ─── State ─────────────────────────────────────────────────
  const [showForm, setShowForm] = useState(false);
  const [editDebt, setEditDebt] = useState<DebtAccount | null>(null);
  const [payDebt, setPayDebt] = useState<DebtAccount | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [selectedStrategy, setSelectedStrategy] = useState<'snowball' | 'avalanche'>('avalanche');
  const [extraMonthly, setExtraMonthly] = useState(0);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // ─── Queries ───────────────────────────────────────────────
  const { data: overview, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.debt.overview(),
    queryFn: () => api.getDebtOverview(),
  });

  const { data: simulation } = useQuery({
    queryKey: queryKeys.debt.simulation(selectedStrategy, extraMonthly),
    queryFn: () => api.simulatePayoff(selectedStrategy, extraMonthly),
    enabled: (overview?.debts?.length || 0) > 0,
  });

  // Baseline simulation (0 extra) for comparison
  const { data: baselineSim } = useQuery({
    queryKey: queryKeys.debt.simulation(selectedStrategy, 0),
    queryFn: () => api.simulatePayoff(selectedStrategy, 0),
    enabled: (overview?.debts?.length || 0) > 0 && extraMonthly > 0,
  });

  // ─── Mutations ─────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: (data: CreateDebtInput) => api.createDebt(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.debt.all });
      setShowForm(false);
      toast({ title: 'Debt added' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to add debt', variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CreateDebtInput> }) => api.updateDebt(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.debt.all });
      setEditDebt(null);
      toast({ title: 'Debt updated' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update debt', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteDebt(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.debt.all });
      toast({ title: 'Debt removed' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to remove debt', variant: 'destructive' });
    },
  });

  const paymentMutation = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) => api.recordDebtPayment(id, amount),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.debt.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
      setPayDebt(null);
      setPayAmount('');
      if (result.isFullyPaid) {
        toast({ title: 'Debt fully paid off!', description: 'Congratulations! This debt has been marked as inactive.' });
      } else {
        toast({ title: 'Payment recorded', description: `₹${result.paymentAmount.toLocaleString()} applied` });
      }
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to record payment', variant: 'destructive' });
    },
  });

  // ─── Handlers ──────────────────────────────────────────────
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const errors: Record<string, string> = {};

    const principalAmount = Number(formData.get('principalAmount'));
    const currentBalance = Number(formData.get('currentBalance'));
    const interestRate = Number(formData.get('interestRate'));
    const dueDate = formData.get('dueDate') ? Number(formData.get('dueDate')) : undefined;

    if (principalAmount <= 0) errors.principalAmount = 'Principal amount must be positive';
    if (interestRate < 0 || interestRate > 100) errors.interestRate = 'Interest rate must be between 0 and 100';
    if (currentBalance > principalAmount) errors.currentBalance = 'Current balance should not exceed principal amount';
    if (dueDate !== undefined && (dueDate < 1 || dueDate > 31)) errors.dueDate = 'Due date must be between 1 and 31';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    createMutation.mutate({
      name: formData.get('name') as string,
      type: formData.get('type') as string,
      principalAmount,
      currentBalance,
      interestRate,
      minimumPayment: Number(formData.get('minimumPayment')),
      dueDate,
      startDate: formData.get('startDate') as string,
    });
  };

  const handleEditSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editDebt) return;
    const formData = new FormData(e.currentTarget);
    const errors: Record<string, string> = {};

    const currentBalance = Number(formData.get('currentBalance'));
    const interestRate = Number(formData.get('interestRate'));
    const dueDate = formData.get('dueDate') ? Number(formData.get('dueDate')) : undefined;

    if (interestRate < 0 || interestRate > 100) errors.interestRate = 'Interest rate must be between 0 and 100';
    if (dueDate !== undefined && (dueDate < 1 || dueDate > 31)) errors.dueDate = 'Due date must be between 1 and 31';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    updateMutation.mutate({
      id: editDebt.id,
      data: {
        name: formData.get('name') as string,
        currentBalance,
        interestRate,
        minimumPayment: Number(formData.get('minimumPayment')),
        dueDate,
      },
    });
  };

  const handlePaySubmit = () => {
    if (!payDebt || !payAmount || Number(payAmount) <= 0) return;
    paymentMutation.mutate({ id: payDebt.id, amount: Number(payAmount) });
  };

  // ─── Derived data ──────────────────────────────────────────
  const debts = overview?.debts || [];
  const summary = overview?.summary;
  const chartData = useMemo(
    () => (simulation?.simulation ? buildChartData(simulation.simulation) : []),
    [simulation]
  );

  // Savings comparison when extraMonthly > 0
  const savings = useMemo(() => {
    if (!simulation?.simulation || !baselineSim?.simulation || extraMonthly <= 0) return null;
    const base = baselineSim.simulation;
    const curr = simulation.simulation;
    return {
      monthsSaved: base.months - curr.months,
      interestSaved: Math.round(base.totalInterest - curr.totalInterest),
    };
  }, [simulation, baselineSim, extraMonthly]);

  // ─── Loading / Error ───────────────────────────────────────
  if (isLoading) return <PageSpinner />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;

  // ─── Render ────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Debt Tracker</h1>
          <p className="text-muted-foreground mt-1">Track and optimize your debt payoff</p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus size={16} className="mr-2" /> Add Debt
        </Button>
      </div>

      {/* Summary Cards */}
      {summary && summary.totalDebts > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-destructive/10 rounded-lg flex items-center justify-center">
                  <CreditCard className="text-destructive" size={20} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Debt</p>
                  <p className="text-xl font-bold text-destructive">₹{summary.totalBalance.toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-warning/10 rounded-lg flex items-center justify-center">
                  <TrendingDown className="text-warning" size={20} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Min Monthly Payment</p>
                  <p className="text-xl font-bold">₹{summary.totalMinPayment.toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-info/10 rounded-lg flex items-center justify-center">
                  <Percent className="text-info" size={20} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Avg Interest Rate</p>
                  <p className="text-xl font-bold">{summary.weightedAverageRate}%</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-success/10 rounded-lg flex items-center justify-center">
                  <Calendar className="text-success" size={20} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Debt-Free By</p>
                  <p className="text-xl font-bold">{simulation?.simulation?.debtFreeDate || '—'}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Payoff Strategy + Extra Payment + Chart */}
      {debts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Payoff Strategy</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Strategy toggle */}
            <div className="flex gap-2">
              <Button
                variant={selectedStrategy === 'avalanche' ? 'default' : 'outline'}
                onClick={() => setSelectedStrategy('avalanche')}
                size="sm"
              >
                Avalanche (Save Most)
              </Button>
              <Button
                variant={selectedStrategy === 'snowball' ? 'default' : 'outline'}
                onClick={() => setSelectedStrategy('snowball')}
                size="sm"
              >
                Snowball (Quick Wins)
              </Button>
            </div>

            {/* Extra monthly payment slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Extra Monthly Payment</Label>
                <span className="text-sm font-bold text-primary tabular-nums">
                  ₹{extraMonthly.toLocaleString()}/mo
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={10000}
                step={500}
                value={extraMonthly}
                onChange={(e) => setExtraMonthly(Number(e.target.value))}
                className="w-full accent-primary h-2 rounded-full cursor-pointer"
                aria-label="Extra monthly payment amount"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>₹0</span>
                <span>₹5,000</span>
                <span>₹10,000</span>
              </div>
            </div>

            {/* Savings comparison */}
            {savings && (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-success/10 border border-success/20">
                <Target className="h-5 w-5 text-success shrink-0" />
                <p className="text-sm">
                  Adding <strong>₹{extraMonthly.toLocaleString()}/mo</strong> saves{' '}
                  <strong className="text-success">₹{savings.interestSaved.toLocaleString()}</strong> in interest and{' '}
                  <strong className="text-success">{savings.monthsSaved} months</strong>.
                </p>
              </div>
            )}

            {/* Simulation stats */}
            {simulation?.simulation && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
                <div>
                  <p className="text-sm text-muted-foreground">Time to Debt-Free</p>
                  <p className="text-lg font-bold">{simulation.simulation.months} months</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Interest</p>
                  <p className="text-lg font-bold text-warning">₹{simulation.simulation.totalInterest.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Paid</p>
                  <p className="text-lg font-bold">₹{simulation.simulation.totalPaid.toLocaleString()}</p>
                </div>
              </div>
            )}

            {/* Payoff Timeline Chart */}
            {chartData.length > 1 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Payoff Timeline</h3>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="balanceGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="hsl(var(--destructive))" stopOpacity={0.3} />
                          <stop offset="100%" stopColor="hsl(var(--success))" stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                        label={{ value: 'Month', position: 'insideBottom', offset: -2, fontSize: 11 }}
                      />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`}
                        width={55}
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const data = payload[0].payload;
                          return (
                            <div className="rounded-lg border bg-card px-3 py-2 shadow-md text-sm">
                              <p className="font-semibold">Month {data.month}</p>
                              <p className="text-muted-foreground">
                                Balance: <strong>₹{data.balance.toLocaleString()}</strong>
                              </p>
                            </div>
                          );
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="balance"
                        stroke="hsl(var(--destructive))"
                        strokeWidth={2}
                        fill="url(#balanceGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              This is educational analysis, not professional financial advice. Consult a financial adviser for personalized guidance.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Debt List */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Your Debts</h2>
        {debts.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <CreditCard size={48} className="mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Debts Tracked</h3>
              <p className="text-muted-foreground mb-4">Add your credit cards, loans, and EMIs to get payoff strategies.</p>
              <Button onClick={() => setShowForm(true)}>
                <Plus size={16} className="mr-2" /> Add Your First Debt
              </Button>
            </CardContent>
          </Card>
        ) : (
          debts.map((debt: DebtAccount) => {
            const pctPaid = getPercentPaid(debt);
            return (
              <Card key={debt.id}>
                <CardContent className="py-4 space-y-3">
                  {/* Top row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                        <CreditCard size={18} className="text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{debt.name}</p>
                        <p className="text-sm text-muted-foreground capitalize">
                          {debt.type.replace('_', ' ')} · {debt.interestRate}% APR
                          {debt.dueDate ? ` · Due ${debt.dueDate}th` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-destructive">₹{Number(debt.currentBalance).toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">of ₹{Number(debt.principalAmount).toLocaleString()}</p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        {pctPaid}% paid off
                      </span>
                      <span className="text-muted-foreground">
                        Min: ₹{Number(debt.minimumPayment).toLocaleString()}/mo
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-500"
                        style={{ width: `${pctPaid}%` }}
                      />
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs"
                      onClick={() => {
                        setPayDebt(debt);
                        setPayAmount(String(Number(debt.minimumPayment)));
                      }}
                    >
                      <IndianRupee size={14} className="mr-1" />
                      Pay
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditDebt(debt);
                        setFormErrors({});
                      }}
                      aria-label={`Edit ${debt.name}`}
                    >
                      <Pencil size={14} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => deleteMutation.mutate(debt.id)}
                      aria-label={`Delete ${debt.name}`}
                    >
                      <X size={14} />
                    </Button>
                    {pctPaid >= 100 && (
                      <span className="ml-auto flex items-center gap-1 text-xs font-semibold text-success">
                        <CheckCircle2 size={14} /> Paid Off
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════
          MODALS
          ═══════════════════════════════════════════════════════════ */}

      {/* Add Debt Form Modal */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Debt</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <Input name="name" placeholder="Name (e.g., HDFC Credit Card)" required />
            <select name="type" className="w-full border rounded-md px-3 py-2 text-sm bg-background" required>
              <option value="credit_card">Credit Card</option>
              <option value="personal_loan">Personal Loan</option>
              <option value="student_loan">Student Loan</option>
              <option value="mortgage">Home Loan / Mortgage</option>
              <option value="emi">EMI</option>
              <option value="other">Other</option>
            </select>
            <div>
              <Input name="principalAmount" type="number" placeholder="Original Amount" required />
              {formErrors.principalAmount && <p className="text-sm text-destructive mt-1">{formErrors.principalAmount}</p>}
            </div>
            <div>
              <Input name="currentBalance" type="number" placeholder="Current Balance" required />
              {formErrors.currentBalance && <p className="text-sm text-destructive mt-1">{formErrors.currentBalance}</p>}
            </div>
            <div>
              <Input name="interestRate" type="number" step="0.01" placeholder="Annual Interest Rate (%)" required />
              {formErrors.interestRate && <p className="text-sm text-destructive mt-1">{formErrors.interestRate}</p>}
            </div>
            <Input name="minimumPayment" type="number" placeholder="Monthly Minimum Payment" required />
            <div>
              <Input name="dueDate" type="number" min="1" max="31" placeholder="Due Date (day of month)" />
              {formErrors.dueDate && <p className="text-sm text-destructive mt-1">{formErrors.dueDate}</p>}
            </div>
            <Input name="startDate" type="date" required />
            <Button type="submit" className="w-full" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Adding...' : 'Add Debt'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Debt Modal */}
      <Dialog open={!!editDebt} onOpenChange={(open) => { if (!open) setEditDebt(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Debt</DialogTitle>
          </DialogHeader>
          {editDebt && (
            <form onSubmit={handleEditSubmit} className="space-y-3">
              <div>
                <Label className="text-xs text-muted-foreground">Name</Label>
                <Input name="name" defaultValue={editDebt.name} required />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Current Balance</Label>
                <Input name="currentBalance" type="number" defaultValue={Number(editDebt.currentBalance)} required />
                {formErrors.currentBalance && <p className="text-sm text-destructive mt-1">{formErrors.currentBalance}</p>}
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Annual Interest Rate (%)</Label>
                <Input name="interestRate" type="number" step="0.01" defaultValue={Number(editDebt.interestRate)} required />
                {formErrors.interestRate && <p className="text-sm text-destructive mt-1">{formErrors.interestRate}</p>}
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Monthly Minimum Payment</Label>
                <Input name="minimumPayment" type="number" defaultValue={Number(editDebt.minimumPayment)} required />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Due Date (day of month)</Label>
                <Input name="dueDate" type="number" min="1" max="31" defaultValue={editDebt.dueDate ?? ''} />
                {formErrors.dueDate && <p className="text-sm text-destructive mt-1">{formErrors.dueDate}</p>}
              </div>
              <Button type="submit" className="w-full" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Record Payment Modal */}
      <Dialog open={!!payDebt} onOpenChange={(open) => { if (!open) { setPayDebt(null); setPayAmount(''); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
          </DialogHeader>
          {payDebt && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="font-semibold">{payDebt.name}</p>
                <p className="text-sm text-muted-foreground">
                  Balance: ₹{Number(payDebt.currentBalance).toLocaleString()}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Payment Amount</Label>
                <div className="relative">
                  <IndianRupee size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="number"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="pl-8"
                    placeholder="Enter amount"
                    min={1}
                    max={Number(payDebt.currentBalance)}
                    autoFocus
                  />
                </div>
                <div className="flex gap-2 mt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => setPayAmount(String(Number(payDebt.minimumPayment)))}
                  >
                    Min (₹{Number(payDebt.minimumPayment).toLocaleString()})
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => setPayAmount(String(Number(payDebt.currentBalance)))}
                  >
                    Full (₹{Number(payDebt.currentBalance).toLocaleString()})
                  </Button>
                </div>
              </div>
              <Button
                className="w-full"
                onClick={handlePaySubmit}
                disabled={paymentMutation.isPending || !payAmount || Number(payAmount) <= 0}
              >
                {paymentMutation.isPending ? 'Processing...' : `Pay ₹${Number(payAmount || 0).toLocaleString()}`}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

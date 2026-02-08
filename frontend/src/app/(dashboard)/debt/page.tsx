'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, DebtAccount, CreateDebtInput } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageSpinner } from '@/components/ui/spinner';
import { ErrorState } from '@/components/ui/error-state';
import { CreditCard, Plus, TrendingDown, Calendar, Percent, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function DebtPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [selectedStrategy, setSelectedStrategy] = useState<'snowball' | 'avalanche'>('avalanche');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const { data: overview, isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.debt.overview(),
    queryFn: () => api.getDebtOverview(),
  });

  const { data: simulation } = useQuery({
    queryKey: queryKeys.debt.simulation(selectedStrategy),
    queryFn: () => api.simulatePayoff(selectedStrategy),
    enabled: (overview?.debts?.length || 0) > 0,
  });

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

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const errors: Record<string, string> = {};

    const principalAmount = Number(formData.get('principalAmount'));
    const currentBalance = Number(formData.get('currentBalance'));
    const interestRate = Number(formData.get('interestRate'));
    const dueDate = formData.get('dueDate') ? Number(formData.get('dueDate')) : undefined;

    if (principalAmount <= 0) {
      errors.principalAmount = 'Principal amount must be positive';
    }
    if (interestRate < 0 || interestRate > 100) {
      errors.interestRate = 'Interest rate must be between 0 and 100';
    }
    if (currentBalance > principalAmount) {
      errors.currentBalance = 'Current balance should not exceed principal amount';
    }
    if (dueDate !== undefined && (dueDate < 1 || dueDate > 31)) {
      errors.dueDate = 'Due date must be between 1 and 31';
    }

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

  if (isLoading) {
    return <PageSpinner />;
  }

  if (isError) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  const debts = overview?.debts || [];
  const summary = overview?.summary;

  return (
    <div className="space-y-6">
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

      {/* Payoff Strategy Toggle */}
      {debts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Payoff Strategy</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2 mb-4">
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
            <p className="text-xs text-muted-foreground mt-3">
              This is educational analysis, not professional financial advice. Consult a financial adviser for personalized guidance.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Debt List */}
      <div className="space-y-3">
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
          debts.map((debt: DebtAccount) => (
            <Card key={debt.id}>
              <CardContent className="py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                      <CreditCard size={18} className="text-primary" />
                    </div>
                    <div>
                      <p className="font-semibold">{debt.name}</p>
                      <p className="text-sm text-muted-foreground capitalize">{debt.type.replace('_', ' ')} · {debt.interestRate}% APR</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-destructive">₹{Number(debt.currentBalance).toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">Min: ₹{Number(debt.minimumPayment).toLocaleString()}/mo</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    onClick={() => deleteMutation.mutate(debt.id)}
                    aria-label={`Delete ${debt.name}`}
                  >
                    <X size={16} />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Add Debt Form Modal */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Debt</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <Input name="name" placeholder="Name (e.g., HDFC Credit Card)" required />
            <select name="type" className="w-full border rounded-md px-3 py-2 text-sm" required>
              <option value="credit_card">Credit Card</option>
              <option value="personal_loan">Personal Loan</option>
              <option value="student_loan">Student Loan</option>
              <option value="mortgage">Home Loan / Mortgage</option>
              <option value="emi">EMI</option>
              <option value="other">Other</option>
            </select>
            <div>
              <Input name="principalAmount" type="number" placeholder="Original Amount" required />
              {formErrors.principalAmount && <p className="text-sm text-red-500 mt-1">{formErrors.principalAmount}</p>}
            </div>
            <div>
              <Input name="currentBalance" type="number" placeholder="Current Balance" required />
              {formErrors.currentBalance && <p className="text-sm text-red-500 mt-1">{formErrors.currentBalance}</p>}
            </div>
            <div>
              <Input name="interestRate" type="number" step="0.01" placeholder="Annual Interest Rate (%)" required />
              {formErrors.interestRate && <p className="text-sm text-red-500 mt-1">{formErrors.interestRate}</p>}
            </div>
            <Input name="minimumPayment" type="number" placeholder="Monthly Minimum Payment" required />
            <div>
              <Input name="dueDate" type="number" min="1" max="31" placeholder="Due Date (day of month)" />
              {formErrors.dueDate && <p className="text-sm text-red-500 mt-1">{formErrors.dueDate}</p>}
            </div>
            <Input name="startDate" type="date" required />
            <Button type="submit" className="w-full" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Adding...' : 'Add Debt'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

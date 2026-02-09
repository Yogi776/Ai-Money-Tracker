'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, Budget, Category, BudgetPeriod } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { BudgetCard } from '@/components/budget-card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { Plus, Wallet, AlertTriangle, TrendingUp, CheckCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { ErrorState } from '@/components/ui/error-state';

const PERIOD_OPTIONS: { id: BudgetPeriod; label: string }[] = [
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'quarterly', label: 'Quarterly' },
  { id: 'yearly', label: 'Yearly' },
];

interface FormData {
  categoryId: string;
  amountLimit: string;
  period: BudgetPeriod;
  alertAt: string;
}

export default function BudgetsPage() {
  const [showForm, setShowForm] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [deletingBudget, setDeletingBudget] = useState<Budget | null>(null);
  const [formData, setFormData] = useState<FormData>({
    categoryId: '',
    amountLimit: '',
    period: 'monthly',
    alertAt: '80',
  });
  const [errors, setErrors] = useState<{ categoryId?: string; amountLimit?: string }>({});

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: budgetsData, isLoading, error, refetch } = useQuery({
    queryKey: ['budgets'],
    queryFn: () => api.getBudgets(),
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['categories', 'expense'],
    queryFn: () => api.getCategories('expense'),
  });

  // Get categories that don't have a budget yet
  const availableCategories = categoriesData?.categories?.filter((cat: Category) => {
    if (editingBudget) return true; // Show all when editing
    return !budgetsData?.budgets?.some(
      (b: Budget) => b.categoryId === cat.id && b.period === formData.period
    );
  });

  const createMutation = useMutation({
    mutationFn: (data: FormData) =>
      api.createBudget({
        categoryId: data.categoryId,
        amountLimit: parseFloat(data.amountLimit),
        period: data.period,
        alertAt: parseInt(data.alertAt),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      resetForm();
      toast({ title: 'Budget created' });
    },
    onError: (error: any) => {
      setErrors({ amountLimit: error.message || 'Failed to create budget' });
      toast({ title: 'Error', description: 'Failed to create budget', variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: FormData }) =>
      api.updateBudget(id, {
        amountLimit: parseFloat(data.amountLimit),
        period: data.period,
        alertAt: parseInt(data.alertAt),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      resetForm();
      toast({ title: 'Budget updated' });
    },
    onError: (error: any) => {
      setErrors({ amountLimit: error.message || 'Failed to update budget' });
      toast({ title: 'Error', description: 'Failed to update budget', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteBudget(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      setDeletingBudget(null);
      toast({ title: 'Budget deleted' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to delete budget', variant: 'destructive' });
    },
  });

  const resetForm = () => {
    setShowForm(false);
    setEditingBudget(null);
    setFormData({
      categoryId: '',
      amountLimit: '',
      period: 'monthly',
      alertAt: '80',
    });
    setErrors({});
  };

  const handleEdit = (budget: Budget) => {
    setEditingBudget(budget);
    setFormData({
      categoryId: budget.categoryId,
      amountLimit: String(budget.amountLimit),
      period: budget.period,
      alertAt: String(budget.alertAt),
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const newErrors: typeof errors = {};
    if (!formData.categoryId) newErrors.categoryId = 'Category is required';
    if (!formData.amountLimit || parseFloat(formData.amountLimit) <= 0) {
      newErrors.amountLimit = 'Amount must be greater than 0';
    }
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    if (editingBudget) {
      updateMutation.mutate({ id: editingBudget.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  // Calculate summary stats
  const budgets = budgetsData?.budgets || [];
  const totalBudgeted = budgets.reduce((sum: number, b: Budget) => sum + Number(b.amountLimit), 0);
  const totalSpent = budgets.reduce((sum: number, b: Budget) => sum + b.spent, 0);
  const overBudgetCount = budgets.filter((b: Budget) => b.isOverBudget).length;
  const nearLimitCount = budgets.filter((b: Budget) => b.isNearLimit && !b.isOverBudget).length;
  const onTrackCount = budgets.filter((b: Budget) => !b.isOverBudget && !b.isNearLimit).length;

  if (error) return <ErrorState message="Failed to load budgets" onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Budgets</h1>
          <p className="text-muted-foreground">Set spending limits for your categories</p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Create Budget
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                <Wallet className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Budgeted</p>
                <p className="text-xl font-bold">{formatCurrency(totalBudgeted)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                <TrendingUp className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Spent</p>
                <p className="text-xl font-bold">{formatCurrency(totalSpent)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">On Track</p>
                <p className="text-xl font-bold">{onTrackCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                <AlertTriangle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Over Budget</p>
                <p className="text-xl font-bold">{overBudgetCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Budget List */}
      {isLoading ? (
        <div className="text-center py-8">Loading...</div>
      ) : budgets.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Wallet className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No budgets yet</h3>
            <p className="text-muted-foreground mb-4">
              Create your first budget to start tracking your spending limits.
            </p>
            <Button onClick={() => setShowForm(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Budget
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {budgets.map((budget: Budget) => (
            <BudgetCard
              key={budget.id}
              budget={budget}
              onEdit={handleEdit}
              onDelete={setDeletingBudget}
            />
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={showForm} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingBudget ? 'Edit Budget' : 'Create Budget'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Category */}
            <div className="space-y-2">
              <Label>Category *</Label>
              <select
                className={`w-full h-10 px-3 border rounded-md bg-background ${
                  errors.categoryId ? 'border-red-500' : ''
                }`}
                value={formData.categoryId}
                onChange={(e) => {
                  setFormData({ ...formData, categoryId: e.target.value });
                  setErrors({ ...errors, categoryId: undefined });
                }}
                disabled={!!editingBudget}
              >
                <option value="">Select category</option>
                {availableCategories?.map((cat: Category) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && <p className="text-sm text-red-500">{errors.categoryId}</p>}
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <Label>Budget Amount *</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={formData.amountLimit}
                onChange={(e) => {
                  setFormData({ ...formData, amountLimit: e.target.value });
                  setErrors({ ...errors, amountLimit: undefined });
                }}
                placeholder="0.00"
                className={errors.amountLimit ? 'border-red-500' : ''}
              />
              {errors.amountLimit && <p className="text-sm text-red-500">{errors.amountLimit}</p>}
            </div>

            {/* Period */}
            <div className="space-y-2">
              <Label>Period</Label>
              <select
                className="w-full h-10 px-3 border rounded-md bg-background"
                value={formData.period}
                onChange={(e) => setFormData({ ...formData, period: e.target.value as BudgetPeriod })}
                disabled={!!editingBudget}
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Alert Threshold */}
            <div className="space-y-2">
              <Label>Alert at (%)</Label>
              <Input
                type="number"
                min="1"
                max="100"
                value={formData.alertAt}
                onChange={(e) => setFormData({ ...formData, alertAt: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                You'll be warned when spending reaches this percentage
              </p>
            </div>

            {/* Actions */}
            <div className="flex gap-2 pt-2">
              <Button
                type="submit"
                className="flex-1"
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {createMutation.isPending || updateMutation.isPending
                  ? 'Saving...'
                  : editingBudget
                  ? 'Update Budget'
                  : 'Create Budget'}
              </Button>
              <Button type="button" variant="outline" onClick={resetForm}>
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingBudget} onOpenChange={(open) => !open && !deleteMutation.isPending && setDeletingBudget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Budget</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete the budget for {deletingBudget?.category.name}? This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingBudget && deleteMutation.mutate(deletingBudget.id)}
              disabled={deleteMutation.isPending}
              className="bg-red-500 hover:bg-red-600 disabled:opacity-50"
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

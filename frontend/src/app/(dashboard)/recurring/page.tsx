'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, RecurringRule, CreateRecurringData } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { RecurringForm, DeleteConfirmDialog } from './recurring-form';
import { 
  Play, 
  Pause, 
  RefreshCw, 
  Plus, 
  Edit2, 
  Trash2,
  Calendar,
  TrendingUp,
  TrendingDown,
  Search,
  Clock,
  AlertCircle,
  Zap,
  CheckCircle2
} from 'lucide-react';

import { useToast } from '@/hooks/use-toast';

type StatusFilter = 'all' | 'active' | 'paused';
type TypeFilter = 'all' | 'income' | 'expense';

export default function RecurringPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  // State
  const [showForm, setShowForm] = useState(false);
  const [editingRule, setEditingRule] = useState<RecurringRule | null>(null);
  const [deleteRule, setDeleteRule] = useState<RecurringRule | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Queries
  const { data: rulesData, isLoading, isError: rulesError } = useQuery({
    queryKey: queryKeys.recurring.all,
    queryFn: () => api.getRecurringRules(),
  });

  const { data: schedulerData } = useQuery({
    queryKey: ['scheduler-status'],
    queryFn: () => api.getSchedulerStatus(),
    refetchInterval: 300000, // Refresh every 5 minutes (reduced from 1 min to reduce server load)
    staleTime: 120000, // Consider data fresh for 2 minutes
    gcTime: 600000, // Keep in cache for 10 minutes
  });

  const rules = rulesData?.rules || [];
  const schedulerStatus = schedulerData?.scheduler;

  // Filtered rules
  const filteredRules = useMemo(() => {
    return rules.filter((rule) => {
      // Status filter
      if (statusFilter === 'active' && !rule.isActive) return false;
      if (statusFilter === 'paused' && rule.isActive) return false;
      
      // Type filter
      if (typeFilter !== 'all' && rule.type !== typeFilter) return false;
      
      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return (
          rule.name.toLowerCase().includes(query) ||
          rule.category?.name.toLowerCase().includes(query) ||
          rule.merchant?.toLowerCase().includes(query)
        );
      }
      
      return true;
    });
  }, [rules, statusFilter, typeFilter, searchQuery]);

  // Upcoming rules (next 7 days)
  const upcomingRules = useMemo(() => {
    const now = new Date();
    const weekFromNow = new Date(now);
    weekFromNow.setDate(weekFromNow.getDate() + 7);
    
    return rules
      .filter((rule) => {
        if (!rule.isActive) return false;
        const nextRun = new Date(rule.nextRunAt);
        return nextRun >= now && nextRun <= weekFromNow;
      })
      .sort((a, b) => new Date(a.nextRunAt).getTime() - new Date(b.nextRunAt).getTime());
  }, [rules]);

  // Calculate totals
  const totals = useMemo(() => {
    const activeRules = rules.filter((r) => r.isActive);
    const monthlyIncome = activeRules
      .filter((r) => r.type === 'income')
      .reduce((sum, r) => sum + estimateMonthlyAmount(r), 0);
    const monthlyExpense = activeRules
      .filter((r) => r.type === 'expense')
      .reduce((sum, r) => sum + estimateMonthlyAmount(r), 0);
    return { monthlyIncome, monthlyExpense };
  }, [rules]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: CreateRecurringData) => api.createRecurringRule(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.recurring.all });
      setShowForm(false);
      toast({ title: 'Recurring rule created' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to create rule', variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CreateRecurringData> }) =>
      api.updateRecurringRule(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.recurring.all });
      setEditingRule(null);
      setShowForm(false);
      toast({ title: 'Recurring rule updated' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update rule', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteRecurringRule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.recurring.all });
      setDeleteRule(null);
      toast({ title: 'Recurring rule deleted' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to delete rule', variant: 'destructive' });
    },
  });

  const pauseMutation = useMutation({
    mutationFn: (id: string) => api.pauseRecurringRule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.recurring.all });
      toast({ title: 'Rule paused' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to pause rule', variant: 'destructive' });
    },
  });

  const resumeMutation = useMutation({
    mutationFn: (id: string) => api.resumeRecurringRule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.recurring.all });
      toast({ title: 'Rule resumed' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to resume rule', variant: 'destructive' });
    },
  });

  const runDueMutation = useMutation({
    mutationFn: () => api.runDueRecurring(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.recurring.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
      toast({ title: 'Due transactions processed' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to process due transactions', variant: 'destructive' });
    },
  });

  // Handlers
  const handleCreate = () => {
    setEditingRule(null);
    setShowForm(true);
  };

  const handleEdit = (rule: RecurringRule) => {
    setEditingRule(rule);
    setShowForm(true);
  };

  const handleSubmit = async (data: CreateRecurringData) => {
    if (editingRule) {
      await updateMutation.mutateAsync({ id: editingRule.id, data });
    } else {
      await createMutation.mutateAsync(data);
    }
  };

  const handleDelete = async () => {
    if (deleteRule) {
      await deleteMutation.mutateAsync(deleteRule.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Recurring Transactions</h1>
          <p className="text-muted-foreground">Manage your scheduled expenses and income</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => runDueMutation.mutate()} variant="outline" disabled={runDueMutation.isPending}>
            <RefreshCw className={`mr-2 h-4 w-4 ${runDueMutation.isPending ? 'animate-spin' : ''}`} />
            Run Due
          </Button>
          <Button onClick={handleCreate} className="bg-emerald-600 hover:bg-emerald-700">
            <Plus className="mr-2 h-4 w-4" />
            Add Rule
          </Button>
        </div>
      </div>

      {/* Error banner */}
      {rulesError && (
        <div className="bg-destructive/10 dark:bg-destructive/20 border border-red-200 dark:border-red-800 rounded-lg p-4 flex items-center gap-3">
          <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
          <p className="text-sm text-destructive dark:text-red-400">
            Failed to load recurring rules. Please refresh the page or try again later.
          </p>
        </div>
      )}

      {/* Auto-Run Status Banner */}
      {schedulerStatus && (
        <div className={`flex items-center gap-3 p-4 rounded-lg border ${
          schedulerStatus.isRunning 
            ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950 dark:border-emerald-800' 
            : 'bg-amber-50 border-amber-200 dark:bg-amber-950 dark:border-amber-800'
        }`}>
          {schedulerStatus.isRunning ? (
            <>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Zap className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <span className="absolute -top-1 -right-1 h-2 w-2 bg-emerald-500 rounded-full animate-pulse" />
                </div>
                <span className="font-medium text-emerald-700 dark:text-emerald-300">Auto-Run Active</span>
              </div>
              <span className="text-sm text-emerald-600 dark:text-emerald-400">
                Recurring transactions are automatically processed at their scheduled dates
              </span>
              <div className="ml-auto flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                {schedulerStatus.jobs.length} scheduled job{schedulerStatus.jobs.length !== 1 ? 's' : ''} running
              </div>
            </>
          ) : (
            <>
              <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              <span className="font-medium text-amber-700 dark:text-amber-300">Auto-Run Inactive</span>
              <span className="text-sm text-amber-600 dark:text-amber-400">
                Use &quot;Run Due&quot; button to manually process recurring transactions
              </span>
            </>
          )}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Monthly Income</p>
                <p className="text-2xl font-bold text-success">
                  +{formatCurrency(totals.monthlyIncome)}
                </p>
              </div>
              <TrendingUp className="h-8 w-8 text-success opacity-50" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Monthly Expenses</p>
                <p className="text-2xl font-bold text-destructive">
                  -{formatCurrency(totals.monthlyExpense)}
                </p>
              </div>
              <TrendingDown className="h-8 w-8 text-destructive opacity-50" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Net Recurring</p>
                <p className={`text-2xl font-bold ${totals.monthlyIncome - totals.monthlyExpense >= 0 ? 'text-success' : 'text-destructive'}`}>
                  {totals.monthlyIncome - totals.monthlyExpense >= 0 ? '+' : ''}
                  {formatCurrency(totals.monthlyIncome - totals.monthlyExpense)}
                </p>
              </div>
              <Calendar className="h-8 w-8 text-slate-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming This Week */}
      {upcomingRules.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-500" />
              Upcoming This Week
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {upcomingRules.slice(0, 5).map((rule) => (
                <div
                  key={rule.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${rule.type === 'income' ? 'bg-success' : 'bg-destructive'}`} />
                    <div>
                      <p className="font-medium">{rule.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {rule.merchant || rule.category?.name}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-semibold ${rule.type === 'income' ? 'text-success' : 'text-destructive'}`}>
                      {rule.type === 'income' ? '+' : '-'}{formatCurrency(rule.amount)}
                    </p>
                    <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
                      <span>{formatDate(rule.nextRunAt)}</span>
                      {schedulerStatus?.isRunning && (
                        <span title="Will auto-run">
                          <Zap className="h-3 w-3 text-emerald-500" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex gap-2">
          <Button
            variant={statusFilter === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatusFilter('all')}
          >
            All
          </Button>
          <Button
            variant={statusFilter === 'active' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatusFilter('active')}
          >
            Active
          </Button>
          <Button
            variant={statusFilter === 'paused' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatusFilter('paused')}
          >
            Paused
          </Button>
        </div>
        <div className="flex gap-2">
          <Button
            variant={typeFilter === 'all' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setTypeFilter('all')}
          >
            All Types
          </Button>
          <Button
            variant={typeFilter === 'income' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setTypeFilter('income')}
            className={typeFilter === 'income' ? 'text-success' : ''}
          >
            Income
          </Button>
          <Button
            variant={typeFilter === 'expense' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setTypeFilter('expense')}
            className={typeFilter === 'expense' ? 'text-destructive' : ''}
          >
            Expense
          </Button>
        </div>
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search rules..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Rules Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Recurring Rules ({filteredRules.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">Loading...</div>
          ) : filteredRules.length === 0 ? (
            <div className="text-center py-12">
              <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                {rules.length === 0
                  ? 'No recurring rules yet. Create your first one!'
                  : 'No rules match your filters.'}
              </p>
              {rules.length === 0 && (
                <Button onClick={handleCreate} className="mt-4">
                  <Plus className="mr-2 h-4 w-4" />
                  Create Rule
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b text-left text-sm text-muted-foreground">
                    <th className="pb-3 font-medium">Name</th>
                    <th className="pb-3 font-medium">Type</th>
                    <th className="pb-3 font-medium">Amount</th>
                    <th className="pb-3 font-medium">Frequency</th>
                    <th className="pb-3 font-medium">Next Run</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRules.map((rule) => (
                    <tr
                      key={rule.id}
                      className={`border-b last:border-0 ${!rule.isActive ? 'opacity-60' : ''}`}
                    >
                      <td className="py-4">
                        <div>
                          <p className="font-medium">{rule.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {rule.category?.name}
                          </p>
                        </div>
                      </td>
                      <td className="py-4">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${
                            rule.type === 'income'
                              ? 'bg-success/10 text-success dark:bg-success/20 dark:text-green-300'
                              : 'bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-red-300'
                          }`}
                        >
                          {rule.type}
                        </span>
                      </td>
                      <td className="py-4">
                        <span
                          className={`font-semibold ${
                            rule.type === 'income' ? 'text-success' : 'text-destructive'
                          }`}
                        >
                          {rule.type === 'income' ? '+' : '-'}
                          {formatCurrency(rule.amount)}
                        </span>
                      </td>
                      <td className="py-4">
                        <span className="capitalize">
                          {rule.interval > 1 ? `Every ${rule.interval} ` : ''}
                          {rule.frequency}
                        </span>
                        {rule.dayOfMonth && (
                          <span className="text-xs text-muted-foreground block">
                            Day {rule.dayOfMonth}
                          </span>
                        )}
                      </td>
                      <td className="py-4">
                        <div className="flex flex-col gap-1">
                          <span className="text-sm">{formatDate(rule.nextRunAt)}</span>
                          {rule.isActive && schedulerStatus?.isRunning && (
                            <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <Zap className="h-3 w-3" />
                              Auto-run
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${
                            rule.isActive
                              ? 'bg-success/10 text-success dark:bg-success/20 dark:text-emerald-300'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {rule.isActive ? 'Active' : 'Paused'}
                        </span>
                      </td>
                      <td className="py-4">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleEdit(rule)}
                            title="Edit"
                            aria-label={`Edit ${rule.name} rule`}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          {rule.isActive ? (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => pauseMutation.mutate(rule.id)}
                              disabled={pauseMutation.isPending}
                              title="Pause"
                              aria-label={`Pause ${rule.name} rule`}
                            >
                              <Pause className="h-4 w-4" />
                            </Button>
                          ) : (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => resumeMutation.mutate(rule.id)}
                              disabled={resumeMutation.isPending}
                              title="Resume"
                              aria-label={`Resume ${rule.name} rule`}
                            >
                              <Play className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setDeleteRule(rule)}
                            disabled={deleteMutation.isPending}
                            className={`text-destructive hover:text-destructive hover:bg-destructive/10 ${
                              deleteMutation.isPending ? 'opacity-50 cursor-not-allowed' : ''
                            }`}
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Form Dialog */}
      <RecurringForm
        open={showForm}
        onOpenChange={setShowForm}
        editingRule={editingRule}
        onSubmit={handleSubmit}
        isLoading={createMutation.isPending || updateMutation.isPending}
      />

      {/* Delete Confirmation Dialog */}
      {deleteRule && (
        <DeleteConfirmDialog
          open={!!deleteRule}
          onOpenChange={(open) => !open && setDeleteRule(null)}
          ruleName={deleteRule.name}
          onConfirm={handleDelete}
          isLoading={deleteMutation.isPending}
        />
      )}
    </div>
  );
}

// Helper function to estimate monthly amount based on frequency
function estimateMonthlyAmount(rule: RecurringRule): number {
  const amount = rule.amount;
  const interval = rule.interval || 1;
  
  switch (rule.frequency) {
    case 'daily':
      return (amount / interval) * 30;
    case 'weekly':
      return (amount / interval) * 4.33;
    case 'monthly':
      return amount / interval;
    case 'quarterly':
      return (amount / interval) / 3;
    case 'yearly':
      return (amount / interval) / 12;
    default:
      return amount;
  }
}

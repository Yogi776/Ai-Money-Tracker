'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageSpinner } from '@/components/ui/spinner';
import { ErrorState } from '@/components/ui/error-state';
import { Settings, Shield, Eye, EyeOff, Coins, PiggyBank, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Load privacy mode from backend
  const {
    data: privacyData,
    isError: privacyError,
    refetch: refetchPrivacy,
  } = useQuery({
    queryKey: ['privacy-mode'],
    queryFn: () => api.getPrivacyMode(),
  });

  const privacyMode = privacyData?.privacyMode || false;

  const togglePrivacyMutation = useMutation({
    mutationFn: (enabled: boolean) => api.togglePrivacyMode(enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['privacy-mode'] });
      toast({ title: 'Privacy setting updated' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update privacy', variant: 'destructive' });
    },
  });

  // Micro-savings rules
  const {
    data: savingsData,
    isLoading: savingsLoading,
    isError: savingsError,
    refetch: refetchSavings,
  } = useQuery({
    queryKey: queryKeys.microSavings.rules(),
    queryFn: () => api.getMicroSavingsRules(),
  });

  const createRuleMutation = useMutation({
    mutationFn: (data: { type: 'round_up' | 'percentage' | 'fixed'; roundTo?: number; percentage?: number; fixedAmount?: number }) =>
      api.createMicroSavingsRule(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.microSavings.all });
      toast({ title: 'Savings rule created' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to create rule', variant: 'destructive' });
    },
  });

  const toggleRuleMutation = useMutation({
    mutationFn: (id: string) => api.toggleMicroSavingsRule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.microSavings.all });
      toast({ title: 'Rule updated' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update rule', variant: 'destructive' });
    },
  });

  const deleteRuleMutation = useMutation({
    mutationFn: (id: string) => api.deleteMicroSavingsRule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.microSavings.all });
      toast({ title: 'Rule deleted' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to delete rule', variant: 'destructive' });
    },
  });

  const rules = savingsData?.rules || [];
  const totalSaved = savingsData?.totalSaved || 0;

  if (savingsLoading) {
    return <PageSpinner />;
  }

  if (savingsError || privacyError) {
    return (
      <ErrorState
        onRetry={() => {
          refetchSavings();
          refetchPrivacy();
        }}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your preferences, micro-savings, and privacy</p>
      </div>

      {/* Micro-Savings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <PiggyBank size={20} className="text-primary" /> Micro-Savings Rules
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 bg-primary/5 rounded-lg">
            <p className="text-sm text-muted-foreground">Total Saved</p>
            <p className="text-2xl font-bold text-primary">₹{totalSaved.toLocaleString()}</p>
          </div>

          {rules.map(rule => (
            <div key={rule.id} className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <p className="font-medium capitalize">
                  {rule.type === 'round_up' && `Round up to nearest ₹${rule.roundTo}`}
                  {rule.type === 'percentage' && `Save ${rule.percentage}% of each transaction`}
                  {rule.type === 'fixed' && `Save ₹${Number(rule.fixedAmount).toLocaleString()} per transaction`}
                </p>
                <p className="text-sm text-muted-foreground">Saved so far: ₹{Number(rule.totalSaved).toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toggleRuleMutation.mutate(rule.id)}
                >
                  {rule.isActive ? 'Active' : 'Paused'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  onClick={() => deleteRuleMutation.mutate(rule.id)}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            </div>
          ))}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => createRuleMutation.mutate({ type: 'round_up', roundTo: 10 })}
            >
              <Coins size={14} className="mr-2" /> Round to ₹10
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => createRuleMutation.mutate({ type: 'round_up', roundTo: 100 })}
            >
              <Coins size={14} className="mr-2" /> Round to ₹100
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => createRuleMutation.mutate({ type: 'percentage', percentage: 5 })}
            >
              <Coins size={14} className="mr-2" /> Save 5%
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Privacy Mode */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Shield size={20} className="text-primary" /> Privacy Mode
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              {privacyMode ? <EyeOff size={20} className="text-primary" /> : <Eye size={20} className="text-muted-foreground" />}
              <div>
                <p className="font-medium">Privacy Mode</p>
                <p className="text-sm text-muted-foreground">
                  {privacyMode
                    ? 'Amounts are hidden. AI logging is reduced.'
                    : 'Amounts are visible. All features enabled.'}
                </p>
              </div>
            </div>
            <Button
              variant={privacyMode ? 'default' : 'outline'}
              onClick={() => togglePrivacyMutation.mutate(!privacyMode)}
              disabled={togglePrivacyMutation.isPending}
            >
              {privacyMode ? 'Enabled' : 'Disabled'}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            When enabled, transaction amounts are masked in the UI (tap to reveal), AI response caching is disabled,
            and sensitive data logging is minimized.
          </p>
        </CardContent>
      </Card>

      {/* Onboarding */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Settings size={20} className="text-primary" /> Account
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" className="w-full justify-start" onClick={() => api.skipOnboarding()}>
            Skip Onboarding Tour
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

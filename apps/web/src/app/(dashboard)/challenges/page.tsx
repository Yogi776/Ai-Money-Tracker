'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, Challenge, CreateChallengeInput } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageSpinner } from '@/components/ui/spinner';
import { ErrorState } from '@/components/ui/error-state';
import { Trophy, Plus, Target, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function ChallengesPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<string>('active');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const { data: challengeData, isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.challenges.list(filter),
    queryFn: () => api.getChallenges(filter !== 'all' ? filter : undefined),
  });

  const { data: suggestions } = useQuery({
    queryKey: queryKeys.challenges.suggestions(),
    queryFn: () => api.getChallengeSuggestions(),
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateChallengeInput) => api.createChallenge(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.challenges.all });
      setShowForm(false);
      toast({ title: 'Challenge started!' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to start challenge', variant: 'destructive' });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.cancelChallenge(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.challenges.all });
      toast({ title: 'Challenge cancelled' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to cancel challenge', variant: 'destructive' });
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const errors: Record<string, string> = {};

    const targetAmount = fd.get('targetAmount') ? Number(fd.get('targetAmount')) : undefined;
    const days = Number(fd.get('days') || 30);

    if (targetAmount !== undefined && targetAmount <= 0) {
      errors.targetAmount = 'Target amount must be positive';
    }
    if (days < 1 || days > 365) {
      errors.days = 'Days must be between 1 and 365';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    const today = new Date();
    const endDate = new Date(today);
    endDate.setDate(today.getDate() + days);
    createMutation.mutate({
      type: fd.get('type') as string,
      title: fd.get('title') as string,
      description: fd.get('description') as string,
      targetAmount,
      startDate: today.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
    });
  };

  const challenges = challengeData?.challenges || [];
  const statusColor: Record<string, string> = {
    active: 'bg-info/10 text-info',
    completed: 'bg-success/10 text-success',
    failed: 'bg-destructive/10 text-destructive',
    cancelled: 'bg-muted text-muted-foreground',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Challenges</h1>
          <p className="text-muted-foreground mt-1">Set mini-goals and build better spending habits</p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus size={16} className="mr-2" /> New Challenge
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2">
        {['active', 'completed', 'all'].map(f => (
          <Button key={f} variant={filter === f ? 'default' : 'outline'} size="sm" onClick={() => setFilter(f)} className="capitalize">
            {f}
          </Button>
        ))}
      </div>

      {/* Suggestions */}
      {suggestions?.suggestions && suggestions.suggestions.length > 0 && filter === 'active' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles size={18} className="text-warning" /> Suggested Challenges
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {suggestions.suggestions.map((s, i) => (
                <div key={i} className="p-3 border rounded-lg hover:bg-accent/50 transition-colors">
                  <p className="font-medium text-sm">{s.title}</p>
                  <p className="text-xs text-muted-foreground mt-1">{s.description}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => {
                      const today = new Date();
                      const end = new Date(today);
                      end.setDate(today.getDate() + s.suggestedDays);
                      createMutation.mutate({
                        type: s.type,
                        title: s.title,
                        description: s.description,
                        targetAmount: s.targetAmount,
                        categoryId: s.categoryId,
                        startDate: today.toISOString().split('T')[0],
                        endDate: end.toISOString().split('T')[0],
                      });
                    }}
                  >
                    Start Challenge
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Challenge List */}
      {isLoading ? (
        <PageSpinner />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : challenges.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Trophy size={48} className="mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Challenges Yet</h3>
            <p className="text-muted-foreground mb-4">Start a challenge to build better financial habits.</p>
            <Button onClick={() => setShowForm(true)}>
              <Plus size={16} className="mr-2" /> Create Your First Challenge
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {challenges.map((c: Challenge) => (
            <Card key={c.id}>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Target size={16} className="text-primary" />
                      <h3 className="font-semibold">{c.title}</h3>
                    </div>
                    <p className="text-sm text-muted-foreground">{c.description}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor[c.status] || statusColor.active}`}>
                    {c.status}
                  </span>
                </div>
                {/* Progress Bar */}
                <div className="mt-3">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-muted-foreground">Progress</span>
                    <span className="font-medium">{Math.round(Number(c.progress))}%</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2.5">
                    <div
                      className={`h-2.5 rounded-full transition-all ${
                        Number(c.progress) >= 100 ? 'bg-success' : 'bg-primary'
                      }`}
                      style={{ width: `${Math.min(100, Number(c.progress))}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between mt-3 text-xs text-muted-foreground">
                  <span>{new Date(c.startDate).toLocaleDateString()} - {new Date(c.endDate).toLocaleDateString()}</span>
                  {c.status === 'active' && (
                    <Button variant="ghost" size="sm" className="text-destructive text-xs" onClick={() => cancelMutation.mutate(c.id)}>
                      Cancel
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Form Modal */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Challenge</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <Input name="title" placeholder="Challenge title" required />
            <Input name="description" placeholder="Description (optional)" />
            <select name="type" className="w-full border rounded-md px-3 py-2 text-sm" required>
              <option value="reduce_category">Reduce Category Spending</option>
              <option value="no_spend">No-Spend Challenge</option>
              <option value="savings_boost">Savings Boost</option>
              <option value="custom">Custom</option>
            </select>
            <div>
              <Input name="targetAmount" type="number" placeholder="Target Amount (optional)" />
              {formErrors.targetAmount && <p className="text-sm text-red-500 mt-1">{formErrors.targetAmount}</p>}
            </div>
            <div>
              <Input name="days" type="number" defaultValue="30" placeholder="Duration (days)" required />
              {formErrors.days && <p className="text-sm text-red-500 mt-1">{formErrors.days}</p>}
            </div>
            <Button type="submit" className="w-full" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Start Challenge'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

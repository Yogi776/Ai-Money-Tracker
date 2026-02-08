'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, Household } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { PageSpinner } from '@/components/ui/spinner';
import { ErrorState } from '@/components/ui/error-state';
import { Users, Plus, UserPlus, Crown, Shield, Eye, User, Copy, Target, Wallet } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const roleIcons: Record<string, React.ReactNode> = {
  owner: <Crown size={14} className="text-warning" />,
  admin: <Shield size={14} className="text-info" />,
  member: <User size={14} className="text-success" />,
  viewer: <Eye size={14} className="text-muted-foreground" />,
};

export default function FamilyPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [showCreate, setShowCreate] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [showJoin, setShowJoin] = useState(false);
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);

  // Budget form state
  const [budgetName, setBudgetName] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');

  // Goal form state
  const [goalName, setGoalName] = useState('');
  const [goalAmount, setGoalAmount] = useState('');

  const {
    data: householdData,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.household.current(),
    queryFn: () => api.getHousehold(),
  });

  const createMutation = useMutation({
    mutationFn: (name: string) => api.createHousehold(name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.household.all });
      setShowCreate(false);
      toast({ title: 'Household created!' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to create household', variant: 'destructive' });
    },
  });

  const inviteMutation = useMutation({
    mutationFn: (data: { householdId: string; email: string; role?: string }) =>
      api.inviteToHousehold(data.householdId, data.email, data.role),
    onSuccess: (data) => {
      setInviteToken(data.invite.token);
      setShowInvite(false);
      toast({ title: 'Invitation sent' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to invite member', variant: 'destructive' });
    },
  });

  const joinMutation = useMutation({
    mutationFn: (token: string) => api.acceptHouseholdInvite(token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.household.all });
      setShowJoin(false);
      toast({ title: 'Joined household!' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to join household', variant: 'destructive' });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (data: { householdId: string; memberId: string }) =>
      api.removeHouseholdMember(data.householdId, data.memberId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.household.all });
      toast({ title: 'Member removed' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to remove member', variant: 'destructive' });
    },
  });

  const createBudgetMutation = useMutation({
    mutationFn: (data: { householdId: string; name: string; amountLimit: number }) =>
      api.createSharedBudget(data.householdId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.household.all });
      setShowBudgetForm(false);
      setBudgetName('');
      setBudgetAmount('');
      toast({ title: 'Family budget created' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to create budget', variant: 'destructive' });
    },
  });

  const createGoalMutation = useMutation({
    mutationFn: (data: { householdId: string; name: string; targetAmount: number }) =>
      api.createSharedGoal(data.householdId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.household.all });
      setShowGoalForm(false);
      setGoalName('');
      setGoalAmount('');
      toast({ title: 'Family goal created' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to create goal', variant: 'destructive' });
    },
  });

  if (isLoading) {
    return <PageSpinner />;
  }

  if (isError) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  const household = householdData?.household;

  // No household yet
  if (!household) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Family & Shared Finances</h1>
          <p className="text-muted-foreground mt-1">Manage budgets and goals together with your family</p>
        </div>
        <Card>
          <CardContent className="py-12 text-center">
            <Users size={56} className="mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Household Yet</h3>
            <p className="text-muted-foreground mb-6">Create a household to share budgets and goals with your family, or join one with an invite code.</p>
            <div className="flex items-center justify-center gap-3">
              <Button onClick={() => setShowCreate(true)}>
                <Plus size={16} className="mr-2" /> Create Household
              </Button>
              <Button variant="outline" onClick={() => setShowJoin(true)}>
                <UserPlus size={16} className="mr-2" /> Join with Code
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Create Dialog */}
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Household</DialogTitle>
              <DialogDescription>
                Give your household a name to get started.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                createMutation.mutate(fd.get('name') as string);
              }}
              className="space-y-3"
            >
              <Input name="name" placeholder="Household name (e.g., 'Khangode Family')" required />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  Create
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Join Dialog */}
        <Dialog open={showJoin} onOpenChange={setShowJoin}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Join Household</DialogTitle>
              <DialogDescription>
                Paste the invite code shared by your family member.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                joinMutation.mutate(fd.get('token') as string);
              }}
              className="space-y-3"
            >
              <Input name="token" placeholder="Paste invite code" required />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowJoin(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={joinMutation.isPending}>
                  Join
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // Has household
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{household.name}</h1>
          <p className="text-muted-foreground mt-1">{household.members.length} member(s)</p>
        </div>
        <Button variant="outline" onClick={() => setShowInvite(true)}>
          <UserPlus size={16} className="mr-2" /> Invite Member
        </Button>
      </div>

      {/* Invite Token Display */}
      {inviteToken && (
        <Card className="bg-success/10 border-success/30">
          <CardContent className="py-4">
            <p className="text-sm font-medium text-success mb-2">Invite code created! Share this with your family member:</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-background p-2 rounded border text-xs break-all">{inviteToken}</code>
              <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(inviteToken); }}>
                <Copy size={14} />
              </Button>
            </div>
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => setInviteToken(null)}>Dismiss</Button>
          </CardContent>
        </Card>
      )}

      {/* Members */}
      <Card>
        <CardHeader><CardTitle className="text-lg">Members</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-3">
            {household.members.map(m => (
              <div key={m.id} className="flex items-center justify-between py-2 border-b last:border-0">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                    <User size={16} className="text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{m.user.email}</p>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground capitalize">
                      {roleIcons[m.role]} {m.role}
                    </div>
                  </div>
                </div>
                {m.role !== 'owner' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    onClick={() => removeMutation.mutate({ householdId: household.id, memberId: m.userId })}
                  >
                    Remove
                  </Button>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Shared Budgets */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2"><Wallet size={18} /> Shared Budgets</CardTitle>
            <Button size="sm" variant="outline" onClick={() => setShowBudgetForm(true)}>
              <Plus size={14} className="mr-1" /> Add
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {household.sharedBudgets.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No shared budgets yet</p>
          ) : (
            <div className="space-y-3">
              {household.sharedBudgets.map(b => (
                <div key={b.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <span className="font-medium">{b.name}</span>
                  <span className="text-sm text-muted-foreground">₹{Number(b.amountLimit).toLocaleString()}/{b.period}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Shared Goals */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2"><Target size={18} /> Shared Goals</CardTitle>
            <Button size="sm" variant="outline" onClick={() => setShowGoalForm(true)}>
              <Plus size={14} className="mr-1" /> Add
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {household.sharedGoals.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No shared goals yet</p>
          ) : (
            <div className="space-y-3">
              {household.sharedGoals.map(g => {
                const pct = Number(g.targetAmount) > 0 ? Math.round((Number(g.currentAmount) / Number(g.targetAmount)) * 100) : 0;
                return (
                  <div key={g.id} className="py-2 border-b last:border-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium">{g.name}</span>
                      <span className="text-sm text-muted-foreground">₹{Number(g.currentAmount).toLocaleString()} / ₹{Number(g.targetAmount).toLocaleString()}</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invite Member Dialog */}
      <Dialog open={showInvite} onOpenChange={setShowInvite}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite Member</DialogTitle>
            <DialogDescription>
              Send an invite to a family member by email.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              inviteMutation.mutate({
                householdId: household.id,
                email: fd.get('email') as string,
                role: fd.get('role') as string,
              });
            }}
            className="space-y-3"
          >
            <Input name="email" type="email" placeholder="Member's email" required />
            <select name="role" className="w-full border rounded-md px-3 py-2 text-sm bg-background">
              <option value="member">Member (can view & contribute)</option>
              <option value="admin">Admin (can edit budgets/goals)</option>
              <option value="viewer">Viewer (read-only)</option>
            </select>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowInvite(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={inviteMutation.isPending}>
                Send Invite
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Budget Dialog */}
      <Dialog open={showBudgetForm} onOpenChange={(open) => {
        setShowBudgetForm(open);
        if (!open) { setBudgetName(''); setBudgetAmount(''); }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Shared Budget</DialogTitle>
            <DialogDescription>
              Create a monthly budget that your household members can track together.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (budgetName && budgetAmount) {
                createBudgetMutation.mutate({
                  householdId: household.id,
                  name: budgetName,
                  amountLimit: Number(budgetAmount),
                });
              }
            }}
            className="space-y-3"
          >
            <div>
              <label className="text-sm font-medium mb-1 block">Budget Name</label>
              <Input
                value={budgetName}
                onChange={(e) => setBudgetName(e.target.value)}
                placeholder="e.g., Groceries, Utilities"
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Monthly Limit (₹)</label>
              <Input
                type="number"
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
                placeholder="e.g., 10000"
                min="1"
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowBudgetForm(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createBudgetMutation.isPending}>
                Create Budget
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Goal Dialog */}
      <Dialog open={showGoalForm} onOpenChange={(open) => {
        setShowGoalForm(open);
        if (!open) { setGoalName(''); setGoalAmount(''); }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Shared Goal</DialogTitle>
            <DialogDescription>
              Set a savings goal for your household to work towards together.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (goalName && goalAmount) {
                createGoalMutation.mutate({
                  householdId: household.id,
                  name: goalName,
                  targetAmount: Number(goalAmount),
                });
              }
            }}
            className="space-y-3"
          >
            <div>
              <label className="text-sm font-medium mb-1 block">Goal Name</label>
              <Input
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                placeholder="e.g., Vacation Fund, Emergency Fund"
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Target Amount (₹)</label>
              <Input
                type="number"
                value={goalAmount}
                onChange={(e) => setGoalAmount(e.target.value)}
                placeholder="e.g., 50000"
                min="1"
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowGoalForm(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createGoalMutation.isPending}>
                Create Goal
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

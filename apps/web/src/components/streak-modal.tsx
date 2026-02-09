'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, StreakStatus, Milestone } from '@/lib/api';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { Button } from '@/components/ui/button';
import {
  Flame,
  Hourglass,
  Trophy,
  Calendar,
  TrendingUp,
  Snowflake,
  RotateCcw,
  CheckCircle,
  Lock,
  Clock,
} from 'lucide-react';

interface StreakModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function StreakModal({ open, onOpenChange }: StreakModalProps) {
  const queryClient = useQueryClient();

  const { data: streakStatus, isLoading } = useQuery({
    queryKey: ['streak-status'],
    queryFn: () => api.getStreakStatus(),
    enabled: open,
  });

  const freezeMutation = useMutation({
    mutationFn: () => api.useStreakFreeze(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['streak-status'] });
    },
  });

  const restoreMutation = useMutation({
    mutationFn: () => api.restoreStreak(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['streak-status'] });
      queryClient.invalidateQueries({ queryKey: ['user-streak'] });
    },
  });

  const [resetCountdown, setResetCountdown] = useState('');

  useEffect(() => {
    if (!open) return;

    function calc() {
      const now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const diff = tomorrow.getTime() - now.getTime();
      const h = Math.floor(diff / (1000 * 60 * 60));
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diff % (1000 * 60)) / 1000);
      setResetCountdown(
        `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      );
    }
    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, [open]);

  if (isLoading || !streakStatus) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <VisuallyHidden.Root>
            <DialogTitle>Loading streak</DialogTitle>
          </VisuallyHidden.Root>
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const { milestone, allMilestones } = streakStatus;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-500" />
            Your Streak
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Main Streak Display */}
          <div className="text-center py-6">
            <div className="relative inline-block">
              <div className="absolute inset-0 bg-orange-500/20 rounded-full blur-2xl" />
              <div className="relative">
                <div className="text-6xl font-bold text-orange-500">
                  {streakStatus.currentStreak}
                </div>
                <p className="text-sm text-muted-foreground mt-1">Day Streak</p>
              </div>
            </div>

            {/* Milestone Badge */}
            {milestone?.current && (
              <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-yellow-100 to-orange-100 dark:from-yellow-900/30 dark:to-orange-900/30 rounded-full">
                <span className="text-xl">{milestone.current.icon}</span>
                <span className="font-medium">{milestone.current.name}</span>
              </div>
            )}
          </div>

          {/* Daily Reset Countdown */}
          <div className="flex items-center justify-center gap-3 px-4 py-3 bg-muted/50 rounded-lg">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Resets at midnight</p>
              <p className="text-lg font-mono font-semibold tabular-nums tracking-wider">
                {resetCountdown}
              </p>
            </div>
          </div>

          {/* Expiry Warning */}
          {streakStatus.isExpiring && (
            <div className={`border rounded-lg p-4 text-center ${
              streakStatus.hoursUntilExpiry < 6
                ? 'bg-red-100 dark:bg-red-900/30 border-red-200 dark:border-red-800'
                : 'bg-yellow-100 dark:bg-yellow-900/30 border-yellow-200 dark:border-yellow-800'
            }`}>
              <Hourglass className={`h-6 w-6 mx-auto mb-2 ${
                streakStatus.hoursUntilExpiry < 6
                  ? 'text-red-600 animate-bounce'
                  : 'text-yellow-600'
              }`} />
              <p className={`font-medium ${
                streakStatus.hoursUntilExpiry < 6
                  ? 'text-red-800 dark:text-red-200'
                  : 'text-yellow-800 dark:text-yellow-200'
              }`}>
                Streak expiring in {streakStatus.hoursUntilExpiry}h {streakStatus.minutesUntilExpiry ?? 0}m
              </p>
              <p className={`text-sm mt-1 ${
                streakStatus.hoursUntilExpiry < 6
                  ? 'text-red-700 dark:text-red-300'
                  : 'text-yellow-700 dark:text-yellow-300'
              }`}>
                Add a transaction to keep your streak alive
              </p>
            </div>
          )}

          {/* Streak Restore Option */}
          {streakStatus.canRestore && (
            <div className="bg-green-100 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg p-4">
              <div className="flex items-center gap-3">
                <RotateCcw className="h-5 w-5 text-green-600" />
                <div className="flex-1">
                  <p className="font-medium text-green-800 dark:text-green-200">
                    Restore Your Streak!
                  </p>
                  <p className="text-sm text-green-700 dark:text-green-300">
                    You lost a {streakStatus.previousStreak}-day streak. Restore it now!
                  </p>
                  <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                    {streakStatus.monthlyRestoresRemaining}/{streakStatus.maxMonthlyRestores} restores left this month
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => restoreMutation.mutate()}
                  disabled={restoreMutation.isPending}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {restoreMutation.isPending ? 'Restoring...' : 'Restore'}
                </Button>
              </div>
            </div>
          )}

          {/* Monthly Restore Limit Reached */}
          {streakStatus.previousStreak > 0 && 
           streakStatus.streakLostAt && 
           streakStatus.monthlyRestoresRemaining === 0 && (
            <div className="bg-red-100 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <div className="flex items-center gap-3">
                <Lock className="h-5 w-5 text-red-600" />
                <div className="flex-1">
                  <p className="font-medium text-red-800 dark:text-red-200">
                    Monthly Restore Limit Reached
                  </p>
                  <p className="text-sm text-red-700 dark:text-red-300">
                    You&apos;ve used all {streakStatus.maxMonthlyRestores} restores this month. Resets next month.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <Trophy className="h-4 w-4 mx-auto mb-1 text-yellow-500" />
              <div className="text-lg font-semibold">{streakStatus.longestStreak}</div>
              <p className="text-xs text-muted-foreground">Best Streak</p>
            </div>
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <TrendingUp className="h-4 w-4 mx-auto mb-1 text-blue-500" />
              <div className="text-lg font-semibold">{streakStatus.totalTransactions}</div>
              <p className="text-xs text-muted-foreground">Transactions</p>
            </div>
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <Calendar className="h-4 w-4 mx-auto mb-1 text-green-500" />
              <div className="text-lg font-semibold">
                {streakStatus.lastActivityDate
                  ? new Date(streakStatus.lastActivityDate).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })
                  : '-'}
              </div>
              <p className="text-xs text-muted-foreground">Last Active</p>
            </div>
          </div>

          {/* Streak Freeze */}
          <div className="border rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                  <Snowflake className="h-5 w-5 text-blue-500" />
                </div>
                <div>
                  <p className="font-medium">Streak Freeze</p>
                  <p className="text-xs text-muted-foreground">
                    {streakStatus.streakFreezeAvailable > 0
                      ? `${streakStatus.streakFreezeAvailable} freeze available`
                      : 'Resets weekly'}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => freezeMutation.mutate()}
                disabled={
                  !streakStatus.canUseFreeze ||
                  freezeMutation.isPending ||
                  streakStatus.currentStreak === 0
                }
              >
                {freezeMutation.isPending ? (
                  'Using...'
                ) : streakStatus.streakFreezeAvailable > 0 ? (
                  'Use Freeze'
                ) : (
                  <Lock className="h-4 w-4" />
                )}
              </Button>
            </div>
            {streakStatus.streakFreezeUsedAt && (
              <p className="text-xs text-muted-foreground mt-2">
                Last used:{' '}
                {new Date(streakStatus.streakFreezeUsedAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })}
              </p>
            )}
          </div>

          {/* Milestones Progress */}
          <div>
            <h4 className="font-medium mb-3">Milestones</h4>
            <div className="space-y-2">
              {allMilestones.map((m: Milestone) => {
                const achieved = streakStatus.currentStreak >= m.days;
                const isNext = milestone?.next?.days === m.days;
                const progress = achieved
                  ? 100
                  : Math.min(100, (streakStatus.currentStreak / m.days) * 100);

                return (
                  <div
                    key={m.days}
                    className={`flex items-center gap-3 p-2 rounded-lg ${
                      achieved
                        ? 'bg-green-50 dark:bg-green-900/20'
                        : isNext
                        ? 'bg-orange-50 dark:bg-orange-900/20'
                        : 'bg-muted/30'
                    }`}
                  >
                    <div className="text-xl w-8 text-center">
                      {achieved ? (
                        <CheckCircle className="h-5 w-5 text-green-500 mx-auto" />
                      ) : (
                        <span className="opacity-50">{m.icon}</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-sm font-medium ${achieved ? '' : 'text-muted-foreground'}`}>
                          {m.name}
                        </span>
                        <span className="text-xs text-muted-foreground">{m.days} days</span>
                      </div>
                      <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            achieved ? 'bg-green-500' : 'bg-orange-500'
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Next Milestone */}
          {milestone?.next && (
            <div className="text-center text-sm text-muted-foreground pt-2 border-t">
              <p>
                {milestone.daysToNext} more days to unlock{' '}
                <span className="font-medium">{milestone.next.name}</span>{' '}
                {milestone.next.icon}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

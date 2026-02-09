'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, StreakStatus } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Flame, Trophy, Calendar, TrendingUp, Hourglass, Snowflake, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { StreakModal } from './streak-modal';

interface StreakWidgetProps {
  compact?: boolean;
}

export function StreakWidget({ compact = false }: StreakWidgetProps) {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);

  const { data: streakStatus, isLoading } = useQuery({
    queryKey: ['streak-status'],
    queryFn: () => api.getStreakStatus(),
    // Note: Polling is handled by layout.tsx to avoid duplicate requests
    staleTime: 30000, // 30 seconds - use cached data from layout's polling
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
    },
  });

  if (isLoading) {
    return (
      <Card className={compact ? 'bg-gradient-to-br from-orange-50 to-red-50 dark:from-orange-950/20 dark:to-red-950/20' : ''}>
        <CardContent className={compact ? 'p-4' : 'pt-6'}>
          <div className="animate-pulse flex items-center gap-3">
            <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-20" />
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-16" />
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (compact) {
    return (
      <>
        <Card
          className={`cursor-pointer transition-all hover:shadow-md ${
            streakStatus?.isExpiring
              ? 'bg-gradient-to-br from-yellow-50 to-orange-50 dark:from-yellow-950/20 dark:to-orange-950/20 border-yellow-300 dark:border-yellow-700'
              : 'bg-gradient-to-br from-orange-50 to-red-50 dark:from-orange-950/20 dark:to-red-950/20 border-orange-200 dark:border-orange-800'
          }`}
          onClick={() => setModalOpen(true)}
        >
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-full ${streakStatus?.isExpiring ? 'bg-yellow-500/20' : 'bg-orange-500/20'}`}>
                {streakStatus?.isExpiring ? (
                  <Hourglass className="h-6 w-6 text-yellow-500 animate-pulse" />
                ) : (
                  <Flame className="h-6 w-6 text-orange-500" />
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-bold text-orange-600">{streakStatus?.currentStreak || 0}</span>
                  <span className="text-sm text-muted-foreground">day streak</span>
                  {streakStatus?.milestone?.current?.special && (
                    <span className="ml-1">{streakStatus.milestone.current.icon}</span>
                  )}
                </div>
                {streakStatus?.isExpiring ? (
                  <p className="text-xs text-yellow-600 dark:text-yellow-400 font-medium">
                    Expires in {streakStatus.hoursUntilExpiry}h!
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Best: {streakStatus?.longestStreak || 0} days
                  </p>
                )}
              </div>
              {streakStatus?.canRestore && (
                <span className="w-3 h-3 bg-green-500 rounded-full animate-pulse" />
              )}
            </div>
          </CardContent>
        </Card>
        <StreakModal open={modalOpen} onOpenChange={setModalOpen} />
      </>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2 cursor-pointer" onClick={() => setModalOpen(true)}>
            <Flame className="h-5 w-5 text-orange-500" />
            Your Streak
            {streakStatus?.milestone?.current?.special && (
              <span className="ml-auto text-xl">{streakStatus.milestone.current.icon}</span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Expiry Warning */}
          {streakStatus?.isExpiring && (
            <div className="bg-yellow-100 dark:bg-yellow-900/30 rounded-lg p-3 text-center">
              <Hourglass className="h-5 w-5 text-yellow-500 mx-auto mb-1 animate-bounce" />
              <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                Streak expiring in {streakStatus.hoursUntilExpiry}h!
              </p>
              <p className="text-xs text-yellow-700 dark:text-yellow-300">
                Add a transaction to keep it alive
              </p>
            </div>
          )}

          {/* Restore Option */}
          {streakStatus?.canRestore && (
            <div className="bg-green-100 dark:bg-green-900/30 rounded-lg p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RotateCcw className="h-4 w-4 text-green-600" />
                  <span className="text-sm font-medium text-green-800 dark:text-green-200">
                    Restore {streakStatus.previousStreak}-day streak?
                  </span>
                </div>
                <Button
                  size="sm"
                  onClick={() => restoreMutation.mutate()}
                  disabled={restoreMutation.isPending}
                  className="bg-green-600 hover:bg-green-700 h-7 px-2 text-xs"
                >
                  {restoreMutation.isPending ? '...' : 'Restore'}
                </Button>
              </div>
            </div>
          )}

          {/* Current Streak */}
          <div className="flex items-center justify-center py-4 cursor-pointer" onClick={() => setModalOpen(true)}>
            <div className="text-center">
              <div className="relative">
                <div className="absolute inset-0 bg-orange-500/20 rounded-full blur-xl" />
                <div className="relative text-5xl font-bold text-orange-500">
                  {streakStatus?.currentStreak || 0}
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-2">Day Streak</p>
              {streakStatus?.milestone?.current && (
                <p className="text-xs font-medium text-orange-600 mt-1">
                  {streakStatus.milestone.current.name}
                </p>
              )}
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 bg-muted/50 rounded-lg">
              <Trophy className="h-4 w-4 mx-auto mb-1 text-yellow-500" />
              <div className="text-lg font-semibold">{streakStatus?.longestStreak || 0}</div>
              <p className="text-xs text-muted-foreground">Best Streak</p>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg">
              <TrendingUp className="h-4 w-4 mx-auto mb-1 text-blue-500" />
              <div className="text-lg font-semibold">{streakStatus?.totalTransactions || 0}</div>
              <p className="text-xs text-muted-foreground">Transactions</p>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg">
              <Calendar className="h-4 w-4 mx-auto mb-1 text-green-500" />
              <div className="text-lg font-semibold">
                {streakStatus?.lastActivityDate
                  ? new Date(streakStatus.lastActivityDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                  : '-'}
              </div>
              <p className="text-xs text-muted-foreground">Last Active</p>
            </div>
          </div>

          {/* Streak Freeze */}
          <div className="flex items-center justify-between p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <div className="flex items-center gap-2">
              <Snowflake className="h-4 w-4 text-blue-500" />
              <span className="text-sm">
                {streakStatus?.streakFreezeAvailable || 0} freeze available
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => freezeMutation.mutate()}
              disabled={
                !streakStatus?.canUseFreeze ||
                freezeMutation.isPending ||
                (streakStatus?.currentStreak || 0) === 0
              }
            >
              {freezeMutation.isPending ? '...' : 'Use'}
            </Button>
          </div>

          {/* Next Milestone Progress */}
          {streakStatus?.milestone?.next && (
            <div className="pt-2 border-t">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">Next milestone</span>
                <span className="text-xs font-medium">
                  {streakStatus.milestone.next.name} {streakStatus.milestone.next.icon}
                </span>
              </div>
              <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-400 to-red-500 transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      ((streakStatus.currentStreak || 0) /
                        streakStatus.milestone.next.days) *
                        100
                    )}%`,
                  }}
                />
              </div>
              <p className="text-xs text-center text-muted-foreground mt-1">
                {streakStatus.milestone.daysToNext} more days
              </p>
            </div>
          )}
        </CardContent>
      </Card>
      <StreakModal open={modalOpen} onOpenChange={setModalOpen} />
    </>
  );
}

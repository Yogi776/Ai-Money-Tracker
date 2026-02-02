'use client';

import { useQuery } from '@tanstack/react-query';
import { api, Badge, UserBadge } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Award, Lock } from 'lucide-react';

interface BadgeShowcaseProps {
  compact?: boolean;
}

export function BadgeShowcase({ compact = false }: BadgeShowcaseProps) {
  const { data: userBadgesData, isLoading: loadingUserBadges } = useQuery({
    queryKey: ['user-badges'],
    queryFn: () => api.getUserBadges(),
  });

  const { data: allBadgesData, isLoading: loadingAllBadges } = useQuery({
    queryKey: ['all-badges'],
    queryFn: () => api.getAllBadges(),
  });

  const isLoading = loadingUserBadges || loadingAllBadges;
  const earnedBadgeIds = new Set(userBadgesData?.badges?.map((ub: UserBadge) => ub.badgeId) || []);
  const allBadges = allBadgesData?.badges || [];

  if (isLoading) {
    return (
      <Card>
        <CardContent className={compact ? 'p-4' : 'pt-6'}>
          <div className="animate-pulse flex gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="w-12 h-12 bg-gray-200 dark:bg-gray-700 rounded-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const earnedBadges = userBadgesData?.badges || [];

  if (compact) {
    // Show only earned badges in a row
    return (
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-yellow-500" />
              <span className="text-sm font-medium">Badges</span>
            </div>
            <span className="text-xs text-muted-foreground">
              {earnedBadges.length}/{allBadges.length}
            </span>
          </div>
          <div className="flex gap-2 flex-wrap">
            {earnedBadges.length > 0 ? (
              earnedBadges.slice(0, 6).map((ub: UserBadge) => (
                <div
                  key={ub.id}
                  className="w-10 h-10 rounded-full bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center text-lg"
                  title={ub.badge.name}
                >
                  {ub.badge.icon}
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">No badges yet. Keep tracking!</p>
            )}
            {earnedBadges.length > 6 && (
              <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-xs font-medium">
                +{earnedBadges.length - 6}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Award className="h-5 w-5 text-yellow-500" />
          Badges
          <span className="ml-auto text-sm font-normal text-muted-foreground">
            {earnedBadges.length}/{allBadges.length} earned
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-4 gap-3">
          {allBadges.map((badge: Badge) => {
            const isEarned = earnedBadgeIds.has(badge.id);
            const userBadge = earnedBadges.find((ub: UserBadge) => ub.badgeId === badge.id);

            return (
              <div
                key={badge.id}
                className={`relative flex flex-col items-center p-3 rounded-lg text-center ${
                  isEarned
                    ? 'bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800'
                    : 'bg-gray-50 dark:bg-gray-800/50 opacity-50'
                }`}
                title={badge.description || badge.name}
              >
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl mb-2 ${
                    isEarned
                      ? 'bg-yellow-100 dark:bg-yellow-900/50'
                      : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  {isEarned ? badge.icon : <Lock className="h-5 w-5 text-gray-400" />}
                </div>
                <span className={`text-xs font-medium ${isEarned ? '' : 'text-muted-foreground'}`}>
                  {badge.name}
                </span>
                {isEarned && userBadge && (
                  <span className="text-[10px] text-muted-foreground mt-1">
                    {new Date(userBadge.earnedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {allBadges.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            <Award className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No badges available yet.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

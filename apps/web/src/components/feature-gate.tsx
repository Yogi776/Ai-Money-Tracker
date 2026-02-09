'use client';

import { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Lock, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

type Tier = 'free' | 'pro' | 'premium';

const TIER_HIERARCHY: Record<Tier, number> = {
  free: 0,
  pro: 1,
  premium: 2,
};

interface FeatureGateProps {
  /** Minimum tier required to access this feature */
  requiredTier: Tier;
  /** Feature name shown in the upgrade prompt */
  featureName?: string;
  /** Content to render when user has access */
  children: ReactNode;
  /** Optional: render something custom when gated instead of default */
  fallback?: ReactNode;
}

/**
 * Wraps content that requires a specific tier. Shows upgrade CTA when user is
 * below the required tier; renders children normally when they have access.
 */
export function FeatureGate({ requiredTier, featureName, children, fallback }: FeatureGateProps) {
  const { data } = useQuery({
    queryKey: ['user-plan'],
    queryFn: async () => {
      try {
        const res = await api.getUserPlan();
        return res.plan?.tier || 'free';
      } catch {
        return 'free';
      }
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  const currentTier = (data || 'free') as Tier;
  const hasAccess = TIER_HIERARCHY[currentTier] >= TIER_HIERARCHY[requiredTier];

  if (hasAccess) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  return (
    <div className="relative rounded-xl border bg-card overflow-hidden">
      {/* Blurred preview */}
      <div className="blur-sm pointer-events-none opacity-50 p-6">
        {children}
      </div>

      {/* Overlay */}
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm">
        <div className="flex flex-col items-center gap-3 text-center px-6 max-w-sm">
          <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
            <Lock className="w-6 h-6 text-amber-600" />
          </div>
          <h3 className="font-semibold text-lg">
            {featureName ? `${featureName} requires ${requiredTier}` : `Upgrade to ${requiredTier}`}
          </h3>
          <p className="text-sm text-muted-foreground">
            Upgrade your plan to unlock this feature and many more.
          </p>
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors"
          >
            Upgrade Plan
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}

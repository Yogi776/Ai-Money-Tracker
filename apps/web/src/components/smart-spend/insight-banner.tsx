'use client';

import { Sparkles, X } from 'lucide-react';
import { useState } from 'react';

interface InsightBannerProps {
  insight: string | null;
}

export function InsightBanner({ insight }: InsightBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (!insight || dismissed) return null;

  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/10 text-sm">
      <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
      <p className="flex-1 text-muted-foreground">{insight}</p>
      <button
        onClick={() => setDismissed(true)}
        className="text-muted-foreground/50 hover:text-muted-foreground shrink-0"
        aria-label="Dismiss insight"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

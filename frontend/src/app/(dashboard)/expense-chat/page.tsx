'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function ExpenseChatPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/smart-tracker');
  }, [router]);

  return (
    <div className="flex items-center justify-center h-[calc(100vh-8rem)]">
      <p className="text-muted-foreground">Redirecting to Smart Tracker...</p>
    </div>
  );
}

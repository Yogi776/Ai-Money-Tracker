import { cn } from '@/lib/utils';

function Bone({ className }: { className?: string }) {
  return (
    <div className={cn('animate-pulse rounded-md bg-muted', className)} />
  );
}

export function CardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="border rounded-xl p-5 space-y-3">
          <Bone className="h-4 w-20" />
          <Bone className="h-8 w-32" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="border rounded-xl overflow-hidden">
      <div className="p-4 space-y-4">
        <div className="flex gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Bone key={i} className="h-4 flex-1" />
          ))}
        </div>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex gap-4">
            {[1, 2, 3, 4, 5].map((j) => (
              <Bone key={j} className="h-4 flex-1" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function GridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="border rounded-xl p-5 space-y-3">
          <Bone className="h-5 w-24" />
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-3/4" />
          <Bone className="h-2 w-full mt-2" />
        </div>
      ))}
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className="border rounded-xl p-6 space-y-4 max-w-2xl">
      <Bone className="h-6 w-40" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="space-y-2">
            <Bone className="h-4 w-20" />
            <Bone className="h-10 w-full" />
          </div>
        ))}
      </div>
      <Bone className="h-10 w-32" />
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Bone className="h-8 w-48" />
        <Bone className="h-4 w-72" />
      </div>
      <CardsSkeleton />
      <TableSkeleton />
    </div>
  );
}

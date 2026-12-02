import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export function Spinner({ size = 20, className }) {
  return <Loader2 size={size} className={cn('animate-spin text-primary', className)} />;
}

export function LoadingScreen({ label = 'Chargement…' }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-sm font-semibold text-muted">
      <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/20 bg-primary/5">
        <Loader2 className="animate-spin text-primary" size={26} />
      </span>
      {label}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-5">
      <div className="skeleton h-10 w-1/3" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="skeleton h-32" />
        ))}
      </div>
      <div className="skeleton h-72" />
    </div>
  );
}

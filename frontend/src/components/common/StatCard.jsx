import { cn } from '../../utils/cn.js';

export function StatCard({ icon: Icon, label, value, hint, tone = 'primary', className }) {
  const tones = {
    primary: 'bg-primary/12 text-primary',
    blue: 'bg-sky-400/12 text-sky-300',
    danger: 'bg-danger/12 text-danger',
    warning: 'bg-warning/12 text-warning',
    neutral: 'bg-white/8 text-white',
  };

  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-3xl border border-white/[0.06] bg-card/80 p-5 shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:border-white/10',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">{label}</p>
          <p className="mt-3 text-3xl font-extrabold leading-none tracking-tight text-white">{value}</p>
          {hint && <p className="mt-2 text-xs font-medium text-muted">{hint}</p>}
        </div>
        {Icon && (
          <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', tones[tone])}>
            <Icon size={20} />
          </span>
        )}
      </div>
      <div className="pointer-events-none absolute -bottom-14 -right-10 h-28 w-28 rounded-full bg-primary/5 blur-2xl transition group-hover:bg-primary/10" />
    </div>
  );
}

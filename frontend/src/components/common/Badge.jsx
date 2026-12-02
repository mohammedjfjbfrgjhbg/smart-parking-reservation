import { cn } from '../../utils/cn.js';
import { statusLabel, statusTone } from '../../utils/format.js';

export function Badge({ children, tone = 'default', className }) {
  const tones = {
    default: 'bg-white/8 text-muted',
    primary: 'bg-primary/15 text-primary',
    danger: 'bg-danger/15 text-danger',
    warning: 'bg-warning/15 text-warning',
    blue: 'bg-sky-400/15 text-sky-300',
  };
  return <span className={cn('badge', tones[tone], className)}>{children}</span>;
}

export function StatusBadge({ status, className }) {
  return (
    <span className={cn('badge', statusTone(status), className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {statusLabel(status)}
    </span>
  );
}

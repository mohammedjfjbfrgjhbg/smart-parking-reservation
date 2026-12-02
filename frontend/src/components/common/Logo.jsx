import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn.js';

export function Logo({ compact = false, to = '/', className }) {
  return (
    <Link to={to} className={cn('group inline-flex items-center gap-3', className)} aria-label="Smart Parking — accueil">
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-[#07140A] shadow-[0_10px_28px_-10px_rgba(117,247,121,.9)] transition-transform group-hover:scale-105">
        <span className="text-xl font-extrabold leading-none">P</span>
        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-[15px] font-extrabold tracking-tight text-white">
            Smart<span className="text-primary">Parking</span>
          </span>
          <span className="mt-1 text-[9px] font-bold uppercase tracking-[0.28em] text-muted">
            Reserve · Park · Relax
          </span>
        </span>
      )}
    </Link>
  );
}

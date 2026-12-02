import { Link } from 'react-router-dom';

export function EmptyState({ icon: Icon, title, description, actionLabel, actionTo, onAction, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 bg-surface/40 px-6 py-14 text-center ${className}`}>
      {Icon && (
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.05] text-muted">
          <Icon size={24} />
        </span>
      )}
      <h3 className="text-base font-bold text-white">{title}</h3>
      {description && <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{description}</p>}
      {actionLabel && actionTo && (
        <Link to={actionTo} className="btn-primary mt-6 text-xs">
          {actionLabel}
        </Link>
      )}
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="btn-primary mt-6 text-xs">
          {actionLabel}
        </button>
      )}
    </div>
  );
}

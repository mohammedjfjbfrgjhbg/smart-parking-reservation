import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../utils/cn.js';

const ToastContext = createContext(null);

const CONFIG = {
  success: {
    icon: CheckCircle2,
    title: 'Confirmation',
    bar: 'bg-primary',
    iconBox: 'bg-primary/15 text-primary border-primary/25',
    border: 'border-primary/25',
  },
  error: {
    icon: AlertCircle,
    title: 'Alerte',
    bar: 'bg-danger',
    iconBox: 'bg-danger/15 text-danger border-danger/25',
    border: 'border-danger/25',
  },
  info: {
    icon: Info,
    title: 'Smart Parking',
    bar: 'bg-sky-400',
    iconBox: 'bg-sky-400/15 text-sky-300 border-sky-400/25',
    border: 'border-white/15',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (message, type = 'info', duration = 4500) => {
      const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      setToasts((current) => [...current.slice(-2), { id, message, type }]);
      const timer = setTimeout(() => dismiss(id), duration);
      timers.current.set(id, timer);
      return id;
    },
    [dismiss],
  );

  const toast = useMemo(
    () => ({
      success: (message, duration) => push(message, 'success', duration),
      error: (message, duration) => push(message, 'error', duration),
      info: (message, duration) => push(message, 'info', duration),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[1000] flex flex-col items-center gap-2.5 px-4 sm:items-end sm:pr-6">
        {toasts.map((item) => {
          const style = CONFIG[item.type] || CONFIG.info;
          const Icon = style.icon;
          return (
            <div
              key={item.id}
              role="status"
              className={cn(
                'pointer-events-auto relative flex w-full max-w-sm animate-fade-up items-start gap-3 overflow-hidden rounded-2xl border bg-[#0E151C]/95 py-3.5 pl-4 pr-3.5 text-white shadow-[0_22px_55px_-14px_rgba(0,0,0,0.9)] backdrop-blur-xl',
                style.border,
              )}
            >
              <span className={cn('absolute inset-y-0 left-0 w-1', style.bar)} aria-hidden="true" />
              <span
                className={cn(
                  'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border',
                  style.iconBox,
                )}
              >
                <Icon size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/55">
                  {style.title}
                </p>
                <p className="mt-0.5 text-[13px] font-semibold leading-snug text-white/95">
                  {item.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="rounded-lg p-1 text-white/45 transition hover:bg-white/10 hover:text-white"
                aria-label="Fermer"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast doit être utilisé dans ToastProvider.');
  return context;
}

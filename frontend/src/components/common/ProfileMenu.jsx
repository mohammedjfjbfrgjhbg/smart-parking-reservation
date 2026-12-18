import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Settings, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { resolveImageUrl } from '../../utils/format.js';
import { cn } from '../../utils/cn.js';

export function Avatar({ user, src, size = 'md', className = '' }) {
  const initials = (user?.name || 'Utilisateur')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const dimensions =
    size === 'lg'
      ? 'h-16 w-16 text-base'
      : size === 'sm'
        ? 'h-9 w-9 text-[11px]'
        : 'h-10 w-10 text-xs';
  const rawSrc = src || user?.avatar || '';
  const resolvedSrc = rawSrc ? resolveImageUrl(rawSrc) : '';

  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-primary/35 bg-primary/12 font-extrabold text-primary',
        dimensions,
        className,
      )}
    >
      {resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={user?.name || 'Profile'}
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        initials
      )}
    </span>
  );
}

export function ProfileMenu({ align = 'right' }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onClick = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.03] p-1.5 pr-3 transition hover:border-white/15"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Avatar user={user} />
        <span className="hidden text-left sm:block">
          <span className="block max-w-[130px] truncate text-xs font-bold text-white">{user?.name}</span>
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
            {user?.role === 'admin' ? 'Administrateur' : 'Membre'}
          </span>
        </span>
      </button>

      {open && (
        <div
          className={cn(
            'absolute top-[calc(100%+10px)] z-50 w-60 animate-fade-up overflow-hidden rounded-2xl border border-white/10 bg-[#18212B] p-2 shadow-2xl',
            align === 'right' ? 'right-0' : 'left-0',
          )}
          role="menu"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-bold text-white">{user?.name}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted">{user?.email}</p>
          </div>
          <div className="my-1 h-px bg-white/[0.06]" />
          <Link
            to="/profile"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-muted transition hover:bg-white/5 hover:text-white"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            <UserRound size={15} /> Mon profil
          </Link>
          <Link
            to="/reservations"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-muted transition hover:bg-white/5 hover:text-white"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            <Settings size={15} /> Mes réservations
          </Link>
          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-muted transition hover:bg-white/5 hover:text-white"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              <ShieldCheck size={15} /> Administration
            </Link>
          )}
          <div className="my-1 h-px bg-white/[0.06]" />
          <button
            type="button"
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-danger transition hover:bg-danger/10"
            role="menuitem"
            onClick={handleLogout}
          >
            <LogOut size={15} /> Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}

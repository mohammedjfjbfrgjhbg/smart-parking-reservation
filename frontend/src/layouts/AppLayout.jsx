import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Clock3,
  Home,
  Map as MapIcon,
  ShieldCheck,
  Ticket,
  UserRound,
} from 'lucide-react';
import { Logo } from '../components/common/Logo.jsx';
import { Avatar } from '../components/common/ProfileMenu.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { parkingService } from '../services/parkingService.js';
import { cn } from '../utils/cn.js';

const navigation = [
  { to: '/app', label: 'Home', icon: Home, end: true },
  { to: '/map', label: 'Maps', icon: MapIcon },
  { to: '/active', label: 'Pass', icon: Ticket },
  { to: '/reservations', label: 'History', icon: Clock3 },
];

const mobileNavigation = [
  { to: '/app', label: 'Home', icon: Home, end: true },
  { to: '/map', label: 'Maps', icon: MapIcon },
  { to: '/active', label: 'Pass', icon: Ticket },
  { to: '/reservations', label: 'History', icon: Clock3 },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

export function AppLayout() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [parkingLogo, setParkingLogo] = useState('');

  const loadOwnLogo = useCallback(() => {
    if (user?.role !== 'admin') {
      setParkingLogo('');
      return;
    }
    parkingService
      .list({ mine: true })
      .then((list) => setParkingLogo(list?.[0]?.logo || ''))
      .catch(() => {});
  }, [user?.role]);

  useEffect(() => {
    loadOwnLogo();
  }, [loadOwnLogo]);

  useEffect(() => {
    const onCustomRefresh = () => loadOwnLogo();
    window.addEventListener('smartparking:logo-updated', onCustomRefresh);
    if (socket) socket.on('parking:updated', onCustomRefresh);
    return () => {
      window.removeEventListener('smartparking:logo-updated', onCustomRefresh);
      if (socket) socket.off('parking:updated', onCustomRefresh);
    };
  }, [socket, loadOwnLogo]);

  const avatarSrc = user?.avatar || parkingLogo || '';

  return (
    <div className="min-h-screen bg-[#0B0E11] text-white">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0B0E11]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[70px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-9">
          {/* Left: Hexagonal Neon-Green Logo + Casablanca Pill */}
          <div className="flex items-center gap-3">
            <Logo to="/app" />
            <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-[#131920] px-3 py-1.5 text-[11px] font-bold text-white/80 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Casablanca
            </span>
          </div>

          {/* Center: Sleek Horizontal Pill Nav + Circular Profile Logo Button right beside History */}
          <nav className="hidden items-center gap-1 rounded-2xl border border-white/[0.07] bg-[#131920]/90 p-1 md:flex">
            {navigation.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition-all',
                      isActive
                        ? 'bg-primary text-[#07140A] shadow-[0_6px_24px_-6px_rgba(117,247,121,0.8)]'
                        : 'text-muted hover:bg-white/[0.04] hover:text-white',
                    )
                  }
                >
                  <Icon size={15} />
                  {item.label}
                </NavLink>
              );
            })}

            {/* Divider + Circular Logo-Only Profile Link */}
            <span className="mx-1 h-5 w-px bg-white/10" aria-hidden="true" />
            <NavLink
              to="/profile"
              title="Mon Profil"
              aria-label="Mon Profil"
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-center rounded-full p-0.5 transition-all',
                  isActive
                    ? 'ring-2 ring-primary shadow-[0_0_20px_-2px_rgba(117,247,121,0.9)]'
                    : 'hover:ring-2 hover:ring-primary/50',
                )
              }
            >
              <Avatar user={user} src={avatarSrc} size="sm" />
            </NavLink>
          </nav>

          {/* Right: Admin Shortcut (if admin) + Mobile circular profile icon */}
          <div className="flex items-center gap-2.5">
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2 text-xs font-bold text-primary transition hover:bg-primary/20"
              >
                <ShieldCheck size={14} />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            )}

            <NavLink
              to="/profile"
              title="Mon Profil"
              aria-label="Mon Profil"
              className="flex items-center justify-center rounded-full md:hidden"
            >
              <Avatar user={user} src={avatarSrc} size="sm" />
            </NavLink>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-4 pb-24 pt-6 sm:px-7 lg:px-9 lg:pb-12">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#0D131A]/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {mobileNavigation.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold transition',
                    isActive ? 'text-primary' : 'text-muted',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={18} className={isActive ? 'text-primary' : 'text-muted'} />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

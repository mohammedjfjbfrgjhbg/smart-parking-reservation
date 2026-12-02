import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  Car,
  Compass,
  LayoutDashboard,
  Map,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { DateTime } from 'luxon';
import { Logo } from '../components/common/Logo.jsx';
import { ProfileMenu } from '../components/common/ProfileMenu.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { cn } from '../utils/cn.js';

const navigation = [
  { to: '/app', label: 'Vue d’ensemble', icon: LayoutDashboard, end: true },
  { to: '/parkings', label: 'Explorer', icon: Compass },
  { to: '/map', label: 'Carte', icon: Map },
  { to: '/reservations', label: 'Mes réservations', icon: CalendarDays },
  { to: '/profile', label: 'Mon profil', icon: UserRound },
];

const mobileNavigation = [
  { to: '/app', label: 'Accueil', icon: LayoutDashboard, end: true },
  { to: '/parkings', label: 'Explorer', icon: Compass },
  { to: '/map', label: 'Carte', icon: Map },
  { to: '/reservations', label: 'Réservations', icon: CalendarDays },
  { to: '/profile', label: 'Profil', icon: UserRound },
];

function NavItem({ item, onNavigate }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition-all',
          isActive
            ? 'bg-primary/[0.12] text-primary'
            : 'text-muted hover:bg-white/[0.04] hover:text-white',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute left-0 h-5 w-0.5 rounded-full bg-primary" />}
          <Icon size={18} className={isActive ? 'text-primary' : 'text-muted group-hover:text-white'} />
          {item.label}
        </>
      )}
    </NavLink>
  );
}

export function AppLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const current = navigation.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
  );

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r border-white/[0.06] bg-[#0D131A] px-4 py-5 lg:flex">
        <div className="px-2"><Logo /></div>

        <nav className="mt-9 flex flex-1 flex-col gap-1">
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-white/30">Navigation</p>
          {navigation.map((item) => <NavItem key={item.to} item={item} />)}
          {user?.role === 'admin' && (
            <>
              <div className="my-3 h-px bg-white/[0.06]" />
              <Link
                to="/admin"
                className="flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold text-sky-300/80 transition hover:bg-sky-400/10 hover:text-sky-300"
              >
                <ShieldCheck size={18} /> Console admin
              </Link>
            </>
          )}
        </nav>

        <Link
          to="/parkings"
          className="group relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/[0.16] via-primary/[0.05] to-transparent p-4"
        >
          <span className="absolute -right-5 -top-5 h-20 w-20 rounded-full bg-primary/10 blur-2xl transition group-hover:bg-primary/20" />
          <Sparkles size={18} className="text-primary" />
          <p className="mt-3 text-sm font-bold leading-snug text-white">Besoin d’une place maintenant ?</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">Trouvez une place libre en temps réel.</p>
          <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-primary">
            Voir les parkings <Compass size={12} />
          </span>
        </Link>

        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary"><Car size={15} /></span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-bold text-white">Smart Parking</p>
            <p className="text-[10px] text-muted">Mode démonstration</p>
          </div>
          <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />
        </div>
      </aside>

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-background/80 backdrop-blur-xl">
          <div className="flex h-[70px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-9">
            <div className="flex min-w-0 items-center gap-3">
              <div className="lg:hidden"><Logo compact /></div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white sm:text-base">{current?.label || 'Smart Parking'}</p>
                <p className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-muted sm:block">
                  {DateTime.now().setLocale('fr').toFormat("cccc d LLLL yyyy")}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="hidden items-center gap-1.5 rounded-full border border-primary/15 bg-primary/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-primary md:inline-flex">
                <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-primary" /> En ligne
              </span>
              <button type="button" className="relative rounded-2xl border border-white/[0.07] bg-white/[0.03] p-2.5 text-muted transition hover:text-white" aria-label="Notifications">
                <Bell size={17} />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-primary" />
              </button>
              <ProfileMenu />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] px-4 pb-28 pt-6 sm:px-7 lg:px-9 lg:pb-12 lg:pt-8">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#0D131A]/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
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
                    'flex flex-col items-center gap-1 py-2.5 text-[9px] font-bold transition',
                    isActive ? 'text-primary' : 'text-muted',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={cn('flex h-8 w-10 items-center justify-center rounded-xl transition', isActive && 'bg-primary/12')}>
                      <Icon size={18} />
                    </span>
                    {item.label}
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

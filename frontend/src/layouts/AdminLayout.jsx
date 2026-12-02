import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  CalendarCheck,
  CarFront,
  LayoutGrid,
  ShieldCheck,
  TerminalSquare,
} from 'lucide-react';
import { Logo } from '../components/common/Logo.jsx';
import { ProfileMenu } from '../components/common/ProfileMenu.jsx';
import { cn } from '../utils/cn.js';

const navigation = [
  { to: '/admin', label: 'Tableau de bord', icon: BarChart3, end: true },
  { to: '/admin/parkings', label: 'Parkings', icon: CarFront },
  { to: '/admin/spots', label: 'Places', icon: LayoutGrid },
  { to: '/admin/reservations', label: 'Réservations', icon: CalendarCheck },
];

const mobileNavigation = navigation.slice(0, 4);

function NavItem({ item }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition-all',
          isActive ? 'bg-primary/[0.12] text-primary' : 'text-muted hover:bg-white/[0.04] hover:text-white',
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

export function AdminLayout() {
  const location = useLocation();
  const current = navigation.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
  );

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r border-white/[0.06] bg-[#0D131A] px-4 py-5 lg:flex">
        <div className="px-2"><Logo to="/admin" /></div>
        <div className="mt-6 flex items-center gap-2 rounded-2xl border border-sky-400/15 bg-sky-400/[0.06] px-3 py-2.5">
          <ShieldCheck size={15} className="text-sky-300" />
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-300">Console administrateur</span>
        </div>

        <nav className="mt-6 flex flex-1 flex-col gap-1">
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-white/30">Gestion</p>
          {navigation.map((item) => <NavItem key={item.to} item={item} />)}
        </nav>

        <Link
          to="/app"
          className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-xs font-semibold text-muted transition hover:text-white"
        >
          <ArrowLeft size={16} /> Retour à l’application
        </Link>
        <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <TerminalSquare size={15} className="text-primary" />
          <span className="text-[10px] font-semibold text-muted">API connectée · MongoDB</span>
        </div>
      </aside>

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-background/80 backdrop-blur-xl">
          <div className="flex h-[70px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-9">
            <div className="flex items-center gap-3">
              <div className="lg:hidden"><Logo compact to="/admin" /></div>
              <div>
                <p className="text-sm font-bold text-white sm:text-base">{current?.label || 'Administration'}</p>
                <p className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-300/70 sm:block">
                  Smart Parking · Admin
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <Link to="/parkings" className="hidden items-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2.5 text-xs font-semibold text-muted transition hover:text-white sm:flex">
                Voir le site
              </Link>
              <ProfileMenu />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] px-4 pb-28 pt-6 sm:px-7 lg:px-9 lg:pb-12 lg:pt-8">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#0D131A]/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {mobileNavigation.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn('flex flex-col items-center gap-1 py-2.5 text-[9px] font-bold', isActive ? 'text-primary' : 'text-muted')
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={cn('flex h-8 w-10 items-center justify-center rounded-xl', isActive && 'bg-primary/12')}>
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

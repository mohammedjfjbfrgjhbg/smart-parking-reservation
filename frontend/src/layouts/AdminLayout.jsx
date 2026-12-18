import { useEffect, useState } from 'react';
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
import { Avatar } from '../components/common/ProfileMenu.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { parkingService } from '../services/parkingService.js';
import { statisticsService } from '../services/statisticsService.js';
import { useSocket } from '../context/SocketContext.jsx';
import { cn } from '../utils/cn.js';

const navigation = [
  { to: '/admin', label: 'Dashboard', icon: BarChart3, end: true },
  { to: '/admin/parkings', label: 'My Parking & Photos', icon: CarFront },
  { to: '/admin/spots', label: 'Live Floors & Ops', icon: LayoutGrid },
  { to: '/admin/reservations', label: 'Bookings & Logs', icon: CalendarCheck },
];

function NavItem({ item }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition-all',
          isActive
            ? 'bg-primary/[0.14] text-primary'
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

export function AdminLayout() {
  const location = useLocation();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [kpi, setKpi] = useState(null);
  const [parkingLogo, setParkingLogo] = useState('');

  const loadKpi = () => {
    statisticsService
      .get()
      .then((res) => setKpi(res.summary))
      .catch(() => {});
    parkingService
      .list({ mine: true })
      .then((list) => setParkingLogo(list?.[0]?.logo || ''))
      .catch(() => {});
  };

  useEffect(() => {
    loadKpi();
  }, [location.pathname]);

  useEffect(() => {
    const refresh = () => loadKpi();
    window.addEventListener('smartparking:logo-updated', refresh);
    if (socket) {
      socket.on('parking:updated', refresh);
      socket.on('reservation:created', refresh);
      socket.on('reservation:updated', refresh);
    }
    return () => {
      window.removeEventListener('smartparking:logo-updated', refresh);
      if (socket) {
        socket.off('parking:updated', refresh);
        socket.off('reservation:created', refresh);
        socket.off('reservation:updated', refresh);
      }
    };
  }, [socket]);

  const current = navigation.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
  );

  return (
    <div className="min-h-screen bg-[#0B0E11]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r border-white/[0.06] bg-[#0D131A] px-4 py-5 lg:flex">
        <div className="px-2">
          <Logo to="/admin" />
        </div>
        <div className="mt-6 flex items-center gap-2 rounded-2xl border border-primary/25 bg-primary/[0.08] px-3 py-2.5">
          <ShieldCheck size={15} className="text-primary" />
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
            Admin Partner Console
          </span>
        </div>

        <nav className="mt-6 flex flex-1 flex-col gap-1">
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-white/30">
            Operations
          </p>
          {navigation.map((item) => (
            <NavItem key={item.to} item={item} />
          ))}
        </nav>

        <Link
          to="/app"
          className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-xs font-semibold text-muted transition hover:text-white"
        >
          <ArrowLeft size={16} /> Back to Client App
        </Link>
        <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <TerminalSquare size={15} className="text-primary" />
          <span className="text-[10px] font-semibold text-muted">Socket.IO Real-Time Sync</span>
        </div>
      </aside>

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#0B0E11]/90 backdrop-blur-xl">
          <div className="flex h-[70px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-9">
            <div className="flex items-center gap-3">
              <div className="lg:hidden">
                <Logo compact to="/admin" />
              </div>
              <div>
                <p className="text-sm font-bold text-white sm:text-base">
                  {current?.label || 'Admin Console'}
                </p>
                <p className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-primary/80 sm:block">
                  Smart Parking Casablanca · Partner
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {kpi && (
                <div className="hidden items-center gap-2 xl:flex">
                  <div className="rounded-xl border border-white/[0.07] bg-[#131920] px-3 py-1.5 text-center">
                    <span className="block text-[9px] font-bold uppercase text-muted">Occupancy</span>
                    <span className="text-xs font-extrabold text-primary">{kpi.occupancyRate}%</span>
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-[#131920] px-3 py-1.5 text-center">
                    <span className="block text-[9px] font-bold uppercase text-muted">Active</span>
                    <span className="text-xs font-extrabold text-warning">{kpi.activeReservations}</span>
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-[#131920] px-3 py-1.5 text-center">
                    <span className="block text-[9px] font-bold uppercase text-muted">Total Spots</span>
                    <span className="text-xs font-extrabold text-white">{kpi.totalSpots}</span>
                  </div>
                </div>
              )}

              <Link
                to="/app"
                className="hidden items-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2.5 text-xs font-semibold text-muted transition hover:text-white sm:flex"
              >
                Client View
              </Link>
              <Link
                to="/admin/parkings"
                title="Logo & Paramètres de mon Parking"
                aria-label="Logo & Paramètres de mon Parking"
                className="flex items-center justify-center rounded-full p-0.5 ring-2 ring-primary/35 transition hover:ring-primary"
              >
                <Avatar user={user} src={parkingLogo || user?.avatar} size="md" />
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] px-4 pb-28 pt-6 sm:px-7 lg:px-9 lg:pb-12 lg:pt-8">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#0D131A]/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-1 py-2.5 text-[9px] font-bold',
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

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  CalendarCheck,
  CarFront,
  CheckCircle2,
  Clock3,
  LayoutGrid,
  LogOut,
  ShieldCheck,
  TerminalSquare,
  XCircle,
} from 'lucide-react';
import { Logo } from '../components/common/Logo.jsx';
import { Avatar } from '../components/common/ProfileMenu.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { parkingService } from '../services/parkingService.js';
import { reservationService } from '../services/reservationService.js';
import { statisticsService } from '../services/statisticsService.js';
import { useSocket } from '../context/SocketContext.jsx';
import { formatDateTime } from '../utils/format.js';
import { cn } from '../utils/cn.js';

const navigation = [
  { to: '/admin', label: 'Dashboard', icon: BarChart3, end: true },
  { to: '/admin/parkings', label: 'My Parking & Photos', icon: CarFront },
  { to: '/admin/spots', label: 'Live Floors & Ops', icon: LayoutGrid },
  { to: '/admin/reservations', label: 'Bookings & Logs', icon: CalendarCheck },
];

const SEEN_STORAGE_KEY = 'smartparking_admin_notif_seen_at';

function buildNotifItem(res) {
  const driver = res.user?.name || 'Conducteur';
  const bay = res.spot?.spotNumber ? `Place ${res.spot.spotNumber}` : res.floorName || 'Parking';
  const floor = res.floorName || (res.floor !== undefined ? `Étage ${res.floor}` : '');

  if (res.status === 'checked_in') {
    return {
      key: `${res.id}:checked_in`,
      id: res.id,
      type: 'entry',
      title: 'Entrée confirmée au parking',
      message: `${driver} est entré (${bay} · ${floor}).`,
      time: res.checkedInAt || res.updatedAt || res.reservedAt,
    };
  }
  if (res.status === 'reserved') {
    return {
      key: `${res.id}:reserved`,
      id: res.id,
      type: 'reserved',
      title: 'Nouvelle réservation en route',
      message: `${driver} a réservé ${bay} (${floor}) · ETA ~${res.estimatedArrivalMinutes || 15} min.`,
      time: res.reservedAt || res.createdAt,
    };
  }
  if (res.status === 'completed') {
    return {
      key: `${res.id}:completed`,
      id: res.id,
      type: 'exit',
      title: 'Sortie du parking',
      message: `${driver} a quitté ${bay} (${floor}). Place libérée.`,
      time: res.completedAt || res.updatedAt || res.reservedAt,
    };
  }
  return {
    key: `${res.id}:cancelled`,
    id: res.id,
    type: 'cancelled',
    title: res.cancelReason === 'gps_no_show_expired' ? 'Réservation expirée' : 'Réservation annulée',
    message: `${driver} (${bay}) — place libérée automatiquement.`,
    time: res.cancelledAt || res.updatedAt || res.reservedAt,
  };
}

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
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const toast = useToast();
  const { socket } = useSocket();

  const [kpi, setKpi] = useState(null);
  const [myParkingId, setMyParkingId] = useState('');
  const [parkingLogo, setParkingLogo] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(() => Number(localStorage.getItem(SEEN_STORAGE_KEY) || 0));

  const notifRef = useRef(null);
  const myParkingIdRef = useRef('');
  const toastedEventsRef = useRef(new Set());

  const loadAdminHeaderData = useCallback(() => {
    statisticsService
      .get()
      .then((res) => setKpi(res.summary))
      .catch(() => {});

    parkingService
      .list({ mine: true })
      .then((list) => {
        const own = list?.[0] || null;
        setParkingLogo(own?.logo || '');
        const pid = own?.id || '';
        setMyParkingId(pid);
        myParkingIdRef.current = pid;
      })
      .catch(() => {});

    reservationService
      .listAll({ limit: 12 })
      .then((res) => {
        const items = (res?.items || []).map(buildNotifItem);
        setNotifications(items);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadAdminHeaderData();
  }, [location.pathname, loadAdminHeaderData]);

  // Join own parking Socket.IO room so live arrival/booking events always arrive immediately
  useEffect(() => {
    if (!socket || !myParkingId) return undefined;
    socket.emit('join:parking', myParkingId);
    return () => socket.emit('leave:parking', myParkingId);
  }, [socket, myParkingId]);

  useEffect(() => {
    const onLogoRefresh = () => loadAdminHeaderData();
    window.addEventListener('smartparking:logo-updated', onLogoRefresh);

    const handleReservationEvent = (eventType) => (payload) => {
      const res = payload?.reservation;
      loadAdminHeaderData();

      if (!res) return;
      // Only notify this Admin for their own dedicated parking
      const ownId = myParkingIdRef.current;
      if (ownId && res.parkingId && res.parkingId !== ownId) return;

      const dedupeKey = `${res.id}:${res.status}`;
      if (toastedEventsRef.current.has(dedupeKey)) return;
      toastedEventsRef.current.add(dedupeKey);

      const notif = buildNotifItem(res);
      setNotifications((prev) => [notif, ...prev.filter((n) => n.key !== notif.key)].slice(0, 15));

      if (res.status === 'checked_in') {
        toast.success(`🚗 ${notif.message}`, 6000);
      } else if (eventType === 'created' || res.status === 'reserved') {
        toast.info(`🅿️ ${notif.message}`, 5500);
      } else if (res.status === 'cancelled') {
        toast.error(notif.message, 5000);
      } else if (res.status === 'completed') {
        toast.info(notif.message, 4500);
      }
    };

    const onCreated = handleReservationEvent('created');
    const onUpdated = handleReservationEvent('updated');

    if (socket) {
      socket.on('parking:updated', onLogoRefresh);
      socket.on('reservation:created', onCreated);
      socket.on('reservation:updated', onUpdated);
    }

    return () => {
      window.removeEventListener('smartparking:logo-updated', onLogoRefresh);
      if (socket) {
        socket.off('parking:updated', onLogoRefresh);
        socket.off('reservation:created', onCreated);
        socket.off('reservation:updated', onUpdated);
      }
    };
  }, [socket, loadAdminHeaderData, toast]);

  useEffect(() => {
    const onOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const unreadCount = notifications.filter((n) => {
    const t = n.time ? new Date(n.time).getTime() : 0;
    return t > seenAt;
  }).length;

  const markAllRead = () => {
    const now = Date.now();
    setSeenAt(now);
    localStorage.setItem(SEEN_STORAGE_KEY, String(now));
  };

  const toggleNotifDropdown = () => {
    setNotifOpen((open) => {
      const next = !open;
      if (next) markAllRead();
      return next;
    });
  };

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
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login', { replace: true });
          }}
          className="mt-2 flex items-center gap-3 rounded-2xl border border-danger/25 bg-danger/[0.08] px-3.5 py-3 text-xs font-bold text-danger transition hover:bg-danger/15"
        >
          <LogOut size={16} /> Se déconnecter
        </button>
        <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <TerminalSquare size={15} className="text-primary" />
          <span className="text-[10px] font-semibold text-muted">Socket.IO Real-Time Sync</span>
        </div>
      </aside>

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#0B0E11]/95 backdrop-blur-xl">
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
                  <div className="rounded-xl border border-primary/25 bg-primary/[0.08] px-3 py-1.5 text-center">
                    <span className="block text-[9px] font-bold uppercase text-primary">Revenue</span>
                    <span className="text-xs font-extrabold text-primary">
                      {kpi.totalRevenueMad || 0} MAD
                    </span>
                  </div>
                </div>
              )}

              {/* Live Admin Notification Bell */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={toggleNotifDropdown}
                  title="Notifications d'entrées & réservations"
                  aria-label="Notifications"
                  className={cn(
                    'relative flex h-10 w-10 items-center justify-center rounded-full border transition',
                    notifOpen
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-white/10 bg-[#131920] text-white/80 hover:border-primary/40 hover:text-primary',
                  )}
                >
                  <Bell size={17} />
                  {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-black text-white shadow-[0_0_12px_rgba(239,68,68,0.85)]">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-[calc(100%+12px)] z-[120] w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/15 bg-[#0F161E] shadow-[0_24px_64px_rgba(0,0,0,0.95)] sm:w-[380px]">
                    <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#131C26] px-4 py-3">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-white">
                        Notifications du Parking
                      </p>
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="shrink-0 text-[11px] font-bold text-primary hover:underline"
                      >
                        Tout lire
                      </button>
                    </div>

                    <div className="max-h-80 divide-y divide-white/[0.06] overflow-y-auto bg-[#0F161E]">
                      {notifications.length ? (
                        notifications.map((item) => (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              navigate('/admin/spots');
                            }}
                            className="flex w-full items-start gap-3 bg-[#0F161E] px-4 py-3.5 text-left transition hover:bg-[#17222E]"
                          >
                            <span
                              className={cn(
                                'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border',
                                item.type === 'entry' && 'border-primary/30 bg-primary/15 text-primary',
                                item.type === 'reserved' && 'border-warning/30 bg-warning/15 text-warning',
                                item.type === 'exit' && 'border-sky-400/30 bg-sky-400/15 text-sky-300',
                                item.type === 'cancelled' && 'border-danger/30 bg-danger/15 text-danger',
                              )}
                            >
                              {item.type === 'entry' && <CheckCircle2 size={15} />}
                              {item.type === 'reserved' && <Clock3 size={15} />}
                              {item.type === 'exit' && <CarFront size={15} />}
                              {item.type === 'cancelled' && <XCircle size={15} />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-extrabold text-white">{item.title}</p>
                              <p className="mt-0.5 break-words text-[11px] leading-snug text-white/80">
                                {item.message}
                              </p>
                              {item.time && (
                                <p className="mt-1 text-[10px] text-muted">
                                  {formatDateTime(item.time)}
                                </p>
                              )}
                            </div>
                          </button>
                        ))
                      ) : (
                        <div className="px-4 py-8 text-center text-xs text-muted">
                          Aucune notification pour votre parking pour le moment.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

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

          <nav className="flex gap-1 overflow-x-auto border-t border-white/[0.05] px-4 py-2 lg:hidden">
            {navigation.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition',
                      isActive ? 'bg-primary text-[#07140A]' : 'text-muted',
                    )
                  }
                >
                  <Icon size={14} /> {item.label}
                </NavLink>
              );
            })}
          </nav>
        </header>

        <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 lg:px-9">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

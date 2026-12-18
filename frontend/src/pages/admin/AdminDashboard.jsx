import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarCheck,
  CarFront,
  Gauge,
  MapPin,
  RefreshCw,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { StatCard } from '../../components/common/StatCard.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { LoadingScreen } from '../../components/common/Spinner.jsx';
import { statisticsService } from '../../services/statisticsService.js';
import { apiError } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { formatDateTime } from '../../utils/format.js';

const STATUS_COLORS = {
  reserved: '#9CA3AF',
  checked_in: '#75F779',
  completed: '#E5E7EB',
  cancelled: '#EF4444',
};

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-[#18212B] px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-bold text-white">{label}</p>
      {payload.map((item) => (
        <p key={item.name} className="font-semibold" style={{ color: item.color }}>
          {item.name}: {item.value}
        </p>
      ))}
    </div>
  );
}

export function AdminDashboard() {
  useDocumentTitle('Admin Dashboard — Smart Parking');
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    statisticsService
      .get()
      .then(setData)
      .catch((error) => toast.error(apiError(error, 'Statistics unavailable.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <LoadingScreen label="Computing live Casablanca telemetry..." />;
  if (!data) {
    return (
      <div className="rounded-3xl bg-card/70 p-10 text-center text-sm text-muted">
        Statistics unavailable.
      </div>
    );
  }

  const { summary } = data;
  const occupancyData = [
    { name: 'Busy (Reserved/Occupied)', value: summary.busySpots, color: '#75F779' },
    { name: 'Free', value: summary.freeSpots, color: '#2A3542' },
  ];

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Administration"
        title="Live Operations Overview"
        description={`Real-time status for ${data.date} · Casablanca`}
        actions={
          <button type="button" onClick={load} className="btn-secondary text-xs">
            <RefreshCw size={14} /> Refresh
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={CalendarCheck}
          label="Today's Bookings"
          value={summary.todayReservations}
          hint={`${summary.activeReservations} active now`}
        />
        <StatCard
          icon={CarFront}
          label="Live Occupancy"
          value={`${summary.occupancyRate}%`}
          hint={`${summary.busySpots}/${summary.totalSpots} spots busy`}
          tone="neutral"
        />
        <StatCard
          icon={MapPin}
          label="Free Bays Now"
          value={summary.freeSpots}
          hint={`Out of ${summary.totalSpots} bays in your parking`}
          tone="primary"
        />
        <StatCard
          icon={Wallet}
          label="Revenue (MAD)"
          value={`${summary.todayRevenueMad || 0} MAD`}
          hint={`Total cumulé : ${summary.totalRevenueMad || 0} MAD`}
          tone="neutral"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <section className="surface-card p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <TrendingUp size={17} />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-white">7-Day Booking Activity</h2>
              <p className="text-xs text-muted">Daily reservations in your parking</p>
            </div>
          </div>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.daily}>
                <defs>
                  <linearGradient id="dailyArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#75F779" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#75F779" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="reservations"
                  name="Bookings"
                  stroke="#75F779"
                  strokeWidth={2.5}
                  fill="url(#dailyArea)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="surface-card p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-400/10 text-sky-300">
              <Gauge size={17} />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-white">Overall Capacity</h2>
              <p className="text-xs text-muted">Live free vs busy distribution</p>
            </div>
          </div>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={occupancyData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={82}
                  paddingAngle={4}
                >
                  {occupancyData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#9CA3AF' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <section className="surface-card p-5">
          <h2 className="text-base font-extrabold text-white">My Parking Capacity (Free vs Busy)</h2>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.perParking}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="name" tick={{ fill: '#9CA3AF', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="freeSpots" name="Free" fill="#75F779" radius={[8, 8, 0, 0]} />
                <Bar dataKey="reservedOrOccupied" name="Busy" fill="#3B82F6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="surface-card p-5">
          <h2 className="text-base font-extrabold text-white">Status Breakdown</h2>
          <div className="mt-4 space-y-2.5">
            {data.statusBreakdown.map((item) => (
              <div
                key={item.status}
                className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-[#0B0E11] px-4 py-3 text-xs"
              >
                <span className="flex items-center gap-2 font-bold uppercase text-white">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: STATUS_COLORS[item.status] || '#9CA3AF' }}
                  />
                  {item.status.replace('_', ' ')}
                </span>
                <span className="font-extrabold text-white">{item.count}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="surface-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-white">Recent Bookings</h2>
          <Link to="/admin/spots" className="text-xs font-bold text-primary hover:underline">
            Open Live Ops →
          </Link>
        </div>
        <div className="mt-4 space-y-2.5">
          {data.recentReservations.map((res) => (
            <div
              key={res.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-[#0B0E11] px-4 py-3 text-xs"
            >
              <div>
                <p className="font-extrabold text-white">
                  {res.referenceCode} · {res.user?.name || 'Driver'}
                </p>
                <p className="text-muted">
                  {res.parking?.name} · {res.floorName} · {formatDateTime(res.reservedAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {res.status === 'completed' && res.totalAmountMad > 0 && (
                  <span className="rounded-xl border border-primary/35 bg-primary/12 px-2.5 py-1 font-extrabold text-primary">
                    {res.durationMinutes >= 60
                      ? `${Math.floor(res.durationMinutes / 60)}h ${res.durationMinutes % 60}m`
                      : `${res.durationMinutes} min`}{' '}
                    · {res.totalAmountMad} MAD
                  </span>
                )}
                <StatusBadge status={res.status} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

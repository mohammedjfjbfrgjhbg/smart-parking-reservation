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
  Clock3,
  Gauge,
  MapPin,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { StatCard } from '../../components/common/StatCard.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { LoadingScreen } from '../../components/common/Spinner.jsx';
import { statisticsService } from '../../services/statisticsService.js';
import { apiError } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { formatDate } from '../../utils/format.js';

const STATUS_COLORS = { confirmed: '#75F779', completed: '#60A5FA', cancelled: '#EF4444' };
const STATUS_LABELS = { confirmed: 'Confirmées', completed: 'Terminées', cancelled: 'Annulées' };

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-[#18212B] px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-bold text-white">{label}</p>
      {payload.map((item) => (
        <p key={item.name} className="font-semibold" style={{ color: item.color }}>
          {item.name} : {item.value}
        </p>
      ))}
    </div>
  );
}

export function AdminDashboard() {
  useDocumentTitle('Tableau de bord administrateur');
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    statisticsService.get()
      .then(setData)
      .catch((error) => toast.error(apiError(error, 'Statistiques indisponibles.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  if (loading) return <LoadingScreen label="Calcul des statistiques…" />;
  if (!data) return <div className="rounded-3xl bg-card/70 p-10 text-center text-sm text-muted">Statistiques indisponibles.</div>;

  const occupancyData = [
    { name: 'Réservées', value: data.occupancy.reservedSpots, color: '#75F779' },
    { name: 'Libres', value: data.occupancy.availableSpots, color: '#2A3542' },
  ];

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Administration"
        title="Tableau de bord"
        description={`Vue d’ensemble du ${formatDate(data.period.date)} · Casablanca`}
        actions={
          <button type="button" onClick={load} className="btn-secondary text-xs"><RefreshCw size={14} /> Actualiser</button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={CalendarCheck} label="Réservations du jour" value={data.totals.todayReservations} hint={`${data.totals.activeReservations} actives au total`} />
        <StatCard icon={CarFront} label="Taux d’occupation" value={`${data.occupancy.rate}%`} hint={`${data.occupancy.reservedSpots}/${data.occupancy.totalSpots} places`} tone="blue" />
        <StatCard icon={MapPin} label="Parkings" value={data.totals.parkings} hint={`${data.totals.activeParkings} actifs · ${data.totals.spots} places`} tone="warning" />
        <StatCard icon={Users} label="Utilisateurs" value={data.totals.users} hint={`${data.totals.reservations} réservations au total`} tone="neutral" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <section className="surface-card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><TrendingUp size={16} /></span>
              <div>
                <h2 className="text-sm font-extrabold text-white">Réservations sur 7 jours</h2>
                <p className="text-[10px] text-muted">Nombre de créneaux par jour</p>
              </div>
            </div>
          </div>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.daily} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <defs>
                  <linearGradient id="dailyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#75F779" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#75F779" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.06)" vertical={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} dy={8} />
                <YAxis axisLine={false} tickLine={false} allowDecimals={false} width={40} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="reservations" name="Réservations" stroke="#75F779" strokeWidth={2.5} fill="url(#dailyFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="surface-card p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-400/10 text-sky-300"><Gauge size={16} /></span>
            <div>
              <h2 className="text-sm font-extrabold text-white">Occupation actuelle</h2>
              <p className="text-[10px] text-muted">Places réservées pour le créneau en cours</p>
            </div>
          </div>
          <div className="relative mt-2 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={occupancyData} dataKey="value" nameKey="name" innerRadius={62} outerRadius={84} paddingAngle={3} stroke="none">
                  {occupancyData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-3xl font-extrabold leading-none text-white">{data.occupancy.rate}%</p>
              <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-muted">occupation</p>
            </div>
          </div>
          <div className="mt-1 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-white/[0.035] p-3 text-center">
              <p className="text-lg font-extrabold text-primary">{data.occupancy.reservedSpots}</p>
              <p className="text-[9px] font-semibold uppercase tracking-wider text-muted">Réservées</p>
            </div>
            <div className="rounded-2xl bg-white/[0.035] p-3 text-center">
              <p className="text-lg font-extrabold text-white">{data.occupancy.availableSpots}</p>
              <p className="text-[9px] font-semibold uppercase tracking-wider text-muted">Libres</p>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]">
        <section className="surface-card p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-warning/10 text-warning"><MapPin size={16} /></span>
            <div>
              <h2 className="text-sm font-extrabold text-white">Occupation par parking</h2>
              <p className="text-[10px] text-muted">Places réservées / places actives</p>
            </div>
          </div>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.perParking} margin={{ top: 8, right: 8, left: -22, bottom: 0 }} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.06)" vertical={false} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tickFormatter={(value) => String(value).split(' ').slice(-1)[0]} dy={8} />
                <YAxis axisLine={false} tickLine={false} allowDecimals={false} width={40} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                <Bar dataKey="totalSpots" name="Places" fill="#2A3542" radius={[6, 6, 0, 0]} maxBarSize={26} />
                <Bar dataKey="reservedSpots" name="Réservées" fill="#75F779" radius={[6, 6, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="surface-card p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/8 text-white"><Clock3 size={16} /></span>
            <div>
              <h2 className="text-sm font-extrabold text-white">Répartition des statuts</h2>
              <p className="text-[10px] text-muted">Toutes les réservations</p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {data.statusBreakdown.map((item) => {
              const total = data.statusBreakdown.reduce((sum, entry) => sum + entry.count, 0) || 1;
              const percent = Math.round((item.count / total) * 100);
              return (
                <div key={item.status}>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-white">{STATUS_LABELS[item.status]}</span>
                    <span className="font-bold text-muted">{item.count} · {percent}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                    <div className="h-full rounded-full" style={{ width: `${percent}%`, background: STATUS_COLORS[item.status] }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 border-t border-white/[0.06] pt-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/30">Dernières réservations</p>
            <div className="mt-3 space-y-2">
              {data.recent.map((item) => (
                <div key={item.id} className="flex items-center gap-2.5 rounded-xl bg-white/[0.025] p-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-[10px] font-extrabold text-primary">{item.spot}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-bold text-white">{item.user}</p>
                    <p className="truncate text-[9px] text-muted">{item.parking}</p>
                  </div>
                  <StatusBadge status={item.status} className="scale-90" />
                </div>
              ))}
              {!data.recent.length && <p className="py-4 text-center text-[11px] text-muted">Aucune réservation.</p>}
            </div>
            <Link to="/admin/reservations" className="btn-secondary mt-3 w-full py-2.5 text-[11px]">Gérer les réservations</Link>
          </div>
        </section>
      </div>
    </div>
  );
}

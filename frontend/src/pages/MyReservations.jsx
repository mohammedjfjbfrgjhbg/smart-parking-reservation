import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  CalendarX2,
  CarFront,
  Clock3,
  MapPin,
  Ticket,
  XCircle,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { StatusBadge } from '../components/common/Badge.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { LoadingScreen } from '../components/common/Spinner.jsx';
import { reservationService } from '../services/reservationService.js';
import { apiError } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { cn } from '../utils/cn.js';
import { formatDate } from '../utils/format.js';

const TABS = [
  { key: 'all', label: 'Toutes' },
  { key: 'confirmed', label: 'Actives' },
  { key: 'completed', label: 'Terminées' },
  { key: 'cancelled', label: 'Annulées' },
];

export function MyReservations() {
  useDocumentTitle('Mes réservations');
  const toast = useToast();
  const [reservations, setReservations] = useState([]);
  const [tab, setTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = () => {
    setLoading(true);
    reservationService.mine()
      .then(setReservations)
      .catch((error) => toast.error(apiError(error, 'Impossible de charger vos réservations.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const filtered = useMemo(
    () => (tab === 'all' ? reservations : reservations.filter((item) => item.status === tab)),
    [reservations, tab],
  );

  const counts = useMemo(() => ({
    all: reservations.length,
    confirmed: reservations.filter((item) => item.status === 'confirmed').length,
    completed: reservations.filter((item) => item.status === 'completed').length,
    cancelled: reservations.filter((item) => item.status === 'cancelled').length,
  }), [reservations]);

  const cancel = async () => {
    if (!target) return;
    setCancelling(true);
    try {
      await reservationService.cancel(target.id);
      toast.success('Réservation annulée. Le créneau est de nouveau libre.');
      setTarget(null);
      load();
    } catch (error) {
      toast.error(apiError(error, 'Annulation impossible.'));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Mon activité"
        title="Mes réservations"
        description="Retrouvez vos créneaux actifs, terminés et annulés."
        actions={<Link to="/parkings" className="btn-primary text-xs">Nouvelle réservation <ArrowUpRight size={14} /></Link>}
      />

      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-white/[0.06] bg-card/60 p-1.5">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition',
              tab === item.key ? 'bg-primary text-[#07140A]' : 'text-muted hover:bg-white/5 hover:text-white',
            )}
          >
            {item.label}
            <span className={cn('rounded-md px-1.5 py-0.5 text-[10px]', tab === item.key ? 'bg-black/15' : 'bg-white/8')}>
              {counts[item.key]}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingScreen label="Chargement de vos réservations…" />
      ) : filtered.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((reservation) => (
            <article key={reservation.id} className="group overflow-hidden rounded-3xl border border-white/[0.06] bg-card/75 shadow-card transition hover:border-primary/20">
              <div className="flex items-start justify-between gap-3 border-b border-dashed border-white/10 p-5">
                <div className="flex items-start gap-3">
                  <span className={cn(
                    'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl',
                    reservation.status === 'confirmed' ? 'bg-primary/12 text-primary' : reservation.status === 'cancelled' ? 'bg-danger/12 text-danger' : 'bg-white/8 text-muted',
                  )}>
                    <Ticket size={19} />
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Référence · {reservation.id.slice(-8).toUpperCase()}</p>
                    <h3 className="mt-0.5 text-base font-extrabold leading-snug text-white">{reservation.parking?.name || 'Parking'}</h3>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted"><MapPin size={11} /> {reservation.parking?.city || '—'}</p>
                  </div>
                </div>
                <StatusBadge status={reservation.status} />
              </div>

              <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3">
                <Cell icon={CalendarDays} label="Date" value={formatDate(reservation.date)} />
                <Cell icon={Clock3} label="Créneau" value={`${reservation.startTime} – ${reservation.endTime}`} />
                <Cell icon={CarFront} label="Place" value={reservation.spot ? `${reservation.spot.spotNumber} · É${reservation.spot.floor}` : '—'} />
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-white/[0.05] px-5 py-3.5">
                <Link to={`/parkings/${reservation.parking?.id}`} className="inline-flex items-center gap-1.5 text-[11px] font-bold text-muted transition hover:text-primary">
                  <MapPin size={12} /> Voir le parking
                </Link>
                {reservation.canCancel ? (
                  <button type="button" onClick={() => setTarget(reservation)} className="inline-flex items-center gap-1.5 rounded-xl bg-danger/10 px-3 py-1.5 text-[11px] font-bold text-danger transition hover:bg-danger/20">
                    <XCircle size={13} /> Annuler
                  </button>
                ) : reservation.status === 'confirmed' ? (
                  <span className="text-[10px] font-semibold text-white/25">Créneau en cours</span>
                ) : (
                  <span className="text-[10px] font-semibold text-white/25">{reservation.status === 'cancelled' ? 'Annulée' : 'Terminée'}</span>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={tab === 'cancelled' ? CalendarX2 : CalendarDays}
          title={tab === 'all' ? 'Aucune réservation pour l’instant' : 'Aucune réservation dans cette catégorie'}
          description="Explorez les parkings et réservez votre première place en quelques secondes."
          actionLabel="Explorer les parkings"
          actionTo="/parkings"
        />
      )}

      <ConfirmDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        onConfirm={cancel}
        loading={cancelling}
        danger
        title="Annuler la réservation ?"
        confirmLabel="Oui, annuler"
        description={target ? `La place ${target.spot?.spotNumber || ''} au ${target.parking?.name || 'parking'} sera libérée pour le créneau ${target.startTime} – ${target.endTime}.` : ''}
      />
    </div>
  );
}

function Cell({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl bg-white/[0.03] p-3">
      <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-muted">
        <Icon size={11} /> {label}
      </div>
      <p className="mt-1 truncate text-xs font-extrabold text-white">{value}</p>
    </div>
  );
}

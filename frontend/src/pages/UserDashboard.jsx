import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CarFront,
  Clock3,
  Compass,
  MapPin,
  Ticket,
  TrendingUp,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { StatCard } from '../components/common/StatCard.jsx';
import { StatusBadge } from '../components/common/Badge.jsx';
import { LoadingScreen } from '../components/common/Spinner.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ParkingCard } from '../components/parking/ParkingCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { reservationService } from '../services/reservationService.js';
import { parkingService } from '../services/parkingService.js';
import { apiError } from '../services/api.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatDate } from '../utils/format.js';

export function UserDashboard() {
  useDocumentTitle('Mon espace');
  const { user } = useAuth();
  const toast = useToast();
  const [reservations, setReservations] = useState([]);
  const [parkings, setParkings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([reservationService.mine(), parkingService.list()])
      .then(([reservationsResult, parkingsResult]) => {
        if (cancelled) return;
        if (reservationsResult.status === 'fulfilled') setReservations(reservationsResult.value);
        else toast.error(apiError(reservationsResult.reason, 'Réservations indisponibles.'));
        if (parkingsResult.status === 'fulfilled') setParkings(parkingsResult.value);
        else toast.error(apiError(parkingsResult.reason, 'Parkings indisponibles.'));
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [toast]);

  const active = useMemo(
    () => reservations.filter((item) => item.status === 'confirmed').sort((a, b) => new Date(a.startAt) - new Date(b.startAt)),
    [reservations],
  );
  const next = active[0];
  const availableParkings = useMemo(
    () => [...parkings].sort((a, b) => (b.availableNow || 0) - (a.availableNow || 0)).slice(0, 3),
    [parkings],
  );
  const totalAvailable = parkings.reduce((sum, parking) => sum + (parking.availableNow || 0), 0);

  if (loading) return <LoadingScreen label="Chargement de votre espace…" />;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Tableau de bord"
        title={`Bonjour, ${user?.name?.split(' ')[0] || 'à vous'} 👋`}
        description="Voici l’essentiel de votre activité Smart Parking."
        actions={<Link to="/parkings" className="btn-primary text-xs"><Compass size={15} /> Explorer les parkings</Link>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Ticket} label="Réservations" value={reservations.length} hint="Historique total" tone="neutral" />
        <StatCard icon={CalendarDays} label="Actives" value={active.length} hint="Créneaux à venir" />
        <StatCard icon={CarFront} label="Places libres" value={totalAvailable} hint="En temps réel" tone="blue" />
        <StatCard icon={MapPin} label="Parkings" value={parkings.length} hint="À Casablanca" tone="neutral" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.15fr_.85fr]">
        <section className="surface-card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><Ticket size={16} /></span>
              <div>
                <h2 className="text-sm font-extrabold text-white">Prochaine réservation</h2>
                <p className="text-[10px] text-muted">Votre prochain créneau confirmé</p>
              </div>
            </div>
            <Link to="/reservations" className="text-[11px] font-bold text-primary hover:underline">Tout voir</Link>
          </div>

          {next ? (
            <div className="p-5">
              <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/[0.12] via-primary/[0.04] to-transparent p-5">
                <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-primary/10 blur-2xl" />
                <div className="relative flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary">Confirmée</p>
                    <h3 className="mt-1 text-lg font-extrabold leading-snug text-white">{next.parking?.name || 'Parking'}</h3>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-muted"><MapPin size={11} /> {next.parking?.address || next.parking?.city}</p>
                  </div>
                  <StatusBadge status={next.status} />
                </div>
                <div className="relative mt-4 grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-black/20 px-3 py-2.5">
                    <p className="text-[8px] font-bold uppercase tracking-wider text-muted">Place</p>
                    <p className="mt-0.5 text-sm font-extrabold text-primary">{next.spot?.spotNumber || '—'}</p>
                  </div>
                  <div className="rounded-xl bg-black/20 px-3 py-2.5">
                    <p className="text-[8px] font-bold uppercase tracking-wider text-muted">Date</p>
                    <p className="mt-0.5 truncate text-[11px] font-extrabold text-white">{formatDate(next.date)}</p>
                  </div>
                  <div className="rounded-xl bg-black/20 px-3 py-2.5">
                    <p className="text-[8px] font-bold uppercase tracking-wider text-muted">Créneau</p>
                    <p className="mt-0.5 text-[11px] font-extrabold text-white">{next.startTime} – {next.endTime}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={CalendarDays}
              title="Aucune réservation active"
              description="Trouvez une place libre et réservez votre prochain créneau."
              actionLabel="Réserver maintenant"
              actionTo="/parkings"
              className="m-5 border-0 bg-transparent"
            />
          )}
        </section>

        <section className="surface-card p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-400/10 text-sky-300"><TrendingUp size={16} /></span>
            <div>
              <h2 className="text-sm font-extrabold text-white">Disponibilités en direct</h2>
              <p className="text-[10px] text-muted">Parkings avec le plus de places libres</p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {availableParkings.map((parking) => (
              <Link key={parking.id} to={`/parkings/${parking.id}`} className="flex items-center gap-3 rounded-2xl border border-white/[0.05] bg-white/[0.025] p-3 transition hover:border-primary/20 hover:bg-white/[0.05]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><CarFront size={17} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-extrabold text-white">{parking.name}</p>
                  <p className="truncate text-[10px] text-muted">{parking.city} · {parking.activeSpots ?? parking.totalSpots} places</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold leading-none text-primary">{parking.availableNow ?? 0}</p>
                  <p className="text-[9px] text-muted">libres</p>
                </div>
              </Link>
            ))}
            {!availableParkings.length && <p className="py-8 text-center text-xs text-muted">Aucun parking disponible.</p>}
          </div>
          <Link to="/map" className="btn-secondary mt-4 w-full py-2.5 text-[11px]"><MapPin size={13} /> Ouvrir la carte</Link>
        </section>
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-white">Parkings à découvrir</h2>
            <p className="text-[11px] text-muted">Une sélection basée sur la disponibilité actuelle.</p>
          </div>
          <Link to="/parkings" className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary hover:underline">
            Voir tout <ArrowRight size={13} />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {availableParkings.map((parking, index) => <ParkingCard key={parking.id} parking={parking} index={index} />)}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { to: '/reservations', icon: CalendarDays, label: 'Mes réservations', text: 'Consulter et annuler' },
          { to: '/map', icon: MapPin, label: 'Carte interactive', text: 'Voir les parkings' },
          { to: '/profile', icon: Clock3, label: 'Mon profil', text: 'Gérer mon compte' },
        ].map(({ to, icon: Icon, label, text }) => (
          <Link key={to} to={to} className="group flex items-center gap-3 rounded-3xl border border-white/[0.06] bg-card/70 p-5 transition hover:-translate-y-0.5 hover:border-primary/20">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Icon size={19} /></span>
            <div className="flex-1">
              <p className="text-xs font-extrabold text-white">{label}</p>
              <p className="text-[10px] text-muted">{text}</p>
            </div>
            <ArrowUpRight size={16} className="text-white/20 transition group-hover:text-primary" />
          </Link>
        ))}
      </section>
    </div>
  );
}

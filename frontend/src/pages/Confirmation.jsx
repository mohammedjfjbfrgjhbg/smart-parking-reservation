import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CarFront,
  Check,
  Clock3,
  Download,
  MapPin,
  PartyPopper,
  ShieldCheck,
} from 'lucide-react';
import { LoadingScreen } from '../components/common/Spinner.jsx';
import { StatusBadge } from '../components/common/Badge.jsx';
import { reservationService } from '../services/reservationService.js';
import { apiError } from '../services/api.js';
import { formatDate } from '../utils/format.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export function Confirmation() {
  const { id } = useParams();
  useDocumentTitle('Réservation confirmée');
  const [reservation, setReservation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    reservationService.mine()
      .then((items) => {
        if (cancelled) return;
        const found = items.find((item) => item.id === id);
        if (found) setReservation(found);
        else setError('Réservation introuvable.');
      })
      .catch((requestError) => { if (!cancelled) setError(apiError(requestError, 'Réservation introuvable.')); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  if (loading) return <LoadingScreen label="Chargement de la confirmation…" />;

  if (error || !reservation) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-white/[0.06] bg-card/70 p-10 text-center">
        <p className="text-sm text-muted">{error || 'Réservation introuvable.'}</p>
        <Link to="/reservations" className="btn-secondary mt-5 text-xs">Mes réservations</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="relative overflow-hidden rounded-[2rem] border border-primary/25 bg-gradient-to-br from-[#12251A] via-[#0E1A16] to-[#0B1116] p-7 text-center sm:p-10">
        <div className="pointer-events-none absolute left-1/2 top-0 h-48 w-72 -translate-x-1/2 rounded-full bg-primary/20 blur-[70px]" />
        <span className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-[1.6rem] bg-primary text-[#07140A] shadow-[0_20px_50px_-18px_rgba(117,247,121,.9)]">
          <Check size={38} strokeWidth={3} />
        </span>
        <p className="relative mt-6 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-primary">
          <PartyPopper size={13} /> Réservation confirmée
        </p>
        <h1 className="relative mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Votre place est réservée !</h1>
        <p className="relative mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/55">
          Un récapitulatif est disponible dans « Mes réservations ». Présentez-vous au parking à l’heure choisie.
        </p>
        <div className="relative mt-5 flex justify-center"><StatusBadge status={reservation.status} /></div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <InfoBlock icon={MapPin} label="Parking" value={reservation.parking?.name || '—'} hint={reservation.parking?.address} />
        <InfoBlock icon={CarFront} label="Place" value={reservation.spot ? `${reservation.spot.spotNumber} · étage ${reservation.spot.floor}` : '—'} hint="Numéro de place" />
        <InfoBlock icon={CalendarDays} label="Date" value={formatDate(reservation.date)} hint="Heure locale Casablanca" />
        <InfoBlock icon={Clock3} label="Créneau" value={`${reservation.startTime} – ${reservation.endTime}`} hint="Durée : 1 heure" />
      </div>

      <div className="surface-card mt-5 p-5">
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-white/10 pb-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Référence</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-white">{reservation.id.slice(-12).toUpperCase()}</p>
          </div>
          <span className="badge bg-primary/12 text-primary"><ShieldCheck size={12} /> Créneau protégé</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/reservations" className="btn-primary flex-1 py-3.5 text-xs">Mes réservations <ArrowRight size={15} /></Link>
          <Link to="/parkings" className="btn-secondary flex-1 py-3.5 text-xs">Réserver à nouveau</Link>
          <button type="button" onClick={() => window.print()} className="btn-ghost py-3.5 text-xs"><Download size={15} /> Imprimer</button>
        </div>
      </div>

      <p className="mt-5 text-center text-[11px] leading-relaxed text-white/25">
        Annulation possible gratuitement jusqu’au début du créneau, depuis « Mes réservations ».
      </p>
    </div>
  );
}

function InfoBlock({ icon: Icon, label, value, hint }) {
  return (
    <div className="soft-card p-4">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon size={16} /></span>
      <p className="mt-3 text-[9px] font-bold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-0.5 truncate text-sm font-extrabold text-white">{value}</p>
      {hint && <p className="mt-0.5 truncate text-[10px] text-white/30">{hint}</p>}
    </div>
  );
}

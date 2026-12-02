import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CarFront,
  CheckCircle2,
  Clock3,
  Info,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { ParkingGrid } from '../components/parking/ParkingGrid.jsx';
import { LoadingScreen } from '../components/common/Spinner.jsx';
import { apiError } from '../services/api.js';
import { parkingService } from '../services/parkingService.js';
import { reservationService } from '../services/reservationService.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { today } from '../utils/format.js';

export function Booking() {
  const { id } = useParams();
  useDocumentTitle('Réserver une place');
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [parking, setParking] = useState(null);
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [availability, setAvailability] = useState(null);
  const [selectedSpot, setSelectedSpot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    parkingService.get(id)
      .then((data) => { if (!cancelled) setParking(data); })
      .catch((requestError) => { if (!cancelled) toast.error(apiError(requestError, 'Parking introuvable.')); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, toast]);

  useEffect(() => {
    if (!parking) return undefined;
    let cancelled = false;
    setChecking(true);
    setSelectedSpot(null);
    setError('');
    const params = date && startTime ? { date, startTime } : date ? { date } : {};
    parkingService.availability(id, params)
      .then((data) => {
        if (cancelled) return;
        setAvailability(data);
        // Le serveur choisit le créneau quand le client n'en fournit pas
        // (ou quand la date seule a été demandée).
        if (data.date !== date || data.startTime !== startTime) {
          setDate(data.date);
          setStartTime(data.startTime);
        }
      })
      .catch((requestError) => {
        if (cancelled) return;
        // Créneau passé entre-temps : on redemande au serveur le prochain libre.
        if (startTime && requestError?.response?.data?.code === 'SLOT_IN_PAST') {
          setStartTime('');
          return;
        }
        setAvailability(null);
        setError(apiError(requestError, 'Disponibilités indisponibles.'));
      })
      .finally(() => { if (!cancelled) setChecking(false); });
    return () => { cancelled = true; };
  }, [id, parking, date, startTime]);

  const endTime = useMemo(() => {
    if (availability?.date === date && availability.startTime === startTime) return availability.endTime;
    const [hour, minute] = startTime.split(':').map(Number);
    if (!Number.isFinite(hour)) return '—';
    return `${String((hour + 1) % 24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }, [availability, date, startTime]);

  // Les créneaux affichés viennent du serveur (fuseau du parking = vérité).
  const slots = useMemo(() => {
    if (availability?.date !== date) return [];
    return (availability.slots || []).filter((slot) => !slot.isPast).map((slot) => slot.startTime);
  }, [availability, date]);

  const onDateChange = (value) => {
    setDate(value);
    setStartTime('');
  };

  const onSubmit = async () => {
    if (!isAuthenticated) {
      toast.info('Connectez-vous pour confirmer votre réservation.');
      navigate(`/login?next=${encodeURIComponent(`/parkings/${id}/book`)}`);
      return;
    }
    if (!selectedSpot) {
      toast.error('Veuillez sélectionner une place disponible.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const reservation = await reservationService.create({
        parkingSpotId: selectedSpot.id,
        date,
        startTime,
      });
      toast.success('Votre place est réservée !');
      navigate(`/confirmation/${reservation.id}`);
    } catch (requestError) {
      setError(apiError(requestError, 'La réservation a échoué.'));
      if (requestError?.response?.status === 401) navigate('/login');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingScreen label="Préparation de la réservation…" />;
  if (!parking) return <div className="rounded-3xl bg-card/70 p-10 text-center text-sm text-muted">Parking introuvable.</div>;

  return (
    <div className="space-y-7">
      <Link to={`/parkings/${id}`} className="inline-flex items-center gap-2 text-xs font-semibold text-muted transition hover:text-primary">
        <ArrowLeft size={15} /> Détails du parking
      </Link>

      <PageHeader
        eyebrow="Réservation"
        title="Choisissez votre place"
        description={`${parking.name} · ${parking.address}`}
        actions={
          <span className="inline-flex items-center gap-2 rounded-2xl border border-primary/15 bg-primary/[0.06] px-4 py-2.5 text-xs font-bold text-primary">
            <Sparkles size={14} /> Créneau d’une heure
          </span>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[1fr_330px]">
        <div className="space-y-5">
          <section className="surface-card p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary"><CalendarDays size={18} /></span>
              <div>
                <h2 className="text-sm font-extrabold text-white">1. Date et heure d’arrivée</h2>
                <p className="text-[11px] text-muted">Les réservations durent exactement une heure.</p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="booking-date" className="field-label">Date d’arrivée</label>
                <input
                  id="booking-date"
                  type="date"
                  min={today()}
                  value={date}
                  onChange={(event) => onDateChange(event.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="booking-time" className="field-label">Heure d’arrivée</label>
                <div className="relative">
                  <select id="booking-time" value={startTime} onChange={(event) => setStartTime(event.target.value)} className="field-select" disabled={checking || !slots.length}>
                    {slots.length ? slots.map((slot) => <option key={slot} value={slot}>{slot}</option>) : <option value={startTime}>{startTime || 'Chargement…'}</option>}
                  </select>
                  <Clock3 size={15} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-white/30" />
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-white/[0.05] bg-white/[0.025] px-4 py-3 text-xs text-muted">
              Créneau choisi : <span className="font-bold text-white">{date} · {startTime} → {endTime}</span>
            </div>
          </section>

          <section className="surface-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary"><CarFront size={18} /></span>
                <div>
                  <h2 className="text-sm font-extrabold text-white">2. Choisissez votre place</h2>
                  <p className="text-[11px] text-muted">Cliquez sur une place verte pour la sélectionner.</p>
                </div>
              </div>
              {availability && (
                <span className="badge bg-primary/15 text-primary">{availability.availableSpots} libre(s)</span>
              )}
            </div>

            <div className="mt-5">
              {checking ? (
                <div className="flex h-52 items-center justify-center"><LoadingScreen label="Vérification des places…" /></div>
              ) : error ? (
                <div className="rounded-2xl border border-danger/20 bg-danger/[0.07] p-5 text-xs font-semibold text-danger">{error}</div>
              ) : availability?.spots?.length ? (
                <ParkingGrid spots={availability.spots} selectedId={selectedSpot?.id} onSelect={setSelectedSpot} />
              ) : (
                <p className="py-10 text-center text-xs text-muted">Aucune place à afficher pour ce créneau.</p>
              )}
            </div>
          </section>
        </div>

        <aside className="surface-card h-fit p-5 xl:sticky xl:top-24">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Récapitulatif</p>
          <h2 className="mt-2 text-lg font-extrabold text-white">Votre réservation</h2>

          <div className="mt-5 space-y-3">
            <SummaryRow icon={MapPin} label="Parking" value={parking.name} />
            <SummaryRow icon={CalendarDays} label="Date" value={date} />
            <SummaryRow icon={Clock3} label="Créneau" value={`${startTime} – ${endTime}`} />
            <SummaryRow icon={CarFront} label="Place" value={selectedSpot ? `${selectedSpot.spotNumber} · étage ${selectedSpot.floor}` : 'Non sélectionnée'} highlight={Boolean(selectedSpot)} />
          </div>

          {error && <p className="mt-4 rounded-xl border border-danger/20 bg-danger/[0.07] p-3 text-[11px] font-semibold text-danger">{error}</p>}

          <button type="button" onClick={onSubmit} disabled={submitting || !selectedSpot} className="btn-primary mt-6 w-full py-4 text-sm">
            {submitting ? 'Réservation…' : isAuthenticated ? 'Confirmer la réservation' : 'Se connecter pour réserver'}
            {!submitting && <ArrowRight size={16} />}
          </button>

          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-white/[0.05] bg-white/[0.02] p-3.5">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-primary" />
            <p className="text-[10px] leading-relaxed text-white/35">
              Une place réservée est bloquée pour vous. Vous pouvez l’annuler tant que le créneau n’a pas commencé.
            </p>
          </div>
          {!isAuthenticated && (
            <Link to="/login" className="mt-3 flex items-center justify-center gap-2 text-[11px] font-semibold text-primary hover:underline">
              <CheckCircle2 size={13} /> J’ai déjà un compte
            </Link>
          )}
          <div className="mt-4 flex items-start gap-2 text-[10px] leading-relaxed text-white/25">
            <Info size={13} className="mt-0.5 shrink-0" /> Démonstration universitaire — aucun paiement.
          </div>
        </aside>
      </div>
    </div>
  );
}

function SummaryRow({ icon: Icon, label, value, highlight }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-white/[0.03] p-3">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon size={13} /></span>
      <div className="min-w-0">
        <p className="text-[9px] font-bold uppercase tracking-wider text-muted">{label}</p>
        <p className={`mt-0.5 truncate text-xs font-bold ${highlight ? 'text-primary' : 'text-white'}`}>{value}</p>
      </div>
    </div>
  );
}

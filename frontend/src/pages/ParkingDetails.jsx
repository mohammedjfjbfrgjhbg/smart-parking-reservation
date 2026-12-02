import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CarFront,
  Clock3,
  Info,
  MapPin,
  Navigation,
  ShieldCheck,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { StatusBadge } from '../components/common/Badge.jsx';
import { LoadingScreen } from '../components/common/Spinner.jsx';
import scene from '../assets/parking-scene.svg';
import { parkingService } from '../services/parkingService.js';
import { apiError } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export function ParkingDetails() {
  const { id } = useParams();
  useDocumentTitle('Détails du parking');
  const toast = useToast();
  const [parking, setParking] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    parkingService.get(id)
      .then((data) => { if (!cancelled) setParking(data); })
      .catch((error) => { if (!cancelled) toast.error(apiError(error, 'Parking introuvable.')); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, toast]);

  if (loading) return <LoadingScreen label="Chargement des détails…" />;
  if (!parking) {
    return (
      <div className="rounded-3xl border border-white/[0.06] bg-card/70 p-10 text-center">
        <p className="text-sm text-muted">Ce parking est introuvable.</p>
        <Link to="/parkings" className="btn-secondary mt-5 text-xs">Retour aux parkings</Link>
      </div>
    );
  }

  const link = `/parkings/${id}/book`;

  return (
    <div className="space-y-7">
      <Link to="/parkings" className="inline-flex items-center gap-2 text-xs font-semibold text-muted transition hover:text-primary">
        <ArrowLeft size={15} /> Tous les parkings
      </Link>

      <PageHeader
        eyebrow={parking.city}
        title={parking.name}
        description={parking.description}
        actions={<StatusBadge status={parking.isActive ? 'available' : 'inactive'} />}
      />

      <div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
        <div className="overflow-hidden rounded-3xl border border-white/[0.06] bg-card/70">
          <div className="relative h-64 sm:h-80">
            <img src={scene} alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#101720] via-transparent to-transparent" />
            <div className="absolute bottom-5 left-5 flex items-center gap-2 rounded-2xl border border-white/10 bg-black/40 px-3.5 py-2.5 backdrop-blur-md">
              <MapPin size={15} className="text-primary" />
              <span className="text-xs font-semibold text-white">{parking.address}</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
            {[
              { icon: CarFront, label: 'Places', value: parking.totalSpots ?? 0 },
              { icon: ShieldCheck, label: 'Disponibles', value: parking.activeSpots ?? 0 },
              { icon: Clock3, label: 'Horaires', value: `${parking.openingTime} – ${parking.closingTime}` },
              { icon: Navigation, label: 'Ville', value: parking.city },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="rounded-2xl bg-white/[0.035] p-3.5">
                <Icon size={16} className="text-primary" />
                <p className="mt-2 text-[9px] font-bold uppercase tracking-wider text-muted">{label}</p>
                <p className="mt-0.5 text-sm font-extrabold text-white">{value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card flex flex-col p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Réserver une place</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white">Prêt à garer ?</h2>
          <p className="muted-text mt-2">
            Choisissez votre date, votre créneau d’une heure, puis sélectionnez une place libre sur le plan.
          </p>

          <div className="mt-5 space-y-3">
            {[
              { icon: CalendarDays, title: 'Choisissez le créneau', text: 'Date, heure d’arrivée et heure de sortie.' },
              { icon: CarFront, title: 'Choisissez votre place', text: 'Grille des places en temps réel par étage.' },
              { icon: ShieldCheck, title: 'Confirmation instantanée', text: 'Votre place est réservée immédiatement.' },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon size={16} /></span>
                <div>
                  <p className="text-xs font-bold text-white">{title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{text}</p>
                </div>
              </div>
            ))}
          </div>

          <Link to={link} className={parking.isActive ? 'btn-primary mt-7 w-full py-4 text-sm' : 'btn-secondary pointer-events-none mt-7 w-full py-4 text-sm opacity-40'}>
            Choisir mon créneau <ArrowRight size={16} />
          </Link>
          <Link to="/map" className="btn-ghost mt-2 justify-center text-xs"><Navigation size={14} /> Voir sur la carte</Link>

          <div className="mt-5 flex items-start gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5">
            <Info size={14} className="mt-0.5 shrink-0 text-primary" />
            <p className="text-[10px] leading-relaxed text-white/35">
              Réservation de démonstration : aucun paiement n’est demandé et les créneaux durent exactement une heure.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

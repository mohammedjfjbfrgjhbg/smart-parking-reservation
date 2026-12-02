import { Link } from 'react-router-dom';
import { ArrowUpRight, CarFront, Clock3, MapPin } from 'lucide-react';
import scene from '../../assets/parking-scene.svg';
import { cn } from '../../utils/cn.js';

export function ParkingCard({ parking, index = 0 }) {
  const isActive = parking.isActive !== false;
  const available = parking.availableNow ?? parking.activeSpots ?? parking.totalSpots ?? 0;

  return (
    <article
      className="group flex flex-col overflow-hidden rounded-3xl border border-white/[0.06] bg-card/80 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/20"
      style={{ animationDelay: `${Math.min(index, 6) * 60}ms` }}
    >
      <div className="relative h-44 overflow-hidden">
        <img
          src={scene}
          alt={`Aperçu du ${parking.name}`}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#101720] via-[#101720]/20 to-transparent" />
        <div className="absolute left-4 top-4 flex items-center gap-2">
          <span
            className={cn(
              'badge border backdrop-blur-md',
              isActive
                ? 'border-primary/20 bg-[#0B160F]/80 text-primary'
                : 'border-white/10 bg-black/50 text-white/60',
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', isActive ? 'bg-primary' : 'bg-white/40')} />
            {isActive ? 'Ouvert' : 'Inactif'}
          </span>
        </div>
        <div className="absolute right-4 top-4 rounded-xl border border-white/10 bg-black/40 px-2.5 py-1.5 text-[10px] font-bold text-white backdrop-blur-md">
          {parking.city}
        </div>
        <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Parking</p>
            <h3 className="mt-0.5 line-clamp-1 text-base font-extrabold text-white">{parking.name}</h3>
          </div>
          <span className="flex shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-black/40 px-2.5 py-1.5 text-[10px] font-bold text-white/80 backdrop-blur-md">
            <CarFront size={12} /> {parking.totalSpots ?? 0}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5 pt-4">
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <MapPin size={14} className="mt-0.5 shrink-0 text-white/30" />
          <span className="line-clamp-2">{parking.address}</span>
        </p>
        <div className="mt-3 flex items-center gap-3 text-[11px] font-semibold text-muted">
          <span className="inline-flex items-center gap-1.5"><Clock3 size={12} className="text-white/30" /> {parking.openingTime} – {parking.closingTime}</span>
          <span className="h-3 w-px bg-white/10" />
          <span className={isActive ? 'text-primary' : 'text-muted'}>
            {isActive ? `${available} libre${available > 1 ? 's' : ''}` : 'Fermé'}
          </span>
        </div>

        <div className="mt-5 flex items-center gap-2">
          <Link to={`/parkings/${parking.id || parking._id}`} className="btn-secondary flex-1 px-3 py-2.5 text-[11px]">
            View details <ArrowUpRight size={13} />
          </Link>
          <Link
            to={isActive ? `/parkings/${parking.id || parking._id}/book` : `/parkings/${parking.id || parking._id}`}
            className={cn('flex-1 px-3 py-2.5 text-[11px]', isActive ? 'btn-primary' : 'btn-secondary pointer-events-none opacity-40')}
          >
            Book now
          </Link>
        </div>
      </div>
    </article>
  );
}

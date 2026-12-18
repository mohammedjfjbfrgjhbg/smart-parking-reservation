import { Link } from 'react-router-dom';
import { ChevronRight, Layers, Map as MapIcon, MapPin, Navigation } from 'lucide-react';
import vehicleCarImg from '../../assets/vehicle-car.png';
import vehicleMotoImg from '../../assets/vehicle-moto.png';
import { cn } from '../../utils/cn.js';
import { formatKm, resolveImageUrl } from '../../utils/format.js';

export function ParkingCard({ parking, index = 0 }) {
  const id = parking.id || parking._id;
  const freeSpots = parking.freeSpots ?? parking.availableNow ?? 0;
  const totalSpots = parking.totalSpots ?? 0;
  const isFull = parking.isFull ?? freeSpots === 0;
  const distanceLabel = formatKm(parking.distanceKm);
  const coverUrl = resolveImageUrl(parking.coverImage || parking.images?.[0]?.url);
  const floors = parking.floors || [];

  const floorTypes = new Set(floors.map((f) => f.vehicleType || 'both'));
  const acceptsCars = floorTypes.has('cars') || floorTypes.has('both') || floors.length === 0;
  const acceptsMotos = floorTypes.has('motorcycles') || floorTypes.has('both') || floors.length === 0;

  return (
    <Link
      to={`/parkings/${id}`}
      className={cn(
        'group flex flex-col overflow-hidden rounded-2xl border bg-[#0B1610]/82 shadow-card backdrop-blur-md transition-all duration-300 hover:-translate-y-1',
        isFull
          ? 'border-danger/35 hover:border-danger/60'
          : 'border-primary/15 hover:border-primary/50 hover:shadow-[0_18px_45px_-20px_rgba(117,247,121,0.38)]',
      )}
      style={{ animationDelay: `${Math.min(index, 6) * 50}ms` }}
    >
      {/* Top Image */}
      <div className="relative h-48 overflow-hidden">
        <img
          src={coverUrl}
          alt={parking.name}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0E1614] via-transparent to-black/15" />

        {/* Top-left: Availability Pill */}
        <div className="absolute left-3 top-3">
          <span
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-extrabold backdrop-blur-md',
              isFull
                ? 'border-danger/45 bg-[#230A0D]/90 text-danger'
                : 'border-primary/40 bg-black/75 text-primary',
            )}
          >
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                isFull
                  ? 'bg-danger shadow-[0_0_10px_#EF4444]'
                  : 'animate-pulse bg-primary shadow-[0_0_10px_#75F779]',
              )}
            />
            {isFull ? 'FULL · 0 Free' : `${freeSpots} / ${totalSpots} Free`}
          </span>
        </div>

        {/* Top-right: Distance Pill */}
        {distanceLabel && (
          <div className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/75 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-md">
            <Navigation size={11} className="text-primary" />
            {distanceLabel}
          </div>
        )}

        {/* Bottom overlay: Floors & Vehicle Types & Price */}
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/75 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-md">
              <Layers size={12} className="text-primary" />
              {floors.length} {floors.length === 1 ? 'Floor' : 'Floors'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/75 px-2.5 py-1 backdrop-blur-md">
              {acceptsCars && <img src={vehicleCarImg} alt="Cars" className="h-3.5 w-auto object-contain" />}
              {acceptsMotos && <img src={vehicleMotoImg} alt="Motos" className="h-3.5 w-auto object-contain" />}
            </span>
          </div>
          {parking.pricePerHour !== undefined && (
            <span className="rounded-full border border-white/10 bg-black/75 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-md">
              {parking.pricePerHour} MAD/hr
            </span>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 truncate text-[15px] font-extrabold tracking-tight text-white transition group-hover:text-primary">
              <MapPin size={16} className="shrink-0 text-primary" />
              <span className="truncate">{parking.name}</span>
            </h3>
            <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-muted">
              <MapIcon size={12} className="shrink-0 text-primary/70" />
              <span className="truncate">
                {parking.address}, {parking.city}
              </span>
            </p>
          </div>

          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all',
              isFull
                ? 'border-danger/30 bg-danger/10 text-danger group-hover:bg-danger group-hover:text-white'
                : 'border-primary/25 bg-primary/[0.08] text-primary group-hover:bg-primary group-hover:text-[#07140A]',
            )}
          >
            <ChevronRight size={17} />
          </span>
        </div>

        {parking.description && (
          <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-white/70">
            {parking.description}
          </p>
        )}
      </div>
    </Link>
  );
}

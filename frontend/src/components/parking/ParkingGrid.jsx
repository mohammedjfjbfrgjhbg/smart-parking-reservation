import { CarFront, Check, Lock } from 'lucide-react';
import { cn } from '../../utils/cn.js';
import { statusLabel } from '../../utils/format.js';

function Spot({ spot, selected, onSelect }) {
  const disabled = spot.status !== 'available';
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect?.(spot)}
      aria-pressed={selected}
      aria-label={`Place ${spot.spotNumber} — ${statusLabel(spot.status)}`}
      className={cn(
        'group relative flex aspect-[1.08] flex-col items-center justify-center gap-1 rounded-2xl border text-center transition-all duration-200',
        spot.status === 'available' &&
          'border-primary/15 bg-primary/[0.07] text-primary hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/[0.13]',
        spot.status === 'reserved' && 'cursor-not-allowed border-danger/20 bg-danger/[0.09] text-danger',
        spot.status === 'inactive' && 'cursor-not-allowed border-white/[0.06] bg-white/[0.035] text-white/25',
        selected && 'scale-[1.02] border-primary bg-primary text-[#07140A] shadow-glow hover:bg-primary',
      )}
    >
      {selected ? (
        <Check size={15} strokeWidth={3} />
      ) : spot.status === 'reserved' ? (
        <Lock size={13} />
      ) : (
        <CarFront size={15} className="opacity-70" />
      )}
      <span className="text-[11px] font-extrabold tracking-wide">{spot.spotNumber}</span>
      <span className={cn('text-[8px] font-bold uppercase tracking-wider', selected ? 'text-[#07140A]/65' : 'opacity-60')}>
        {selected ? 'Sélectionnée' : statusLabel(spot.status)}
      </span>
      {selected && <span className="absolute inset-0 -z-10 rounded-2xl bg-primary/30 blur-md" />}
    </button>
  );
}

export function ParkingGrid({ spots = [], selectedId, onSelect }) {
  const floors = [...new Set(spots.map((spot) => spot.floor ?? 1))].sort((a, b) => a - b);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-4 text-[10px] font-semibold text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-md bg-primary" /> Disponible</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-md bg-danger" /> Réservée</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-md bg-white/20" /> Indisponible</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-md border-2 border-primary bg-primary/30" /> Sélectionnée</span>
      </div>

      <div className="space-y-7">
        {floors.map((floor) => {
          const floorSpots = spots.filter((spot) => (spot.floor ?? 1) === floor);
          const floorAvailable = floorSpots.filter((spot) => spot.status === 'available').length;
          return (
            <section key={floor}>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/45">
                  {floor === 0 ? 'Rez-de-chaussée' : `${floor}${floor === 1 ? 'er' : 'ème'} étage`}
                </p>
                <p className="text-[10px] font-semibold text-muted">
                  <span className="text-primary">{floorAvailable}</span> libre{floorAvailable > 1 ? 's' : ''} / {floorSpots.length}
                </p>
              </div>
              <div className="rounded-3xl border border-white/[0.05] bg-[#0E151D] p-4 sm:p-5">
                <div className="mb-4 flex items-center justify-between border-b border-dashed border-white/10 pb-3">
                  <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/20">Entrée</span>
                  <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-primary/60">
                    <span className="h-1 w-6 rounded-full bg-primary/30" /> Allée de circulation
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7">
                  {floorSpots.map((spot) => (
                    <Spot
                      key={spot.id}
                      spot={spot}
                      selected={selectedId === spot.id}
                      onSelect={onSelect}
                    />
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-dashed border-white/10 pt-3">
                  <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/20">Sortie</span>
                  <span className="text-[9px] font-semibold text-white/20">Smart Parking · plan indicatif</span>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

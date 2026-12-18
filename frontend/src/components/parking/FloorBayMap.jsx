import { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Zap,
} from 'lucide-react';
import vehicleCarGreen from '../../assets/vehicle-car.png';
import vehicleCarRed from '../../assets/vehicle-car-red.png';
import vehicleCarAmber from '../../assets/vehicle-car-amber.png';
import vehicleMotoGreen from '../../assets/vehicle-moto.png';
import vehicleMotoRed from '../../assets/vehicle-moto-red.png';
import vehicleMotoAmber from '../../assets/vehicle-moto-amber.png';
import { cn } from '../../utils/cn.js';

function formatBayCode(spotNumber = '') {
  return String(spotNumber).toUpperCase();
}

/**
 * Photorealistic Vehicle Sprite using the user's matching Green / Red / Amber PNGs
 * Clicking any bay seamlessly swaps the exact same car or motorcycle between Green (Free) and Red (Occupied)
 */
function VehicleBayImage({
  variant = 'free', // 'selected' | 'free' | 'reserved' | 'occupied'
  isMoto = false,
  facingLeft = false,
  className = '',
}) {
  const src = isMoto
    ? variant === 'occupied'
      ? vehicleMotoRed
      : variant === 'reserved'
        ? vehicleMotoAmber
        : vehicleMotoGreen
    : variant === 'occupied'
      ? vehicleCarRed
      : variant === 'reserved'
        ? vehicleCarAmber
        : vehicleCarGreen;

  const glow =
    variant === 'selected'
      ? 'drop-shadow(0 0 12px rgba(74,222,128,0.9))'
      : variant === 'free'
        ? 'drop-shadow(0 0 8px rgba(74,222,128,0.55))'
        : variant === 'reserved'
          ? 'drop-shadow(0 0 8px rgba(245,158,11,0.55))'
          : 'drop-shadow(0 0 9px rgba(239,68,68,0.65))';

  return (
    <img
      src={src}
      alt={isMoto ? 'Motorcycle bay' : 'Car bay'}
      draggable={false}
      style={{ filter: glow }}
      className={cn(
        'pointer-events-none select-none object-contain transition-all duration-200 group-hover:scale-110',
        isMoto ? 'h-9 w-11' : 'h-8 w-14',
        facingLeft && 'scale-x-[-1] group-hover:scale-x-[-1.1] group-hover:scale-y-110',
        className,
      )}
    />
  );
}

function resolveSpotVariant(spot, isSelected) {
  if (isSelected) return 'selected';
  if (spot.status === 'free') return 'free';
  if (spot.status === 'reserved') return 'reserved';
  return 'occupied';
}

function getSpotHint(zone, isMoto) {
  if (isMoto) return 'Dedicated Moto Bay · CCTV';
  if (zone === 'leftAngleInner' || zone === 'leftAngleOuter') return 'Close to Elevator & CCTV';
  if (zone === 'rightAngleInner' || zone === 'rightAngleOuter') return 'Near EV Charging & Exit';
  if (zone === 'leftWall') return 'Near Entrance Gate & Lobby';
  return 'Near Exit Gate & Ramp';
}

function GreenChevrons({ className = '', rotate = 0 }) {
  return (
    <svg
      viewBox="0 0 28 24"
      style={{ transform: `rotate(${rotate}deg)` }}
      className={cn('h-4 w-5 text-[#4ADE80]/75 drop-shadow-[0_0_6px_rgba(74,222,128,0.5)]', className)}
      aria-hidden="true"
    >
      <path
        d="M6 4 L14 10 L22 4 M6 10 L14 16 L22 10 M6 16 L14 22 L22 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Interactive 2D Architectural Herringbone Parking Floor Map
 * - mode="client": click any green bay to select it for booking
 * - mode="admin": click any vehicle bay directly to toggle Green (Free) <-> Red (Occupied)
 * - Supports dedicated Moto bays when floor vehicleType is 'motorcycles' or 'both' (Cars & Motos)
 */
export function FloorBayMap({
  floors = [],
  currentFloor = null,
  spots = [],
  spotReservations = {},
  selectedSpotId = null,
  onSelectSpot,
  onSelectFloor,
  onBack,
  mode = 'client',
}) {
  const floorIndex = useMemo(
    () => floors.findIndex((f) => f.floorNumber === currentFloor?.floorNumber),
    [floors, currentFloor],
  );

  const canPrev = floorIndex > 0;
  const canNext = floorIndex >= 0 && floorIndex < floors.length - 1;

  const goPrevFloor = () => {
    if (canPrev) onSelectFloor?.(floors[floorIndex - 1].floorNumber);
  };

  const goNextFloor = () => {
    if (canNext) onSelectFloor?.(floors[floorIndex + 1].floorNumber);
  };

  const floorVehicleType = currentFloor?.vehicleType || 'both';

  // Determine which columns hold Motorcycle bays vs Car bays
  const isZoneMoto = (zoneKey) => {
    if (floorVehicleType === 'motorcycles') return true;
    if (floorVehicleType === 'cars') return false;
    // 'both' (Cars & Motos): dedicate right outer zones to motorcycles and remaining zones to cars
    return zoneKey === 'rightWall' || zoneKey === 'rightAngleOuter';
  };

  // Partition floor spots across architectural zones
  const columns = useMemo(() => {
    const ordered = [...spots].sort((a, b) =>
      String(a.spotNumber || '').localeCompare(String(b.spotNumber || ''), undefined, { numeric: true }),
    );

    const zones = {
      leftWall: [],
      leftAngleOuter: [],
      leftAngleInner: [],
      rightAngleInner: [],
      rightAngleOuter: [],
      rightWall: [],
    };

    if (!ordered.length) return zones;

    const keys =
      ordered.length <= 16
        ? ['leftWall', 'leftAngleInner', 'rightAngleInner', 'rightWall']
        : ['leftWall', 'leftAngleOuter', 'leftAngleInner', 'rightAngleInner', 'rightAngleOuter', 'rightWall'];

    const base = Math.floor(ordered.length / keys.length);
    const rem = ordered.length % keys.length;
    let cursor = 0;

    keys.forEach((key, idx) => {
      const count = base + (idx < rem ? 1 : 0);
      zones[key] = ordered.slice(cursor, cursor + count);
      cursor += count;
    });

    return zones;
  }, [spots]);

  const handleBayClick = (spot) => {
    if (!onSelectSpot) return;
    if (mode === 'admin') {
      onSelectSpot(spot);
      return;
    }
    if (spot.status === 'free') {
      const id = spot.id || spot._id;
      onSelectSpot(id === selectedSpotId ? null : spot);
    }
  };

  const renderWallColumn = (list, zoneKey, side) => {
    const isLeft = side === 'left';
    const isMotoZone = isZoneMoto(zoneKey);

    return (
      <div className="flex flex-col">
        {/* Top Hatched Curb Island / Moto Zone Tag */}
        {isMotoZone && floorVehicleType === 'both' ? (
          <div className="mb-1 flex h-6 items-center justify-center rounded-sm border border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[9px] font-black uppercase tracking-wider text-[#4ADE80]">
            MOTO ZONE
          </div>
        ) : (
          <div
            className={cn(
              'mb-1 h-6 rounded-sm border border-white/15 opacity-75',
              isLeft ? 'rounded-r-lg' : 'rounded-l-lg',
            )}
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 3px, transparent 3px, transparent 8px)',
            }}
          />
        )}

        <div
          className={cn(
            'flex flex-col divide-y divide-white/15 border-y border-white/20',
            isLeft ? 'border-l border-white/25' : 'border-r border-white/25',
          )}
        >
          {list.map((spot) => {
            const spotId = spot.id || spot._id;
            const linkedRes = mode === 'admin' ? spotReservations[spotId] : null;
            const isSelected = mode === 'client' && spotId === selectedSpotId;
            const isClickable = mode === 'admin' || spot.status === 'free';
            const variant = resolveSpotVariant(spot, isSelected);
            const code = formatBayCode(spot.spotNumber);

            return (
              <button
                key={spotId}
                type="button"
                disabled={!isClickable}
                onClick={() => handleBayClick(spot)}
                title={
                  mode === 'admin'
                    ? linkedRes
                      ? `${code} · ${linkedRes.user?.name || 'Client'} (${linkedRes.referenceCode}) — Cliquez pour les détails`
                      : `${code} (${spot.status}) — Cliquez pour inspecter ou changer`
                    : `${code} (${spot.status})`
                }
                className={cn(
                  'group relative flex h-14 w-full items-center justify-center px-1.5 transition-all',
                  isClickable ? 'cursor-pointer hover:bg-white/[0.06]' : 'cursor-not-allowed opacity-90',
                  spot.status === 'occupied' && 'bg-[#EF4444]/[0.08]',
                  spot.status === 'reserved' && 'bg-white/[0.05]',
                  spot.status === 'free' && 'bg-[#4ADE80]/[0.05]',
                  isSelected &&
                    'z-20 rounded-md border border-[#4ADE80] bg-[#4ADE80]/18',
                )}
              >
                {linkedRes && (
                  <span
                    className="pointer-events-none absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-[#0B0E11]"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={cn(
                    'pointer-events-none absolute top-0 h-1.5 w-[1px] bg-white/30',
                    isLeft ? 'right-0' : 'left-0',
                  )}
                />
                <span
                  className={cn(
                    'pointer-events-none absolute bottom-0 h-1.5 w-[1px] bg-white/30',
                    isLeft ? 'right-0' : 'left-0',
                  )}
                />

                <div className="relative flex flex-col items-center justify-center">
                  <VehicleBayImage
                    variant={variant}
                    isMoto={isMotoZone}
                    facingLeft={!isLeft}
                  />
                  <span
                    className={cn(
                      'mt-0.5 rounded bg-[#0B0F15]/85 px-1 font-mono text-[8px] font-extrabold leading-none',
                      spot.status === 'occupied'
                        ? 'text-[#FCA5A5]'
                        : spot.status === 'reserved'
                          ? 'text-[#FCD34D]'
                          : 'text-[#86EFAC]',
                    )}
                  >
                    {code}
                  </span>
                </div>

                {isSelected && mode === 'client' && (
                  <div
                    className={cn(
                      'pointer-events-none absolute top-1/2 z-30 -translate-y-1/2 whitespace-nowrap rounded-xl border border-[#4ADE80]/50 bg-[#0D141C]/95 p-1.5 text-left shadow-[0_12px_30px_rgba(0,0,0,0.85)]',
                      isLeft ? 'left-[calc(100%+10px)]' : 'right-[calc(100%+10px)]',
                    )}
                  >
                    <div className="rounded-md bg-[#4ADE80] px-2 py-0.5 text-[10px] font-black tracking-wide text-[#05240F]">
                      SELECTED • {code}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 px-1 text-[10px] font-semibold text-white/85">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" />
                      {getSpotHint(zoneKey, isMotoZone)}
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderHerringboneColumn = (list, zoneKey, side) => {
    if (!list.length) return null;
    const isLeft = side === 'left';
    const skewDeg = isLeft ? 24 : -24;
    const isMotoZone = isZoneMoto(zoneKey);

    return (
      <div className="relative flex flex-col border-x border-white/20 px-1.5 py-2">
        {isMotoZone && floorVehicleType === 'both' && (
          <div className="mb-2 rounded-md border border-[#4ADE80]/30 bg-[#4ADE80]/10 py-0.5 text-center text-[9px] font-black uppercase tracking-wider text-[#4ADE80]">
            MOTO BAYS
          </div>
        )}
        <div className="flex flex-col gap-2.5">
          {list.map((spot) => {
            const spotId = spot.id || spot._id;
            const linkedRes = mode === 'admin' ? spotReservations[spotId] : null;
            const isSelected = mode === 'client' && spotId === selectedSpotId;
            const isClickable = mode === 'admin' || spot.status === 'free';
            const variant = resolveSpotVariant(spot, isSelected);
            const code = formatBayCode(spot.spotNumber);

            return (
              <div key={spotId} className="relative">
                <button
                  type="button"
                  disabled={!isClickable}
                  onClick={() => handleBayClick(spot)}
                  title={
                    mode === 'admin'
                      ? linkedRes
                        ? `${code} · ${linkedRes.user?.name || 'Client'} (${linkedRes.referenceCode}) — Cliquez pour les détails`
                        : `${code} (${spot.status}) — Cliquez pour inspecter ou changer`
                      : `${code} (${spot.status})`
                  }
                  style={{ transform: `skewY(${skewDeg}deg)` }}
                  className={cn(
                    'group relative flex h-16 w-full items-center justify-center border-y border-white/20 transition-all',
                    isClickable ? 'cursor-pointer hover:border-white/50 hover:bg-white/[0.06]' : 'cursor-not-allowed',
                    spot.status === 'occupied' && 'border-[#EF4444]/35 bg-[#EF4444]/[0.09]',
                    spot.status === 'free' && 'border-[#4ADE80]/25 bg-[#4ADE80]/[0.05]',
                    spot.status === 'reserved' && 'border-white/30 bg-white/[0.06]',
                    isSelected &&
                      'z-20 rounded-lg border-2 border-[#4ADE80] bg-[#4ADE80]/20',
                  )}
                >
                  {linkedRes && (
                    <span
                      className="pointer-events-none absolute right-2 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-[#0B0E11]"
                      aria-hidden="true"
                    />
                  )}
                  {isSelected && (
                    <>
                      <span className="pointer-events-none absolute left-1.5 top-1.5 h-2 w-2 border-l-2 border-t-2 border-white/90" />
                      <span className="pointer-events-none absolute right-1.5 top-1.5 h-2 w-2 border-r-2 border-t-2 border-white/90" />
                      <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-2 w-2 border-b-2 border-l-2 border-white/90" />
                      <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-2 w-2 border-b-2 border-r-2 border-white/90" />
                    </>
                  )}

                  <div
                    style={{
                      transform: `skewY(${-skewDeg}deg)`,
                    }}
                    className="relative flex flex-col items-center justify-center"
                  >
                    <VehicleBayImage
                      variant={variant}
                      isMoto={isMotoZone}
                      facingLeft={!isLeft}
                    />
                    <span
                      className={cn(
                        'mt-0.5 rounded px-1 font-mono text-[8px] font-extrabold leading-none',
                        isSelected
                          ? 'bg-[#052E16] text-[#4ADE80]'
                          : spot.status === 'occupied'
                            ? 'text-[#FCA5A5]'
                            : spot.status === 'reserved'
                              ? 'text-[#FCD34D]'
                              : 'text-[#86EFAC]',
                      )}
                    >
                      {code}
                    </span>
                  </div>
                </button>

                {isSelected && mode === 'client' && (
                  <div
                    className={cn(
                      'pointer-events-none absolute top-1/2 z-30 -translate-y-1/2 whitespace-nowrap rounded-xl border border-[#4ADE80]/45 bg-[#101822]/95 p-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.85)]',
                      isLeft ? 'left-[calc(100%+8px)]' : 'right-[calc(100%+8px)]',
                    )}
                  >
                    <div className="rounded-md bg-[#4ADE80] px-2.5 py-0.5 text-[10px] font-black tracking-wide text-[#05240F]">
                      SELECTED • {code}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 px-1 text-[10px] font-semibold text-white/85">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80] shadow-[0_0_6px_#4ADE80]" />
                      {getSpotHint(zoneKey, isMotoZone)}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const hasOuterHerringbone =
    columns.leftAngleOuter.length > 0 || columns.rightAngleOuter.length > 0;

  return (
    <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-white/[0.08] bg-[#12161D] p-4 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)] sm:p-5">
      {/* Top Bar: Back Button | < Floor Name > + Available Pill | Prev/Next Arrows */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack || goPrevFloor}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#181E27] text-white/75 transition hover:border-[#4ADE80]/40 hover:text-white"
          aria-label="Back"
        >
          <ArrowLeft size={15} />
        </button>

        <div className="text-center">
          <div className="inline-flex items-center gap-2.5">
            <button
              type="button"
              disabled={!canPrev}
              onClick={goPrevFloor}
              className="rounded-lg p-1 text-white/60 transition hover:text-white disabled:opacity-25"
              aria-label="Previous floor"
            >
              <ChevronLeft size={17} />
            </button>
            <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
              {currentFloor?.name || '1st Floor'}
            </h2>
            <button
              type="button"
              disabled={!canNext}
              onClick={goNextFloor}
              className="rounded-lg p-1 text-white/60 transition hover:text-white disabled:opacity-25"
              aria-label="Next floor"
            >
              <ChevronRight size={17} />
            </button>
          </div>

          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#4ADE80]/25 bg-[#12261B] px-3 py-0.5 text-[11px] font-bold">
              <span className={currentFloor?.isFull ? 'text-danger' : 'text-[#4ADE80]'}>
                {currentFloor?.freeSpots ?? 0} Available
              </span>
              <span className="text-white/55">/ {currentFloor?.totalSpots ?? spots.length} Total Bays</span>
            </span>
            {mode === 'admin' && (
              <span className="text-[11px] font-semibold text-white/55">
                Cliquez sur une place pour voir le conducteur ou changer son statut
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canPrev}
            onClick={goPrevFloor}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#181E27] text-white/75 transition hover:border-[#4ADE80]/40 hover:text-white disabled:opacity-30"
            aria-label="Previous level"
          >
            <ArrowLeft size={14} />
          </button>
          <button
            type="button"
            disabled={!canNext}
            onClick={goNextFloor}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#181E27] text-white/75 transition hover:border-[#4ADE80]/40 hover:text-white disabled:opacity-30"
            aria-label="Next level"
          >
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Architectural Entrance / Exit Roadway Header */}
      <div className="relative mt-4">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <ArrowRight size={15} className="text-[#4ADE80]" />
            <div className="border-l border-white/25 pl-2 leading-tight">
              <p className="text-[10px] font-bold text-white/85">Entrance</p>
              <p className="text-[10px] font-semibold text-white/55">Gate</p>
            </div>
          </div>

          <div className="hidden items-center gap-16 sm:flex">
            <GreenChevrons rotate={-42} />
            <GreenChevrons rotate={42} />
          </div>

          <div className="flex items-center gap-2">
            <div className="border-r border-white/25 pr-2 text-right leading-tight">
              <p className="text-[10px] font-bold text-white/85">Exit Gate</p>
            </div>
            <ArrowRight size={15} className="text-[#4ADE80]" />
          </div>
        </div>

        <svg viewBox="0 0 600 26" className="mt-1 h-5 w-full text-white/20" preserveAspectRatio="none" aria-hidden="true">
          <path d="M 0 3 L 95 3 L 165 24" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M 600 3 L 505 3 L 435 24" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </div>

      {/* Main 2D Herringbone Garage Floor Grid */}
      <div className="overflow-x-auto pb-2 pt-1">
        <div
          className={cn(
            'mx-auto grid min-w-[540px] items-start gap-2',
            hasOuterHerringbone
              ? 'grid-cols-[78px_1fr_1fr_40px_1fr_1fr_78px]'
              : 'grid-cols-[88px_1fr_44px_1fr_88px]',
          )}
        >
          {renderWallColumn(columns.leftWall, 'leftWall', 'left')}

          {hasOuterHerringbone &&
            renderHerringboneColumn(columns.leftAngleOuter, 'leftAngleOuter', 'left')}

          {renderHerringboneColumn(columns.leftAngleInner, 'leftAngleInner', 'left')}

          <div className="flex h-full min-h-[260px] flex-col items-center justify-around border-x border-white/10 py-6">
            <GreenChevrons />
            <GreenChevrons />
            <GreenChevrons />
            <GreenChevrons />
          </div>

          {renderHerringboneColumn(columns.rightAngleInner, 'rightAngleInner', 'right')}

          {hasOuterHerringbone &&
            renderHerringboneColumn(columns.rightAngleOuter, 'rightAngleOuter', 'right')}

          {renderWallColumn(columns.rightWall, 'rightWall', 'right')}
        </div>
      </div>

      {/* Bottom Landmarks: Elevator & Main Lobby | EV Charging Station */}
      <div className="mt-2 flex items-center justify-between px-6 sm:px-14">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] text-white/70">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="4" y="3" width="16" height="18" rx="2" />
              <line x1="12" y1="3" x2="12" y2="21" />
              <path d="M8 9l1.5-2L11 9M13 15l1.5 2 1.5-2" />
            </svg>
          </div>
          <span className="mt-1 text-[10px] font-semibold leading-tight text-white/45">
            Elevator &amp;
            <br />
            Main Lobby
          </span>
        </div>

        <div className="flex flex-col items-center text-center">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#4ADE80]/35 bg-[#4ADE80]/12 text-[#4ADE80] shadow-[0_0_14px_rgba(74,222,128,0.35)]">
            <Zap size={15} />
          </div>
          <span className="mt-1 text-[10px] font-semibold leading-tight text-white/45">
            EV Charging
            <br />
            Station
          </span>
        </div>
      </div>
    </div>
  );
}

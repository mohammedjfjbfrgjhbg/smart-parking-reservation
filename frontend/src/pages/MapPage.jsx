import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Compass,
  LocateFixed,
  MapPin,
  Navigation,
  Play,
  Search,
  Square,
  Ticket,
  X,
  XCircle,
} from 'lucide-react';
import { SmartParkingMap } from '../components/parking/SmartParkingMap.jsx';
import { LoadingScreen } from '../components/common/Spinner.jsx';
import { parkingService } from '../services/parkingService.js';
import { reservationService } from '../services/reservationService.js';
import { apiError } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import {
  computeBearing,
  formatDistance,
  formatDuration,
  haversineMeters,
  useGeolocation,
} from '../hooks/useGeolocation.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { trimRouteFromPosition } from '../utils/routeHelpers.js';
import { formatKm, resolveImageUrl } from '../utils/format.js';
import { cn } from '../utils/cn.js';

const ARRIVAL_THRESHOLD_METERS = 10;

/**
 * Interpolates smooth waypoints along a Mapbox route so Simulate Drive visibly glides along the road
 */
function densifyRoutePath(points, stepMeters = 28) {
  if (!points || points.length < 2) return points || [];
  const dense = [points[0]];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const segMeters = haversineMeters(a, b) || 0;
    const steps = Math.max(1, Math.ceil(segMeters / stepMeters));
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      dense.push({
        lat: a.lat + (b.lat - a.lat) * t,
        lng: a.lng + (b.lng - a.lng) * t,
      });
    }
  }
  // Cap at ~75 smooth frames so even long 5km Casablanca routes finish in ~14 seconds
  if (dense.length > 75) {
    const stride = dense.length / 75;
    const sampled = [];
    for (let i = 0; i < 74; i += 1) {
      sampled.push(dense[Math.floor(i * stride)]);
    }
    sampled.push(dense[dense.length - 1]);
    return sampled;
  }
  return dense;
}

export function MapPage() {
  useDocumentTitle('Mapbox Live Maps — Smart Parking Casablanca');
  const [searchParams] = useSearchParams();
  const targetParam = searchParams.get('target');
  const autoNavParam = searchParams.get('navigate') === '1';

  const toast = useToast();
  const { socket } = useSocket();
  const {
    coords,
    setCoords,
    heading,
    setHeading,
    refreshLocation,
    startWatching,
    stopWatching,
  } = useGeolocation({ autoFetch: true });

  const [parkings, setParkings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'green' | 'red'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedParking, setSelectedParking] = useState(null);

  const [isNavigating, setIsNavigating] = useState(false);
  const [navOrigin, setNavOrigin] = useState(null);
  const [routePath, setRoutePath] = useState([]);
  const [remainingMeters, setRemainingMeters] = useState(0);
  const [etaSeconds, setEtaSeconds] = useState(0);
  const [arrivedParking, setArrivedParking] = useState(null);
  const [activePass, setActivePass] = useState(null);
  const [cancellingPass, setCancellingPass] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const simTimerRef = useRef(null);
  const autoStartedRef = useRef(false);
  const lastGpsPingRef = useRef(0);

  const hasActivePass = Boolean(
    activePass && ['reserved', 'checked_in'].includes(activePass.status),
  );

  const loadMapData = useCallback(async () => {
    try {
      const [list, myReservations] = await Promise.all([
        parkingService.list({ lat: coords.lat, lng: coords.lng, sort: 'nearest' }),
        reservationService.listMine().catch(() => []),
      ]);
      setParkings(list);
      const active = (myReservations || []).find((r) =>
        ['reserved', 'checked_in'].includes(r.status),
      );
      setActivePass(active || null);

      // If client has an active reservation -> automatically lock map to that parking and launch live GPS route + car arrow!
      if (active) {
        const reservedParking = list.find((p) => p.id === active.parkingId);
        if (reservedParking) {
          setSelectedParking(reservedParking);
          if (active.status === 'reserved' && !autoStartedRef.current) {
            autoStartedRef.current = true;
            setNavOrigin(coords);
            setIsNavigating(true);
            setArrivedParking(null);
            startWatching();
          }
          return;
        }
      }

      if (targetParam) {
        const match = list.find((p) => p.id === targetParam);
        if (match) {
          setSelectedParking(match);
          if (autoNavParam && !autoStartedRef.current) {
            autoStartedRef.current = true;
            setNavOrigin(coords);
            setIsNavigating(true);
            setArrivedParking(null);
            startWatching();
          }
        }
      }
    } catch (error) {
      toast.error(apiError(error, 'Failed to load map parkings.'));
    } finally {
      setLoading(false);
    }
  }, [coords, targetParam, autoNavParam, startWatching, toast]);

  useEffect(() => {
    loadMapData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetParam]);

  const stopSimulation = useCallback(() => {
    if (simTimerRef.current) {
      clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    setSimulating(false);
  }, []);

  const stopNavigation = useCallback(() => {
    stopSimulation();
    stopWatching();
    setIsNavigating(false);
    setRoutePath([]);
    setRemainingMeters(0);
    setEtaSeconds(0);
  }, [stopSimulation, stopWatching]);

  // Socket.IO live pin color & count updates (green <-> red)
  useEffect(() => {
    if (!socket) return undefined;
    const onUpdated = ({ parking }) => {
      if (!parking) return;
      setParkings((prev) =>
        prev.map((p) =>
          p.id === parking.id
            ? { ...parking, distanceKm: p.distanceKm ?? parking.distanceKm }
            : p,
        ),
      );
      setSelectedParking((prev) =>
        prev?.id === parking.id ? { ...parking, distanceKm: prev.distanceKm } : prev,
      );
    };
    const onReservationUpdated = ({ reservation }) => {
      if (!reservation) return;
      if (activePass && reservation.id === activePass.id) {
        if (['cancelled', 'completed'].includes(reservation.status)) {
          setActivePass(null);
          autoStartedRef.current = false;
          stopNavigation();
          setSelectedParking(null);
          setArrivedParking(null);
          toast.info(
            reservation.status === 'completed'
              ? 'Session completed! All Casablanca parkings are visible again.'
              : 'Reservation ended. All Casablanca parkings are visible again.',
          );
        } else {
          setActivePass(reservation);
        }
      }
    };
    socket.on('parking:updated', onUpdated);
    socket.on('reservation:updated', onReservationUpdated);
    return () => {
      socket.off('parking:updated', onUpdated);
      socket.off('reservation:updated', onReservationUpdated);
    };
  }, [socket, activePass, stopNavigation, toast]);

  const startNavigationTo = useCallback(
    (parking) => {
      if (!parking) return;
      stopSimulation();
      setSelectedParking(parking);
      setArrivedParking(null);

      // If simulated coords were left right on top of the parking (<= 20m), start from ~900m away so the route can actually be driven
      const dist = haversineMeters(coords, { lat: parking.latitude, lng: parking.longitude });
      let origin = coords;
      if (dist !== null && dist <= 20) {
        origin = { lat: parking.latitude + 0.0065, lng: parking.longitude + 0.0055 };
        setCoords(origin);
      }

      setNavOrigin(origin);
      setIsNavigating(true);
      startWatching();
    },
    [coords, setCoords, startWatching, stopSimulation],
  );

  const handleRouteReady = useCallback(
    ({ path, distanceMeters, durationSeconds }) => {
      setRoutePath(path);
      setRemainingMeters(distanceMeters);
      setEtaSeconds(durationSeconds);
      if (path?.length >= 2) {
        setHeading(computeBearing(path[0], path[1]));
      }
    },
    [setHeading],
  );

  // Update remaining distance/ETA from trimmed Mapbox route, sync live GPS ping, & auto-accept at <= 10m
  useEffect(() => {
    if (!isNavigating || !selectedParking) return;

    const directDist = haversineMeters(coords, {
      lat: selectedParking.latitude,
      lng: selectedParking.longitude,
    });

    if (routePath.length > 0) {
      const { remainingMeters: trimmedMeters } = trimRouteFromPosition(routePath, coords);
      setRemainingMeters(trimmedMeters);
      setEtaSeconds(Math.max(15, Math.round(trimmedMeters / 9.5)));
    } else if (directDist !== null) {
      setRemainingMeters(directDist);
      setEtaSeconds(Math.max(15, Math.round(directDist / 9.5)));
    }

    const hasReservedPassHere =
      activePass &&
      activePass.status === 'reserved' &&
      activePass.parkingId === selectedParking.id;

    const reachedZone = directDist !== null && directDist <= ARRIVAL_THRESHOLD_METERS;
    const nowMs = Date.now();

    if (hasReservedPassHere && (reachedZone || nowMs - lastGpsPingRef.current >= 4000)) {
      lastGpsPingRef.current = nowMs;
      reservationService
        .pingGps(activePass.id, {
          lat: coords.lat,
          lng: coords.lng,
          remainingEtaMinutes: Math.max(1, Math.ceil((etaSeconds || 60) / 60)),
        })
        .then((res) => {
          if (res?.reservation) setActivePass(res.reservation);
          if (res?.action === 'auto_accepted') {
            toast.success(
              'Bienvenue au parking ! Votre arrivée est confirmée et votre place est prête.',
            );
          } else if (res?.action === 'traffic_extended') {
            toast.info(res.message);
          } else if (res?.action === 'auto_rejected') {
            toast.error(res.message);
            setActivePass(null);
          }
        })
        .catch(() => {});
    }

    if (reachedZone) {
      const destination = selectedParking;
      stopNavigation();
      setArrivedParking(destination);
      if (!hasReservedPassHere) {
        toast.success(`Vous êtes arrivé à ${destination.name}. Sélectionnez un étage pour réserver.`);
      }
    }
  }, [isNavigating, selectedParking, coords, routePath, activePass, etaSeconds, stopNavigation, toast]);

  // Demo Drive Simulator: smoothly glides the car arrow along the densified Mapbox route
  const startDemoSimulation = () => {
    if (!routePath.length || simulating) return;
    stopWatching();
    const smoothSteps = densifyRoutePath(routePath, 28);
    if (smoothSteps.length < 2) return;

    setSimulating(true);
    let idx = 0;
    setCoords(smoothSteps[0]);
    setHeading(computeBearing(smoothSteps[0], smoothSteps[1]));

    simTimerRef.current = setInterval(() => {
      idx += 1;
      if (idx >= smoothSteps.length) {
        // Snap cleanly inside the <= 10m arrival zone at the parking entrance
        if (selectedParking) {
          setCoords({
            lat: selectedParking.latitude + 0.00004,
            lng: selectedParking.longitude,
          });
        } else {
          setCoords(smoothSteps[smoothSteps.length - 1]);
        }
        stopSimulation();
        return;
      }
      const prev = smoothSteps[idx - 1];
      const next = smoothSteps[idx];
      setHeading(computeBearing(prev, next));
      setCoords(next);
    }, 180);
  };

  useEffect(() => () => stopSimulation(), [stopSimulation]);

  const handleCancelActivePass = async () => {
    if (!activePass || !activePass.canCancel) return;
    setCancellingPass(true);
    try {
      await reservationService.cancel(activePass.id);
      setActivePass(null);
      autoStartedRef.current = false;
      stopNavigation();
      setSelectedParking(null);
      setArrivedParking(null);
      toast.success('Reservation cancelled. All Casablanca parkings are back on the map.');
      loadMapData();
    } catch (error) {
      toast.error(apiError(error, 'Could not cancel reservation.'));
    } finally {
      setCancellingPass(false);
    }
  };

  const filteredParkings = useMemo(() => {
    // While client has an active reservation (reserved or checked_in), show ONLY their reserved parking
    if (hasActivePass && activePass?.parkingId) {
      return parkings.filter((p) => p.id === activePass.parkingId);
    }

    return parkings.filter((p) => {
      if (filterMode === 'green' && p.isFull) return false;
      if (filterMode === 'red' && !p.isFull) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [parkings, filterMode, searchQuery, hasActivePass, activePass?.parkingId]);

  if (loading) return <LoadingScreen label="Loading interactive Casablanca Mapbox map..." />;

  return (
    <div className="relative -mx-4 -mt-6 h-[calc(100vh-70px)] overflow-hidden sm:-mx-7 lg:-mx-9">
      {/* Mapbox GL JS Canvas */}
      <SmartParkingMap
        parkings={filteredParkings}
        selectedParking={selectedParking}
        onSelectParking={(p) => setSelectedParking(p)}
        carPos={coords}
        heading={heading}
        isNavigating={isNavigating}
        isFollowing={simulating}
        navOrigin={navOrigin}
        routePath={routePath}
        onRouteReady={handleRouteReady}
      />

      {/* Top-left Floating Controls: Active Reservation Lock Card OR Search & Filter Bar */}
      <div className="pointer-events-none absolute left-4 right-4 top-4 z-10 flex flex-col gap-2.5 sm:max-w-md">
        {hasActivePass ? (
          <div className="pointer-events-auto rounded-2xl border border-primary/40 bg-[#09150E]/92 p-3.5 shadow-2xl backdrop-blur-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-primary">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
                  {activePass.status === 'checked_in'
                    ? 'Parked · Checked In'
                    : 'Active Reservation · Navigation Locked'}
                </p>
                <h3 className="mt-0.5 text-sm font-extrabold text-white">
                  {selectedParking?.name || activePass.parking?.name}
                </h3>
                <p className="mt-0.5 text-[11px] text-white/75">
                  Pass <strong className="text-primary">{activePass.referenceCode}</strong> ·{' '}
                  {activePass.floorName}
                  {activePass.spot?.spotNumber ? ` (${activePass.spot.spotNumber})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={refreshLocation}
                className="rounded-xl border border-white/10 bg-white/[0.06] p-2 text-primary hover:bg-primary/15"
                title="Center on my GPS"
              >
                <LocateFixed size={15} />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {activePass.status === 'reserved' && !isNavigating && selectedParking && (
                <button
                  type="button"
                  onClick={() => startNavigationTo(selectedParking)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-[11px] font-extrabold text-[#07140A]"
                >
                  <Navigation size={13} /> Resume Route
                </button>
              )}
              <Link
                to="/active"
                className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-3 py-1.5 text-[11px] font-extrabold text-primary hover:bg-primary/20"
              >
                <Ticket size={13} /> Open Pass
              </Link>
              {activePass.canCancel && (
                <button
                  type="button"
                  disabled={cancellingPass}
                  onClick={handleCancelActivePass}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-danger/35 bg-danger/10 px-3 py-1.5 text-[11px] font-extrabold text-danger hover:bg-danger/20"
                >
                  <XCircle size={13} /> {cancellingPass ? 'Cancelling...' : 'Cancel'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/10 bg-[#0B0E11]/90 p-2 shadow-2xl backdrop-blur-xl">
              <Search size={16} className="ml-2 shrink-0 text-primary" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter map parkings..."
                className="w-full bg-transparent py-1.5 text-xs text-white placeholder:text-white/40"
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery('')} className="p-1 text-muted hover:text-white">
                  <X size={14} />
                </button>
              )}
              <button
                type="button"
                onClick={refreshLocation}
                className="rounded-xl border border-white/10 bg-white/[0.06] p-2 text-primary hover:bg-primary/15"
                title="Center on my GPS"
              >
                <LocateFixed size={15} />
              </button>
            </div>

            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: `All (${parkings.length})` },
                { id: 'green', label: 'Green · Open', dot: 'bg-primary' },
                { id: 'red', label: 'Red · Full', dot: 'bg-danger' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold backdrop-blur-md transition',
                    filterMode === tab.id
                      ? 'border-primary/40 bg-[#0B1F10]/90 text-primary'
                      : 'border-white/10 bg-[#0B0E11]/85 text-white/80 hover:text-white',
                  )}
                >
                  {tab.dot && <span className={cn('h-2 w-2 rounded-full', tab.dot)} />}
                  {tab.label}
                </button>
              ))}

              <span className="rounded-full border border-white/10 bg-[#0B0E11]/80 px-2.5 py-1 text-[10px] font-semibold text-muted backdrop-blur-md">
                Mapbox Navigation Night
              </span>
            </div>
          </>
        )}
      </div>

      {/* Selected Parking Floating Card */}
      {selectedParking && !isNavigating && !arrivedParking && (
        <div className="absolute bottom-20 left-4 right-4 z-10 sm:bottom-6 sm:left-auto sm:right-6 sm:w-[370px]">
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#131920]/95 shadow-2xl backdrop-blur-xl">
            <div className="relative h-36">
              <img
                src={resolveImageUrl(selectedParking.coverImage || selectedParking.images?.[0]?.url)}
                alt={selectedParking.name}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#131920] via-transparent to-black/30" />
              <button
                type="button"
                onClick={() => setSelectedParking(null)}
                className="absolute right-3 top-3 rounded-full bg-black/60 p-1.5 text-white hover:bg-black"
                aria-label="Close card"
              >
                <X size={15} />
              </button>
              <span
                className={cn(
                  'absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold backdrop-blur-md',
                  selectedParking.isFull
                    ? 'border-danger/40 bg-[#1B0C0E]/90 text-danger'
                    : 'border-primary/40 bg-[#0A180E]/90 text-primary',
                )}
              >
                <span className={cn('h-2 w-2 rounded-full', selectedParking.isFull ? 'bg-danger' : 'bg-primary')} />
                {selectedParking.isFull
                  ? 'FULL · 0 Free'
                  : `${selectedParking.freeSpots} / ${selectedParking.totalSpots} Free`}
              </span>
            </div>

            <div className="p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-extrabold text-white">{selectedParking.name}</h3>
                {formatKm(selectedParking.distanceKm) && (
                  <span className="shrink-0 rounded-lg bg-white/[0.06] px-2 py-1 text-[11px] font-bold text-primary">
                    {formatKm(selectedParking.distanceKm)}
                  </span>
                )}
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                <MapPin size={13} className="shrink-0 text-primary" />
                <span className="line-clamp-1">{selectedParking.address}</span>
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {(selectedParking.floors || []).map((f) => (
                  <span
                    key={f.floorNumber}
                    className={cn(
                      'rounded-lg border px-2 py-1 text-[10px] font-bold',
                      f.isFull
                        ? 'border-danger/30 bg-danger/10 text-danger'
                        : 'border-primary/25 bg-primary/10 text-primary',
                    )}
                  >
                    {f.name}: {f.freeSpots}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex gap-2">
                <Link
                  to={`/parkings/${selectedParking.id}`}
                  className={cn(
                    'flex-1 rounded-2xl px-3.5 py-3 text-center text-xs font-extrabold transition',
                    selectedParking.isFull
                      ? 'border border-danger/30 bg-danger/10 text-danger'
                      : 'bg-primary text-[#07140A] hover:bg-primary-soft',
                  )}
                >
                  {selectedParking.isFull ? 'Inspect Floors (Full)' : 'Choose Floor & Reserve'}
                </Link>
                <button
                  type="button"
                  onClick={() => startNavigationTo(selectedParking)}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-primary/30 bg-primary/10 px-3.5 py-3 text-xs font-extrabold text-primary transition hover:bg-primary/20"
                >
                  <Navigation size={14} /> Route
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Live GPS Navigation HUD */}
      {isNavigating && selectedParking && (
        <div className="absolute bottom-20 left-4 right-4 z-20 mx-auto max-w-xl sm:bottom-6">
          <div className="rounded-3xl border border-primary/35 bg-[#0B0E11]/95 p-4 shadow-[0_16px_50px_-10px_rgba(117,247,121,0.35)] backdrop-blur-xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-[#07140A]">
                  <Compass size={22} />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
                    Live Mapbox GPS Route
                  </p>
                  <h4 className="text-sm font-extrabold text-white">{selectedParking.name}</h4>
                  <p className="text-xs text-muted">
                    Remaining:{' '}
                    <strong className="text-primary">{formatDistance(remainingMeters)}</strong> · ETA{' '}
                    <strong className="text-white">{formatDuration(etaSeconds)}</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {routePath.length > 1 && !simulating && (
                  <button
                    type="button"
                    onClick={startDemoSimulation}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/15 px-3 py-2 text-xs font-bold text-primary hover:bg-primary/25"
                    title="Simulate car driving along route"
                  >
                    <Play size={13} /> Simulate Drive
                  </button>
                )}
                <button
                  type="button"
                  onClick={stopNavigation}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-danger/30 bg-danger/15 px-3 py-2 text-xs font-bold text-danger hover:bg-danger/25"
                >
                  <Square size={13} /> Stop
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Arrival Banner */}
      {arrivedParking && (
        <div className="absolute bottom-20 left-4 right-4 z-20 mx-auto max-w-lg sm:bottom-6">
          <div className="rounded-3xl border border-primary bg-[#09180D]/95 p-5 shadow-[0_0_40px_rgba(117,247,121,0.45)] backdrop-blur-xl">
            <div className="flex items-start gap-3">
              <CheckCircle2 size={28} className="shrink-0 text-primary" />
              <div className="flex-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
                  Destination Reached
                </p>
                <h3 className="mt-0.5 text-lg font-extrabold text-white">
                  You have arrived at {arrivedParking.name}!
                </h3>
                {activePass && activePass.parkingId === arrivedParking.id ? (
                  <p className="mt-1 text-xs text-white/85">
                    Show pass <strong>{activePass.referenceCode}</strong> at the gate and proceed to{' '}
                    <strong className="text-primary">{activePass.floorName}</strong>.
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-muted">
                    Select a floor inside to reserve an available spot instantly.
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    to={activePass?.parkingId === arrivedParking.id ? '/active' : `/parkings/${arrivedParking.id}`}
                    className="rounded-xl bg-primary px-4 py-2 text-xs font-extrabold text-[#07140A]"
                  >
                    {activePass?.parkingId === arrivedParking.id ? 'Open Active Pass' : 'Reserve Floor Now'}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setArrivedParking(null)}
                    className="rounded-xl border border-white/15 px-3 py-2 text-xs font-bold text-white"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

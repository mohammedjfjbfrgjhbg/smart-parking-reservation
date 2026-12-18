import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Layers,
  MapPin,
  Navigation,
  Radio,
  ShieldAlert,
  Ticket,
  Timer,
  XCircle,
} from 'lucide-react';
import { LoadingScreen } from '../components/common/Spinner.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { reservationService } from '../services/reservationService.js';
import { apiError } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { haversineMeters, useGeolocation } from '../hooks/useGeolocation.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatDateTime, resolveImageUrl, statusLabel, statusTone } from '../utils/format.js';
import { cn } from '../utils/cn.js';

function formatCountdown(ms) {
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ActivePass() {
  useDocumentTitle('Active Pass — Smart Parking');
  const toast = useToast();
  const { socket } = useSocket();
  const { coords, startWatching, stopWatching } = useGeolocation({ autoFetch: true });

  const [pass, setPass] = useState(null);
  const [recentAutoRejected, setRecentAutoRejected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const expiryTriggeredRef = useRef(false);

  const loadActive = useCallback(async () => {
    try {
      const list = await reservationService.listMine();
      const active = (list || []).find((r) => ['reserved', 'checked_in'].includes(r.status));
      setPass(active || null);

      if (!active) {
        const latestRejected = (list || []).find(
          (r) => r.status === 'cancelled' && r.cancelReason === 'gps_no_show_expired',
        );
        if (latestRejected) {
          setRecentAutoRejected(latestRejected);
        }
      } else {
        setRecentAutoRejected(null);
      }
    } catch (error) {
      toast.error(apiError(error, 'Unable to load active pass.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadActive();
  }, [loadActive]);

  useEffect(() => {
    if (!socket) return undefined;
    const onUpdated = () => loadActive();
    socket.on('reservation:updated', onUpdated);
    return () => socket.off('reservation:updated', onUpdated);
  }, [socket, loadActive]);

  // 1-second live countdown ticker while reservation is active
  useEffect(() => {
    if (!pass || pass.status !== 'reserved') return undefined;
    expiryTriggeredRef.current = false;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [pass]);

  // Start watching browser GPS while en-route (`status === 'reserved'`)
  useEffect(() => {
    if (pass?.status === 'reserved') {
      startWatching();
      return () => stopWatching();
    }
    return undefined;
  }, [pass?.status, startWatching, stopWatching]);

  const sendGpsPing = useCallback(
    async ({
      lat,
      lng,
      trafficDelay = false,
      remainingEtaMinutes,
      forceEvaluateExpiry = false,
      silent = false,
    }) => {
      if (!pass || pass.status !== 'reserved') return;
      if (!silent) setPinging(true);
      try {
        const result = await reservationService.pingGps(pass.id, {
          lat,
          lng,
          trafficDelay,
          remainingEtaMinutes,
          forceEvaluateExpiry,
        });
        if (result?.action === 'auto_accepted') {
          setPass(result.reservation);
          toast.success(
            result.message || 'Bienvenue au parking ! Votre arrivée est confirmée et votre place est prête.',
          );
        } else if (result?.action === 'traffic_extended') {
          setPass(result.reservation);
          toast.info(
            result.message || "Trafic dense détecté : +15 min ajoutées à votre délai d'arrivée.",
          );
        } else if (result?.action === 'auto_rejected') {
          setPass(null);
          setRecentAutoRejected(result.reservation);
          toast.error(
            result.message || "Votre réservation a expiré suite à un retard d'arrivée et la place a été libérée.",
          );
        } else if (result?.reservation) {
          setPass(result.reservation);
        }
      } catch (error) {
        if (!silent) toast.error(apiError(error, 'GPS update failed.'));
      } finally {
        if (!silent) setPinging(false);
      }
    },
    [pass, toast],
  );

  // Automatic background GPS + live Mapbox Traffic ETA ping every 10 seconds while en-route
  useEffect(() => {
    if (!pass || pass.status !== 'reserved') return undefined;
    const interval = setInterval(async () => {
      if (!Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) return;
      let remainingEtaMinutes;
      const mbToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
      if (mbToken && pass.parking) {
        try {
          const res = await fetch(
            `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/${coords.lng},${coords.lat};${pass.parking.longitude},${pass.parking.latitude}?overview=false&access_token=${encodeURIComponent(mbToken)}`,
          );
          const data = await res.json();
          const dur = data?.routes?.[0]?.duration;
          if (Number.isFinite(dur) && dur > 0) {
            remainingEtaMinutes = Math.ceil(dur / 60);
          }
        } catch {
          // ignore network hiccup
        }
      }
      sendGpsPing({
        lat: coords.lat,
        lng: coords.lng,
        remainingEtaMinutes,
        silent: true,
      });
    }, 10000);
    return () => clearInterval(interval);
  }, [pass, coords.lat, coords.lng, sendGpsPing]);

  // Auto-evaluate as soon as countdown reaches 00:00
  const expiresAtMs = pass?.expiresAt ? new Date(pass.expiresAt).getTime() : null;
  const remainingMs = expiresAtMs ? Math.max(0, expiresAtMs - nowMs) : null;

  useEffect(() => {
    if (
      pass?.status === 'reserved' &&
      remainingMs !== null &&
      remainingMs <= 0 &&
      !expiryTriggeredRef.current
    ) {
      expiryTriggeredRef.current = true;
      sendGpsPing({ lat: coords.lat, lng: coords.lng, silent: true });
    }
  }, [pass?.status, remainingMs, coords.lat, coords.lng, sendGpsPing]);

  const handleCancel = async () => {
    if (!pass) return;
    setCancelling(true);
    try {
      await reservationService.cancel(pass.id);
      toast.success('Reservation cancelled. Spot is free again.');
      setPass(null);
    } catch (error) {
      toast.error(apiError(error, 'Could not cancel reservation.'));
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <LoadingScreen label="Loading your active pass..." />;

  if (!pass) {
    return (
      <div className="mx-auto max-w-2xl space-y-5 py-8">
        {recentAutoRejected && (
          <div className="rounded-3xl border border-danger/40 bg-danger/10 p-5">
            <div className="flex items-start gap-3">
              <ShieldAlert size={22} className="mt-0.5 shrink-0 text-danger" />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-danger">
                  Réservation Refusée Automatiquement (GPS)
                </p>
                <p className="mt-1 text-sm font-bold text-white">
                  {recentAutoRejected.referenceCode} · {recentAutoRejected.parking?.name}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-white/80">
                  Le délai d&apos;arrivée a été dépassé avant votre entrée au parking. La place a été
                  libérée automatiquement pour les autres conducteurs.
                </p>
              </div>
            </div>
          </div>
        )}

        <EmptyState
          icon={Ticket}
          title="No Active Parking Pass"
          description="Browse Casablanca parkings or open the interactive map to reserve a spot instantly on any open floor."
          actionLabel="Explore Parkings"
          actionTo="/app"
        />
      </div>
    );
  }

  const isCheckedIn = pass.status === 'checked_in';
  const liveDistanceMeters =
    pass.parking && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)
      ? Math.round(
          haversineMeters(coords, {
            lat: pass.parking.latitude,
            lng: pass.parking.longitude,
          }) ?? pass.lastDistanceMeters ?? 0,
        )
      : pass.lastDistanceMeters;

  const arrivalRadius = pass.arrivalRadiusMeters ?? 10;
  const extUsed = pass.trafficExtensionsCount ?? 0;
  const extMax = pass.maxTrafficExtensions ?? 2;
  const canExtendTraffic = extUsed < extMax;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
          Live GPS Digital Pass
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
          Active Parking Ticket
        </h1>
      </div>

      <div
        className={cn(
          'overflow-hidden rounded-3xl border bg-[#131920] shadow-card',
          isCheckedIn ? 'border-primary/40' : 'border-warning/40',
        )}
      >
        <div className="relative h-48">
          <img
            src={resolveImageUrl(pass.parking?.coverImage)}
            alt={pass.parking?.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#131920] via-[#131920]/40 to-transparent" />
          <div className="absolute left-5 top-5">
            <span className={cn('badge px-3.5 py-1.5 text-xs', statusTone(pass.status))}>
              {isCheckedIn ? <CheckCircle2 size={14} /> : <Clock3 size={14} />}
              {isCheckedIn && pass.arrivalVerified
                ? 'Arrivée confirmée · En cours'
                : statusLabel(pass.status)}
            </span>
          </div>
          <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary">
                Pass Reference
              </p>
              <h2 className="text-2xl font-extrabold tracking-wider text-white">
                {pass.referenceCode}
              </h2>
            </div>
            <div className="rounded-2xl border border-primary/30 bg-[#0B1F10]/90 px-4 py-2 text-right backdrop-blur-md">
              <p className="text-[10px] font-bold uppercase text-primary">Assigned Floor &amp; Bay</p>
              <p className="text-sm font-extrabold text-white">
                {pass.floorName} {pass.spot?.spotNumber ? `· ${pass.spot.spotNumber}` : ''}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-5 p-6">
          {/* Live GPS ETA Countdown + Distance Verification Box */}
          {!isCheckedIn && (
            <div className="rounded-2xl border border-primary/25 bg-[#0A1410] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Radio size={16} className="animate-pulse text-primary" />
                  <p className="text-xs font-extrabold uppercase tracking-wider text-primary">
                    Suivi GPS &amp; Délai d&apos;Arrivée
                  </p>
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-bold text-white/80">
                  Validation auto à l&apos;entrée
                </span>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/[0.07] bg-[#0B0E11] p-3">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-muted">
                    <Timer size={12} className="text-primary" /> Temps restant
                  </p>
                  <p
                    className={cn(
                      'mt-1 font-mono text-2xl font-extrabold',
                      remainingMs !== null && remainingMs <= 120_000
                        ? 'text-danger'
                        : 'text-primary',
                    )}
                  >
                    {remainingMs !== null ? formatCountdown(remainingMs) : `${pass.estimatedArrivalMinutes} min`}
                  </p>
                  <p className="text-[10px] text-muted">
                    ETA : {pass.estimatedArrivalMinutes} min total
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.07] bg-[#0B0E11] p-3">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-muted">
                    <MapPin size={12} className="text-primary" /> Distance GPS
                  </p>
                  <p
                    className={cn(
                      'mt-1 text-2xl font-extrabold',
                      liveDistanceMeters !== null && liveDistanceMeters <= arrivalRadius
                        ? 'text-primary'
                        : 'text-white',
                    )}
                  >
                    {liveDistanceMeters !== null ? `${liveDistanceMeters} m` : '—'}
                  </p>
                  <p className="text-[10px] text-muted">
                    Confirmation auto à l&apos;arrivée
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.07] bg-[#0B0E11] p-3">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-muted">
                    <AlertTriangle size={12} className="text-warning" /> Embouteillage (+15m)
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-warning">
                    {extUsed} / {extMax}
                  </p>
                  <p className="text-[10px] text-muted">
                    {canExtendTraffic ? 'Prolongation +15 min dispo' : 'Limite atteinte'}
                  </p>
                </div>
              </div>

              <p className="mt-3 text-[11px] leading-relaxed text-white/75">
                Votre réservation est <strong className="text-primary">validée automatiquement</strong>{' '}
                dès votre arrivée à l&apos;entrée du parking. En cas d&apos;embouteillage,{' '}
                <strong className="text-warning">+15 min</strong> sont ajoutées automatiquement. Si
                le délai expire avant votre arrivée, la place est libérée automatiquement.
              </p>

              {/* Traffic Extension & Live GPS Test Controls */}
              <div className="mt-3.5 flex flex-wrap gap-2 border-t border-white/[0.07] pt-3.5">
                {canExtendTraffic && (
                  <button
                    type="button"
                    disabled={pinging}
                    onClick={() =>
                      sendGpsPing({
                        lat: coords.lat,
                        lng: coords.lng,
                        trafficDelay: true,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-warning/35 bg-warning/15 px-3 py-2 text-[11px] font-extrabold text-warning transition hover:bg-warning/25 disabled:opacity-50"
                  >
                    <Clock3 size={13} /> Trafic / Embouteillage (+15 min)
                  </button>
                )}

                {pass.parking && (
                  <>
                    <button
                      type="button"
                      disabled={pinging}
                      onClick={() =>
                        sendGpsPing({
                          // ~6 meters north of parking coordinates
                          lat: pass.parking.latitude + 0.000054,
                          lng: pass.parking.longitude,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/15 px-3 py-2 text-[11px] font-extrabold text-primary transition hover:bg-primary/25 disabled:opacity-50"
                    >
                      <CheckCircle2 size={13} /> Simuler Arrivée au Parking
                    </button>

                    <button
                      type="button"
                      disabled={pinging}
                      onClick={() =>
                        sendGpsPing({
                          // ~250 meters away from parking + expired timer evaluation
                          lat: pass.parking.latitude + 0.00225,
                          lng: pass.parking.longitude,
                          forceEvaluateExpiry: true,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-danger/35 bg-danger/15 px-3 py-2 text-[11px] font-extrabold text-danger transition hover:bg-danger/25 disabled:opacity-50"
                    >
                      <XCircle size={13} /> Simuler Retard (Expiration)
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/[0.07] bg-[#0B0E11] p-4">
              <p className="text-[11px] font-bold uppercase text-muted">Parking Location</p>
              <p className="mt-1 text-base font-extrabold text-white">{pass.parking?.name}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                <MapPin size={13} className="text-primary" /> {pass.parking?.address}
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-[#0B0E11] p-4">
              <p className="text-[11px] font-bold uppercase text-muted">Floor &amp; Check-In Info</p>
              <p className="mt-1 flex items-center gap-2 text-base font-extrabold text-primary">
                <Layers size={16} /> {pass.floorName}
              </p>
              <p className="mt-1 text-xs text-muted">
                Reserved: {formatDateTime(pass.reservedAt)}
              </p>
              {pass.checkedInAt && (
                <p className="mt-0.5 text-xs text-primary">
                  Accepted / Checked in: {formatDateTime(pass.checkedInAt)}
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs leading-relaxed text-white/80">
            {isCheckedIn
              ? 'Votre arrivée au parking est confirmée. Votre place est active — lors de votre sortie, le responsable libère automatiquement la place.'
              : "Dirigez-vous vers le parking avec la navigation en direct. Dès votre arrivée à l'entrée, votre réservation est validée automatiquement."}
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to={`/map?target=${pass.parkingId}&navigate=1`}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3.5 text-xs font-extrabold text-[#07140A] transition hover:bg-primary-soft"
            >
              <Navigation size={15} /> Navigate to Parking
            </Link>
            {pass.canCancel && (
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancel}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-danger/30 bg-danger/10 px-5 py-3.5 text-xs font-extrabold text-danger transition hover:bg-danger/20"
              >
                <XCircle size={15} /> {cancelling ? 'Cancelling...' : 'Cancel Booking'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

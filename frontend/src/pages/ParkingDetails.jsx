import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Layers,
  MapPin,
  Navigation,
  ShieldCheck,
  Sparkles,
  Ticket,
} from 'lucide-react';
import vehicleCarImg from '../assets/vehicle-car.png';
import vehicleMotoImg from '../assets/vehicle-moto.png';
import { LoadingScreen } from '../components/common/Spinner.jsx';
import { FloorBayMap } from '../components/parking/FloorBayMap.jsx';
import { parkingService } from '../services/parkingService.js';
import { reservationService } from '../services/reservationService.js';
import { apiError } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useGeolocation } from '../hooks/useGeolocation.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { cn } from '../utils/cn.js';
import { formatKm, resolveImageUrl } from '../utils/format.js';

function vehicleTypeLabel(type) {
  if (type === 'cars') return 'Voitures uniquement';
  if (type === 'motorcycles') return 'Motos uniquement';
  return 'Voitures & Motos';
}

function VehicleTypeBadge({ type }) {
  const showCar = type !== 'motorcycles';
  const showMoto = type !== 'cars';
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-bold text-white/85">
      {showCar && <img src={vehicleCarImg} alt="Car" className="h-3.5 w-auto object-contain" />}
      {showMoto && <img src={vehicleMotoImg} alt="Moto" className="h-3.5 w-auto object-contain" />}
      <span>{vehicleTypeLabel(type)}</span>
    </span>
  );
}

export function ParkingDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { socket } = useSocket();
  const { coords } = useGeolocation({ autoFetch: true });

  const [parking, setParking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [selectedSpotId, setSelectedSpotId] = useState(null);
  const [liveRouteEta, setLiveRouteEta] = useState(null); // { minutes, distanceKm }
  const [submitting, setSubmitting] = useState(false);
  const [createdPass, setCreatedPass] = useState(null);

  useDocumentTitle(parking ? `${parking.name} — Floors & Reserve` : 'Parking Details');

  const fetchDetail = useCallback(async () => {
    try {
      const data = await parkingService.getOne(id, { lat: coords.lat, lng: coords.lng });
      setParking(data);
      setSelectedFloor((prev) => {
        if (prev !== null && data.floors?.some((f) => f.floorNumber === prev)) return prev;
        const firstOpen = data.floors?.find((f) => !f.isFull);
        return firstOpen?.floorNumber ?? data.floors?.[0]?.floorNumber ?? 1;
      });
    } catch (error) {
      toast.error(apiError(error, 'Unable to load parking details.'));
    } finally {
      setLoading(false);
    }
  }, [id, coords.lat, coords.lng, toast]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  // Compute live car-to-parking GPS + Mapbox Traffic ETA BEFORE booking (e.g. 12 min, 35 min, etc.)
  useEffect(() => {
    if (!parking || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) return undefined;
    let cancelled = false;
    const mbToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;

    const fallbackMinutes = () => {
      const km = Number(parking.distanceKm) || 0;
      const mins = Math.min(180, Math.max(8, Math.ceil((km * 1000) / 400) + 5));
      return { minutes: mins, distanceKm: km };
    };

    if (!mbToken) {
      setLiveRouteEta(fallbackMinutes());
      return undefined;
    }

    fetch(
      `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/${coords.lng},${coords.lat};${parking.longitude},${parking.latitude}?overview=false&access_token=${encodeURIComponent(mbToken)}`,
    )
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const route = data?.routes?.[0];
        if (route && Number.isFinite(route.duration) && route.duration > 0) {
          setLiveRouteEta({
            minutes: Math.min(180, Math.max(5, Math.ceil(route.duration / 60) + 2)),
            distanceKm: Number(((route.distance || 0) / 1000).toFixed(2)),
          });
        } else {
          setLiveRouteEta(fallbackMinutes());
        }
      })
      .catch(() => {
        if (!cancelled) setLiveRouteEta(fallbackMinutes());
      });

    return () => {
      cancelled = true;
    };
  }, [parking, coords.lat, coords.lng]);

  useEffect(() => {
    if (!socket || !id) return undefined;
    socket.emit('join:parking', id);

    const onParkingUpdated = ({ parking: updated }) => {
      if (updated?.id === id) {
        fetchDetail();
      }
    };
    const onSpotUpdated = ({ parkingId }) => {
      if (parkingId === id) {
        fetchDetail();
      }
    };

    socket.on('parking:updated', onParkingUpdated);
    socket.on('spot:updated', onSpotUpdated);
    return () => {
      socket.emit('leave:parking', id);
      socket.off('parking:updated', onParkingUpdated);
      socket.off('spot:updated', onSpotUpdated);
    };
  }, [socket, id, fetchDetail]);

  const currentFloorObj = useMemo(
    () => parking?.floors?.find((f) => f.floorNumber === selectedFloor) || parking?.floors?.[0] || null,
    [parking, selectedFloor],
  );

  const floorSpots = useMemo(
    () => (parking?.spots || []).filter((s) => s.isActive !== false && s.floor === currentFloorObj?.floorNumber),
    [parking, currentFloorObj],
  );

  // Auto-highlight a free bay on the active floor (preferring inner angled stalls like P-08) so the 2D floor map feels alive immediately
  useEffect(() => {
    if (!floorSpots.length) {
      setSelectedSpotId(null);
      return;
    }
    const stillFree = floorSpots.find(
      (s) => (s.id || s._id) === selectedSpotId && s.status === 'free',
    );
    if (stillFree) return;

    const freeList = floorSpots.filter((s) => s.status === 'free');
    if (!freeList.length) {
      setSelectedSpotId(null);
      return;
    }
    const preferred = freeList[Math.min(Math.floor(freeList.length / 2), freeList.length - 1)];
    setSelectedSpotId(preferred.id || preferred._id);
  }, [floorSpots, selectedSpotId]);

  const selectedSpotObj = useMemo(
    () => floorSpots.find((s) => (s.id || s._id) === selectedSpotId) || null,
    [floorSpots, selectedSpotId],
  );

  const handleInstantReserve = async () => {
    if (!parking || !currentFloorObj || currentFloorObj.isFull) return;
    setSubmitting(true);
    try {
      const payload = {
        parkingId: parking.id,
        floor: currentFloorObj.floorNumber,
        userLat: coords.lat,
        userLng: coords.lng,
      };
      if (selectedSpotObj && selectedSpotObj.status === 'free') {
        payload.spotId = selectedSpotObj.id || selectedSpotObj._id;
      }
      if (liveRouteEta?.minutes) {
        payload.etaMinutes = liveRouteEta.minutes;
      }

      const reservation = await reservationService.create(payload);
      setCreatedPass(reservation);
      toast.success(
        `Place ${reservation.spot?.spotNumber || ''} réservée sur ${reservation.floorName}. Trajet estimé : ~${reservation.estimatedArrivalMinutes} min.`,
      );
      fetchDetail();
    } catch (error) {
      toast.error(apiError(error, 'Could not reserve a spot on this floor.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingScreen label="Loading parking details & floors..." />;
  if (!parking) return null;

  const images = parking.images?.length ? parking.images : [{ url: '', caption: parking.name }];
  const activePhoto = resolveImageUrl(images[selectedImage]?.url || parking.coverImage);
  const distanceLabel = formatKm(parking.distanceKm);

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-white/10 bg-[#131920] px-3.5 py-2.5 text-xs font-bold text-white transition hover:border-primary/40"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-extrabold text-white sm:text-2xl">{parking.name}</h1>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold',
                  parking.isFull
                    ? 'border-danger/40 bg-danger/15 text-danger'
                    : 'border-primary/40 bg-primary/15 text-primary',
                )}
              >
                <span className={cn('h-2 w-2 rounded-full', parking.isFull ? 'bg-danger' : 'bg-primary')} />
                {parking.isFull ? 'FULL' : `${parking.freeSpots} Free`}
              </span>
            </div>
            <p className="mt-1 flex items-center gap-2 text-xs text-muted">
              <MapPin size={13} className="text-primary" />
              {parking.address}, {parking.city}
              {distanceLabel && <span className="text-white/70">· {distanceLabel} away</span>}
            </p>
          </div>
        </div>

        <Link
          to={`/map?target=${parking.id}&navigate=1`}
          className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-xs font-extrabold text-[#07140A] shadow-[0_8px_24px_-8px_rgba(117,247,121,0.8)] transition hover:bg-primary-soft"
        >
          <Navigation size={15} /> Start Live GPS Route
        </Link>
      </div>

      {/* Created Booking Banner */}
      {createdPass && (
        <div className="rounded-3xl border border-primary/40 bg-gradient-to-r from-primary/15 via-primary/5 to-[#131920] p-5 shadow-glow">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 size={24} className="mt-0.5 shrink-0 text-primary" />
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-primary">
                  Instant Booking Confirmed
                </p>
                <h2 className="mt-0.5 text-lg font-extrabold text-white">
                  Pass {createdPass.referenceCode} · {createdPass.floorName}
                </h2>
                <p className="mt-1 text-xs text-white/80">
                  Drive to <strong>{parking.name}</strong>. The attendant sees your booking and will guide you to{' '}
                  <strong>{createdPass.floorName}</strong> to park in any open bay.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to={`/map?target=${parking.id}&navigate=1`}
                className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-xs font-extrabold text-[#07140A]"
              >
                <Navigation size={14} /> Navigate Now
              </Link>
              <Link
                to="/active"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-3 text-xs font-bold text-white"
              >
                <Ticket size={14} /> View Active Pass
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Photo Showcase + Info */}
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3 rounded-3xl border border-white/[0.07] bg-[#131920] p-4">
          <div className="relative h-64 overflow-hidden rounded-2xl sm:h-80">
            <img src={activePhoto} alt={parking.name} className="h-full w-full object-cover" />
          </div>
          {images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  className={cn(
                    'h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition',
                    selectedImage === idx ? 'border-primary' : 'border-transparent opacity-60 hover:opacity-100',
                  )}
                >
                  <img src={resolveImageUrl(img.url)} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-white/[0.07] bg-[#131920] p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
              Parking Information
            </p>
            <p className="mt-3 text-sm leading-relaxed text-white/80">
              {parking.description || 'Smart real-time monitored parking facility in Casablanca.'}
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-white/[0.06] bg-[#0B0E11] p-3 text-center">
                <p className="text-[10px] font-bold uppercase text-muted">Total</p>
                <p className="mt-1 text-xl font-extrabold text-white">{parking.totalSpots}</p>
              </div>
              <div className="rounded-2xl border border-primary/25 bg-primary/[0.07] p-3 text-center">
                <p className="text-[10px] font-bold uppercase text-primary">Free Now</p>
                <p className="mt-1 text-xl font-extrabold text-primary">{parking.freeSpots}</p>
              </div>
              <div className="rounded-2xl border border-white/[0.06] bg-[#0B0E11] p-3 text-center">
                <p className="text-[10px] font-bold uppercase text-muted">Floors</p>
                <p className="mt-1 text-xl font-extrabold text-white">{parking.floors?.length || 0}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {(parking.amenities || []).map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0E11] px-3 py-1.5 text-xs font-semibold text-white/80"
                >
                  <ShieldCheck size={13} className="text-primary" /> {item}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4 text-xs">
            <span className="text-muted">Estimated Rate</span>
            <span className="text-base font-extrabold text-white">{parking.pricePerHour} MAD / hr</span>
          </div>
        </div>
      </div>

      {/* Screen-2 Architectural 2D Floor Level Workspace */}
      <div className="grid gap-5 xl:grid-cols-[250px_1fr_300px]">
        {/* Left: Floor Level Selector */}
        <div className="space-y-3 rounded-3xl border border-white/[0.07] bg-[#131920] p-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-white">
              <Layers size={16} className="text-primary" /> Floor Level
            </h2>
            <span className="text-[11px] font-semibold text-muted">{parking.floors?.length} levels</span>
          </div>

          <div className="space-y-2.5">
            {(parking.floors || []).map((floor) => {
              const active = floor.floorNumber === currentFloorObj?.floorNumber;
              return (
                <button
                  key={floor.floorNumber}
                  type="button"
                  onClick={() => setSelectedFloor(floor.floorNumber)}
                  className={cn(
                    'w-full rounded-2xl border p-3.5 text-left transition-all',
                    active
                      ? 'border-primary bg-primary/[0.1] shadow-[0_0_24px_-10px_rgba(117,247,121,0.7)]'
                      : 'border-white/[0.07] bg-[#0B0E11] hover:border-white/20',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-white">{floor.name}</span>
                    {active && (
                      <span className="rounded-md bg-primary px-2 py-0.5 text-[10px] font-extrabold text-[#07140A]">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs">
                    <span className={floor.isFull ? 'font-bold text-danger' : 'font-bold text-primary'}>
                      {floor.isFull ? 'FULL' : `${floor.freeSpots} Available`}
                    </span>
                    <span className="text-muted">{floor.totalSpots} total</span>
                  </div>
                  <div className="mt-2">
                    <VehicleTypeBadge type={floor.vehicleType} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Architectural 2D Herringbone Floor Bay Map */}
        <FloorBayMap
          floors={parking.floors || []}
          currentFloor={currentFloorObj}
          spots={floorSpots}
          selectedSpotId={selectedSpotId}
          onSelectFloor={(floorNum) => setSelectedFloor(floorNum)}
          onSelectSpot={(spot) => setSelectedSpotId(spot ? spot.id || spot._id : null)}
          onBack={() => navigate(-1)}
          mode="client"
        />

        {/* Right: Instant Floor Reservation Panel */}
        <div className="flex flex-col justify-between rounded-3xl border border-white/[0.07] bg-[#131920] p-5">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
              <Sparkles size={13} /> Instant Bay Reservation
            </p>
            <h3 className="mt-2 text-xl font-extrabold text-white">
              {currentFloorObj?.name}
            </h3>

            <div className="mt-4 space-y-2.5 rounded-2xl border border-white/[0.07] bg-[#0B0E11] p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted">Selected Bay</span>
                {selectedSpotObj ? (
                  <span className="rounded-md border border-primary/40 bg-primary/15 px-2 py-0.5 font-mono text-xs font-extrabold text-primary">
                    {selectedSpotObj.spotNumber}
                  </span>
                ) : (
                  <span className="font-bold text-white/70">Auto-Assign</span>
                )}
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Free Spots on Floor</span>
                <span className={currentFloorObj?.isFull ? 'font-bold text-danger' : 'font-bold text-primary'}>
                  {currentFloorObj?.freeSpots ?? 0} / {currentFloorObj?.totalSpots ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">Accepted Vehicles</span>
                <VehicleTypeBadge type={currentFloorObj?.vehicleType} />
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Trajet Voiture (GPS + Trafic)</span>
                <span className="font-extrabold text-primary">
                  {liveRouteEta ? `~${liveRouteEta.minutes} min` : 'Calcul GPS...'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Validation à l&apos;arrivée</span>
                <span className="font-bold text-primary">Automatique (GPS)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Protection trafic</span>
                <span className="font-bold text-white">+15 min en cas de bouchon</span>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-muted">
              {selectedSpotObj ? (
                <>
                  Réservez la place <strong className="text-primary">{selectedSpotObj.spotNumber}</strong>{' '}
                  sur <strong className="text-white">{currentFloorObj?.name}</strong>. Votre arrivée
                  est confirmée automatiquement dès votre entrée au parking.
                </>
              ) : (
                <>
                  Votre itinéraire est suivi en direct et votre arrivée est validée automatiquement
                  dès votre entrée au parking.
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={submitting || !currentFloorObj || currentFloorObj.isFull || parking.isFull}
            onClick={handleInstantReserve}
            className="mt-6 w-full rounded-2xl bg-primary px-5 py-4 text-sm font-extrabold text-[#07140A] shadow-[0_12px_32px_-10px_rgba(117,247,121,0.85)] transition hover:bg-primary-soft disabled:cursor-not-allowed disabled:bg-danger/20 disabled:text-danger disabled:shadow-none"
          >
            {parking.isFull
              ? 'Parking Full (Red)'
              : currentFloorObj?.isFull
                ? `${currentFloorObj.name} is Full`
                : submitting
                  ? 'Reserving Bay...'
                  : selectedSpotObj
                    ? `Reserve Bay ${selectedSpotObj.spotNumber} · ${currentFloorObj?.name}`
                    : `Reserve Spot on ${currentFloorObj?.name}`}
          </button>
        </div>
      </div>
    </div>
  );
}

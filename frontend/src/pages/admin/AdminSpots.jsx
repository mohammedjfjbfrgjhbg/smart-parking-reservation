import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRightLeft,
  CheckCircle2,
  Clock3,
  LogOut,
  PlusCircle,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { LoadingScreen } from '../../components/common/Spinner.jsx';
import { FloorBayMap } from '../../components/parking/FloorBayMap.jsx';
import { ParkingReceiptModal } from '../../components/parking/ParkingReceiptModal.jsx';
import { QrScannerModal } from '../../components/admin/QrScannerModal.jsx';
import { parkingService } from '../../services/parkingService.js';
import { reservationService } from '../../services/reservationService.js';
import { apiError } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { formatDateTime } from '../../utils/format.js';
import { cn } from '../../utils/cn.js';

export function AdminSpots() {
  useDocumentTitle('Live Floors & Entry/Exit Ops — Admin');
  const toast = useToast();
  const { socket } = useSocket();

  const [myParkingSummary, setMyParkingSummary] = useState(null);
  const [selectedParkingId, setSelectedParkingId] = useState('');
  const [board, setBoard] = useState(null);
  const [activeFloorNumber, setActiveFloorNumber] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reassignTarget, setReassignTarget] = useState(null);
  const [inspectedSpot, setInspectedSpot] = useState(null);
  const [newSpotId, setNewSpotId] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [lastReceipt, setLastReceipt] = useState(null);
  const [receiptModalData, setReceiptModalData] = useState(null);
  const [queueSearch, setQueueSearch] = useState('');
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    parkingService
      .list({ mine: true })
      .then((list) => {
        const single = list[0] || null;
        setMyParkingSummary(single);
        if (single) setSelectedParkingId(single.id);
      })
      .catch((error) => toast.error(apiError(error, 'Failed to load your parking.')))
      .finally(() => setLoading(false));
  }, [toast]);

  const loadBoard = useCallback(async () => {
    if (!selectedParkingId) return;
    try {
      const data = await parkingService.getLiveBoard(selectedParkingId);
      setBoard(data);
      setActiveFloorNumber((prev) => {
        const list = data?.parking?.floors || [];
        if (prev !== null && list.some((f) => f.floorNumber === prev)) return prev;
        return list[0]?.floorNumber ?? 1;
      });
    } catch (error) {
      toast.error(apiError(error, 'Failed to load live floor board.'));
    }
  }, [selectedParkingId, toast]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  // Real-time Socket.IO live sync for incoming bookings & spot updates
  useEffect(() => {
    if (!socket || !selectedParkingId) return undefined;
    socket.emit('join:parking', selectedParkingId);
    const refresh = () => loadBoard();
    socket.on('reservation:created', refresh);
    socket.on('reservation:updated', refresh);
    socket.on('spot:updated', refresh);
    socket.on('parking:updated', refresh);
    return () => {
      socket.emit('leave:parking', selectedParkingId);
      socket.off('reservation:created', refresh);
      socket.off('reservation:updated', refresh);
      socket.off('spot:updated', refresh);
      socket.off('parking:updated', refresh);
    };
  }, [socket, selectedParkingId, loadBoard]);

  const handleCheckIn = async (resId) => {
    try {
      await reservationService.checkIn(resId);
      toast.success('Driver checked in! Spot marked occupied.');
      loadBoard();
    } catch (error) {
      toast.error(apiError(error, 'Check-in failed.'));
    }
  };

  const handleCheckOut = async (resId) => {
    try {
      const completed = await reservationService.checkOut(resId);
      if (completed) {
        const enriched = {
          ...completed,
          parking: completed.parking || board?.parking || myParkingSummary,
        };
        setLastReceipt(enriched);
        setReceiptModalData(enriched);
      }
      toast.success(
        completed?.totalAmountMad
          ? `Sortie validée — Total : ${completed.totalAmountMad} MAD (${completed.durationMinutes} min). Place libérée.`
          : 'Sortie validée. La place est maintenant libre.',
      );
      loadBoard();
    } catch (error) {
      toast.error(apiError(error, 'Check-out failed.'));
    }
  };

  const handleSpotToggle = async (spot) => {
    const nextStatus = spot.status === 'occupied' ? 'free' : 'occupied';
    try {
      await parkingService.setSpotStatus(spot.id, nextStatus);
      toast.success(
        nextStatus === 'occupied'
          ? `Bay ${spot.spotNumber} marked Occupied (Red).`
          : `Bay ${spot.spotNumber} marked Free (Green).`,
      );
      loadBoard();
    } catch (error) {
      toast.error(apiError(error, 'Could not update spot status.'));
    }
  };

  const handleReassignSubmit = async (e) => {
    e.preventDefault();
    if (!reassignTarget || !newSpotId) return;
    try {
      await reservationService.reassign(reassignTarget.id, newSpotId);
      toast.success('Driver reassigned to new spot / floor.');
      setReassignTarget(null);
      setNewSpotId('');
      loadBoard();
    } catch (error) {
      toast.error(apiError(error, 'Reassign failed.'));
    }
  };

  const freeSpots = useMemo(
    () => (board?.parking?.spots || []).filter((s) => s.isActive && s.status === 'free'),
    [board],
  );

  const reservationBySpotId = useMemo(() => {
    const map = {};
    (board?.activeReservations || []).forEach((res) => {
      const sid = res.parkingSpotId || res.spot?.id;
      if (sid) map[sid] = res;
    });
    return map;
  }, [board]);

  const liveInspectedSpot = useMemo(() => {
    if (!inspectedSpot) return null;
    const targetId = inspectedSpot.id || inspectedSpot._id;
    return (board?.parking?.spots || []).find((s) => (s.id || s._id) === targetId) || inspectedSpot;
  }, [board, inspectedSpot]);

  const inspectedReservation = liveInspectedSpot
    ? reservationBySpotId[liveInspectedSpot.id || liveInspectedSpot._id] || null
    : null;

  const activeReservations = useMemo(() => board?.activeReservations || [], [board]);
  const filteredReservations = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    if (!q) return activeReservations;
    return activeReservations.filter((res) =>
      [res.user?.name, res.user?.email, res.referenceCode, res.spot?.spotNumber, res.floorName]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q)),
    );
  }, [activeReservations, queueSearch]);

  if (loading) return <LoadingScreen label="Loading live operations..." />;

  const parking = board?.parking;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live Operations"
        title="Floors, Spots & Entry/Exit Control"
        description="Monitor incoming driver passes, confirm check-ins, swap spots, and free spots on exit."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {(parking || myParkingSummary) && (
              <>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="btn-primary py-2.5 text-xs shadow-[0_10px_28px_-8px_rgba(117,247,121,0.85)]"
                >
                  <QrCode size={15} /> Scan QR Pass
                </button>
                <span className="inline-flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-extrabold text-primary">
                  {(parking || myParkingSummary).name} · {(parking || myParkingSummary).freeSpots} Free
                </span>
              </>
            )}
            <button type="button" onClick={loadBoard} className="btn-secondary py-2.5 text-xs">
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        }
      />

      {!parking && (
        <div className="rounded-3xl border border-primary/25 bg-[#131920] p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
            <PlusCircle size={26} />
          </div>
          <h3 className="mt-4 text-lg font-extrabold text-white">
            Aucun parking associé à votre compte Admin
          </h3>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-muted">
            Votre compte est en mode Administrateur mais aucun parking n&apos;est encore configuré.
            Créez votre parking unique (nom, logo, localisation Mapbox, photos et étages) pour activer
            le contrôle en direct des places.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/profile?setup=parking" className="btn-primary text-xs">
              <PlusCircle size={15} /> Créer mon Parking maintenant
            </Link>
            <button type="button" onClick={loadBoard} className="btn-secondary text-xs">
              <RefreshCw size={14} /> Actualiser
            </button>
          </div>
        </div>
      )}

      {parking && (
        <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
          {/* Left: Interactive 2D Architectural Floor Map (Click vehicle to toggle Green <-> Red) */}
          <div>
            <FloorBayMap
              floors={parking.floors || []}
              currentFloor={
                (parking.floors || []).find((f) => f.floorNumber === activeFloorNumber) ||
                parking.floors?.[0] ||
                null
              }
              spots={(parking.spots || []).filter(
                (s) =>
                  s.isActive &&
                  s.floor ===
                    (((parking.floors || []).find((f) => f.floorNumber === activeFloorNumber) ||
                      parking.floors?.[0])?.floorNumber ?? 1),
              )}
              spotReservations={reservationBySpotId}
              onSelectFloor={(floorNum) => setActiveFloorNumber(floorNum)}
              onSelectSpot={(spot) => setInspectedSpot(spot)}
              mode="admin"
            />
          </div>

          {/* Right: Live Incoming Bookings & Active Cars Queue */}
          <section className="rounded-3xl border border-white/[0.07] bg-[#131920] p-5">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
              <div>
                <h3 className="text-base font-extrabold text-white">Active Drivers Queue</h3>
                <p className="text-xs text-muted">
                  Real-time passes ({activeReservations.length} active)
                </p>
              </div>
              <span
                className={cn(
                  'rounded-full px-3 py-1 text-[11px] font-extrabold',
                  parking.isFull ? 'bg-danger/15 text-danger' : 'bg-primary/15 text-primary',
                )}
              >
                Map: {parking.mapStatus.toUpperCase()}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {/* Search Client in Active Queue */}
              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  type="text"
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  placeholder="Rechercher un client (nom, email, code SP-..., place)..."
                  className="field-input py-2.5 pl-10 pr-9 text-xs"
                />
                {queueSearch && (
                  <button
                    type="button"
                    onClick={() => setQueueSearch('')}
                    aria-label="Effacer la recherche"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted transition hover:text-white"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Latest Completed Billing Receipt Card */}
              {lastReceipt && (
                <div className="rounded-2xl border border-primary/40 bg-[#0E151B] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                        Dernière Facture (Sortie)
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold text-white">
                        {lastReceipt.user?.name || 'Conducteur'} · {lastReceipt.referenceCode}
                      </p>
                      <p className="mt-0.5 text-xs text-white/75">
                        Durée :{' '}
                        <strong>
                          {lastReceipt.durationMinutes >= 60
                            ? `${Math.floor(lastReceipt.durationMinutes / 60)}h ${lastReceipt.durationMinutes % 60}min`
                            : `${lastReceipt.durationMinutes} min`}
                        </strong>{' '}
                        ({lastReceipt.hourlyRate} MAD/h)
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-block rounded-xl bg-primary px-3 py-1.5 text-base font-black text-[#07140A]">
                        {lastReceipt.totalAmountMad} MAD
                      </span>
                      <div className="mt-1.5 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setReceiptModalData(lastReceipt)}
                          className="inline-flex items-center gap-1 rounded-lg border border-primary/40 bg-primary/15 px-2.5 py-1 text-[10px] font-extrabold text-primary transition hover:bg-primary/25"
                        >
                          <Receipt size={11} /> Ticket
                        </button>
                        <button
                          type="button"
                          onClick={() => setLastReceipt(null)}
                          className="text-[10px] font-semibold text-muted hover:text-white"
                        >
                          Fermer
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {filteredReservations.length ? (
                filteredReservations.map((res) => {
                  const rate = parking?.pricePerHour ?? 10;
                  const elapsedMins =
                    res.status === 'checked_in' && res.checkedInAt
                      ? Math.max(1, Math.round((nowTick - new Date(res.checkedInAt).getTime()) / 60_000))
                      : 0;
                  const runningMad =
                    elapsedMins > 0 ? Math.max(1, Math.ceil(elapsedMins / 60)) * rate : 0;

                  return (
                  <div
                    key={res.id}
                    className="rounded-2xl border border-white/[0.07] bg-[#0B0E11] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-extrabold text-primary">
                          {res.referenceCode} · Floor {res.floor} ({res.spot?.spotNumber})
                        </span>
                        <h4 className="mt-0.5 text-sm font-extrabold text-white">
                          {res.user?.name || 'Driver'}
                        </h4>
                        <p className="text-[11px] text-muted">
                          {res.user?.email} · {formatDateTime(res.reservedAt)}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                          {res.status === 'checked_in' ? (
                            <>
                              <span className="rounded-md border border-primary/35 bg-primary/12 px-2 py-0.5 text-primary">
                                {elapsedMins >= 60
                                  ? `${Math.floor(elapsedMins / 60)}h ${elapsedMins % 60}m`
                                  : `${elapsedMins} min`}{' '}
                                · {runningMad} MAD
                              </span>
                              <span className="rounded-md border border-primary/25 bg-primary/[0.07] px-2 py-0.5 text-primary">
                                Garé au parking
                              </span>
                            </>
                          ) : (
                            <>
                              {res.lastDistanceMeters !== null && res.lastDistanceMeters !== undefined && (
                                <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-white/75">
                                  GPS : {res.lastDistanceMeters} m
                                </span>
                              )}
                              <span className="rounded-md border border-white/15 bg-white/[0.05] px-2 py-0.5 text-white/80">
                                En route · {res.estimatedArrivalMinutes || 15} min
                                {res.trafficExtensionsCount > 0 ? ` (+${res.trafficExtensionsCount * 15}m)` : ''}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <StatusBadge status={res.status} />
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {res.status === 'reserved' && (
                        <button
                          type="button"
                          onClick={() => handleCheckIn(res.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-extrabold text-[#07140A]"
                        >
                          <UserCheck size={13} /> Confirmer Entrée
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setReassignTarget(res);
                          setNewSpotId(freeSpots[0]?.id || '');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-bold text-white transition hover:border-white/30"
                      >
                        <ArrowRightLeft size={13} /> Changer Place
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCheckOut(res.id)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition',
                          res.status === 'checked_in'
                            ? 'bg-primary text-[#07140A] hover:bg-primary-soft'
                            : 'border border-danger/35 bg-danger/10 text-danger hover:bg-danger/20',
                        )}
                      >
                        <LogOut size={13} /> {res.status === 'checked_in' ? `Sortie (${runningMad} MAD)` : 'Libérer'}
                      </button>
                    </div>
                  </div>
                  );
                })
              ) : (
                <div className="rounded-2xl border border-white/[0.06] bg-[#0B0E11] p-8 text-center text-xs text-muted">
                  <CheckCircle2 size={24} className="mx-auto mb-2 text-primary/60" />
                  {queueSearch.trim()
                    ? `Aucun client trouvé pour « ${queueSearch} ».`
                    : 'No active reserved or checked-in drivers at this parking right now.'}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Live QR Code Camera & Manual Gate Scanner Modal */}
      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onSuccess={(result) => {
          if (result?.action === 'checked_out' && result?.reservation) {
            const enriched = {
              ...result.reservation,
              parking: result.reservation.parking || board?.parking || myParkingSummary,
            };
            setLastReceipt(enriched);
            setReceiptModalData(enriched);
          }
          loadBoard();
        }}
      />

      {/* Official Printable Parking Exit Ticket / Receipt */}
      <ParkingReceiptModal
        receipt={receiptModalData}
        onClose={() => setReceiptModalData(null)}
      />

      {/* Spot & Driver Inspector Modal (opens when Admin clicks any vehicle on the floor map) */}
      <Modal
        open={Boolean(liveInspectedSpot)}
        onClose={() => setInspectedSpot(null)}
        title={
          liveInspectedSpot
            ? `Place ${liveInspectedSpot.spotNumber} · Étage ${liveInspectedSpot.floor}`
            : 'Détails de la place'
        }
        size="sm"
      >
        {liveInspectedSpot && (
          <div className="space-y-4 p-6">
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#0B0E11] px-4 py-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Statut actuel</p>
                <p className="mt-0.5 text-sm font-extrabold text-white">
                  {liveInspectedSpot.status === 'free'
                    ? 'Libre (Disponible)'
                    : liveInspectedSpot.status === 'reserved'
                      ? 'Réservée (Conducteur en route)'
                      : 'Occupée'}
                </p>
              </div>
              <StatusBadge status={liveInspectedSpot.status} />
            </div>

            {inspectedReservation ? (() => {
              const rate = parking?.pricePerHour ?? 10;
              const mins =
                inspectedReservation.status === 'checked_in' && inspectedReservation.checkedInAt
                  ? Math.max(
                      1,
                      Math.round((nowTick - new Date(inspectedReservation.checkedInAt).getTime()) / 60_000),
                    )
                  : 0;
              const currentMad = mins > 0 ? Math.max(1, Math.ceil(mins / 60)) * rate : 0;

              return (
                <div className="space-y-3 rounded-2xl border border-primary/30 bg-[#0D1411] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                        <User size={16} />
                      </span>
                      <div>
                        <p className="text-sm font-extrabold text-white">
                          {inspectedReservation.user?.name || 'Conducteur'}
                        </p>
                        <p className="text-[11px] text-muted">{inspectedReservation.user?.email}</p>
                      </div>
                    </div>
                    <span className="rounded-lg border border-primary/35 bg-primary/10 px-2.5 py-1 font-mono text-xs font-extrabold text-primary">
                      {inspectedReservation.referenceCode}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-white/[0.08] pt-3 text-xs">
                    <div>
                      <p className="text-[10px] text-muted">Arrivée</p>
                      <p className="mt-0.5 font-bold text-white">
                        {inspectedReservation.status === 'checked_in'
                          ? 'Arrivé · Garé'
                          : `En route (${inspectedReservation.estimatedArrivalMinutes || 15} min)`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-muted">
                        {inspectedReservation.status === 'checked_in' ? 'Durée & Montant' : 'Réservé à'}
                      </p>
                      {inspectedReservation.status === 'checked_in' ? (
                        <p className="mt-0.5 inline-flex items-center gap-1 font-extrabold text-primary">
                          <Clock3 size={12} /> {mins} min · {currentMad} MAD
                        </p>
                      ) : (
                        <p className="mt-0.5 font-bold text-white">
                          {formatDateTime(inspectedReservation.reservedAt)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    {inspectedReservation.status === 'reserved' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await handleCheckIn(inspectedReservation.id);
                          setInspectedSpot(null);
                        }}
                        className="btn-primary flex-1 py-2.5 text-xs"
                      >
                        <UserCheck size={14} /> Confirmer Entrée
                      </button>
                    )}
                    {inspectedReservation.status === 'checked_in' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await handleCheckOut(inspectedReservation.id);
                          setInspectedSpot(null);
                        }}
                        className="btn-primary flex-1 py-2.5 text-xs"
                      >
                        <LogOut size={14} /> Sortie &amp; Ticket ({currentMad} MAD)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setReassignTarget(inspectedReservation);
                        setNewSpotId(freeSpots[0]?.id || '');
                        setInspectedSpot(null);
                      }}
                      className="btn-secondary py-2.5 text-xs"
                    >
                      <ArrowRightLeft size={13} /> Changer
                    </button>
                  </div>
                </div>
              );
            })() : (
              <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B0E11] p-4">
                <p className="text-xs leading-relaxed text-muted">
                  {liveInspectedSpot.status === 'free'
                    ? 'Aucune réservation client sur cette place. Elle est disponible.'
                    : 'Cette place est occupée manuellement (aucune réservation client associée).'}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleSpotToggle(liveInspectedSpot);
                      setInspectedSpot(null);
                    }}
                    className={cn(
                      'flex-1 py-2.5 text-xs font-extrabold',
                      liveInspectedSpot.status === 'occupied' ? 'btn-primary' : 'btn-danger',
                    )}
                  >
                    {liveInspectedSpot.status === 'occupied'
                      ? 'Libérer la place (Vert)'
                      : 'Marquer Occupée (Rouge)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectedSpot(null)}
                    className="btn-secondary px-4 py-2.5 text-xs"
                  >
                    Fermer
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Reassign Spot / Floor Modal */}
      <Modal
        open={Boolean(reassignTarget)}
        onClose={() => setReassignTarget(null)}
        title="Change Driver Spot / Floor"
        size="sm"
      >
        <form onSubmit={handleReassignSubmit} className="space-y-4 p-6">
          <p className="text-xs text-muted">
            Select a free spot to move{' '}
            <strong className="text-white">{reassignTarget?.user?.name}</strong> (
            {reassignTarget?.referenceCode}).
          </p>
          <select
            required
            value={newSpotId}
            onChange={(e) => setNewSpotId(e.target.value)}
            className="field-select"
          >
            {freeSpots.map((s) => (
              <option key={s.id} value={s.id}>
                Floor {s.floor} · {s.spotNumber}
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReassignTarget(null)} className="btn-secondary text-xs">
              Cancel
            </button>
            <button type="submit" disabled={!newSpotId} className="btn-primary text-xs">
              Confirm Reassign
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

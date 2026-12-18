import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRightLeft,
  CheckCircle2,
  LogOut,
  PlusCircle,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { LoadingScreen } from '../../components/common/Spinner.jsx';
import { FloorBayMap } from '../../components/parking/FloorBayMap.jsx';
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
  const [newSpotId, setNewSpotId] = useState('');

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
      await reservationService.checkOut(resId);
      toast.success('Driver checked out! Spot is free for clients.');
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

  if (loading) return <LoadingScreen label="Loading live operations..." />;

  const parking = board?.parking;
  const activeReservations = board?.activeReservations || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live Operations"
        title="Floors, Spots & Entry/Exit Control"
        description="Monitor incoming driver passes, confirm check-ins, swap spots, and free spots on exit."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {(parking || myParkingSummary) && (
              <span className="inline-flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-extrabold text-primary">
                {(parking || myParkingSummary).name} · {(parking || myParkingSummary).freeSpots} Free
              </span>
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
              onSelectFloor={(floorNum) => setActiveFloorNumber(floorNum)}
              onSelectSpot={(spot) => handleSpotToggle(spot)}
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
              {activeReservations.length ? (
                activeReservations.map((res) => (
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
                          {res.arrivalVerified ? (
                            <span className="rounded-md border border-primary/40 bg-primary/15 px-2 py-0.5 text-primary">
                              Arrivée GPS confirmée
                            </span>
                          ) : (
                            <>
                              {res.lastDistanceMeters !== null && res.lastDistanceMeters !== undefined && (
                                <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-white/80">
                                  GPS: {res.lastDistanceMeters} m
                                </span>
                              )}
                              <span className="rounded-md border border-warning/30 bg-warning/10 px-2 py-0.5 text-warning">
                                ETA: {res.estimatedArrivalMinutes || 15} min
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
                          <UserCheck size={13} /> Confirm Entry
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setReassignTarget(res);
                          setNewSpotId(freeSpots[0]?.id || '');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-bold text-white"
                      >
                        <ArrowRightLeft size={13} /> Change Spot
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCheckOut(res.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-400/15 px-3 py-2 text-xs font-bold text-sky-300"
                      >
                        <LogOut size={13} /> Check-out (Free)
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-white/[0.06] bg-[#0B0E11] p-8 text-center text-xs text-muted">
                  <CheckCircle2 size={24} className="mx-auto mb-2 text-primary/60" />
                  No active reserved or checked-in drivers at this parking right now.
                </div>
              )}
            </div>
          </section>
        </div>
      )}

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

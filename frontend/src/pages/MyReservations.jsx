import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock3, Layers, MapPin, Navigation, Receipt, Ticket, XCircle } from 'lucide-react';
import { LoadingScreen } from '../components/common/Spinner.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ParkingReceiptModal } from '../components/parking/ParkingReceiptModal.jsx';
import { reservationService } from '../services/reservationService.js';
import { apiError } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatDateTime, statusLabel, statusTone } from '../utils/format.js';
import { cn } from '../utils/cn.js';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

export function MyReservations() {
  useDocumentTitle('History — Smart Parking');
  const toast = useToast();
  const { socket } = useSocket();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [ticketItem, setTicketItem] = useState(null);

  const fetchHistory = useCallback(async () => {
    try {
      const data = await reservationService.listMine();
      setItems(data);
    } catch (error) {
      toast.error(apiError(error, 'Failed to load reservation history.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    if (!socket) return undefined;
    const onUpdated = () => fetchHistory();
    socket.on('reservation:updated', onUpdated);
    return () => socket.off('reservation:updated', onUpdated);
  }, [socket, fetchHistory]);

  const handleCancel = async (id) => {
    try {
      await reservationService.cancel(id);
      toast.success('Reservation cancelled.');
      fetchHistory();
    } catch (error) {
      toast.error(apiError(error, 'Unable to cancel reservation.'));
    }
  };

  const filtered = items.filter((item) => {
    if (filter === 'active') return ['reserved', 'checked_in'].includes(item.status);
    if (filter === 'completed') return item.status === 'completed';
    if (filter === 'cancelled') return item.status === 'cancelled';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
            History & Passes
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
            My Parking History
          </h1>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/[0.07] bg-[#131920] p-1">
          {FILTERS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                'rounded-xl px-3.5 py-2 text-xs font-bold transition',
                filter === tab.id ? 'bg-primary text-[#07140A]' : 'text-muted hover:text-white',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingScreen label="Loading reservation history..." />
      ) : filtered.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-3xl border border-white/[0.07] bg-[#131920] p-5 shadow-card"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                      {item.referenceCode}
                    </span>
                    <h3 className="mt-0.5 text-lg font-extrabold text-white">
                      {item.parking?.name || 'Casablanca Parking'}
                    </h3>
                  </div>
                  <span className={cn('badge', statusTone(item.status))}>
                    {statusLabel(item.status)}
                  </span>
                </div>

                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
                  <MapPin size={13} className="text-primary" /> {item.parking?.address}
                </p>

                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0E11] px-3 py-1.5 font-bold text-white">
                    <Layers size={13} className="text-primary" /> {item.floorName}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0E11] px-3 py-1.5 text-muted">
                    <Clock3 size={13} /> {formatDateTime(item.reservedAt)}
                  </span>
                  {item.status === 'completed' && item.totalAmountMad > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3 py-1.5 font-extrabold text-primary">
                      {item.totalAmountMad} MAD · {item.durationMinutes} min
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-white/[0.06] pt-4">
                {['reserved', 'checked_in'].includes(item.status) && (
                  <Link
                    to={`/map?target=${item.parkingId}&navigate=1`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-extrabold text-[#07140A]"
                  >
                    <Navigation size={13} /> Route
                  </Link>
                )}
                {item.canCancel && (
                  <button
                    type="button"
                    onClick={() => handleCancel(item.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2 text-xs font-bold text-danger hover:bg-danger/20"
                  >
                    <XCircle size={13} /> Cancel
                  </button>
                )}
                {item.status === 'completed' && (
                  <button
                    type="button"
                    onClick={() => setTicketItem(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/15 px-3.5 py-2 text-xs font-extrabold text-primary transition hover:bg-primary/25"
                  >
                    <Receipt size={13} /> Ticket / Reçu
                  </button>
                )}
                <Link
                  to={`/parkings/${item.parkingId}`}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-white hover:border-primary/40"
                >
                  View Parking
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Ticket}
          title="No Reservations Here"
          description="Reserve a spot on any floor in Casablanca to see your parking history."
          actionLabel="Browse Parkings"
          actionTo="/app"
        />
      )}

      <ParkingReceiptModal receipt={ticketItem} onClose={() => setTicketItem(null)} />
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Receipt,
  RefreshCw,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { LoadingScreen } from '../../components/common/Spinner.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ParkingReceiptModal } from '../../components/parking/ParkingReceiptModal.jsx';
import { reservationService } from '../../services/reservationService.js';
import { apiError } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { formatDateTime } from '../../utils/format.js';

const PAGE_SIZE = 20;

export function AdminReservations() {
  useDocumentTitle('Bookings & Logs — Admin');
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [receiptItem, setReceiptItem] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    reservationService
      .listAll({
        page,
        limit: PAGE_SIZE,
        status: statusFilter || undefined,
      })
      .then((data) => {
        setItems(data.items || []);
        setTotal(data.pagination?.total ?? (data.items || []).length);
      })
      .catch((error) => toast.error(apiError(error, 'Unable to load bookings.')))
      .finally(() => setLoading(false));
  }, [page, statusFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) =>
      [
        item.referenceCode,
        item.user?.name,
        item.user?.email,
        item.parking?.name,
        item.spot?.spotNumber,
      ]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(term)),
    );
  }, [items, search]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const act = async (fn, successMsg) => {
    try {
      await fn();
      toast.success(successMsg);
      load();
    } catch (error) {
      toast.error(apiError(error, 'Action failed.'));
    }
  };

  const handleCheckOut = async (item) => {
    try {
      const completed = await reservationService.checkOut(item.id);
      if (completed) {
        setReceiptItem({
          ...item,
          ...completed,
          parking: completed.parking || item.parking,
          user: completed.user || item.user,
          spot: completed.spot || item.spot,
        });
      }
      toast.success(
        completed?.totalAmountMad
          ? `Sortie validée — Total : ${completed.totalAmountMad} MAD.`
          : 'Checked out & spot freed.',
      );
      load();
    } catch (error) {
      toast.error(apiError(error, 'Check-out failed.'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Bookings & Logs"
        description="Search, filter, check-in, check-out, or cancel any booking."
        actions={
          <button type="button" onClick={load} className="btn-secondary text-xs">
            <RefreshCw size={14} /> Refresh
          </button>
        }
      />

      <div className="surface-card grid gap-3 p-4 sm:grid-cols-2">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ref, driver, bay..."
            className="field-input pl-10 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="field-select text-xs"
        >
          <option value="">All Statuses</option>
          <option value="reserved">Reserved</option>
          <option value="checked_in">Checked In</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <LoadingScreen label="Loading bookings..." />
      ) : filtered.length ? (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/[0.07] bg-[#131920] p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-primary">{item.referenceCode}</span>
                  <StatusBadge status={item.status} />
                </div>
                <p className="mt-1 text-sm font-extrabold text-white">
                  {item.user?.name || 'Driver'} · {item.parking?.name}
                </p>
                <p className="text-xs text-muted">
                  {item.floorName} ({item.spot?.spotNumber}) · {formatDateTime(item.reservedAt)}
                </p>
                {item.status === 'completed' && item.totalAmountMad > 0 && (
                  <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-primary/35 bg-primary/12 px-3 py-1 text-xs font-extrabold text-primary">
                    <span>
                      Durée :{' '}
                      {item.durationMinutes >= 60
                        ? `${Math.floor(item.durationMinutes / 60)}h ${item.durationMinutes % 60}min`
                        : `${item.durationMinutes} min`}
                    </span>
                    <span>·</span>
                    <span>Total : {item.totalAmountMad} MAD</span>
                    <span className="text-[10px] font-semibold text-white/70">
                      ({item.hourlyRate} MAD/h)
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {item.status === 'reserved' && (
                  <button
                    type="button"
                    onClick={() => act(() => reservationService.checkIn(item.id), 'Checked in.')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-extrabold text-[#07140A]"
                  >
                    <UserCheck size={13} /> Check-in
                  </button>
                )}
                {['reserved', 'checked_in'].includes(item.status) && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleCheckOut(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-extrabold text-[#07140A] transition hover:bg-primary-soft"
                    >
                      <LogOut size={13} /> Sortie
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => reservationService.cancel(item.id), 'Booking cancelled.')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-bold text-danger"
                    >
                      <XCircle size={13} /> Cancel
                    </button>
                  </>
                )}
                {item.status === 'completed' && (
                  <button
                    type="button"
                    onClick={() => setReceiptItem(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/15 px-3 py-2 text-xs font-extrabold text-primary transition hover:bg-primary/25"
                  >
                    <Receipt size={13} /> Ticket / Reçu
                  </button>
                )}
              </div>
            </div>
          ))}

          {pages > 1 && (
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-secondary px-3 py-2 text-xs"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="text-xs text-muted">
                Page {page} / {pages}
              </span>
              <button
                type="button"
                disabled={page >= pages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary px-3 py-2 text-xs"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      ) : (
        <EmptyState title="No Bookings Found" description="Try adjusting your filters." />
      )}

      <ParkingReceiptModal receipt={receiptItem} onClose={() => setReceiptItem(null)} />
    </div>
  );
}

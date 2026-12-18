import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  RefreshCw,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { LoadingScreen } from '../../components/common/Spinner.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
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
                      onClick={() => act(() => reservationService.checkOut(item.id), 'Checked out & spot freed.')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-400/15 px-3 py-2 text-xs font-bold text-sky-300"
                    >
                      <LogOut size={13} /> Check-out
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
    </div>
  );
}

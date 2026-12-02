import { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Filter,
  MapPin,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.jsx';
import { LoadingScreen } from '../../components/common/Spinner.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { reservationService } from '../../services/reservationService.js';
import { parkingService } from '../../services/parkingService.js';
import { apiError } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { formatDate } from '../../utils/format.js';

const PAGE_SIZE = 20;

export function AdminReservations() {
  useDocumentTitle('Gestion des réservations');
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', date: '', parkingId: '' });
  const [parkings, setParkings] = useState([]);
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = () => {
    setLoading(true);
    reservationService.all({
      page,
      limit: PAGE_SIZE,
      status: filters.status || undefined,
      date: filters.date || undefined,
      parkingId: filters.parkingId || undefined,
    })
      .then((data) => {
        setItems(data.items || []);
        setTotal(data.pagination?.total ?? (data.items || []).length);
      })
      .catch((error) => toast.error(apiError(error, 'Impossible de charger les réservations.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    parkingService.list({ includeInactive: true }).then(setParkings).catch(() => {});
  }, []);

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [page, filters.status, filters.date, filters.parkingId]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) =>
      [item.user?.name, item.user?.email, item.parking?.name, item.spot?.spotNumber]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term)),
    );
  }, [items, search]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const cancel = async () => {
    if (!target) return;
    setCancelling(true);
    try {
      await reservationService.cancel(target.id);
      toast.success('Réservation annulée par l’administrateur.');
      setTarget(null);
      load();
    } catch (error) {
      toast.error(apiError(error, 'Annulation impossible.'));
    } finally {
      setCancelling(false);
    }
  };

  const setFilter = (key, value) => {
    setPage(1);
    setFilters((current) => ({ ...current, [key]: value }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Réservations"
        description="Consultez et gérez toutes les réservations de la plateforme."
        actions={<button type="button" onClick={load} className="btn-secondary text-xs"><RefreshCw size={14} /> Actualiser</button>}
      />

      <div className="surface-card flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filtrer cette page par utilisateur, parking, place…" className="field-input pl-11" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Filter size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <select value={filters.status} onChange={(event) => setFilter('status', event.target.value)} className="field-select py-2.5 pl-9 pr-9 text-xs">
              <option value="">Tous les statuts</option>
              <option value="confirmed">Confirmées</option>
              <option value="completed">Terminées</option>
              <option value="cancelled">Annulées</option>
            </select>
          </div>
          <input type="date" value={filters.date} onChange={(event) => setFilter('date', event.target.value)} className="field-input w-auto py-2.5 text-xs" aria-label="Filtrer par date" />
          <select value={filters.parkingId} onChange={(event) => setFilter('parkingId', event.target.value)} className="field-select w-auto py-2.5 text-xs">
            <option value="">Tous les parkings</option>
            {parkings.map((parking) => <option key={parking.id} value={parking.id}>{parking.name}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingScreen label="Chargement des réservations…" />
      ) : filtered.length ? (
        <>
          <div className="overflow-hidden rounded-3xl border border-white/[0.06] bg-card/75">
            <div className="hidden grid-cols-[1.4fr_1.2fr_.8fr_1fr_.9fr_auto] gap-3 border-b border-white/[0.06] px-5 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-white/30 lg:grid">
              <span>Utilisateur</span>
              <span>Parking</span>
              <span>Place</span>
              <span>Créneau</span>
              <span>Statut</span>
              <span className="text-right">Action</span>
            </div>
            <div className="divide-y divide-white/[0.04]">
              {filtered.map((reservation) => (
                <div key={reservation.id} className="grid gap-3 px-5 py-4 transition hover:bg-white/[0.02] lg:grid-cols-[1.4fr_1.2fr_.8fr_1fr_.9fr_auto] lg:items-center">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-[10px] font-extrabold text-primary">
                      {(reservation.user?.name || 'U').split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">{reservation.user?.name || 'Utilisateur supprimé'}</p>
                      <p className="truncate text-[10px] text-muted">{reservation.user?.email || '—'}</p>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 truncate text-[11px] font-semibold text-white"><MapPin size={11} className="shrink-0 text-white/30" /> {reservation.parking?.name || '—'}</p>
                    <p className="truncate text-[10px] text-muted">{reservation.parking?.city || '—'}</p>
                  </div>
                  <p className="text-[11px] font-bold text-white">{reservation.spot ? `${reservation.spot.spotNumber} · É${reservation.spot.floor}` : '—'}</p>
                  <div className="text-[11px]">
                    <p className="flex items-center gap-1 font-semibold text-white"><CalendarDays size={11} className="text-white/30" /> {formatDate(reservation.date)}</p>
                    <p className="mt-0.5 text-[10px] text-muted">{reservation.startTime} – {reservation.endTime}</p>
                  </div>
                  <div><StatusBadge status={reservation.status} /></div>
                  <div className="flex justify-end">
                    {reservation.canCancel ? (
                      <button type="button" onClick={() => setTarget(reservation)} className="inline-flex items-center gap-1.5 rounded-xl bg-danger/10 px-3 py-1.5 text-[10px] font-bold text-danger transition hover:bg-danger/20">
                        <XCircle size={12} /> Annuler
                      </button>
                    ) : (
                      <span className="text-[10px] font-semibold text-white/20">—</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] font-semibold text-muted">
              {total} réservation(s) · page {page} / {pages}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1} className="btn-secondary px-3 py-2 text-xs disabled:opacity-30"><ChevronLeft size={14} /> Précédent</button>
              <button type="button" onClick={() => setPage((value) => Math.min(pages, value + 1))} disabled={page >= pages} className="btn-secondary px-3 py-2 text-xs disabled:opacity-30">Suivant <ChevronRight size={14} /></button>
            </div>
          </div>
        </>
      ) : (
        <EmptyState
          icon={CalendarCheck}
          title="Aucune réservation"
          description="Aucune réservation ne correspond à ces filtres."
          actionLabel="Réinitialiser les filtres"
          onAction={() => { setSearch(''); setPage(1); setFilters({ status: '', date: '', parkingId: '' }); }}
        />
      )}

      <ConfirmDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        onConfirm={cancel}
        loading={cancelling}
        danger
        title="Annuler cette réservation ?"
        confirmLabel="Oui, annuler"
        description={target ? `La réservation de ${target.user?.name || 'cet utilisateur'} pour la place ${target.spot?.spotNumber || ''} sera annulée et le créneau libéré.` : ''}
      />
    </div>
  );
}

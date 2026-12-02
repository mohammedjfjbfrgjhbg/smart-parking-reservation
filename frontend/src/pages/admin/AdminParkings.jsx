import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CarFront,
  Clock3,
  MapPin,
  Pencil,
  Plus,
  Power,
  Search,
  Settings2,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.jsx';
import { LoadingScreen } from '../../components/common/Spinner.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ParkingFormModal } from './ParkingFormModal.jsx';
import { parkingService } from '../../services/parkingService.js';
import { apiError } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { cn } from '../../utils/cn.js';

export function AdminParkings() {
  useDocumentTitle('Gestion des parkings');
  const toast = useToast();
  const [parkings, setParkings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [target, setTarget] = useState(null);
  const [deactivating, setDeactivating] = useState(false);

  const load = () => {
    setLoading(true);
    parkingService.list({ includeInactive: true })
      .then(setParkings)
      .catch((error) => toast.error(apiError(error, 'Impossible de charger les parkings.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return parkings;
    return parkings.filter((parking) =>
      [parking.name, parking.city, parking.address].some((value) => value?.toLowerCase().includes(term)),
    );
  }, [parkings, search]);

  const openCreate = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (parking) => { setEditing(parking); setFormOpen(true); };

  const save = async (payload) => {
    setSaving(true);
    try {
      if (editing) {
        await parkingService.update(editing.id, payload);
        toast.success('Parking mis à jour.');
      } else {
        await parkingService.create(payload);
        toast.success('Parking créé.');
      }
      setFormOpen(false);
      setEditing(null);
      load();
    } catch (error) {
      toast.error(apiError(error, 'Enregistrement impossible.'));
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async () => {
    if (!target) return;
    setDeactivating(true);
    try {
      await parkingService.deactivate(target.id);
      toast.success('Parking désactivé. Les données historiques sont conservées.');
      setTarget(null);
      load();
    } catch (error) {
      toast.error(apiError(error, 'Désactivation impossible.'));
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Parkings"
        description="Créez, modifiez et désactivez les parkings du réseau."
        actions={<button type="button" onClick={openCreate} className="btn-primary text-xs"><Plus size={15} /> Nouveau parking</button>}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un parking…" className="field-input pl-11" />
        </div>
        <div className="flex items-center gap-2 text-[11px] font-semibold text-muted">
          <span className="badge bg-primary/12 text-primary">{parkings.filter((p) => p.isActive).length} actifs</span>
          <span className="badge bg-white/8 text-muted">{parkings.length} total</span>
        </div>
      </div>

      {loading ? (
        <LoadingScreen label="Chargement des parkings…" />
      ) : filtered.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((parking) => (
            <article key={parking.id} className="rounded-3xl border border-white/[0.06] bg-card/75 p-5 transition hover:border-white/10">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', parking.isActive ? 'bg-primary/12 text-primary' : 'bg-white/8 text-white/40')}>
                    <CarFront size={19} />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-white">{parking.name}</h3>
                      <span className={cn('badge', parking.isActive ? 'bg-primary/12 text-primary' : 'bg-white/8 text-muted')}>
                        <span className={cn('h-1.5 w-1.5 rounded-full', parking.isActive ? 'bg-primary' : 'bg-white/40')} />
                        {parking.isActive ? 'Actif' : 'Inactif'}
                      </span>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted"><MapPin size={11} /> {parking.address} · {parking.city}</p>
                  </div>
                </div>
              </div>

              {parking.description && <p className="mt-3 line-clamp-2 text-[11px] leading-relaxed text-white/40">{parking.description}</p>}

              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-white/[0.035] px-3 py-2">
                  <p className="text-[8px] font-bold uppercase tracking-wider text-muted">Places</p>
                  <p className="mt-0.5 text-sm font-extrabold text-white">{parking.totalSpots ?? 0}</p>
                </div>
                <div className="rounded-xl bg-white/[0.035] px-3 py-2">
                  <p className="text-[8px] font-bold uppercase tracking-wider text-muted">Libres</p>
                  <p className="mt-0.5 text-sm font-extrabold text-primary">{parking.availableNow ?? 0}</p>
                </div>
                <div className="rounded-xl bg-white/[0.035] px-3 py-2">
                  <p className="flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider text-muted"><Clock3 size={9} /> Horaires</p>
                  <p className="mt-0.5 text-[11px] font-extrabold text-white">{parking.openingTime}–{parking.closingTime}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => openEdit(parking)} className="btn-secondary flex-1 py-2.5 text-[11px]"><Pencil size={13} /> Modifier</button>
                <Link to={`/admin/spots?parking=${parking.id}`} className="btn-secondary flex-1 py-2.5 text-[11px]"><Settings2 size={13} /> Gérer les places</Link>
                <button
                  type="button"
                  onClick={() => setTarget(parking)}
                  disabled={!parking.isActive}
                  className="btn-ghost py-2.5 text-[11px] text-danger hover:bg-danger/10 disabled:opacity-30"
                >
                  <Power size={13} /> Désactiver
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={CarFront}
          title="Aucun parking"
          description="Créez votre premier parking pour commencer à recevoir des réservations."
          actionLabel="Créer un parking"
          onAction={openCreate}
        />
      )}

      <ParkingFormModal
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        onSubmit={save}
        parking={editing}
        loading={saving}
      />

      <ConfirmDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        onConfirm={deactivate}
        loading={deactivating}
        danger
        title="Désactiver ce parking ?"
        confirmLabel="Oui, désactiver"
        description={target ? `« ${target.name} » ne sera plus réservable. Les réservations et places existantes sont conservées.` : ''}
      />
    </div>
  );
}

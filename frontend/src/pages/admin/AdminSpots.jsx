import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CarFront,
  LayoutGrid,
  Pencil,
  Plus,
  Power,
  Save,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { LoadingScreen } from '../../components/common/Spinner.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { parkingService } from '../../services/parkingService.js';
import { apiError } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { cn } from '../../utils/cn.js';

const EMPTY_FORM = { spotNumber: '', floor: '1', isActive: true };

export function AdminSpots() {
  useDocumentTitle('Gestion des places');
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [parkings, setParkings] = useState([]);
  const [parkingId, setParkingId] = useState(searchParams.get('parking') || '');
  const [spots, setSpots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingSpots, setLoadingSpots] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [target, setTarget] = useState(null);
  const [deactivating, setDeactivating] = useState(false);

  useEffect(() => {
    parkingService.list({ includeInactive: true })
      .then((data) => {
        setParkings(data);
        if (!parkingId && data.length) {
          setParkingId(data[0].id);
          setSearchParams({ parking: data[0].id }, { replace: true });
        }
      })
      .catch((error) => toast.error(apiError(error, 'Impossible de charger les parkings.')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadSpots = (id) => {
    if (!id) { setSpots([]); return; }
    setLoadingSpots(true);
    parkingService.spots(id)
      .then((data) => setSpots(data.spots || []))
      .catch((error) => toast.error(apiError(error, 'Impossible de charger les places.')))
      .finally(() => setLoadingSpots(false));
  };

  useEffect(() => {
    loadSpots(parkingId);
    if (parkingId) setSearchParams({ parking: parkingId }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parkingId]);

  const parking = parkings.find((item) => item.id === parkingId);
  const floors = useMemo(() => [...new Set(spots.map((spot) => spot.floor))].sort((a, b) => a - b), [spots]);
  const activeCount = spots.filter((spot) => spot.isActive).length;

  const openCreate = () => { setEditing(null); setForm(EMPTY_FORM); setFormOpen(true); };
  const openEdit = (spot) => {
    setEditing(spot);
    setForm({ spotNumber: spot.spotNumber, floor: String(spot.floor), isActive: spot.isActive });
    setFormOpen(true);
  };

  const onChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const save = async (event) => {
    event.preventDefault();
    if (!form.spotNumber.trim()) {
      toast.error('Le numéro de place est obligatoire.');
      return;
    }
    setSaving(true);
    try {
      const payload = { spotNumber: form.spotNumber.trim().toUpperCase(), floor: Number(form.floor), isActive: form.isActive };
      if (editing) {
        await parkingService.updateSpot(editing._id || editing.id, payload);
        toast.success('Place mise à jour.');
      } else {
        await parkingService.createSpot(parkingId, payload);
        toast.success('Place créée.');
      }
      setFormOpen(false);
      setEditing(null);
      loadSpots(parkingId);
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
      await parkingService.deactivateSpot(target._id || target.id);
      toast.success('Place désactivée.');
      setTarget(null);
      loadSpots(parkingId);
    } catch (error) {
      toast.error(apiError(error, 'Désactivation impossible.'));
    } finally {
      setDeactivating(false);
    }
  };

  if (loading) return <LoadingScreen label="Chargement des places…" />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Places de parking"
        description="Gérez les places par parking, leur étage et leur disponibilité."
        actions={
          <button type="button" onClick={openCreate} disabled={!parkingId} className="btn-primary text-xs disabled:opacity-40">
            <Plus size={15} /> Nouvelle place
          </button>
        }
      />

      <div className="surface-card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><CarFront size={17} /></span>
          <div className="flex-1">
            <label htmlFor="parking-select" className="field-label mb-1">Parking</label>
            <select id="parking-select" value={parkingId} onChange={(event) => setParkingId(event.target.value)} className="field-select py-2.5">
              {parkings.map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.city}{item.isActive ? '' : ' (inactif)'}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="badge bg-primary/12 text-primary">{activeCount} actives</span>
          <span className="badge bg-white/8 text-muted">{spots.length} total</span>
          <span className="badge bg-sky-400/12 text-sky-300">{floors.length} étage(s)</span>
        </div>
      </div>

      {loadingSpots ? (
        <LoadingScreen label="Chargement des places…" />
      ) : !parkingId ? (
        <EmptyState icon={CarFront} title="Aucun parking" description="Créez d’abord un parking pour y ajouter des places." actionLabel="Gérer les parkings" actionTo="/admin/parkings" />
      ) : !spots.length ? (
        <EmptyState icon={LayoutGrid} title="Aucune place" description="Ajoutez la première place de ce parking." actionLabel="Créer une place" onAction={openCreate} />
      ) : (
        <div className="space-y-4">
          {floors.map((floor) => {
            const floorSpots = spots.filter((spot) => spot.floor === floor);
            return (
              <section key={floor} className="surface-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/50">
                    {floor === 0 ? 'Rez-de-chaussée' : `${floor}${floor === 1 ? 'er' : 'ème'} étage`}
                  </p>
                  <p className="text-[10px] font-semibold text-muted">{floorSpots.length} place(s)</p>
                </div>
                <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {floorSpots.map((spot) => (
                    <div key={spot._id || spot.id} className={cn(
                      'flex items-center gap-3 rounded-2xl border p-3',
                      spot.isActive ? 'border-white/[0.06] bg-white/[0.025]' : 'border-white/[0.04] bg-white/[0.01] opacity-60',
                    )}>
                      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold', spot.isActive ? 'bg-primary/12 text-primary' : 'bg-white/8 text-white/40')}>
                        {spot.spotNumber}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-bold text-white">{spot.spotNumber}</p>
                        <p className="text-[9px] font-semibold uppercase tracking-wider text-muted">{spot.isActive ? 'Active' : 'Inactive'} · étage {spot.floor}</p>
                      </div>
                      <button type="button" onClick={() => openEdit(spot)} className="rounded-lg p-1.5 text-muted transition hover:bg-white/10 hover:text-white" aria-label="Modifier la place"><Pencil size={13} /></button>
                      <button
                        type="button"
                        onClick={() => setTarget(spot)}
                        disabled={!spot.isActive}
                        className="rounded-lg p-1.5 text-danger/70 transition hover:bg-danger/10 hover:text-danger disabled:opacity-25"
                        aria-label="Désactiver la place"
                      >
                        <Power size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={saving ? () => {} : () => { setFormOpen(false); setEditing(null); }}
        title={editing ? 'Modifier la place' : 'Nouvelle place'}
        description={parking ? `Parking : ${parking.name}` : undefined}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} disabled={saving} className="btn-secondary text-xs">Annuler</button>
            <button type="submit" form="spot-form" disabled={saving} className="btn-primary text-xs"><Save size={14} /> {saving ? 'Enregistrement…' : 'Enregistrer'}</button>
          </>
        }
      >
        <form id="spot-form" onSubmit={save} className="space-y-4">
          <div>
            <label htmlFor="spotNumber" className="field-label">Numéro de place</label>
            <input id="spotNumber" name="spotNumber" value={form.spotNumber} onChange={onChange} className="field-input uppercase" placeholder="A01" />
          </div>
          <div>
            <label htmlFor="floor" className="field-label">Étage</label>
            <input id="floor" name="floor" type="number" min="-5" max="20" value={form.floor} onChange={onChange} className="field-input" />
          </div>
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
            <input type="checkbox" name="isActive" checked={form.isActive} onChange={onChange} className="h-4 w-4 accent-[#75F779]" />
            <span className="text-xs font-semibold text-white">Place active et réservable</span>
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        onConfirm={deactivate}
        loading={deactivating}
        danger
        title="Désactiver cette place ?"
        confirmLabel="Oui, désactiver"
        description={target ? `La place ${target.spotNumber} ne sera plus réservable. L’historique est conservé.` : ''}
      />
    </div>
  );
}

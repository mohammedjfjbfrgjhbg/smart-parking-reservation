import { useEffect, useState } from 'react';
import { MapPin, Save } from 'lucide-react';
import { Modal } from '../../components/common/Modal.jsx';

const EMPTY = {
  name: '',
  description: '',
  address: '',
  city: 'Casablanca',
  latitude: '33.5899',
  longitude: '-7.6039',
  openingTime: '08:00',
  closingTime: '20:00',
  isActive: true,
};

export function ParkingFormModal({ open, onClose, onSubmit, parking, loading }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (parking) {
      setForm({
        name: parking.name || '',
        description: parking.description || '',
        address: parking.address || '',
        city: parking.city || 'Casablanca',
        latitude: String(parking.latitude ?? ''),
        longitude: String(parking.longitude ?? ''),
        openingTime: parking.openingTime || '08:00',
        closingTime: parking.closingTime || '20:00',
        isActive: parking.isActive !== false,
      });
    } else {
      setForm(EMPTY);
    }
  }, [open, parking]);

  const onChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
    setError('');
  };

  const submit = (event) => {
    event.preventDefault();
    if (form.name.trim().length < 2) return setError('Le nom doit contenir au moins 2 caractères.');
    if (!form.address.trim()) return setError('L’adresse est obligatoire.');
    if (!form.city.trim()) return setError('La ville est obligatoire.');
    const latitude = Number(form.latitude);
    const longitude = Number(form.longitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) return setError('Latitude invalide.');
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) return setError('Longitude invalide.');
    if (form.openingTime >= form.closingTime) return setError('L’heure de fermeture doit être après l’ouverture.');

    onSubmit({
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      address: form.address.trim(),
      city: form.city.trim(),
      latitude,
      longitude,
      openingTime: form.openingTime,
      closingTime: form.closingTime,
      isActive: form.isActive,
    });
  };

  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onClose}
      title={parking ? 'Modifier le parking' : 'Nouveau parking'}
      description="Les coordonnées servent à positionner le parking sur la carte."
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={loading} className="btn-secondary text-xs">Annuler</button>
          <button type="submit" form="parking-form" disabled={loading} className="btn-primary text-xs">
            <Save size={14} /> {loading ? 'Enregistrement…' : parking ? 'Enregistrer' : 'Créer le parking'}
          </button>
        </>
      }
    >
      <form id="parking-form" onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="name" className="field-label">Nom du parking</label>
            <input id="name" name="name" value={form.name} onChange={onChange} className="field-input" placeholder="Parking Centre-Ville" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="description" className="field-label">Description</label>
            <textarea id="description" name="description" value={form.description} onChange={onChange} rows={3} className="field-input resize-none" placeholder="Description courte du parking…" />
          </div>
          <div>
            <label htmlFor="address" className="field-label">Adresse</label>
            <input id="address" name="address" value={form.address} onChange={onChange} className="field-input" placeholder="Boulevard Mohammed V" />
          </div>
          <div>
            <label htmlFor="city" className="field-label">Ville</label>
            <input id="city" name="city" value={form.city} onChange={onChange} className="field-input" placeholder="Casablanca" />
          </div>
          <div>
            <label htmlFor="latitude" className="field-label">Latitude</label>
            <input id="latitude" name="latitude" type="number" step="any" value={form.latitude} onChange={onChange} className="field-input" placeholder="33.5899" />
          </div>
          <div>
            <label htmlFor="longitude" className="field-label">Longitude</label>
            <input id="longitude" name="longitude" type="number" step="any" value={form.longitude} onChange={onChange} className="field-input" placeholder="-7.6039" />
          </div>
          <div>
            <label htmlFor="openingTime" className="field-label">Ouverture</label>
            <input id="openingTime" name="openingTime" type="time" value={form.openingTime} onChange={onChange} className="field-input" />
          </div>
          <div>
            <label htmlFor="closingTime" className="field-label">Fermeture</label>
            <input id="closingTime" name="closingTime" type="time" value={form.closingTime} onChange={onChange} className="field-input" />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
          <input type="checkbox" name="isActive" checked={form.isActive} onChange={onChange} className="h-4 w-4 accent-[#75F779]" />
          <span className="text-xs font-semibold text-white">Parking actif et visible par les utilisateurs</span>
        </label>

        <div className="flex items-start gap-2 rounded-2xl border border-white/[0.05] bg-white/[0.02] p-3">
          <MapPin size={14} className="mt-0.5 shrink-0 text-primary" />
          <p className="text-[10px] leading-relaxed text-white/30">
            Astuce : cliquez sur la carte pour récupérer des coordonnées. Exemple Casablanca : 33.5899 / -7.6039.
          </p>
        </div>

        {error && <div className="rounded-2xl border border-danger/20 bg-danger/[0.07] px-4 py-3 text-xs font-semibold text-danger">{error}</div>}
      </form>
    </Modal>
  );
}

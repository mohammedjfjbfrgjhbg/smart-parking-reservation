import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ImagePlus,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import vehicleCarImg from '../../assets/vehicle-car.png';
import vehicleMotoImg from '../../assets/vehicle-moto.png';
import { LocationPickerMap } from '../parking/LocationPickerMap.jsx';
import { CASABLANCA_CENTER } from '../../hooks/useGeolocation.js';
import { authService } from '../../services/authService.js';
import { apiError } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { cn } from '../../utils/cn.js';

const STEPS = [
  { id: 1, title: 'Infos Parking' },
  { id: 2, title: 'Localisation Map' },
  { id: 3, title: 'Photos' },
  { id: 4, title: 'Étages & Véhicules' },
];

const VEHICLE_TYPES = [
  { id: 'cars', label: 'Voitures', images: [vehicleCarImg] },
  { id: 'motorcycles', label: 'Motos', images: [vehicleMotoImg] },
  { id: 'both', label: 'Voitures & Motos', images: [vehicleCarImg, vehicleMotoImg] },
];

const QUICK_SPOTS = [15, 25, 40, 60];

export function BecomeAdminWizard({ onCancel }) {
  const { user, persistSession } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Step 1
  const [ownerName, setOwnerName] = useState(user?.name || '');
  const [parkingName, setParkingName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('Casablanca');
  const [pricePerHour, setPricePerHour] = useState(10);
  const [description, setDescription] = useState('');
  const [logo, setLogo] = useState(null); // { file, previewUrl }

  // Step 2
  const [coords, setCoords] = useState(CASABLANCA_CENTER);

  // Step 3: 3 required photo slots
  const [photos, setPhotos] = useState([null, null, null]); // each { file, previewUrl }

  // Step 4: Floors with capacity & vehicleType
  const [floors, setFloors] = useState([
    { floorNumber: 1, name: 'Étage 1', totalSpots: 40, vehicleType: 'both' },
  ]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      if (logo?.previewUrl) URL.revokeObjectURL(logo.previewUrl);
      photos.forEach((p) => {
        if (p?.previewUrl) URL.revokeObjectURL(p.previewUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectLogo = (file) => {
    if (!file) return;
    if (logo?.previewUrl) URL.revokeObjectURL(logo.previewUrl);
    setLogo({ file, previewUrl: URL.createObjectURL(file) });
    setError('');
  };

  const setPhotoSlot = (slotIdx, file) => {
    if (!file) return;
    setPhotos((prev) =>
      prev.map((item, idx) => {
        if (idx !== slotIdx) return item;
        if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
        return { file, previewUrl: URL.createObjectURL(file) };
      }),
    );
    setError('');
  };

  const clearPhotoSlot = (slotIdx) => {
    setPhotos((prev) =>
      prev.map((item, idx) => {
        if (idx !== slotIdx) return item;
        if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
        return null;
      }),
    );
  };

  const setFloorCount = (count) => {
    setFloors((prev) => {
      const next = [...prev];
      if (count > next.length) {
        for (let i = next.length + 1; i <= count; i += 1) {
          next.push({
            floorNumber: i,
            name: `Étage ${i}`,
            totalSpots: 40,
            vehicleType: 'both',
          });
        }
      } else if (count < next.length) {
        next.length = count;
      }
      return next;
    });
  };

  const updateFloor = (idx, key, val) => {
    setFloors((prev) => prev.map((f, i) => (i === idx ? { ...f, [key]: val } : f)));
  };

  const nextFromStep1 = () => {
    if (ownerName.trim().length < 2) return setError('Entrez le nom du propriétaire.');
    if (parkingName.trim().length < 2) return setError('Entrez le nom du parking.');
    if (phone.trim().length < 6) return setError('Entrez un numéro de téléphone valide.');
    if (address.trim().length < 3) return setError('Entrez le quartier / adresse.');
    setError('');
    setStep(2);
  };

  const nextFromStep2 = () => {
    if (!Number.isFinite(Number(coords.lat)) || !Number.isFinite(Number(coords.lng))) {
      return setError('Veuillez choisir un emplacement valide sur la carte.');
    }
    setError('');
    setStep(3);
  };

  const nextFromStep3 = () => {
    const filled = photos.filter(Boolean).length;
    if (filled < 3) {
      return setError(`Veuillez ajouter 3 photos de votre parking (${filled}/3 ajoutées).`);
    }
    setError('');
    setStep(4);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const invalidFloor = floors.find((f) => !f.name.trim() || Number(f.totalSpots) < 1);
    if (invalidFloor) {
      return setError('Chaque étage doit avoir un nom et au moins 1 place.');
    }

    setSubmitting(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('ownerName', ownerName.trim());
      fd.append('name', parkingName.trim());
      fd.append('phone', phone.trim());
      fd.append('address', address.trim());
      fd.append('city', 'Casablanca');
      fd.append('description', description.trim());
      fd.append('pricePerHour', String(Number(pricePerHour) || 10));
      fd.append('latitude', String(coords.lat));
      fd.append('longitude', String(coords.lng));
      fd.append(
        'floors',
        JSON.stringify(
          floors.map((f, idx) => ({
            floorNumber: idx + 1,
            name: f.name.trim(),
            totalSpots: Number(f.totalSpots),
            vehicleType: f.vehicleType,
          })),
        ),
      );

      if (logo?.file) {
        fd.append('logo', logo.file);
      }
      photos.forEach((slot) => {
        if (slot?.file) fd.append('images', slot.file);
      });

      const session = await authService.becomeAdminParking(fd);
      persistSession({ token: session.token, user: session.user });
      toast.success('Félicitations ! Votre parking est créé et vous êtes maintenant Admin Parking.');
      navigate('/admin/spots');
    } catch (err) {
      setError(apiError(err, 'Impossible de créer le parking.'));
    } finally {
      setSubmitting(false);
    }
  };

  const totalSpots = floors.reduce((sum, f) => sum + (Number(f.totalSpots) || 0), 0);
  const uploadedCount = photos.filter(Boolean).length;

  return (
    <div className="rounded-3xl border border-primary/25 bg-[#101820]/95 p-6 shadow-card sm:p-7">
      {/* Top 4-Step Horizontal Stepper */}
      <div className="relative mb-8">
        <div className="grid grid-cols-4 gap-2">
          {STEPS.map((item) => {
            const active = step === item.id;
            const completed = step > item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => item.id < step && setStep(item.id)}
                disabled={item.id > step}
                className="group flex flex-col items-center text-center disabled:cursor-default"
              >
                <span
                  className={cn(
                    'relative z-10 flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-extrabold transition-all',
                    active &&
                      'border-primary bg-primary text-[#07140A] shadow-[0_0_20px_rgba(117,247,121,0.85)]',
                    completed && 'border-primary bg-primary/20 text-primary',
                    !active && !completed && 'border-white/15 bg-[#0B0E11] text-muted',
                  )}
                >
                  {completed ? <Check size={15} /> : item.id}
                </span>
                <span
                  className={cn(
                    'mt-2 text-[11px] font-bold',
                    active || completed ? 'text-white' : 'text-muted',
                  )}
                >
                  {item.title}
                </span>
              </button>
            );
          })}
        </div>
        {/* Connecting Progress Track */}
        <div className="pointer-events-none absolute left-[12%] right-[12%] top-[18px] h-0.5 bg-white/10">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${((step - 1) / (STEPS.length - 1)) * 100}%` }}
          />
        </div>
      </div>

      {/* Header */}
      <div className="border-b border-white/[0.07] pb-4">
        <h2 className="text-xl font-extrabold text-white">
          Devenir Admin — Configuration du Parking
        </h2>
        <p className="mt-1 text-xs text-muted">
          {step === 1 && 'Étape 1 : Renseignez les informations de base de votre parking'}
          {step === 2 && 'Étape 2 : Cliquez sur la carte pour positionner exactement votre parking'}
          {step === 3 && 'Étape 3 : Ajoutez 3 photos réelles de votre parking (Entrée, Intérieur, Étages)'}
          {step === 4 && "Étape 4 : Définissez le nombre d'étages, les places et le type de véhicules"}
        </p>
      </div>

      {/* Step 1: Infos Parking + Logo */}
      {step === 1 && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-primary/20 bg-[#0B0E11] p-4">
            <label className="relative flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-primary/50 bg-[#0E1812] transition hover:border-primary">
              {logo?.previewUrl ? (
                <img src={logo.previewUrl} alt="Parking Logo" className="h-full w-full object-cover" />
              ) : (
                <ImagePlus size={20} className="text-primary" />
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleSelectLogo(e.target.files?.[0])}
              />
            </label>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-white">Logo du Parking (affiché sur la carte)</p>
              <p className="mt-0.5 text-[11px] text-muted">
                Ce logo circulaire apparaîtra sur la carte avec le nom court de votre parking (ex: Sbata).
              </p>
            </div>
            <label className="btn-secondary cursor-pointer px-3.5 py-2 text-xs">
              {logo ? 'Changer' : 'Choisir Logo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleSelectLogo(e.target.files?.[0])}
              />
            </label>
          </div>

          <div>
            <label className="field-label">Nom du propriétaire</label>
            <div className="relative">
              <UserRound size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Yassine Bennani"
                className="field-input pl-11"
              />
            </div>
          </div>

          <div>
            <label className="field-label">Nom du parking</label>
            <div className="relative">
              <Building2 size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={parkingName}
                onChange={(e) => setParkingName(e.target.value)}
                placeholder="Maarif Central Parking"
                className="field-input pl-11"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label">Téléphone</label>
              <div className="relative">
                <Phone size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+212 6 12 34 56 78"
                  className="field-input pl-11"
                />
              </div>
            </div>
            <div>
              <label className="field-label">Tarif (MAD / heure)</label>
              <input
                type="number"
                min="0"
                value={pricePerHour}
                onChange={(e) => setPricePerHour(e.target.value)}
                className="field-input"
              />
            </div>
          </div>

          <div>
            <label className="field-label">Quartier / Adresse</label>
            <div className="relative">
              <MapPin size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Maârif, Casablanca"
                className="field-input pl-11"
              />
            </div>
          </div>

          <div>
            <label className="field-label">Description (optionnel)</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Parking sécurisé 24/7 avec caméras et gardien..."
              className="field-input"
            />
          </div>

          {error && (
            <div className="rounded-2xl border border-danger/25 bg-danger/10 px-4 py-3 text-xs font-semibold text-danger">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            {onCancel && (
              <button type="button" onClick={onCancel} className="btn-secondary text-xs">
                Annuler
              </button>
            )}
            <button
              type="button"
              onClick={nextFromStep1}
              className="btn-primary flex-1 py-3.5 text-sm"
            >
              Suivant : Localisation <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Localisation Map (No raw Latitude / Longitude fields) */}
      {step === 2 && (
        <div className="mt-6 space-y-4">
          <LocationPickerMap
            value={coords}
            onChange={setCoords}
            logoPreviewUrl={logo?.previewUrl || ''}
            onAddressFound={(found) => {
              if (!address || address === 'Casablanca') setAddress(found);
            }}
          />

          <div className="flex items-center justify-between rounded-2xl border border-primary/25 bg-primary/[0.08] px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-2 font-bold text-primary">
              <MapPin size={15} /> Position sélectionnée sur la carte
            </span>
            <span className="font-semibold text-white/80">
              {parkingName.replace(/^parking\s+/i, '').trim() || 'Mon Parking'} · Casablanca
            </span>
          </div>

          {error && (
            <div className="rounded-2xl border border-danger/25 bg-danger/10 px-4 py-3 text-xs font-semibold text-danger">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setStep(1)} className="btn-secondary text-xs">
              <ArrowLeft size={15} /> Précédent
            </button>
            <button type="button" onClick={nextFromStep2} className="btn-primary flex-1 py-3.5 text-sm">
              Suivant : Photos <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: 3 Photos */}
      {step === 3 && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-white">3 Photos obligatoires</span>
            <span className={uploadedCount === 3 ? 'font-extrabold text-primary' : 'font-bold text-warning'}>
              {uploadedCount} / 3 photos ajoutées
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {['Photo 1 (Couverture)', 'Photo 2 (Intérieur)', 'Photo 3 (Étages)'].map((label, idx) => {
              const slot = photos[idx];
              return (
                <div
                  key={label}
                  className="relative flex h-44 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-white/15 bg-[#0B0E11] text-center transition hover:border-primary/45"
                >
                  {slot ? (
                    <>
                      <img src={slot.previewUrl} alt={label} className="h-full w-full object-cover" />
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/75 px-3 py-2 text-[10px] font-bold text-white backdrop-blur-sm">
                        <span className="truncate">{label}</span>
                        <button
                          type="button"
                          onClick={() => clearPhotoSlot(idx)}
                          className="rounded-lg bg-danger/20 p-1 text-danger hover:bg-danger hover:text-white"
                          title="Supprimer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </>
                  ) : (
                    <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center p-4">
                      <ImagePlus size={26} className="text-primary" />
                      <span className="mt-2 text-xs font-extrabold text-white">{label}</span>
                      <span className="mt-1 text-[10px] text-muted">JPEG, PNG, WebP</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => setPhotoSlot(idx, e.target.files?.[0])}
                      />
                    </label>
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <div className="rounded-2xl border border-danger/25 bg-danger/10 px-4 py-3 text-xs font-semibold text-danger">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setStep(2)} className="btn-secondary text-xs">
              <ArrowLeft size={15} /> Précédent
            </button>
            <button type="button" onClick={nextFromStep3} className="btn-primary flex-1 py-3.5 text-sm">
              Suivant : Étages &amp; Véhicules <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Étages & Véhicules */}
      {step === 4 && (
        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {/* Floor Count Quick Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#0B0E11] p-4">
            <div>
              <p className="text-xs font-extrabold text-white">Nombre d&apos;étages</p>
              <p className="text-[11px] text-muted">Total : {floors.length} étage(s) · {totalSpots} places</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setFloorCount(num)}
                  className={cn(
                    'h-9 w-9 rounded-xl text-xs font-extrabold transition',
                    floors.length === num
                      ? 'bg-primary text-[#07140A]'
                      : 'border border-white/10 bg-white/[0.04] text-muted hover:text-white',
                  )}
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setFloorCount(floors.length + 1)}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-primary/30 bg-primary/10 px-3 text-xs font-bold text-primary hover:bg-primary/20"
              >
                <Plus size={13} /> Étage
              </button>
            </div>
          </div>

          {/* Per-floor Name, Spot Count (e.g. 40), and Vehicle Type */}
          <div className="max-h-[380px] space-y-3 overflow-y-auto pr-1">
            {floors.map((floor, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-white/[0.08] bg-[#0B0E11] p-4"
              >
                <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
                  <div>
                    <label className="field-label">Nom de l&apos;étage</label>
                    <input
                      value={floor.name}
                      onChange={(e) => updateFloor(idx, 'name', e.target.value)}
                      className="field-input py-2.5 text-xs"
                      placeholder={`Étage ${idx + 1}`}
                    />
                  </div>
                  <div>
                    <label className="field-label">Nombre de places</label>
                    <input
                      type="number"
                      min="1"
                      max="200"
                      value={floor.totalSpots}
                      onChange={(e) => updateFloor(idx, 'totalSpots', Number(e.target.value))}
                      className="field-input py-2.5 text-xs font-extrabold text-primary"
                    />
                  </div>
                </div>

                {/* Quick Capacity Presets */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-muted">Rapide :</span>
                  {QUICK_SPOTS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => updateFloor(idx, 'totalSpots', preset)}
                      className={cn(
                        'rounded-lg px-2.5 py-1 text-[10px] font-bold transition',
                        Number(floor.totalSpots) === preset
                          ? 'bg-primary text-[#07140A]'
                          : 'border border-white/10 text-muted hover:text-white',
                      )}
                    >
                      {preset} places
                    </button>
                  ))}
                </div>

                {/* Vehicle Type Selector */}
                <div className="mt-3 border-t border-white/[0.06] pt-3">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted">
                    Type de véhicules acceptés
                  </p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {VEHICLE_TYPES.map((vt) => {
                      const active = floor.vehicleType === vt.id;
                      return (
                        <button
                          key={vt.id}
                          type="button"
                          onClick={() => updateFloor(idx, 'vehicleType', vt.id)}
                          className={cn(
                            'flex flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 text-[11px] font-extrabold transition',
                            active
                              ? 'border-primary bg-primary/15 text-primary shadow-[0_0_20px_-6px_rgba(117,247,121,0.85)]'
                              : 'border-white/10 bg-white/[0.02] text-muted hover:border-white/25 hover:text-white',
                          )}
                        >
                          <div className="flex h-11 items-center justify-center gap-1.5">
                            {vt.images.map((src, i) => (
                              <img
                                key={i}
                                src={src}
                                alt={vt.label}
                                className={cn(
                                  'object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]',
                                  vt.images.length > 1 ? 'h-8 w-auto' : 'h-10 w-auto',
                                )}
                              />
                            ))}
                          </div>
                          <span className="truncate">{vt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {error && (
            <div className="rounded-2xl border border-danger/25 bg-danger/10 px-4 py-3 text-xs font-semibold text-danger">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={() => setStep(3)} className="btn-secondary text-xs">
              <ArrowLeft size={15} /> Précédent
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary flex-1 py-3.5 text-sm"
            >
              <ShieldCheck size={16} />
              {submitting ? 'Création en cours...' : 'Créer mon Parking & Devenir Admin'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

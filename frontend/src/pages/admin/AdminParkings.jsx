import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Edit3,
  ImagePlus,
  Layers,
  MapPin,
  Plus,
  Star,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { LoadingScreen } from '../../components/common/Spinner.jsx';
import { LocationPickerMap } from '../../components/parking/LocationPickerMap.jsx';
import defaultLogo from '../../assets/logo.webp';
import vehicleCarImg from '../../assets/vehicle-car.png';
import vehicleMotoImg from '../../assets/vehicle-moto.png';
import { parkingService } from '../../services/parkingService.js';
import { apiError } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { resolveImageUrl } from '../../utils/format.js';
import { cn } from '../../utils/cn.js';

const VEHICLE_OPTIONS = [
  { value: 'both', label: 'Cars & Motos', showCar: true, showMoto: true },
  { value: 'cars', label: 'Cars Only', showCar: true, showMoto: false },
  { value: 'motorcycles', label: 'Motos Only', showCar: false, showMoto: true },
];

export function AdminParkings() {
  useDocumentTitle('My Parking, Photos & Floors — Admin');
  const toast = useToast();
  const [myParking, setMyParking] = useState(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    address: '',
    city: 'Casablanca',
    description: '',
    latitude: 33.5899,
    longitude: -7.6186,
    pricePerHour: 10,
    floors: [{ floorNumber: 1, name: 'Floor 1', totalSpots: 15, vehicleType: 'both' }],
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const loadMyParking = useCallback(async () => {
    try {
      const data = await parkingService.list({ mine: true });
      setMyParking(data[0] || null);
    } catch (error) {
      toast.error(apiError(error, 'Unable to load your parking.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadMyParking();
  }, [loadMyParking]);

  const openEditModal = () => {
    if (!myParking) return;
    setForm({
      name: myParking.name,
      address: myParking.address,
      city: myParking.city || 'Casablanca',
      description: myParking.description || '',
      latitude: myParking.latitude,
      longitude: myParking.longitude,
      pricePerHour: myParking.pricePerHour ?? 10,
      floors: myParking.floors?.length
        ? myParking.floors.map((f) => ({
            floorNumber: f.floorNumber,
            name: f.name,
            totalSpots: f.totalSpots,
            vehicleType: f.vehicleType || 'both',
          }))
        : [{ floorNumber: 1, name: 'Floor 1', totalSpots: 10, vehicleType: 'both' }],
    });
    setModalOpen(true);
  };

  const handleSaveParking = async (e) => {
    e.preventDefault();
    if (!myParking) return;
    setSaving(true);
    try {
      await parkingService.update(myParking.id, {
        name: form.name,
        address: form.address,
        city: form.city,
        description: form.description,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        pricePerHour: Number(form.pricePerHour),
      });
      await parkingService.updateFloors(myParking.id, form.floors);
      toast.success('Your parking & floor capacities were updated.');
      setModalOpen(false);
      loadMyParking();
    } catch (error) {
      toast.error(apiError(error, 'Failed to update your parking.'));
    } finally {
      setSaving(false);
    }
  };

  const handleUploadFiles = async (fileList) => {
    if (!myParking || !fileList?.length) return;
    setUploading(true);
    try {
      await parkingService.uploadImages(myParking.id, Array.from(fileList));
      toast.success('Photos uploaded successfully.');
      loadMyParking();
    } catch (error) {
      toast.error(apiError(error, 'Photo upload failed.'));
    } finally {
      setUploading(false);
    }
  };

  const handleSetCover = async (url) => {
    if (!myParking) return;
    try {
      await parkingService.setCoverImage(myParking.id, url);
      toast.success('Cover photo updated.');
      loadMyParking();
    } catch (error) {
      toast.error(apiError(error, 'Could not update cover photo.'));
    }
  };

  const handleDeleteImage = async (url) => {
    if (!myParking) return;
    try {
      await parkingService.deleteImage(myParking.id, url);
      toast.success('Photo deleted.');
      loadMyParking();
    } catch (error) {
      toast.error(apiError(error, 'Could not delete photo.'));
    }
  };

  const updateFloorField = (idx, key, val) => {
    setForm((prev) => ({
      ...prev,
      floors: prev.floors.map((f, i) => (i === idx ? { ...f, [key]: val } : f)),
    }));
  };

  const addFloorRow = () => {
    setForm((prev) => {
      const maxNum = prev.floors.reduce((m, f) => Math.max(m, Number(f.floorNumber)), 0);
      const nextNum = maxNum + 1;
      return {
        ...prev,
        floors: [
          ...prev.floors,
          { floorNumber: nextNum, name: `Floor ${nextNum}`, totalSpots: 14, vehicleType: 'both' },
        ],
      };
    });
  };

  const removeFloorRow = (idx) => {
    setForm((prev) => ({
      ...prev,
      floors: prev.floors.length > 1 ? prev.floors.filter((_, i) => i !== idx) : prev.floors,
    }));
  };

  if (loading) return <LoadingScreen label="Loading your parking..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Dedicated Parking"
        title={myParking ? myParking.name : 'My Parking, Media & Floor Capacity'}
        description="Manage your single dedicated parking, update map logo & garage photos, and configure floor capacities."
        actions={
          myParking && (
            <button type="button" onClick={openEditModal} className="btn-primary text-xs">
              <Edit3 size={15} /> Edit My Parking &amp; Floors
            </button>
          )
        }
      />

      {myParking ? (
        <>
          {/* Single Parking Overview Banner */}
          <section className="rounded-3xl border border-primary/30 bg-[#131920] p-5 shadow-[0_0_28px_-14px_rgba(117,247,121,0.5)]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={resolveImageUrl(myParking.coverImage)}
                  alt={myParking.name}
                  className="h-20 w-24 rounded-2xl border border-white/10 object-cover"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-extrabold text-white">{myParking.name}</h2>
                    <span
                      className={cn(
                        'rounded-full px-3 py-0.5 text-[11px] font-extrabold',
                        myParking.isFull
                          ? 'bg-danger/15 text-danger'
                          : 'bg-primary/15 text-primary',
                      )}
                    >
                      {myParking.freeSpots} / {myParking.totalSpots} Free ({myParking.mapStatus.toUpperCase()})
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                    <MapPin size={13} className="text-primary" /> {myParking.address}, {myParking.city}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-white/75">
                    <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 font-bold">
                      <Layers size={12} className="text-primary" /> {myParking.floors?.length || 0} Floors
                    </span>
                    <span className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 font-bold">
                      {myParking.pricePerHour} MAD / hr
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-primary/35 bg-primary/12 px-4 py-2.5 text-xs font-extrabold text-primary transition hover:bg-primary/20">
                  <ImagePlus size={14} /> Logo Parking (Map &amp; Admin)
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        await parkingService.uploadLogo(myParking.id, file);
                        window.dispatchEvent(new Event('smartparking:logo-updated'));
                        toast.success('Logo du parking mis à jour sur la carte et le tableau de bord.');
                        loadMyParking();
                      } catch (err) {
                        toast.error(apiError(err, 'Failed to update logo.'));
                      }
                    }}
                  />
                </label>
                <button type="button" onClick={openEditModal} className="btn-secondary text-xs">
                  <Layers size={14} /> Configure Floors ({myParking.totalSpots} Spots)
                </button>
              </div>
            </div>
          </section>

          {/* Logo, Media & Photo Management */}
          <section className="rounded-3xl border border-white/[0.07] bg-[#131920] p-6">
            <div className="flex items-center gap-3">
              <img
                src={myParking.logo ? resolveImageUrl(myParking.logo) : defaultLogo}
                alt={myParking.name}
                className="h-12 w-12 rounded-full border-2 border-primary/50 object-cover"
              />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
                  Map Pin Logo &amp; Garage Gallery
                </p>
                <h3 className="mt-0.5 text-lg font-extrabold text-white">
                  Pin Label on Map: &ldquo;{myParking.shortName || myParking.name}&rdquo;
                </h3>
              </div>
            </div>

            {/* Drag & Drop Upload Box */}
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleUploadFiles(e.dataTransfer.files);
              }}
              className={cn(
                'mt-5 flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-8 text-center transition',
                dragOver
                  ? 'border-primary bg-primary/[0.08]'
                  : 'border-white/15 bg-[#0B0E11] hover:border-primary/40',
              )}
            >
              <UploadCloud size={32} className="text-primary" />
              <p className="mt-3 text-sm font-bold text-white">
                {uploading
                  ? 'Uploading parking photos...'
                  : 'Drag and drop photos of your parking here, or click to browse'}
              </p>
              <p className="mt-1 text-xs text-muted">JPEG, PNG, WebP up to 5MB each</p>
              <span className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2 text-xs font-extrabold text-[#07140A]">
                <ImagePlus size={14} /> Browse Photos
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => handleUploadFiles(e.target.files)}
              />
            </label>

            {/* Current Photos Gallery */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(myParking.images || []).map((img, idx) => (
                <div
                  key={`${img.url}-${idx}`}
                  className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B0E11]"
                >
                  <img
                    src={resolveImageUrl(img.url)}
                    alt={img.caption || myParking.name}
                    className="h-44 w-full object-cover"
                  />
                  <div className="flex items-center justify-between gap-2 p-3 text-xs">
                    <button
                      type="button"
                      onClick={() => handleSetCover(img.url)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold',
                        img.isCover
                          ? 'bg-primary text-[#07140A]'
                          : 'border border-white/10 text-muted hover:text-white',
                      )}
                    >
                      <Star size={12} /> {img.isCover ? 'Cover Photo' : 'Set Cover'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteImage(img.url)}
                      className="rounded-lg border border-danger/30 bg-danger/10 p-1.5 text-danger hover:bg-danger/20"
                      title="Delete photo"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : (
        <div className="rounded-3xl border border-primary/25 bg-[#131920] p-10 text-center">
          <p className="text-base font-extrabold text-white">
            Aucun parking associé à votre compte Admin
          </p>
          <p className="mx-auto mt-2 max-w-md text-xs text-muted">
            Configurez votre parking unique (nom, logo Mapbox, localisation, photos et étages) pour
            commencer à le gérer ici.
          </p>
          <Link to="/profile?setup=parking" className="btn-primary mt-5 inline-flex text-xs">
            <Plus size={15} /> Créer mon Parking maintenant
          </Link>
        </div>
      )}

      {/* Edit My Single Parking + Floors Modal (No Create Second Parking) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Edit My Parking & Floor Capacities"
        size="lg"
      >
        <form onSubmit={handleSaveParking} className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label">Parking Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">City</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                className="field-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="field-label">Address</label>
              <input
                required
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                className="field-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="field-label">
                Location on Map (Click or search district)
              </label>
              <LocationPickerMap
                value={{ lat: form.latitude, lng: form.longitude }}
                logoPreviewUrl={myParking?.logo ? resolveImageUrl(myParking.logo) : undefined}
                onChange={({ lat, lng }) => setForm((f) => ({ ...f, latitude: lat, longitude: lng }))}
              />
            </div>
            <div>
              <label className="field-label">Rate (MAD / hour)</label>
              <input
                type="number"
                min="0"
                value={form.pricePerHour}
                onChange={(e) => setForm((f) => ({ ...f, pricePerHour: e.target.value }))}
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Description</label>
              <input
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="field-input"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0B0E11] p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">Floors &amp; Spot Counts</h3>
              <button type="button" onClick={addFloorRow} className="btn-secondary px-3 py-1.5 text-xs">
                <Plus size={13} /> Add Floor
              </button>
            </div>
            <div className="mt-3 space-y-3">
              {form.floors.map((fl, idx) => (
                <div
                  key={idx}
                  className="space-y-2.5 rounded-2xl border border-white/[0.07] bg-[#131920] p-3"
                >
                  <div className="grid grid-cols-[75px_1fr_95px_38px] items-center gap-2">
                    <input
                      type="number"
                      value={fl.floorNumber}
                      onChange={(e) => updateFloorField(idx, 'floorNumber', Number(e.target.value))}
                      className="field-input py-2 text-xs"
                      placeholder="Floor #"
                    />
                    <input
                      value={fl.name}
                      onChange={(e) => updateFloorField(idx, 'name', e.target.value)}
                      className="field-input py-2 text-xs"
                      placeholder="Floor Name (e.g. Floor 1)"
                    />
                    <input
                      type="number"
                      min="1"
                      max="200"
                      value={fl.totalSpots}
                      onChange={(e) => updateFloorField(idx, 'totalSpots', Number(e.target.value))}
                      className="field-input py-2 text-xs"
                      placeholder="Spots"
                    />
                    <button
                      type="button"
                      onClick={() => removeFloorRow(idx)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-danger/30 bg-danger/10 text-danger transition hover:bg-danger/20"
                      title="Remove floor"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  {/* Visual Dark-Neon Vehicle Type Selector (replaces native browser <select>) */}
                  <div className="grid grid-cols-3 gap-2">
                    {VEHICLE_OPTIONS.map((opt) => {
                      const active = (fl.vehicleType || 'both') === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateFloorField(idx, 'vehicleType', opt.value)}
                          className={cn(
                            'flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-extrabold transition',
                            active
                              ? 'border-primary bg-primary/[0.14] text-primary shadow-[0_0_16px_-6px_rgba(117,247,121,0.7)]'
                              : 'border-white/10 bg-[#0B0E11] text-white/70 hover:border-white/25 hover:text-white',
                          )}
                        >
                          {opt.showCar && (
                            <img src={vehicleCarImg} alt="" className="h-3.5 w-auto object-contain" />
                          )}
                          {opt.showMoto && (
                            <img src={vehicleMotoImg} alt="" className="h-3.5 w-auto object-contain" />
                          )}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary text-xs">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary text-xs">
              {saving ? 'Saving...' : 'Save My Parking & Floors'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

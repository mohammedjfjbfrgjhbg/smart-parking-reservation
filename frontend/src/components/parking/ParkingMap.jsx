import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CarFront, MapPin, Navigation } from 'lucide-react';
import { cn } from '../../utils/cn.js';

const DEFAULT_CENTER = [33.585, -7.62];

const markerIcon = L.divIcon({
  className: 'map-marker',
  html: `<span style="display:flex;height:38px;width:38px;align-items:center;justify-content:center;border-radius:14px;background:#75F779;color:#07140A;border:3px solid rgba(255,255,255,.85);box-shadow:0 8px 24px rgba(117,247,121,.45)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14M6 17v2M18 17v2M7 17l1-6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2l1 6M7 11H5l1-4h12l1 4h-2"/></svg></span>`,
  iconSize: [38, 38],
  iconAnchor: [19, 34],
  popupAnchor: [0, -30],
});

function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) {
      map.setView(points[0], 14, { animate: true });
      return;
    }
    map.fitBounds(L.latLngBounds(points).pad(0.2), { animate: true, maxZoom: 14 });
  }, [map, points]);
  return null;
}

export function ParkingMap({ parkings = [], height = 'h-[460px]', className, showList = true }) {
  const [selected, setSelected] = useState(null);
  const points = useMemo(
    () => parkings.filter((parking) => Number.isFinite(Number(parking.latitude)) && Number.isFinite(Number(parking.longitude))).map((parking) => [Number(parking.latitude), Number(parking.longitude)]),
    [parkings],
  );

  useEffect(() => {
    if (selected && !parkings.some((parking) => parking.id === selected)) setSelected(null);
  }, [parkings, selected]);

  return (
    <div className={cn('grid gap-4 lg:grid-cols-[1fr_300px]', className)}>
      <div className={cn('relative overflow-hidden rounded-3xl border border-white/[0.07] bg-surface', height)}>
        <MapContainer center={points[0] || DEFAULT_CENTER} zoom={12} scrollWheelZoom className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitBounds points={points} />
          {parkings.map((parking) => {
            const lat = Number(parking.latitude);
            const lng = Number(parking.longitude);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
            return (
              <Marker
                key={parking.id}
                position={[lat, lng]}
                icon={markerIcon}
                eventHandlers={{ click: () => setSelected(parking.id) }}
              >
                <Popup>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-primary">{parking.city}</p>
                  <p className="mt-1 text-sm font-extrabold text-white">{parking.name}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">{parking.address}</p>
                  <p className="mt-2 text-[11px] font-bold text-primary">
                    {parking.availableNow ?? parking.activeSpots ?? 0} place(s) disponible(s)
                  </p>
                  <Link to={`/parkings/${parking.id}`} className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline">
                    Voir les détails <ArrowUpRight size={12} />
                  </Link>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>

        <div className="pointer-events-none absolute left-4 top-4 z-[400] rounded-2xl border border-white/10 bg-[#0D141B]/90 px-3.5 py-2.5 backdrop-blur-md">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> {parkings.length} parkings
          </p>
        </div>
      </div>

      {showList && (
        <div className="flex max-h-[460px] flex-col overflow-hidden rounded-3xl border border-white/[0.06] bg-card/70">
          <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3.5">
            <MapPin size={15} className="text-primary" />
            <p className="text-xs font-extrabold text-white">Casablanca</p>
            <span className="ml-auto text-[10px] font-semibold text-muted">{parkings.length} lieux</span>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
            {parkings.map((parking) => (
              <button
                key={parking.id}
                type="button"
                onClick={() => setSelected(parking.id)}
                className={cn(
                  'w-full rounded-2xl border p-3 text-left transition',
                  selected === parking.id ? 'border-primary/30 bg-primary/[0.07]' : 'border-transparent hover:bg-white/[0.03]',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-extrabold text-white">{parking.name}</p>
                  <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', parking.isActive ? 'bg-primary' : 'bg-white/25')} />
                </div>
                <p className="mt-1 line-clamp-1 text-[10px] text-muted">{parking.address}</p>
                <div className="mt-2 flex items-center justify-between text-[10px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-muted"><CarFront size={11} /> {parking.activeSpots ?? parking.totalSpots ?? 0} places</span>
                  <span className="text-primary">{parking.availableNow ?? 0} libres</span>
                </div>
              </button>
            ))}
            {!parkings.length && <p className="px-3 py-8 text-center text-xs text-muted">Aucun parking à afficher.</p>}
          </div>
          <div className="border-t border-white/[0.06] p-2.5">
            <Link to="/parkings" className="btn-secondary w-full py-2.5 text-[11px]">
              <Navigation size={13} /> Voir la liste complète
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

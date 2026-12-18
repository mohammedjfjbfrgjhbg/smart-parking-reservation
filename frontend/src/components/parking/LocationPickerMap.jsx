import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import { LocateFixed, MapPin, Search } from 'lucide-react';
import { CASABLANCA_CENTER } from '../../hooks/useGeolocation.js';
import defaultLogo from '../../assets/logo.webp';

const LOCAL_STORAGE_KEY = 'smart_parking_mapbox_token';
const ENV_MAPBOX_TOKEN = (import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || '').trim();

export function LocationPickerMap({ value, onChange, logoPreviewUrl = '', onAddressFound }) {
  const token = ENV_MAPBOX_TOKEN || (localStorage.getItem(LOCAL_STORAGE_KEY) || '').trim();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const imgRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [placeQuery, setPlaceQuery] = useState('');
  const [searching, setSearching] = useState(false);

  const lat = Number(value?.lat ?? CASABLANCA_CENTER.lat);
  const lng = Number(value?.lng ?? CASABLANCA_CENTER.lng);

  useEffect(() => {
    if (!token || !containerRef.current) return undefined;

    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/navigation-night-v1',
      center: [lng, lat],
      zoom: 13.5,
    });

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'bottom-right');

    const el = document.createElement('div');
    el.style.width = '48px';
    el.style.height = '48px';
    el.style.borderRadius = '9999px';
    el.style.border = '3px solid #75F779';
    el.style.background = '#0B1F10';
    el.style.overflow = 'hidden';
    el.style.display = 'flex';
    el.style.alignItems = 'center';
    el.style.justifyContent = 'center';
    el.style.boxShadow = '0 0 24px rgba(117, 247, 121, 0.85)';
    el.style.cursor = 'grab';

    const img = document.createElement('img');
    img.src = logoPreviewUrl || defaultLogo;
    img.alt = 'Parking Pin';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    el.appendChild(img);
    imgRef.current = img;

    const marker = new mapboxgl.Marker({ element: el, draggable: true })
      .setLngLat([lng, lat])
      .addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLngLat();
      onChangeRef.current?.({
        lat: Number(pos.lat.toFixed(6)),
        lng: Number(pos.lng.toFixed(6)),
      });
    });

    map.on('click', (e) => {
      marker.setLngLat([e.lngLat.lng, e.lngLat.lat]);
      onChangeRef.current?.({
        lat: Number(e.lngLat.lat.toFixed(6)),
        lng: Number(e.lngLat.lng.toFixed(6)),
      });
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      marker.remove();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      imgRef.current = null;
    };
    // Initialize once per token
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (imgRef.current) {
      imgRef.current.src = logoPreviewUrl || defaultLogo;
    }
  }, [logoPreviewUrl]);

  useEffect(() => {
    if (!markerRef.current || !mapRef.current) return;
    markerRef.current.setLngLat([lng, lat]);
  }, [lat, lng]);

  const snapToMyGps = () => {
    if (!navigator?.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const next = {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      };
      onChangeRef.current?.(next);
      mapRef.current?.flyTo({ center: [next.lng, next.lat], zoom: 15 });
    });
  };

  const searchPlace = async () => {
    if (!placeQuery.trim() || !token) return;
    setSearching(true);
    try {
      const q = encodeURIComponent(`${placeQuery.trim()}, Casablanca`);
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${q}.json?country=MA&proximity=-7.6186,33.5899&limit=1&access_token=${encodeURIComponent(token)}`;
      const res = await fetch(url);
      const data = await res.json();
      const feat = data?.features?.[0];
      if (feat?.center?.length === 2) {
        const [foundLng, foundLat] = feat.center;
        const next = { lat: Number(foundLat.toFixed(6)), lng: Number(foundLng.toFixed(6)) };
        onChangeRef.current?.(next);
        onAddressFound?.(feat.place_name || placeQuery.trim());
        mapRef.current?.flyTo({ center: [next.lng, next.lat], zoom: 15 });
      }
    } catch {
      // Ignore geocoding errors quietly
    } finally {
      setSearching(false);
    }
  };

  if (!token) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-primary/25 bg-[#0B1218] p-5 text-center">
        <MapPin size={24} className="text-primary" />
        <p className="mt-2 text-xs text-muted">
          Mapbox token non configuré. Définissez <code className="text-primary">VITE_MAPBOX_ACCESS_TOKEN</code>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-primary" />
          <input
            type="text"
            value={placeQuery}
            onChange={(e) => setPlaceQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                searchPlace();
              }
            }}
            placeholder="Rechercher un quartier à Casablanca (ex: Sbata, Maârif, Anfa)..."
            className="field-input py-2.5 pl-10 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={searchPlace}
          disabled={searching}
          className="btn-secondary shrink-0 px-4 py-2.5 text-xs"
        >
          {searching ? '...' : 'Chercher'}
        </button>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-primary/25 bg-[#0B1218]">
        <div ref={containerRef} className="h-72 w-full sm:h-80" />
        <button
          type="button"
          onClick={snapToMyGps}
          className="absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-xl border border-primary/40 bg-[#0B1810]/90 px-3 py-2 text-xs font-extrabold text-primary shadow-lg backdrop-blur-md transition hover:bg-primary hover:text-[#07140A]"
        >
          <LocateFixed size={14} /> Ma position GPS
        </button>
      </div>
    </div>
  );
}

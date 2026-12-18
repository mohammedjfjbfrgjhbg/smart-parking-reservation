import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import { ExternalLink, KeyRound, MapPin } from 'lucide-react';
import { CASABLANCA_CENTER } from '../../hooks/useGeolocation.js';
import { trimRouteFromPosition } from '../../utils/routeHelpers.js';
import { resolveImageUrl } from '../../utils/format.js';
import defaultLogo from '../../assets/logo.webp';

const LOCAL_STORAGE_KEY = 'smart_parking_mapbox_token';
const ENV_MAPBOX_TOKEN = (import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || '').trim();

function getShortName(parking) {
  if (parking.shortName) return parking.shortName;
  return String(parking.name || '').replace(/^parking\s+/i, '').trim() || parking.name;
}

function buildCircleLogoPinElement(parking, isSelected, onClick) {
  const isFull = parking.isFull;
  const ring = isFull ? '#EF4444' : '#75F779';
  const bg = isFull ? '#230A0D' : '#0A1A10';
  const logoSrc = parking.logo
    ? resolveImageUrl(parking.logo)
    : parking.coverImage
      ? resolveImageUrl(parking.coverImage)
      : defaultLogo;
  const shortLabel = getShortName(parking);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('aria-label', `${parking.name} (${parking.freeSpots} free)`);
  btn.style.display = 'flex';
  btn.style.flexDirection = 'column';
  btn.style.alignItems = 'center';
  btn.style.gap = '4px';
  btn.style.background = 'transparent';
  btn.style.border = 'none';
  btn.style.padding = '0';
  btn.style.cursor = 'pointer';
  btn.style.transition = 'transform 0.2s ease';
  btn.style.transform = isSelected ? 'scale(1.14)' : 'scale(1)';

  const circle = document.createElement('div');
  circle.style.position = 'relative';
  circle.style.width = '48px';
  circle.style.height = '48px';
  circle.style.borderRadius = '9999px';
  circle.style.border = `3px solid ${ring}`;
  circle.style.background = bg;
  circle.style.overflow = 'hidden';
  circle.style.boxShadow = `0 0 22px ${ring}99`;

  const img = document.createElement('img');
  img.src = logoSrc;
  img.alt = shortLabel;
  img.style.width = '100%';
  img.style.height = '100%';
  img.style.objectFit = 'cover';
  circle.appendChild(img);

  const nameTag = document.createElement('span');
  nameTag.textContent = shortLabel;
  nameTag.style.maxWidth = '112px';
  nameTag.style.overflow = 'hidden';
  nameTag.style.textOverflow = 'ellipsis';
  nameTag.style.whiteSpace = 'nowrap';
  nameTag.style.borderRadius = '9999px';
  nameTag.style.border = `1px solid ${ring}80`;
  nameTag.style.background = 'rgba(8, 14, 11, 0.92)';
  nameTag.style.color = isFull ? '#FCA5A5' : '#FFFFFF';
  nameTag.style.fontFamily = 'Manrope, sans-serif';
  nameTag.style.fontSize = '10px';
  nameTag.style.fontWeight = '800';
  nameTag.style.padding = '2px 8px';
  nameTag.style.boxShadow = '0 6px 14px rgba(0,0,0,0.65)';

  btn.appendChild(circle);
  btn.appendChild(nameTag);

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick(parking);
  });

  return btn;
}

function buildDriverMarkerElement(isNavigating, heading) {
  // IMPORTANT: Never set CSS `transform` on the outer root element owned by Mapbox GL Marker!
  const root = document.createElement('div');
  root.style.pointerEvents = 'none';

  const inner = document.createElement('div');
  inner.dataset.role = 'driver-inner';
  root.appendChild(inner);

  updateDriverMarkerInner(inner, isNavigating, heading);
  return root;
}

function updateDriverMarkerInner(inner, isNavigating, heading) {
  if (!inner) return;
  if (!isNavigating) {
    inner.style.width = '20px';
    inner.style.height = '20px';
    inner.style.borderRadius = '9999px';
    inner.style.border = '3px solid #ffffff';
    inner.style.background = '#38BDF8';
    inner.style.boxShadow = '0 0 18px rgba(56, 189, 248, 0.95)';
    inner.style.transform = 'none';
    inner.innerHTML = '';
    return;
  }

  inner.style.width = '44px';
  inner.style.height = '44px';
  inner.style.borderRadius = '9999px';
  inner.style.background = '#75F779';
  inner.style.border = '3px solid #07140A';
  inner.style.display = 'flex';
  inner.style.alignItems = 'center';
  inner.style.justifyContent = 'center';
  inner.style.boxShadow = '0 0 26px rgba(117, 247, 121, 0.95)';
  inner.style.transform = `rotate(${heading || 0}deg)`;
  inner.style.transition = 'transform 0.2s linear';
  if (!inner.querySelector('svg')) {
    inner.innerHTML = `
      <svg viewBox="0 0 24 24" width="22" height="22" fill="#07140A">
        <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>
      </svg>
    `;
  }
}

function emptyRouteGeoJson() {
  return {
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates: [],
    },
  };
}

export function SmartParkingMap({
  parkings,
  selectedParking,
  onSelectParking,
  carPos,
  heading,
  isNavigating,
  isFollowing = false,
  navOrigin,
  routePath,
  onRouteReady,
}) {
  const [storedToken, setStoredToken] = useState(
    () => localStorage.getItem(LOCAL_STORAGE_KEY) || '',
  );
  const [tokenInput, setTokenInput] = useState('');
  const token = ENV_MAPBOX_TOKEN || storedToken.trim();

  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const mapLoadedRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const parkingMarkersRef = useRef(new Map());
  const driverMarkerRef = useRef(null);
  const lastFetchedKeyRef = useRef(null);
  const onSelectRef = useRef(onSelectParking);
  const onRouteReadyRef = useRef(onRouteReady);
  onSelectRef.current = onSelectParking;
  onRouteReadyRef.current = onRouteReady;

  const applyLocalToken = (e) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) return;
    localStorage.setItem(LOCAL_STORAGE_KEY, cleaned);
    setStoredToken(cleaned);
  };

  useEffect(() => {
    if (!token || !containerRef.current) return undefined;

    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/navigation-night-v1',
      center: [CASABLANCA_CENTER.lng, CASABLANCA_CENTER.lat],
      zoom: 13,
      attributionControl: true,
    });

    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), 'bottom-right');

    map.on('load', () => {
      mapLoadedRef.current = true;
      map.addSource('active-route', {
        type: 'geojson',
        data: emptyRouteGeoJson(),
      });
      map.addLayer({
        id: 'active-route-glow',
        type: 'line',
        source: 'active-route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#75F779',
          'line-width': 14,
          'line-opacity': 0.25,
        },
      });
      map.addLayer({
        id: 'active-route-line',
        type: 'line',
        source: 'active-route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#75F779',
          'line-width': 5.5,
          'line-opacity': 0.98,
        },
      });
      setMapReady(true);
    });

    mapRef.current = map;

    return () => {
      parkingMarkersRef.current.forEach((m) => m.remove());
      parkingMarkersRef.current.clear();
      if (driverMarkerRef.current) {
        driverMarkerRef.current.remove();
        driverMarkerRef.current = null;
      }
      mapLoadedRef.current = false;
      setMapReady(false);
      map.remove();
      mapRef.current = null;
    };
  }, [token]);

  // Sync Circular Glowing Logo + Short Name Pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const currentIds = new Set(parkings.map((p) => p.id));
    for (const [id, marker] of parkingMarkersRef.current.entries()) {
      if (!currentIds.has(id)) {
        marker.remove();
        parkingMarkersRef.current.delete(id);
      }
    }

    for (const parking of parkings) {
      const existing = parkingMarkersRef.current.get(parking.id);
      if (existing) {
        existing.remove();
      }
      const el = buildCircleLogoPinElement(
        parking,
        selectedParking?.id === parking.id,
        (clicked) => onSelectRef.current?.(clicked),
      );
      const marker = new mapboxgl.Marker({ element: el, anchor: 'center' })
        .setLngLat([parking.longitude, parking.latitude])
        .addTo(map);
      parkingMarkersRef.current.set(parking.id, marker);
    }
  }, [parkings, selectedParking?.id, token]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !carPos) return;

    if (!driverMarkerRef.current) {
      const el = buildDriverMarkerElement(isNavigating, heading);
      driverMarkerRef.current = new mapboxgl.Marker({ element: el, anchor: 'center' })
        .setLngLat([carPos.lng, carPos.lat])
        .addTo(map);
    } else {
      driverMarkerRef.current.setLngLat([carPos.lng, carPos.lat]);
      const inner = driverMarkerRef.current.getElement()?.querySelector('[data-role="driver-inner"]');
      updateDriverMarkerInner(inner, isNavigating, heading);
    }

    // Gently follow the moving car arrow ONLY while driving/simulating, clamped to readable street zoom
    if (isNavigating && isFollowing) {
      map.easeTo({
        center: [carPos.lng, carPos.lat],
        zoom: Math.min(Math.max(map.getZoom(), 15.2), 16),
        pitch: 35,
        duration: 240,
      });
    }
  }, [carPos, heading, isNavigating, isFollowing, token, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedParking || isNavigating) return;
    map.flyTo({
      center: [selectedParking.longitude, selectedParking.latitude],
      zoom: Math.min(Math.max(map.getZoom(), 14), 15.2),
      pitch: 0,
      bearing: 0,
      duration: 600,
    });
  }, [selectedParking, isNavigating]);

  useEffect(() => {
    const map = mapRef.current;
    if (!token || !map || !mapReady || !isNavigating || !selectedParking || !navOrigin) {
      lastFetchedKeyRef.current = null;
      if (map && mapLoadedRef.current) {
        const src = map.getSource('active-route');
        if (src) src.setData(emptyRouteGeoJson());
        map.easeTo({ pitch: 0, bearing: 0, duration: 400 });
      }
      return;
    }

    const requestKey = `${navOrigin.lat.toFixed(4)},${navOrigin.lng.toFixed(4)}->${selectedParking.latitude.toFixed(4)},${selectedParking.longitude.toFixed(4)}`;
    if (lastFetchedKeyRef.current === requestKey) return;
    lastFetchedKeyRef.current = requestKey;

    const url = `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/${navOrigin.lng},${navOrigin.lat};${selectedParking.longitude},${selectedParking.latitude}?geometries=geojson&overview=full&access_token=${encodeURIComponent(token)}`;

    fetch(url)
      .then((res) => res.json())
      .then((data) => {
        const route = data?.routes?.[0];
        if (!route?.geometry?.coordinates?.length) {
          throw new Error('No Mapbox route found');
        }
        const pathPts = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
        onRouteReadyRef.current?.({
          path: pathPts,
          distanceMeters: route.distance || 0,
          durationSeconds: Math.round(route.duration || 300),
        });

        const src = map.getSource('active-route');
        if (src) {
          src.setData({
            type: 'Feature',
            geometry: route.geometry,
          });
        }

        const bounds = new mapboxgl.LngLatBounds();
        for (const coord of route.geometry.coordinates) {
          bounds.extend(coord);
        }
        map.fitBounds(bounds, { padding: 95, maxZoom: 15.6, duration: 600 });
      })
      .catch(() => {
        const fallbackPath = [
          navOrigin,
          { lat: selectedParking.latitude, lng: selectedParking.longitude },
        ];
        onRouteReadyRef.current?.({
          path: fallbackPath,
          distanceMeters: 0,
          durationSeconds: 300,
        });
      });
  }, [token, mapReady, isNavigating, selectedParking, navOrigin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;
    const src = map.getSource('active-route');
    if (!src) return;

    if (!isNavigating || !routePath?.length || !carPos) {
      src.setData(emptyRouteGeoJson());
      return;
    }

    const { remainingPath } = trimRouteFromPosition(routePath, carPos);
    src.setData({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: remainingPath.map((pt) => [pt.lng, pt.lat]),
      },
    });
  }, [mapReady, isNavigating, routePath, carPos]);

  if (!token) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#0B0E11] p-6">
        <div className="w-full max-w-md rounded-3xl border border-primary/25 bg-[#131920] p-6 shadow-2xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <KeyRound size={22} />
          </div>
          <h2 className="mt-4 text-lg font-extrabold text-white">
            Mapbox Access Token Required
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Paste your free Mapbox public token (<code className="text-primary">pk.eyJ...</code>)
            to render the dark Mapbox GL map, circular logo pins, and live GPS route.
          </p>

          <form onSubmit={applyLocalToken} className="mt-4 space-y-3">
            <input
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="pk.eyJ1Ijoi..."
              className="field-input text-xs"
              required
            />
            <button type="submit" className="btn-primary w-full py-3 text-xs">
              <MapPin size={14} /> Activate Mapbox Map
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3 text-[11px] text-muted">
            <span>Or set <code className="text-white">VITE_MAPBOX_ACCESS_TOKEN</code> in <code className="text-white">frontend/.env</code></span>
            <a
              href="https://account.mapbox.com/access-tokens/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1 font-bold text-primary hover:underline"
            >
              Get Token <ExternalLink size={11} />
            </a>
          </div>
        </div>
      </div>
    );
  }

  return <div ref={containerRef} className="h-full w-full" />;
}

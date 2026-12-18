import { useCallback, useEffect, useRef, useState } from 'react';

export const CASABLANCA_CENTER = { lat: 33.5899, lng: -7.6186 };
const EARTH_RADIUS_M = 6371000;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

export function haversineMeters(a, b) {
  if (!a || !b) return null;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_M * (2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)));
}

export function computeBearing(from, to) {
  if (!from || !to) return 0;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hrs}h ${rem}m` : `${hrs}h`;
}

/**
 * Provides user's current position (with Casablanca fallback) and live GPS watch controls.
 */
export function useGeolocation({ autoFetch = true } = {}) {
  const [coords, setCoords] = useState(CASABLANCA_CENTER);
  const [isLiveGps, setIsLiveGps] = useState(false);
  const [heading, setHeading] = useState(0);
  const [accuracy, setAccuracy] = useState(null);
  const [gpsError, setGpsError] = useState('');
  const [watching, setWatching] = useState(false);
  const watchIdRef = useRef(null);
  const prevCoordsRef = useRef(CASABLANCA_CENTER);

  const applyPosition = useCallback((pos) => {
    const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    const nextHeading = Number.isFinite(pos.coords.heading)
      ? pos.coords.heading
      : computeBearing(prevCoordsRef.current, next);
    prevCoordsRef.current = next;
    setCoords(next);
    setHeading(nextHeading);
    setAccuracy(pos.coords.accuracy ?? null);
    setIsLiveGps(true);
    setGpsError('');
  }, []);

  const refreshLocation = useCallback(() => {
    if (!navigator?.geolocation) {
      setGpsError('Geolocation unsupported; using Casablanca Center.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      applyPosition,
      () => {
        setGpsError('GPS permission denied; using Casablanca Center.');
        setIsLiveGps(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 },
    );
  }, [applyPosition]);

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null && navigator?.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setWatching(false);
  }, []);

  const startWatching = useCallback(() => {
    if (!navigator?.geolocation) {
      setGpsError('Geolocation unsupported; using Casablanca Center.');
      return;
    }
    stopWatching();
    setWatching(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      applyPosition,
      () => {
        setGpsError('Live GPS signal unavailable; using fallback / demo tracking.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 2000 },
    );
  }, [applyPosition, stopWatching]);

  useEffect(() => {
    if (autoFetch) refreshLocation();
    return () => stopWatching();
  }, [autoFetch, refreshLocation, stopWatching]);

  return {
    coords,
    setCoords,
    isLiveGps,
    heading,
    setHeading,
    accuracy,
    gpsError,
    watching,
    refreshLocation,
    startWatching,
    stopWatching,
  };
}

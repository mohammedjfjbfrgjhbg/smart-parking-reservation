import { DateTime } from 'luxon';

export const PARKING_TZ = 'Africa/Casablanca';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').trim();
const BACKEND_ORIGIN = API_BASE.replace(/\/api\/?$/, '');

export function resolveImageUrl(url) {
  if (!url) return 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&w=1200&q=80';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  const isRemoteClient =
    typeof window !== 'undefined' &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname);
  if (isRemoteClient && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(BACKEND_ORIGIN)) {
    return normalizedPath;
  }
  return `${BACKEND_ORIGIN}${normalizedPath}`;
}

export function formatDate(date) {
  if (!date) return '—';
  const value = String(date);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const calendarDate = DateTime.fromISO(value);
    return calendarDate.isValid ? calendarDate.setLocale('en').toFormat('dd LLL yyyy') : value;
  }
  const parsed = DateTime.fromISO(value, { setZone: true }).setZone(PARKING_TZ);
  if (!parsed.isValid) return value;
  return parsed.setLocale('en').toFormat('dd LLL yyyy');
}

export function formatDateTime(date) {
  if (!date) return '—';
  const parsed = DateTime.fromISO(String(date), { setZone: true }).setZone(PARKING_TZ);
  if (!parsed.isValid) return String(date);
  return parsed.setLocale('en').toFormat('dd LLL yyyy, HH:mm');
}

export function formatTime(date) {
  if (!date) return '—';
  const parsed = DateTime.fromISO(String(date), { setZone: true }).setZone(PARKING_TZ);
  if (!parsed.isValid) return String(date);
  return parsed.toFormat('HH:mm');
}

export function statusLabel(status) {
  return (
    {
      reserved: 'Reserved (On the way)',
      checked_in: 'Checked In (Parked)',
      completed: 'Completed',
      cancelled: 'Cancelled',
      free: 'Free',
      occupied: 'Occupied',
      available: 'Open',
      full: 'Full',
    }[status] || status
  );
}

export function statusTone(status) {
  return (
    {
      reserved: 'bg-white/[0.07] text-white/90 border border-white/15',
      checked_in: 'bg-primary/15 text-primary border border-primary/30',
      completed: 'bg-white/[0.06] text-muted border border-white/10',
      cancelled: 'bg-danger/15 text-danger border border-danger/25',
      free: 'bg-primary/15 text-primary border border-primary/30',
      occupied: 'bg-danger/15 text-danger border border-danger/25',
      available: 'bg-primary/15 text-primary border border-primary/30',
      full: 'bg-danger/15 text-danger border border-danger/25',
    }[status] || 'bg-white/10 text-muted'
  );
}

export function formatKm(distanceKm) {
  if (distanceKm === null || distanceKm === undefined || Number.isNaN(Number(distanceKm))) return null;
  const n = Number(distanceKm);
  if (n < 1) return `${Math.round(n * 1000)} m`;
  return `${n.toFixed(1)} km`;
}

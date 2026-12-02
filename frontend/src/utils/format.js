import { DateTime } from 'luxon';

export const PARKING_TZ = 'Africa/Casablanca';

export function today() {
  return DateTime.now().setZone(PARKING_TZ).toFormat('yyyy-MM-dd');
}

export function nextHour() {
  return DateTime.now().setZone(PARKING_TZ).plus({ hours: 1 }).startOf('hour').toFormat('HH:mm');
}

export function formatDate(date) {
  if (!date) return '—';
  const value = String(date);
  // Une date calendaire (YYYY-MM-DD) ne doit pas être décalée par un fuseau :
  // Chrome et Node peuvent avoir des bases tzdata différentes.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const calendarDate = DateTime.fromISO(value);
    return calendarDate.isValid ? calendarDate.setLocale('fr').toFormat('dd LLL yyyy') : value;
  }
  const parsed = DateTime.fromISO(value, { setZone: true }).setZone(PARKING_TZ);
  if (!parsed.isValid) return value;
  return parsed.setLocale('fr').toFormat('dd LLL yyyy');
}

export function formatDateTime(date) {
  if (!date) return '—';
  const parsed = DateTime.fromISO(String(date), { setZone: true }).setZone(PARKING_TZ);
  if (!parsed.isValid) return String(date);
  return parsed.setLocale('fr').toFormat('dd LLL yyyy, HH:mm');
}

export function formatTime(date) {
  if (!date) return '—';
  const parsed = DateTime.fromISO(String(date), { setZone: true }).setZone(PARKING_TZ);
  if (!parsed.isValid) return String(date);
  return parsed.toFormat('HH:mm');
}

export function statusLabel(status) {
  return {
    confirmed: 'Confirmée',
    cancelled: 'Annulée',
    completed: 'Terminée',
    available: 'Disponible',
    reserved: 'Réservée',
    inactive: 'Indisponible',
  }[status] || status;
}

export function statusTone(status) {
  return {
    confirmed: 'bg-primary/15 text-primary',
    cancelled: 'bg-danger/15 text-danger',
    completed: 'bg-white/10 text-muted',
    available: 'bg-primary/15 text-primary',
    reserved: 'bg-danger/15 text-danger',
    inactive: 'bg-white/10 text-muted',
  }[status] || 'bg-white/10 text-muted';
}

export function reservationLabel(reservation) {
  return `${reservation.date || formatDate(reservation.startAt)} · ${reservation.startTime || formatTime(reservation.startAt)} – ${reservation.endTime || formatTime(reservation.endAt)}`;
}

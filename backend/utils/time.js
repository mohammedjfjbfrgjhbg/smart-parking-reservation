import { DateTime } from 'luxon';
import { AppError } from './AppError.js';

export const DEFAULT_TIMEZONE = 'Africa/Casablanca';
export const SLOT_DURATION_MINUTES = 60;

export function isValidTimeZone(timeZone) {
  return DateTime.local().setZone(timeZone).isValid;
}

export function toMinutes(time) {
  const [hours, minutes] = String(time).split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * Construit le début du créneau à partir d'une date locale et d'une heure
 * locale au parking. La valeur renvoyée est toujours un DateTime Luxon en UTC.
 */
export function resolveSlot({ date, startTime, startAt, timeZone = DEFAULT_TIMEZONE }) {
  let localStart;

  if (date && startTime) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new AppError('La date doit respecter le format YYYY-MM-DD.', 400, 'INVALID_DATE');
    }
    if (!/^\d{2}:\d{2}$/.test(startTime)) {
      throw new AppError("L'heure doit respecter le format HH:mm.", 400, 'INVALID_TIME');
    }

    localStart = DateTime.fromISO(`${date}T${startTime}`, { zone: timeZone });
    if (!localStart.isValid) {
      throw new AppError('Date ou heure invalide.', 400, 'INVALID_SLOT');
    }
    if (localStart.minute !== 0) {
      throw new AppError(
        'Les réservations commencent sur une heure exacte (minutes = 00).',
        400,
        'SLOT_NOT_ALIGNED',
      );
    }
  } else if (startAt) {
    const parsed = DateTime.fromISO(String(startAt), { setZone: true });
    if (!parsed.isValid) {
      throw new AppError('Le paramètre startAt est invalide.', 400, 'INVALID_START_AT');
    }
    localStart = parsed.setZone(timeZone);
    if (localStart.minute !== 0 || localStart.second !== 0 || localStart.millisecond !== 0) {
      throw new AppError(
        'Les réservations commencent sur une heure exacte (minutes, secondes et millisecondes = 0).',
        400,
        'SLOT_NOT_ALIGNED',
      );
    }
  } else {
    throw new AppError(
      'Fournissez une date et une heure (date + startTime) ou un startAt ISO.',
      400,
      'SLOT_REQUIRED',
    );
  }

  const startUtc = localStart.toUTC();
  const endUtc = startUtc.plus({ minutes: SLOT_DURATION_MINUTES });

  return { startUtc, endUtc, localStart, localEnd: endUtc.setZone(timeZone) };
}

export function assertSlotWithinOpeningHours({ localStart, localEnd }, parking) {
  const open = toMinutes(parking.openingTime);
  let close = toMinutes(parking.closingTime);

  if (close <= open) close = 24 * 60;

  const startMinutes = localStart.hour * 60 + localStart.minute;
  let endMinutes = localEnd.hour * 60 + localEnd.minute;

  if (
    localEnd.hasSame(localStart, 'day') === false &&
    localEnd.hour === 0 &&
    localEnd.minute === 0
  ) {
    endMinutes = 24 * 60;
  }

  if (startMinutes < open || endMinutes > close) {
    throw new AppError(
      `Ce créneau est en dehors des horaires d'ouverture (${parking.openingTime} – ${parking.closingTime}).`,
      400,
      'OUTSIDE_OPENING_HOURS',
    );
  }
}

export function assertNotInPast(startUtc, now = DateTime.utc()) {
  if (startUtc.toMillis() <= now.toMillis()) {
    throw new AppError(
      'Impossible de réserver un créneau situé dans le passé.',
      400,
      'SLOT_IN_PAST',
    );
  }
}

export function formatLocalSlot(dateTime, timeZone = DEFAULT_TIMEZONE) {
  const local = DateTime.fromJSDate(dateTime).setZone(timeZone);
  return {
    date: local.toFormat('yyyy-MM-dd'),
    startTime: local.toFormat('HH:mm'),
    endTime: local.plus({ minutes: SLOT_DURATION_MINUTES }).toFormat('HH:mm'),
    label: local.setLocale('fr').toFormat("cccc d LLLL yyyy 'à' HH:mm"),
  };
}

export function buildHourlySlots(parking, date, { now = DateTime.utc() } = {}) {
  const timeZone = parking.timezone || DEFAULT_TIMEZONE;
  const open = toMinutes(parking.openingTime);
  let close = toMinutes(parking.closingTime);
  if (close <= open) close = 24 * 60;

  const day = DateTime.fromISO(date, { zone: timeZone }).startOf('day');
  if (!day.isValid) return [];

  const slots = [];
  for (let minutes = open; minutes + SLOT_DURATION_MINUTES <= close; minutes += 60) {
    const start = day.plus({ minutes });
    const end = start.plus({ minutes: SLOT_DURATION_MINUTES });
    slots.push({
      startTime: start.toFormat('HH:mm'),
      endTime: end.hour === 0 && end.minute === 0 ? '00:00' : end.toFormat('HH:mm'),
      startAt: start.toUTC().toISO(),
      endAt: end.toUTC().toISO(),
      isPast: start.toUTC().toMillis() <= now.toMillis(),
    });
  }
  return slots;
}

export function todayInZone(timeZone = DEFAULT_TIMEZONE) {
  return DateTime.now().setZone(timeZone).toFormat('yyyy-MM-dd');
}

/**
 * Premier créneau réellement réservable (heure pleine, dans les horaires).
 * Le calcul est fait côté serveur : le fuseau du navigateur peut différer de
 * celui du serveur (notamment pour Africa/Casablanca sur Windows).
 */
export function nextBookableSlot(parking, { now = DateTime.utc() } = {}) {
  const timeZone = parking.timezone || DEFAULT_TIMEZONE;
  const startDay = now.setZone(timeZone).startOf('day');
  for (let dayOffset = 0; dayOffset < 8; dayOffset += 1) {
    const date = startDay.plus({ days: dayOffset }).toFormat('yyyy-MM-dd');
    const slot = buildHourlySlots(parking, date, { now }).find((item) => !item.isPast);
    if (slot) {
      return {
        date,
        startTime: slot.startTime,
        startUtc: DateTime.fromISO(slot.startAt, { setZone: true }).toUTC(),
      };
    }
  }
  return null;
}

export function dayBounds(date, timeZone = DEFAULT_TIMEZONE) {
  const start = DateTime.fromISO(date, { zone: timeZone }).startOf('day');
  if (!start.isValid) {
    throw new AppError('Date invalide.', 400, 'INVALID_DATE');
  }
  return {
    startUtc: start.toUTC(),
    endUtc: start.plus({ days: 1 }).toUTC(),
    localDate: start,
  };
}

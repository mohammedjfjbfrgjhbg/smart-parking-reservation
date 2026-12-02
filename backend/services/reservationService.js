import Parking from '../models/Parking.js';
import ParkingSpot from '../models/ParkingSpot.js';
import Reservation from '../models/Reservation.js';
import { AppError } from '../utils/AppError.js';
import {
  resolveSlot,
  assertNotInPast,
  assertSlotWithinOpeningHours,
  formatLocalSlot,
} from '../utils/time.js';

export const POPULATE_RESERVATION = [
  { path: 'userId', select: 'name email' },
  {
    path: 'parkingSpotId',
    populate: { path: 'parkingId', select: 'name city address openingTime closingTime timezone' },
  },
];

export async function findReservationOr404(id) {
  const reservation = await Reservation.findById(id);
  if (!reservation) {
    throw new AppError('Réservation introuvable.', 404, 'RESERVATION_NOT_FOUND');
  }
  return reservation;
}

export async function populateReservation(reservation) {
  await reservation.populate(POPULATE_RESERVATION);
  return serializeReservation(reservation);
}

export function serializeReservation(reservation) {
  const object = reservation.toObject ? reservation.toObject() : reservation;
  const spot = object.parkingSpotId;
  const parking = spot?.parkingId;
  const timezone = parking?.timezone || 'Africa/Casablanca';
  const local = formatLocalSlot(object.startAt, timezone);
  const localEnd = formatLocalSlot(object.endAt, timezone);

  return {
    id: object._id.toString(),
    userId: object.userId?._id?.toString?.() || object.userId?.toString?.() || object.userId,
    user: object.userId?.name
      ? { id: object.userId._id.toString(), name: object.userId.name, email: object.userId.email }
      : null,
    parkingSpotId: spot?._id?.toString?.() || spot?.toString?.() || object.parkingSpotId,
    spot: spot?.spotNumber
      ? {
          id: spot._id.toString(),
          spotNumber: spot.spotNumber,
          floor: spot.floor,
          isActive: spot.isActive,
        }
      : null,
    parking: parking?.name
      ? {
          id: parking._id.toString(),
          name: parking.name,
          city: parking.city,
          address: parking.address,
          openingTime: parking.openingTime,
          closingTime: parking.closingTime,
          timezone,
        }
      : null,
    startAt: object.startAt,
    endAt: object.endAt,
    date: local.date,
    startTime: local.startTime,
    endTime: localEnd.startTime,
    status: object.status,
    createdAt: object.createdAt,
    canCancel:
      object.status === 'confirmed' && new Date(object.startAt).getTime() > Date.now(),
  };
}

/** Passe en `completed` les réservations confirmées dont le créneau est passé. */
export async function syncCompletedReservations() {
  return Reservation.updateMany(
    { status: 'confirmed', endAt: { $lte: new Date() } },
    { $set: { status: 'completed' } },
  );
}

/**
 * Cœur du moteur de réservation. Toutes les vérifications sont refaites côté
 * serveur, puis l'index unique partiel garantit l'atomicité en cas de race.
 */
export async function createReservation({ userId, parkingSpotId, date, startTime, startAt }) {
  const spot = await ParkingSpot.findById(parkingSpotId);
  if (!spot) {
    throw new AppError('Place introuvable.', 404, 'SPOT_NOT_FOUND');
  }
  if (!spot.isActive) {
    throw new AppError('Cette place est indisponible.', 409, 'SPOT_INACTIVE');
  }

  const parking = await Parking.findById(spot.parkingId);
  if (!parking) {
    throw new AppError('Parking introuvable.', 404, 'PARKING_NOT_FOUND');
  }
  if (!parking.isActive) {
    throw new AppError('Ce parking est actuellement désactivé.', 409, 'PARKING_INACTIVE');
  }

  const slot = resolveSlot({
    date,
    startTime,
    startAt,
    timeZone: parking.timezone || 'Africa/Casablanca',
  });
  assertNotInPast(slot.startUtc);
  assertSlotWithinOpeningHours(slot, parking);

  // Contrôle explicite pour un message clair. L'index unique ci-dessous reste
  // la protection atomique décisive contre deux requêtes simultanées.
  const conflicting = await Reservation.findOne({
    status: 'confirmed',
    parkingSpotId: spot._id,
    startAt: { $lt: slot.endUtc.toJSDate() },
    endAt: { $gt: slot.startUtc.toJSDate() },
  }).lean();

  if (conflicting) {
    throw new AppError('Cette place est déjà réservée pour ce créneau.', 409, 'SLOT_ALREADY_BOOKED');
  }

  let reservation;
  try {
    reservation = await Reservation.create({
      userId,
      parkingSpotId: spot._id,
      startAt: slot.startUtc.toJSDate(),
      endAt: slot.endUtc.toJSDate(),
      status: 'confirmed',
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('Cette place est déjà réservée pour ce créneau.', 409, 'SLOT_ALREADY_BOOKED');
    }
    throw error;
  }

  return populateReservation(reservation);
}

export async function cancelReservation(reservation, requester) {
  if (requester.role !== 'admin' && reservation.userId.toString() !== requester._id.toString()) {
    throw new AppError("Vous n'avez pas le droit d'annuler cette réservation.", 403, 'FORBIDDEN');
  }
  if (reservation.status === 'cancelled') {
    throw new AppError('Cette réservation est déjà annulée.', 409, 'ALREADY_CANCELLED');
  }
  if (reservation.status === 'completed') {
    throw new AppError('Une réservation terminée ne peut pas être annulée.', 409, 'ALREADY_COMPLETED');
  }
  if (new Date(reservation.startAt).getTime() <= Date.now()) {
    throw new AppError("Une réservation commencée ne peut plus être annulée.", 409, 'SLOT_STARTED');
  }

  reservation.status = 'cancelled';
  await reservation.save();
  return populateReservation(reservation);
}

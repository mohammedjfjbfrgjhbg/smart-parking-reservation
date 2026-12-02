import Parking from '../models/Parking.js';
import ParkingSpot from '../models/ParkingSpot.js';
import Reservation from '../models/Reservation.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import {
  assertNotInPast,
  assertSlotWithinOpeningHours,
  buildHourlySlots,
  nextBookableSlot,
  resolveSlot,
} from '../utils/time.js';

export async function findParkingOr404(id) {
  const parking = await Parking.findById(id);
  if (!parking) {
    throw new AppError('Parking introuvable.', 404, 'PARKING_NOT_FOUND');
  }
  return parking;
}

export async function listParkings(query) {
  const filter = {};
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: pattern }, { city: pattern }, { address: pattern }];
  }
  if (query.city) {
    filter.city = new RegExp(`^${escapeRegex(query.city)}$`, 'i');
  }
  if (!query.includeInactive) {
    filter.isActive = true;
  }

  const parkings = await Parking.find(filter).sort({ city: 1, name: 1 }).lean();
  if (!parkings.length) return [];

  const ids = parkings.map((parking) => parking._id);
  const [spotGroups, reservationGroups] = await Promise.all([
    ParkingSpot.aggregate([
      { $match: { parkingId: { $in: ids } } },
      {
        $group: {
          _id: { parkingId: '$parkingId', isActive: '$isActive' },
          count: { $sum: 1 },
        },
      },
    ]),
    Reservation.aggregate([
      {
        $match: {
          status: 'confirmed',
          startAt: { $lt: new Date() },
          endAt: { $gt: new Date() },
        },
      },
      { $lookup: { from: 'parkingspots', localField: 'parkingSpotId', foreignField: '_id', as: 'spot' } },
      { $unwind: '$spot' },
      { $match: { 'spot.parkingId': { $in: ids } } },
      { $group: { _id: '$spot.parkingId', count: { $sum: 1 } } },
    ]),
  ]);

  const spotMap = new Map();
  for (const group of spotGroups) {
    const key = group._id.parkingId.toString();
    const entry = spotMap.get(key) || { total: 0, active: 0 };
    entry.total += group.count;
    if (group._id.isActive) entry.active += group.count;
    spotMap.set(key, entry);
  }
  const reservedMap = new Map(reservationGroups.map((group) => [group._id.toString(), group.count]));

  return parkings.map((parking) => {
    const key = parking._id.toString();
    const counts = spotMap.get(key) || { total: 0, active: 0 };
    const reservedNow = reservedMap.get(key) || 0;
    return {
      ...parking,
      id: key,
      totalSpots: counts.total,
      activeSpots: counts.active,
      availableNow: Math.max(0, counts.active - reservedNow),
      reservedNow,
    };
  });
}

export async function getParkingDetail(id) {
  const parking = await findParkingOr404(id);
  const [totalSpots, activeSpots] = await Promise.all([
    ParkingSpot.countDocuments({ parkingId: parking._id }),
    ParkingSpot.countDocuments({ parkingId: parking._id, isActive: true }),
  ]);
  return {
    ...parking.toJSON(),
    id: parking._id.toString(),
    totalSpots,
    activeSpots,
  };
}

export async function getAvailability(parkingId, params) {
  const parking = await findParkingOr404(parkingId);
  if (!parking.isActive) {
    throw new AppError('Ce parking est actuellement désactivé.', 409, 'PARKING_INACTIVE');
  }

  const timeZone = parking.timezone || 'Africa/Casablanca';
  let slot;

  // Le serveur reste la source de vérité pour « maintenant » : sans heure
  // explicite, il renvoie le premier créneau réellement réservable.
  if (params.startAt) {
    slot = resolveSlot({ startAt: params.startAt, timeZone });
  } else if (params.date && params.startTime) {
    // Choix explicite : une heure passée est signalée, pas remplacée en silence.
    slot = resolveSlot({ date: params.date, startTime: params.startTime, timeZone });
  } else {
    const daySlots = params.date ? buildHourlySlots(parking, params.date) : [];
    const firstOpen = daySlots.find((item) => !item.isPast);
    if (firstOpen) {
      slot = resolveSlot({ date: params.date, startTime: firstOpen.startTime, timeZone });
    } else {
      const fallback = nextBookableSlot(parking);
      if (!fallback) {
        throw new AppError(
          "Aucun créneau réservable n'est disponible dans les prochains jours.",
          409,
          'NO_SLOT_AVAILABLE',
        );
      }
      slot = resolveSlot({ date: fallback.date, startTime: fallback.startTime, timeZone });
    }
  }

  assertSlotWithinOpeningHours(slot, parking);
  assertNotInPast(slot.startUtc);

  const spots = await ParkingSpot.find({ parkingId: parking._id })
    .sort({ floor: 1, spotNumber: 1 })
    .lean();

  const reservedDocs = await Reservation.find({
    status: 'confirmed',
    parkingSpotId: { $in: spots.map((spot) => spot._id) },
    startAt: { $lt: slot.endUtc.toJSDate() },
    endAt: { $gt: slot.startUtc.toJSDate() },
  })
    .select('parkingSpotId')
    .lean();

  const reservedIds = new Set(reservedDocs.map((doc) => doc.parkingSpotId.toString()));

  const formattedSpots = spots.map((spot) => {
    const reserved = reservedIds.has(spot._id.toString());
    let status = 'available';
    if (!spot.isActive) status = 'inactive';
    else if (reserved) status = 'reserved';

    return {
      id: spot._id.toString(),
      spotNumber: spot.spotNumber,
      floor: spot.floor,
      isActive: spot.isActive,
      status,
    };
  });

  return {
    parking: {
      id: parking._id.toString(),
      name: parking.name,
      city: parking.city,
      address: parking.address,
      openingTime: parking.openingTime,
      closingTime: parking.closingTime,
      timezone: parking.timezone,
    },
    date: slot.localStart.toFormat('yyyy-MM-dd'),
    startTime: slot.localStart.toFormat('HH:mm'),
    endTime: slot.localEnd.hour === 0 && slot.localEnd.minute === 0 ? '00:00' : slot.localEnd.toFormat('HH:mm'),
    startAt: slot.startUtc.toISO(),
    endAt: slot.endUtc.toISO(),
    // Liste des créneaux de la journée, calculée dans le fuseau du parking.
    slots: buildHourlySlots(parking, slot.localStart.toFormat('yyyy-MM-dd')).map((item) => ({
      startTime: item.startTime,
      endTime: item.endTime,
      isPast: item.isPast,
    })),
    totalSpots: formattedSpots.length,
    activeSpots: spots.filter((spot) => spot.isActive).length,
    availableSpots: formattedSpots.filter((spot) => spot.status === 'available').length,
    reservedSpots: formattedSpots.filter((spot) => spot.status === 'reserved').length,
    spots: formattedSpots,
  };
}

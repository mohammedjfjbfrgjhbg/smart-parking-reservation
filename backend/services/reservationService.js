import crypto from 'node:crypto';
import Parking from '../models/Parking.js';
import ParkingSpot from '../models/ParkingSpot.js';
import Reservation from '../models/Reservation.js';
import { emitRealtime } from '../config/socket.js';
import { AppError } from '../utils/AppError.js';
import { assertParkingOwner, emitParkingUpdated } from './parkingService.js';

export const POPULATE_RESERVATION = [
  { path: 'userId', select: 'name email' },
  { path: 'parkingId', select: 'name city address latitude longitude images floors pricePerHour' },
  { path: 'parkingSpotId', select: 'spotNumber floor status isActive' },
];

const ARRIVAL_RADIUS_METERS = 15;
const TRAFFIC_EXTENSION_MINUTES = 15;
const DEFAULT_ETA_MINUTES = 15;

export function calculateDistanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(6371000 * c);
}

function computeInitialEta({ userLat, userLng, parkingLat, parkingLng, clientEtaMinutes }) {
  const hasGps = Number.isFinite(userLat) && Number.isFinite(userLng);
  const distanceMeters = hasGps
    ? calculateDistanceMeters(userLat, userLng, parkingLat, parkingLng)
    : null;

  if (Number.isFinite(clientEtaMinutes) && clientEtaMinutes >= 1) {
    return {
      estimatedArrivalMinutes: Math.min(180, Math.max(5, Math.ceil(clientEtaMinutes))),
      distanceMeters,
    };
  }

  if (distanceMeters !== null) {
    // Realistic Casablanca urban traffic speed (~24 km/h = 400 m/min) + 5 min parking-approach buffer
    const travelMins = Math.ceil(distanceMeters / 400) + 5;
    return {
      estimatedArrivalMinutes: Math.min(180, Math.max(8, travelMins)),
      distanceMeters,
    };
  }

  return {
    estimatedArrivalMinutes: DEFAULT_ETA_MINUTES,
    distanceMeters: null,
  };
}

function generateReferenceCode() {
  return `SP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export async function findReservationOr404(id) {
  const reservation = await Reservation.findById(id);
  if (!reservation) {
    throw new AppError('Réservation introuvable.', 404, 'RESERVATION_NOT_FOUND');
  }
  return reservation;
}

export function serializeReservation(reservation) {
  const object = reservation.toObject ? reservation.toObject() : reservation;
  const spot = object.parkingSpotId;
  const parking = object.parkingId;
  const coverImage =
    parking?.images?.find((img) => img.isCover)?.url || parking?.images?.[0]?.url || null;
  const floorCfg = parking?.floors?.find((f) => f.floorNumber === object.floor);

  return {
    id: object._id.toString(),
    referenceCode: object.referenceCode,
    userId: object.userId?._id?.toString?.() || object.userId?.toString?.() || object.userId,
    user: object.userId?.name
      ? { id: object.userId._id.toString(), name: object.userId.name, email: object.userId.email }
      : null,
    parkingId: parking?._id?.toString?.() || parking?.toString?.() || object.parkingId,
    parking: parking?.name
      ? {
          id: parking._id.toString(),
          name: parking.name,
          city: parking.city,
          address: parking.address,
          latitude: parking.latitude,
          longitude: parking.longitude,
          coverImage,
          pricePerHour: parking.pricePerHour,
        }
      : null,
    parkingSpotId: spot?._id?.toString?.() || spot?.toString?.() || object.parkingSpotId,
    spot: spot?.spotNumber
      ? {
          id: spot._id.toString(),
          spotNumber: spot.spotNumber,
          floor: spot.floor,
          status: spot.status,
          isActive: spot.isActive,
        }
      : null,
    floor: object.floor,
    floorName: floorCfg?.name || (object.floor < 0 ? `Basement ${Math.abs(object.floor)}` : `Floor ${object.floor}`),
    status: object.status,
    reservedAt: object.reservedAt,
    checkedInAt: object.checkedInAt,
    completedAt: object.completedAt,
    cancelledAt: object.cancelledAt,
    estimatedArrivalMinutes: object.estimatedArrivalMinutes ?? DEFAULT_ETA_MINUTES,
    expiresAt: object.expiresAt || null,
    arrivalRadiusMeters: object.arrivalRadiusMeters ?? ARRIVAL_RADIUS_METERS,
    trafficExtensionsCount: object.trafficExtensionsCount ?? 0,
    maxTrafficExtensions: object.maxTrafficExtensions ?? 2,
    lastDistanceMeters: object.lastDistanceMeters ?? null,
    lastGpsAt: object.lastGpsAt || null,
    arrivalVerified: Boolean(object.arrivalVerified),
    cancelReason: object.cancelReason || null,
    hourlyRate: object.hourlyRate ?? parking?.pricePerHour ?? 10,
    durationMinutes: object.durationMinutes ?? 0,
    totalAmountMad: object.totalAmountMad ?? 0,
    createdAt: object.createdAt,
    canCancel: object.status === 'reserved',
  };
}

export async function populateReservation(reservation) {
  await reservation.populate(POPULATE_RESERVATION);
  return serializeReservation(reservation);
}

async function emitReservationUpdates(reservationSerialized, spot = null) {
  await emitParkingUpdated(reservationSerialized.parkingId);
  if (spot) {
    emitRealtime(
      'spot:updated',
      {
        parkingId: reservationSerialized.parkingId,
        spot: {
          id: spot._id.toString(),
          spotNumber: spot.spotNumber,
          floor: spot.floor,
          status: spot.status,
          currentReservationId: spot.currentReservationId?.toString?.() || null,
        },
      },
      ['admin', `parking:${reservationSerialized.parkingId}`],
    );
  }
  emitRealtime('reservation:updated', { reservation: reservationSerialized }, [
    'admin',
    `user:${reservationSerialized.userId}`,
    `parking:${reservationSerialized.parkingId}`,
  ]);
}

/**
 * Instant floor-based reservation:
 * - No approval required
 * - No entry/exit time slots
 * - Automatically picks an available spot on the chosen floor (atomic claim)
 * - Auto-blocks when parking or floor is full
 */
export async function createInstantReservation({
  userId,
  parkingId,
  floor,
  spotId,
  userLat,
  userLng,
  etaMinutes,
}) {
  // First clear any expired no-show reservations so freshly freed spots are available
  await sweepExpiredReservations();

  const parking = await Parking.findById(parkingId);
  if (!parking) {
    throw new AppError('Parking introuvable.', 404, 'PARKING_NOT_FOUND');
  }
  if (!parking.isActive) {
    throw new AppError('Ce parking est actuellement désactivé.', 409, 'PARKING_INACTIVE');
  }

  // Prevent user from holding multiple simultaneous active reservations
  const existingActive = await Reservation.findOne({
    userId,
    status: { $in: ['reserved', 'checked_in'] },
  }).lean();
  if (existingActive) {
    throw new AppError(
      'You already have an active parking pass. Cancel or complete it before booking another spot.',
      409,
      'ACTIVE_RESERVATION_EXISTS',
    );
  }

  const totalFreeInParking = await ParkingSpot.countDocuments({
    parkingId: parking._id,
    isActive: true,
    status: 'free',
  });
  if (totalFreeInParking === 0) {
    throw new AppError('Parking is full (0 spots available).', 409, 'PARKING_FULL');
  }

  let claimedSpot = null;

  // If the client clicked a specific bay on the 2D floor map, claim that exact bay atomically
  if (spotId) {
    claimedSpot = await ParkingSpot.findOneAndUpdate(
      {
        _id: spotId,
        parkingId: parking._id,
        floor,
        status: 'free',
        isActive: true,
      },
      { $set: { status: 'reserved' } },
      { new: true },
    );
    if (!claimedSpot) {
      throw new AppError(
        'Selected bay is no longer available. Please choose another green bay.',
        409,
        'SPOT_ALREADY_BOOKED',
      );
    }
  } else {
    // Otherwise pick a random free spot on the requested floor and atomically lock it as 'reserved'
    const candidates = await ParkingSpot.find({
      parkingId: parking._id,
      floor,
      isActive: true,
      status: 'free',
    })
      .select('_id')
      .lean();

    if (!candidates.length) {
      throw new AppError(`Floor ${floor} is currently full. Please select another floor.`, 409, 'FLOOR_FULL');
    }

    const shuffled = candidates.sort(() => Math.random() - 0.5);

    for (const candidate of shuffled) {
      claimedSpot = await ParkingSpot.findOneAndUpdate(
        { _id: candidate._id, status: 'free', isActive: true },
        { $set: { status: 'reserved' } },
        { new: true },
      );
      if (claimedSpot) break;
    }

    if (!claimedSpot) {
      throw new AppError(`Floor ${floor} just became full. Please try another floor.`, 409, 'FLOOR_FULL');
    }
  }

  const now = new Date();
  const { estimatedArrivalMinutes, distanceMeters } = computeInitialEta({
    userLat,
    userLng,
    parkingLat: parking.latitude,
    parkingLng: parking.longitude,
    clientEtaMinutes: etaMinutes,
  });
  const expiresAt = new Date(now.getTime() + estimatedArrivalMinutes * 60_000);

  let reservation;
  try {
    reservation = await Reservation.create({
      userId,
      parkingId: parking._id,
      parkingSpotId: claimedSpot._id,
      floor,
      referenceCode: generateReferenceCode(),
      status: 'reserved',
      reservedAt: now,
      estimatedArrivalMinutes,
      expiresAt,
      arrivalRadiusMeters: ARRIVAL_RADIUS_METERS,
      trafficExtensionsCount: 0,
      maxTrafficExtensions: 3,
      lastDistanceMeters: distanceMeters,
      lastLat: Number.isFinite(userLat) ? userLat : null,
      lastLng: Number.isFinite(userLng) ? userLng : null,
      lastGpsAt: Number.isFinite(userLat) ? now : null,
      arrivalVerified: false,
      cancelReason: null,
      hourlyRate: parking.pricePerHour ?? 10,
      durationMinutes: 0,
      totalAmountMad: 0,
    });
    claimedSpot.currentReservationId = reservation._id;
    await claimedSpot.save();
  } catch (error) {
    // Rollback spot claim if reservation insert fails
    await ParkingSpot.findByIdAndUpdate(claimedSpot._id, {
      $set: { status: 'free', currentReservationId: null },
    });
    if (error?.code === 11000) {
      throw new AppError('Spot already claimed. Please retry.', 409, 'SPOT_ALREADY_BOOKED');
    }
    throw error;
  }

  const serialized = await populateReservation(reservation);
  await emitParkingUpdated(parking._id);
  emitRealtime('reservation:created', { reservation: serialized }, ['admin', `parking:${parking._id}`]);
  emitRealtime(
    'spot:updated',
    {
      parkingId: parking._id.toString(),
      spot: {
        id: claimedSpot._id.toString(),
        spotNumber: claimedSpot.spotNumber,
        floor: claimedSpot.floor,
        status: claimedSpot.status,
        currentReservationId: reservation._id.toString(),
      },
    },
    ['admin', `parking:${parking._id}`],
  );

  return serialized;
}

export async function cancelReservation(reservation, requester) {
  const isOwner = reservation.userId.toString() === requester._id.toString();
  if (requester.role !== 'admin' && !isOwner) {
    throw new AppError("Vous n'avez pas le droit d'annuler cette réservation.", 403, 'FORBIDDEN');
  }
  if (reservation.status === 'cancelled') {
    throw new AppError('Cette réservation est déjà annulée.', 409, 'ALREADY_CANCELLED');
  }
  if (reservation.status === 'completed') {
    throw new AppError('Une réservation terminée ne peut pas être annulée.', 409, 'ALREADY_COMPLETED');
  }
  if (requester.role !== 'admin' && reservation.status === 'checked_in') {
    throw new AppError(
      'You are already checked in. Please ask the parking attendant to check you out.',
      409,
      'ALREADY_CHECKED_IN',
    );
  }

  reservation.status = 'cancelled';
  reservation.cancelledAt = new Date();
  reservation.cancelReason = requester.role === 'admin' && !isOwner ? 'admin_cancelled' : 'user_cancelled';
  await reservation.save();

  const spot = await ParkingSpot.findByIdAndUpdate(
    reservation.parkingSpotId,
    { $set: { status: 'free', currentReservationId: null } },
    { new: true },
  );

  const serialized = await populateReservation(reservation);
  await emitReservationUpdates(serialized, spot);
  return serialized;
}

export async function checkInReservation(reservationId) {
  const reservation = await findReservationOr404(reservationId);
  if (reservation.status !== 'reserved') {
    throw new AppError('Only a reserved pass can be checked in.', 409, 'INVALID_RESERVATION_STATE');
  }

  reservation.status = 'checked_in';
  reservation.checkedInAt = new Date();
  await reservation.save();

  const spot = await ParkingSpot.findByIdAndUpdate(
    reservation.parkingSpotId,
    { $set: { status: 'occupied', currentReservationId: reservation._id } },
    { new: true },
  );

  const serialized = await populateReservation(reservation);
  await emitReservationUpdates(serialized, spot);
  return serialized;
}

export async function reassignReservationSpot(reservationId, newSpotId) {
  const reservation = await findReservationOr404(reservationId);
  if (!['reserved', 'checked_in'].includes(reservation.status)) {
    throw new AppError('Only active reservations can be reassigned.', 409, 'INVALID_RESERVATION_STATE');
  }

  const targetStatus = reservation.status === 'checked_in' ? 'occupied' : 'reserved';
  const newSpot = await ParkingSpot.findOneAndUpdate(
    {
      _id: newSpotId,
      parkingId: reservation.parkingId,
      isActive: true,
      status: 'free',
    },
    { $set: { status: targetStatus, currentReservationId: reservation._id } },
    { new: true },
  );

  if (!newSpot) {
    throw new AppError('Target spot is not free in this parking.', 409, 'TARGET_SPOT_UNAVAILABLE');
  }

  const oldSpotId = reservation.parkingSpotId;
  reservation.parkingSpotId = newSpot._id;
  reservation.floor = newSpot.floor;
  await reservation.save();

  const oldSpot = await ParkingSpot.findByIdAndUpdate(
    oldSpotId,
    { $set: { status: 'free', currentReservationId: null } },
    { new: true },
  );

  const serialized = await populateReservation(reservation);
  await emitReservationUpdates(serialized, newSpot);
  if (oldSpot) {
    emitRealtime(
      'spot:updated',
      {
        parkingId: serialized.parkingId,
        spot: {
          id: oldSpot._id.toString(),
          spotNumber: oldSpot.spotNumber,
          floor: oldSpot.floor,
          status: oldSpot.status,
          currentReservationId: null,
        },
      },
      ['admin', `parking:${serialized.parkingId}`],
    );
  }
  return serialized;
}

function computeBilling(reservation, endDate = new Date(), fallbackRate = 10) {
  const startRef = reservation.checkedInAt || reservation.reservedAt || endDate;
  const elapsedMs = Math.max(60_000, endDate.getTime() - new Date(startRef).getTime());
  const durationMinutes = Math.max(1, Math.round(elapsedMs / 60_000));
  const rate = Number(reservation.hourlyRate ?? fallbackRate) || 0;
  const billableHours = Math.max(1, Math.ceil(durationMinutes / 60));
  const totalAmountMad = Math.round(billableHours * rate);
  return { durationMinutes, hourlyRate: rate, totalAmountMad };
}

export async function checkOutReservation(reservationId) {
  const reservation = await findReservationOr404(reservationId);
  if (!['reserved', 'checked_in'].includes(reservation.status)) {
    throw new AppError('Reservation is already closed.', 409, 'INVALID_RESERVATION_STATE');
  }

  const parking = await Parking.findById(reservation.parkingId).select('pricePerHour').lean();
  const now = new Date();
  const billing = computeBilling(reservation, now, parking?.pricePerHour ?? 10);

  reservation.status = 'completed';
  reservation.completedAt = now;
  reservation.hourlyRate = billing.hourlyRate;
  reservation.durationMinutes = billing.durationMinutes;
  reservation.totalAmountMad = billing.totalAmountMad;
  await reservation.save();

  const spot = await ParkingSpot.findByIdAndUpdate(
    reservation.parkingSpotId,
    { $set: { status: 'free', currentReservationId: null } },
    { new: true },
  );

  const serialized = await populateReservation(reservation);
  await emitReservationUpdates(serialized, spot);
  return serialized;
}

/**
 * Smart QR Code Gate Scanner for Parking Admin:
 * - First scan (when status === 'reserved') -> Entry Check-In (bay becomes Occupied RED, billing starts)
 * - Exit scan (when status === 'checked_in', whether via QR or GPS Auto-Arrival) -> Check-Out + Billing Receipt + Bay Freed!
 */
export async function scanReservationQr({ code, adminUser }) {
  let referenceCode = String(code || '').trim();
  if (referenceCode.startsWith('{')) {
    try {
      const parsed = JSON.parse(referenceCode);
      referenceCode = String(parsed.ref || parsed.referenceCode || parsed.code || '').trim();
    } catch {
      // treat raw string as code
    }
  }
  referenceCode = referenceCode.toUpperCase();

  if (!referenceCode) {
    throw new AppError('QR Code invalide ou illisible.', 400, 'INVALID_QR_CODE');
  }

  const reservation = await Reservation.findOne({ referenceCode });
  if (!reservation) {
    throw new AppError(`Pass introuvable (${referenceCode}).`, 404, 'RESERVATION_NOT_FOUND');
  }

  const parking = await Parking.findById(reservation.parkingId);
  if (!parking) {
    throw new AppError('Parking introuvable.', 404, 'PARKING_NOT_FOUND');
  }
  assertParkingOwner(parking, adminUser);

  if (reservation.status === 'reserved') {
    const updated = await checkInReservation(reservation._id);
    return {
      action: 'checked_in',
      message: `Entrée validée par QR Code — ${updated.user?.name || 'Conducteur'} (${updated.spot?.spotNumber || updated.floorName}).`,
      reservation: updated,
    };
  }

  if (reservation.status === 'checked_in') {
    const updated = await checkOutReservation(reservation._id);
    return {
      action: 'checked_out',
      message: `Sortie validée — Total à régler : ${updated.totalAmountMad} MAD (${updated.durationMinutes} min).`,
      reservation: updated,
    };
  }

  throw new AppError(
    `Ce pass (${referenceCode}) est déjà ${reservation.status === 'completed' ? 'terminé' : 'annulé'}.`,
    409,
    'QR_PASS_INACTIVE',
  );
}

export async function adminSetSpotStatus(spotId, newStatus) {
  const spot = await ParkingSpot.findById(spotId);
  if (!spot) {
    throw new AppError('Place introuvable.', 404, 'SPOT_NOT_FOUND');
  }

  if (newStatus === 'free') {
    if (spot.currentReservationId) {
      const linked = await Reservation.findById(spot.currentReservationId);
      if (linked && ['reserved', 'checked_in'].includes(linked.status)) {
        linked.status = linked.status === 'checked_in' ? 'completed' : 'cancelled';
        if (linked.status === 'completed') linked.completedAt = new Date();
        else linked.cancelledAt = new Date();
        await linked.save();
        const serialized = await populateReservation(linked);
        emitRealtime('reservation:updated', { reservation: serialized }, [
          'admin',
          `user:${serialized.userId}`,
          `parking:${serialized.parkingId}`,
        ]);
      }
    }
    spot.status = 'free';
    spot.currentReservationId = null;
    await spot.save();
  } else if (newStatus === 'occupied') {
    if (spot.status === 'reserved' && spot.currentReservationId) {
      return checkInReservation(spot.currentReservationId);
    }
    spot.status = 'occupied';
    await spot.save();
  }

  const parkingId = spot.parkingId.toString();
  await emitParkingUpdated(parkingId);
  emitRealtime(
    'spot:updated',
    {
      parkingId,
      spot: {
        id: spot._id.toString(),
        spotNumber: spot.spotNumber,
        floor: spot.floor,
        status: spot.status,
        currentReservationId: spot.currentReservationId?.toString?.() || null,
      },
    },
    ['admin', `parking:${parkingId}`],
  );

  return spot;
}

/**
 * Automatically rejects & frees any reserved pass whose GPS arrival deadline has passed
 * without the vehicle arriving inside the 10-meter arrival radius.
 */
export async function sweepExpiredReservations() {
  const now = new Date();
  const expired = await Reservation.find({
    status: 'reserved',
    arrivalVerified: { $ne: true },
    expiresAt: { $ne: null, $lte: now },
  });

  if (!expired.length) return 0;

  let count = 0;
  for (const reservation of expired) {
    reservation.status = 'cancelled';
    reservation.cancelledAt = now;
    reservation.cancelReason = 'gps_no_show_expired';
    await reservation.save();

    const spot = await ParkingSpot.findByIdAndUpdate(
      reservation.parkingSpotId,
      { $set: { status: 'free', currentReservationId: null } },
      { new: true },
    );

    const serialized = await populateReservation(reservation);
    await emitReservationUpdates(serialized, spot);
    count += 1;
  }

  return count;
}

/**
 * Live GPS ping handler for an active reservation:
 * 1) If car is within <= 10m (arrivalRadiusMeters) before deadline -> AUTO-ACCEPT (checked_in, spot occupied)
 * 2) If trafficDelay or moving closer with low time left -> extend deadline by +15 min (up to maxTrafficExtensions)
 * 3) If deadline expired (or forceEvaluateExpiry) and car is still > 10m away (e.g. 100m-300m) -> AUTO-REJECT (cancelled, spot freed)
 */
export async function processReservationGpsPing({
  reservationId,
  userId,
  lat,
  lng,
  trafficDelay = false,
  remainingEtaMinutes,
  forceEvaluateExpiry = false,
}) {
  const reservation = await findReservationOr404(reservationId);
  if (reservation.userId.toString() !== userId.toString()) {
    throw new AppError("Vous n'avez pas accès à cette réservation.", 403, 'FORBIDDEN');
  }

  const parking = await Parking.findById(reservation.parkingId).lean();
  if (!parking) {
    throw new AppError('Parking introuvable.', 404, 'PARKING_NOT_FOUND');
  }

  const now = new Date();
  const distanceMeters = calculateDistanceMeters(lat, lng, parking.latitude, parking.longitude);
  const previousDistance = reservation.lastDistanceMeters;
  const arrivalRadius = reservation.arrivalRadiusMeters ?? ARRIVAL_RADIUS_METERS;

  if (reservation.status !== 'reserved') {
    const serialized = await populateReservation(reservation);
    return {
      action: reservation.status === 'checked_in' ? 'already_accepted' : 'inactive',
      distanceMeters,
      reservation: serialized,
    };
  }

  reservation.lastDistanceMeters = distanceMeters;
  reservation.lastLat = lat;
  reservation.lastLng = lng;
  reservation.lastGpsAt = now;

  const expiresAt = reservation.expiresAt
    ? new Date(reservation.expiresAt)
    : new Date(reservation.reservedAt.getTime() + DEFAULT_ETA_MINUTES * 60_000);
  const isExpired = forceEvaluateExpiry || now.getTime() >= expiresAt.getTime();
  const remainingMinutes = Math.max(0, (expiresAt.getTime() - now.getTime()) / 60_000);

  // 1) Arrived within 5-10m zone -> AUTO-ACCEPT immediately!
  if (distanceMeters <= arrivalRadius && !forceEvaluateExpiry) {
    reservation.status = 'checked_in';
    reservation.checkedInAt = now;
    reservation.arrivalVerified = true;
    await reservation.save();

    const spot = await ParkingSpot.findByIdAndUpdate(
      reservation.parkingSpotId,
      { $set: { status: 'occupied', currentReservationId: reservation._id } },
      { new: true },
    );

    const serialized = await populateReservation(reservation);
    await emitReservationUpdates(serialized, spot);
    return {
      action: 'auto_accepted',
      distanceMeters,
      message: 'Bienvenue au parking ! Votre arrivée est confirmée et votre place est prête.',
      reservation: serialized,
    };
  }

  // 2) Traffic jam or active movement approaching with higher live traffic ETA -> extend +15 min
  const maxExt = reservation.maxTrafficExtensions ?? 3;
  const usedExt = reservation.trafficExtensionsCount ?? 0;
  const movingCloser =
    previousDistance !== null && previousDistance - distanceMeters >= 30;
  const needsTrafficBoost =
    trafficDelay ||
    (movingCloser &&
      Number.isFinite(remainingEtaMinutes) &&
      remainingEtaMinutes > remainingMinutes + 1);

  if (needsTrafficBoost && !forceEvaluateExpiry && usedExt < maxExt) {
    const baseTime = Math.max(now.getTime(), expiresAt.getTime());
    reservation.expiresAt = new Date(baseTime + TRAFFIC_EXTENSION_MINUTES * 60_000);
    reservation.estimatedArrivalMinutes =
      (reservation.estimatedArrivalMinutes ?? DEFAULT_ETA_MINUTES) + TRAFFIC_EXTENSION_MINUTES;
    reservation.trafficExtensionsCount = usedExt + 1;
    await reservation.save();

    const serialized = await populateReservation(reservation);
    await emitReservationUpdates(serialized, null);
    return {
      action: 'traffic_extended',
      addedMinutes: TRAFFIC_EXTENSION_MINUTES,
      distanceMeters,
      message: `Trafic dense détecté : +${TRAFFIC_EXTENSION_MINUTES} min ajoutées automatiquement à votre délai d'arrivée.`,
      reservation: serialized,
    };
  }

  // 3) Deadline passed & still far away (> 10m, e.g. 100m-300m) -> AUTO-REJECT & free spot!
  if (isExpired && distanceMeters > arrivalRadius) {
    reservation.status = 'cancelled';
    reservation.cancelledAt = now;
    reservation.cancelReason = 'gps_no_show_expired';
    await reservation.save();

    const spot = await ParkingSpot.findByIdAndUpdate(
      reservation.parkingSpotId,
      { $set: { status: 'free', currentReservationId: null } },
      { new: true },
    );

    const serialized = await populateReservation(reservation);
    await emitReservationUpdates(serialized, spot);
    return {
      action: 'auto_rejected',
      distanceMeters,
      message: "Votre réservation a expiré suite à un retard d'arrivée et la place a été libérée.",
      reservation: serialized,
    };
  }

  // 4) Normal live GPS tracking update
  await reservation.save();
  const serialized = await populateReservation(reservation);
  emitRealtime('reservation:updated', { reservation: serialized }, [
    'admin',
    `user:${serialized.userId}`,
    `parking:${serialized.parkingId}`,
  ]);

  return {
    action: 'tracking',
    distanceMeters,
    message: `Suivi GPS actif (${distanceMeters}m restants).`,
    reservation: serialized,
  };
}

import Parking from '../models/Parking.js';
import Reservation from '../models/Reservation.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { dayBounds } from '../utils/time.js';
import { getPagination, paginatedResponse } from '../utils/pagination.js';
import { assertParkingOwner, findParkingOr404 } from '../services/parkingService.js';
import {
  POPULATE_RESERVATION,
  cancelReservation,
  checkInReservation,
  checkOutReservation,
  createInstantReservation,
  findReservationOr404,
  processReservationGpsPing,
  reassignReservationSpot,
  scanReservationQr,
  serializeReservation,
  sweepExpiredReservations,
} from '../services/reservationService.js';

export const create = asyncHandler(async (req, res) => {
  const reservation = await createInstantReservation({
    userId: req.user._id,
    parkingId: req.body.parkingId,
    floor: req.body.floor,
    spotId: req.body.spotId,
    userLat: req.body.userLat,
    userLng: req.body.userLng,
    etaMinutes: req.body.etaMinutes,
  });
  res.status(201).json({
    success: true,
    message: 'Spot reserved instantly.',
    data: { reservation },
  });
});

export const gpsPing = asyncHandler(async (req, res) => {
  const result = await processReservationGpsPing({
    reservationId: req.params.id,
    userId: req.user._id,
    lat: req.body.lat,
    lng: req.body.lng,
    trafficDelay: req.body.trafficDelay,
    remainingEtaMinutes: req.body.remainingEtaMinutes,
    forceEvaluateExpiry: req.body.forceEvaluateExpiry,
  });
  res.status(200).json({
    success: true,
    message: result.message || 'GPS status updated.',
    data: result,
  });
});

export const listMine = asyncHandler(async (req, res) => {
  await sweepExpiredReservations();
  const filter = { userId: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.date) {
    const { startUtc, endUtc } = dayBounds(req.query.date);
    filter.reservedAt = { $gte: startUtc.toJSDate(), $lt: endUtc.toJSDate() };
  }

  const reservations = await Reservation.find(filter)
    .sort({ reservedAt: -1 })
    .populate(POPULATE_RESERVATION)
    .lean();

  res.status(200).json({
    success: true,
    data: reservations.map(serializeReservation),
  });
});

export const listAll = asyncHandler(async (req, res) => {
  await sweepExpiredReservations();
  // Scope strictly to parkings owned by this admin
  const ownedIds = (await Parking.find({ ownerId: req.user._id }).select('_id').lean()).map((p) => p._id);

  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.parkingId) {
    const parking = await findParkingOr404(req.query.parkingId);
    assertParkingOwner(parking, req.user);
    filter.parkingId = parking._id;
  } else {
    filter.parkingId = { $in: ownedIds };
  }
  if (req.query.spotId) filter.parkingSpotId = req.query.spotId;
  if (req.query.date) {
    const { startUtc, endUtc } = dayBounds(req.query.date);
    filter.reservedAt = { $gte: startUtc.toJSDate(), $lt: endUtc.toJSDate() };
  }

  const { page, limit, skip } = getPagination(req.query, { defaultLimit: 50 });
  const [items, total] = await Promise.all([
    Reservation.find(filter)
      .sort({ reservedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate(POPULATE_RESERVATION)
      .lean(),
    Reservation.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    ...paginatedResponse(items.map(serializeReservation), total, page, limit),
  });
});

export const cancel = asyncHandler(async (req, res) => {
  const reservation = await findReservationOr404(req.params.id);
  if (req.user.role === 'admin' && reservation.userId.toString() !== req.user._id.toString()) {
    const parking = await findParkingOr404(reservation.parkingId);
    assertParkingOwner(parking, req.user);
  }
  const updated = await cancelReservation(reservation, req.user);
  res.status(200).json({
    success: true,
    message: 'Reservation cancelled. Spot is free again.',
    data: { reservation: updated },
  });
});

export const checkIn = asyncHandler(async (req, res) => {
  const reservation = await findReservationOr404(req.params.id);
  const parking = await findParkingOr404(reservation.parkingId);
  assertParkingOwner(parking, req.user);
  const updated = await checkInReservation(req.params.id);
  res.status(200).json({
    success: true,
    message: 'Driver checked in. Spot marked as occupied.',
    data: { reservation: updated },
  });
});

export const reassign = asyncHandler(async (req, res) => {
  const reservation = await findReservationOr404(req.params.id);
  const parking = await findParkingOr404(reservation.parkingId);
  assertParkingOwner(parking, req.user);
  const updated = await reassignReservationSpot(req.params.id, req.body.spotId);
  res.status(200).json({
    success: true,
    message: 'Driver reassigned to new spot.',
    data: { reservation: updated },
  });
});

export const scanQr = asyncHandler(async (req, res) => {
  const result = await scanReservationQr({
    code: req.body.code,
    adminUser: req.user,
  });
  res.status(200).json({
    success: true,
    message: result.message,
    data: result,
  });
});

export const checkOut = asyncHandler(async (req, res) => {
  const reservation = await findReservationOr404(req.params.id);
  const parking = await findParkingOr404(reservation.parkingId);
  assertParkingOwner(parking, req.user);
  const updated = await checkOutReservation(req.params.id);
  res.status(200).json({
    success: true,
    message: 'Driver checked out. Spot is free now.',
    data: { reservation: updated },
  });
});

import ParkingSpot from '../models/ParkingSpot.js';
import Reservation from '../models/Reservation.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { dayBounds } from '../utils/time.js';
import { getPagination, paginatedResponse } from '../utils/pagination.js';
import {
  POPULATE_RESERVATION,
  cancelReservation,
  createReservation,
  findReservationOr404,
  populateReservation,
  serializeReservation,
  syncCompletedReservations,
} from '../services/reservationService.js';

export const create = asyncHandler(async (req, res) => {
  const reservation = await createReservation({ userId: req.user._id, ...req.body });
  res.status(201).json({
    success: true,
    message: 'Réservation confirmée.',
    data: { reservation },
  });
});

export const listMine = asyncHandler(async (req, res) => {
  await syncCompletedReservations();
  const filter = { userId: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.date) {
    const { startUtc, endUtc } = dayBounds(req.query.date);
    filter.startAt = { $gte: startUtc.toJSDate(), $lt: endUtc.toJSDate() };
  }

  const reservations = await Reservation.find(filter)
    .sort({ startAt: -1 })
    .populate(POPULATE_RESERVATION)
    .lean();

  res.status(200).json({
    success: true,
    data: reservations.map(serializeReservation),
  });
});

export const listAll = asyncHandler(async (req, res) => {
  await syncCompletedReservations();
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.date) {
    const { startUtc, endUtc } = dayBounds(req.query.date);
    filter.startAt = { $gte: startUtc.toJSDate(), $lt: endUtc.toJSDate() };
  }

  const spotIds = [];
  if (req.query.parkingId) {
    spotIds.push(
      ...(await ParkingSpot.find({ parkingId: req.query.parkingId }).select('_id').lean()).map(
        (spot) => spot._id,
      ),
    );
    filter.parkingSpotId = { $in: spotIds };
  }
  if (req.query.spotId) {
    filter.parkingSpotId = req.query.parkingId
      ? { $in: spotIds.filter((id) => id.toString() === req.query.spotId) }
      : req.query.spotId;
  }

  const { page, limit, skip } = getPagination(req.query, { defaultLimit: 50 });
  const [items, total] = await Promise.all([
    Reservation.find(filter)
      .sort({ startAt: -1 })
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
  const updated = await cancelReservation(reservation, req.user);
  res.status(200).json({
    success: true,
    message: 'Réservation annulée. Le créneau est de nouveau disponible.',
    data: { reservation: updated },
  });
});

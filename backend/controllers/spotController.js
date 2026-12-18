import ParkingSpot from '../models/ParkingSpot.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { assertParkingOwner, emitParkingUpdated, findParkingOr404 } from '../services/parkingService.js';
import { adminSetSpotStatus } from '../services/reservationService.js';

export const listByParking = asyncHandler(async (req, res) => {
  const parking = await findParkingOr404(req.params.id);
  const spots = await ParkingSpot.find({ parkingId: parking._id }).sort({ floor: 1, spotNumber: 1 });
  res.status(200).json({
    success: true,
    data: {
      parking: { id: parking._id.toString(), name: parking.name, isActive: parking.isActive },
      spots,
    },
  });
});

export const create = asyncHandler(async (req, res) => {
  const parking = await findParkingOr404(req.params.id);
  assertParkingOwner(parking, req.user);
  let spot;
  try {
    spot = await ParkingSpot.create({ ...req.body, parkingId: parking._id, status: 'free' });
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('Ce numéro de place existe déjà dans ce parking.', 409, 'SPOT_NUMBER_EXISTS');
    }
    throw error;
  }
  await emitParkingUpdated(parking._id);
  res.status(201).json({ success: true, message: 'Spot created.', data: spot });
});

export const update = asyncHandler(async (req, res) => {
  const spot = await ParkingSpot.findById(req.params.id);
  if (!spot) throw new AppError('Place introuvable.', 404, 'SPOT_NOT_FOUND');
  const parking = await findParkingOr404(spot.parkingId);
  assertParkingOwner(parking, req.user);

  Object.assign(spot, req.body);
  try {
    await spot.save();
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('Ce numéro de place existe déjà dans ce parking.', 409, 'SPOT_NUMBER_EXISTS');
    }
    throw error;
  }
  await emitParkingUpdated(spot.parkingId);
  res.status(200).json({ success: true, message: 'Spot updated.', data: spot });
});

export const setStatus = asyncHandler(async (req, res) => {
  const existing = await ParkingSpot.findById(req.params.id);
  if (!existing) throw new AppError('Place introuvable.', 404, 'SPOT_NOT_FOUND');
  const parking = await findParkingOr404(existing.parkingId);
  assertParkingOwner(parking, req.user);

  const spot = await adminSetSpotStatus(req.params.id, req.body.status);
  res.status(200).json({ success: true, message: `Spot marked ${req.body.status}.`, data: spot });
});

export const deactivate = asyncHandler(async (req, res) => {
  const spot = await ParkingSpot.findById(req.params.id);
  if (!spot) throw new AppError('Place introuvable.', 404, 'SPOT_NOT_FOUND');
  const parking = await findParkingOr404(spot.parkingId);
  assertParkingOwner(parking, req.user);

  if (spot.status !== 'free') {
    throw new AppError('Cannot deactivate a reserved or occupied spot.', 409, 'SPOT_IN_USE');
  }
  spot.isActive = false;
  await spot.save();
  await emitParkingUpdated(spot.parkingId);
  res.status(200).json({ success: true, message: 'Spot deactivated.', data: spot });
});

import ParkingSpot from '../models/ParkingSpot.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { findParkingOr404 } from '../services/parkingService.js';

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
  let spot;
  try {
    spot = await ParkingSpot.create({ ...req.body, parkingId: parking._id });
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('Ce numéro de place existe déjà dans ce parking.', 409, 'SPOT_NUMBER_EXISTS');
    }
    throw error;
  }
  res.status(201).json({ success: true, message: 'Place créée.', data: spot });
});

export const update = asyncHandler(async (req, res) => {
  const spot = await ParkingSpot.findById(req.params.id);
  if (!spot) throw new AppError('Place introuvable.', 404, 'SPOT_NOT_FOUND');
  Object.assign(spot, req.body);
  try {
    await spot.save();
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('Ce numéro de place existe déjà dans ce parking.', 409, 'SPOT_NUMBER_EXISTS');
    }
    throw error;
  }
  res.status(200).json({ success: true, message: 'Place mise à jour.', data: spot });
});

/** Désactivation logique : les réservations passées restent consultables. */
export const deactivate = asyncHandler(async (req, res) => {
  const spot = await ParkingSpot.findById(req.params.id);
  if (!spot) throw new AppError('Place introuvable.', 404, 'SPOT_NOT_FOUND');
  spot.isActive = false;
  await spot.save();
  res.status(200).json({ success: true, message: 'Place désactivée.', data: spot });
});

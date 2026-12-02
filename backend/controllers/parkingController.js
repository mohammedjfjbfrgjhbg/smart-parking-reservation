import Parking from '../models/Parking.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import {
  listParkings,
  getParkingDetail,
  findParkingOr404,
} from '../services/parkingService.js';

export const list = asyncHandler(async (req, res) => {
  if (req.query.includeInactive && req.user?.role !== 'admin') {
    throw new AppError('Accès réservé aux administrateurs.', 403, 'FORBIDDEN');
  }
  const parkings = await listParkings(req.query);
  res.status(200).json({ success: true, data: parkings });
});

export const getOne = asyncHandler(async (req, res) => {
  const parking = await getParkingDetail(req.params.id);
  res.status(200).json({ success: true, data: parking });
});

export const create = asyncHandler(async (req, res) => {
  const parking = await Parking.create(req.body);
  res.status(201).json({ success: true, message: 'Parking créé.', data: parking });
});

export const update = asyncHandler(async (req, res) => {
  const parking = await findParkingOr404(req.params.id);
  Object.assign(parking, req.body);
  await parking.save();
  res.status(200).json({ success: true, message: 'Parking mis à jour.', data: parking });
});

/** Désactivation logique : l'historique des réservations est conservé. */
export const deactivate = asyncHandler(async (req, res) => {
  const parking = await findParkingOr404(req.params.id);
  parking.isActive = false;
  await parking.save();
  res.status(200).json({
    success: true,
    message: 'Parking désactivé. Les données historiques sont conservées.',
    data: parking,
  });
});

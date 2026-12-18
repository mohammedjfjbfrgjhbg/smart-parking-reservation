import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import {
  addParkingImages,
  assertParkingOwner,
  createParkingWithFloors,
  emitParkingUpdated,
  findParkingOr404,
  getParkingDetail,
  getParkingLiveBoard,
  listParkings,
  removeParkingImage,
  setCoverParkingImage,
  setParkingLogo,
  syncParkingFloors,
} from '../services/parkingService.js';

export const list = asyncHandler(async (req, res) => {
  if ((req.query.includeInactive || req.query.mine) && req.user?.role !== 'admin') {
    throw new AppError('Accès réservé aux administrateurs.', 403, 'FORBIDDEN');
  }
  const query = { ...req.query };
  if (req.query.mine) {
    query.ownerId = req.user._id;
    query.includeInactive = true;
  }
  const parkings = await listParkings(query);
  res.status(200).json({ success: true, data: parkings });
});

export const getOne = asyncHandler(async (req, res) => {
  const lat = req.query.lat !== undefined ? Number(req.query.lat) : undefined;
  const lng = req.query.lng !== undefined ? Number(req.query.lng) : undefined;
  const userCoords = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  const parking = await getParkingDetail(req.params.id, userCoords);
  res.status(200).json({ success: true, data: parking });
});

export const getLiveBoard = asyncHandler(async (req, res) => {
  const parking = await findParkingOr404(req.params.id);
  assertParkingOwner(parking, req.user);
  const data = await getParkingLiveBoard(req.params.id);
  res.status(200).json({ success: true, data });
});

export const create = asyncHandler(async (req, res) => {
  const parking = await createParkingWithFloors({
    ...req.body,
    ownerId: req.user._id,
    ownerName: req.body.ownerName || req.user.name,
  });
  res.status(201).json({ success: true, message: 'Parking created.', data: parking });
});

export const update = asyncHandler(async (req, res) => {
  const parking = await findParkingOr404(req.params.id);
  assertParkingOwner(parking, req.user);
  Object.assign(parking, req.body);
  await parking.save();
  const detail = await emitParkingUpdated(parking._id);
  res.status(200).json({ success: true, message: 'Parking updated.', data: detail });
});

export const updateFloors = asyncHandler(async (req, res) => {
  const parking = await findParkingOr404(req.params.id);
  assertParkingOwner(parking, req.user);
  const detail = await syncParkingFloors(req.params.id, req.body.floors);
  res.status(200).json({ success: true, message: 'Floors & capacities updated.', data: detail });
});

export const uploadLogo = asyncHandler(async (req, res) => {
  const parking = await findParkingOr404(req.params.id);
  assertParkingOwner(parking, req.user);
  const detail = await setParkingLogo(req.params.id, req.file);
  res.status(200).json({ success: true, message: 'Parking logo updated.', data: detail });
});

export const uploadImages = asyncHandler(async (req, res) => {
  const parking = await findParkingOr404(req.params.id);
  assertParkingOwner(parking, req.user);
  const detail = await addParkingImages(req.params.id, req.files || [], req.body.caption);
  res.status(201).json({ success: true, message: 'Photos uploaded.', data: detail });
});

export const setCoverImage = asyncHandler(async (req, res) => {
  const parking = await findParkingOr404(req.params.id);
  assertParkingOwner(parking, req.user);
  const detail = await setCoverParkingImage(req.params.id, req.body.url);
  res.status(200).json({ success: true, message: 'Cover photo updated.', data: detail });
});

export const deleteImage = asyncHandler(async (req, res) => {
  const parking = await findParkingOr404(req.params.id);
  assertParkingOwner(parking, req.user);
  const detail = await removeParkingImage(req.params.id, req.body.url);
  res.status(200).json({ success: true, message: 'Photo removed.', data: detail });
});

export const deactivate = asyncHandler(async (req, res) => {
  const parking = await findParkingOr404(req.params.id);
  assertParkingOwner(parking, req.user);
  parking.isActive = false;
  await parking.save();
  await emitParkingUpdated(parking._id);
  res.status(200).json({
    success: true,
    message: 'Parking deactivated. Historical data is preserved.',
    data: parking,
  });
});

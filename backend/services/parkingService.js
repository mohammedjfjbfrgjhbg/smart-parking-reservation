import fs from 'node:fs/promises';
import path from 'node:path';
import Parking from '../models/Parking.js';
import ParkingSpot from '../models/ParkingSpot.js';
import Reservation from '../models/Reservation.js';
import { env } from '../config/env.js';
import { emitRealtime } from '../config/socket.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { calculateDistanceKm } from '../utils/geo.js';

export function formatShortParkingName(name = '') {
  const cleaned = String(name).replace(/^parking\s+/i, '').trim();
  return cleaned || name;
}

export function assertParkingOwner(parking, user) {
  if (!user || user.role !== 'admin') {
    throw new AppError('Accès réservé aux administrateurs.', 403, 'FORBIDDEN');
  }
  if (parking.ownerId) {
    if (parking.ownerId.toString() !== user._id.toString()) {
      throw new AppError("Vous n'avez accès qu'à votre propre parking.", 403, 'NOT_PARKING_OWNER');
    }
    return;
  }
  if (env.adminEmail && user.email !== env.adminEmail) {
    throw new AppError("Vous n'avez accès qu'à votre propre parking.", 403, 'NOT_PARKING_OWNER');
  }
}

export function formatSpotCode(floorNumber, index) {
  const prefix = floorNumber < 0 ? `B${Math.abs(floorNumber)}` : `F${floorNumber}`;
  return `${prefix}-${String(index).padStart(2, '0')}`;
}

export async function findParkingOr404(id) {
  const parking = await Parking.findById(id);
  if (!parking) {
    throw new AppError('Parking introuvable.', 404, 'PARKING_NOT_FOUND');
  }
  return parking;
}

/**
 * Builds the unified live parking summary used by REST endpoints and Socket.IO broadcasts.
 */
export function buildParkingSummary(parkingDoc, spots = [], userCoords = null) {
  const parking = parkingDoc.toObject ? parkingDoc.toObject() : parkingDoc;
  const id = parking._id.toString();

  const activeSpots = spots.filter((spot) => spot.isActive !== false);
  const byFloor = new Map();

  for (const spot of activeSpots) {
    const fNum = Number(spot.floor ?? 1);
    if (!byFloor.has(fNum)) {
      byFloor.set(fNum, { totalSpots: 0, freeSpots: 0, reservedSpots: 0, occupiedSpots: 0 });
    }
    const entry = byFloor.get(fNum);
    entry.totalSpots += 1;
    if (spot.status === 'free') entry.freeSpots += 1;
    else if (spot.status === 'reserved') entry.reservedSpots += 1;
    else if (spot.status === 'occupied') entry.occupiedSpots += 1;
  }

  const configuredFloors = Array.isArray(parking.floors) && parking.floors.length
    ? parking.floors
    : [...byFloor.keys()].sort((a, b) => a - b).map((n) => ({
        floorNumber: n,
        name: n < 0 ? `Basement ${Math.abs(n)}` : `Floor ${n}`,
        totalSpots: byFloor.get(n).totalSpots,
      }));

  const floors = configuredFloors
    .slice()
    .sort((a, b) => a.floorNumber - b.floorNumber)
    .map((cfg) => {
      const counts = byFloor.get(cfg.floorNumber) || {
        totalSpots: 0,
        freeSpots: 0,
        reservedSpots: 0,
        occupiedSpots: 0,
      };
      return {
        floorNumber: cfg.floorNumber,
        name: cfg.name,
        totalSpots: counts.totalSpots || cfg.totalSpots,
        vehicleType: cfg.vehicleType || 'both',
        freeSpots: counts.freeSpots,
        reservedSpots: counts.reservedSpots,
        occupiedSpots: counts.occupiedSpots,
        isFull: counts.freeSpots === 0,
      };
    });

  const totalSpots = activeSpots.length;
  const freeSpots = activeSpots.filter((s) => s.status === 'free').length;
  const reservedSpots = activeSpots.filter((s) => s.status === 'reserved').length;
  const occupiedSpots = activeSpots.filter((s) => s.status === 'occupied').length;
  const isFull = freeSpots === 0;

  const images = Array.isArray(parking.images) ? parking.images : [];
  const coverObj = images.find((img) => img.isCover) || images[0] || null;
  const distanceKm =
    userCoords && Number.isFinite(userCoords.lat) && Number.isFinite(userCoords.lng)
      ? calculateDistanceKm(userCoords.lat, userCoords.lng, parking.latitude, parking.longitude)
      : null;

  return {
    ...parking,
    id,
    shortName: formatShortParkingName(parking.name),
    logo: parking.logo || null,
    images,
    coverImage: coverObj?.url || null,
    floors,
    totalSpots,
    activeSpots: totalSpots,
    freeSpots,
    availableNow: freeSpots,
    reservedSpots,
    occupiedSpots,
    isFull,
    mapStatus: isFull ? 'red' : 'green',
    distanceKm,
  };
}

export async function emitParkingUpdated(parkingId) {
  const [parking, spots] = await Promise.all([
    Parking.findById(parkingId).lean(),
    ParkingSpot.find({ parkingId }).sort({ floor: 1, spotNumber: 1 }).lean(),
  ]);
  if (!parking) return null;
  const summary = buildParkingSummary(parking, spots);
  emitRealtime('parking:updated', { parking: summary });
  return summary;
}

export async function listParkings(query = {}) {
  const filter = {};
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: pattern }, { city: pattern }, { address: pattern }, { description: pattern }];
  }
  if (query.city) {
    filter.city = new RegExp(`^${escapeRegex(query.city)}$`, 'i');
  }
  if (!query.includeInactive) {
    filter.isActive = true;
  }
  if (query.ownerId) {
    filter.ownerId = query.ownerId;
  }

  const parkings = await Parking.find(filter).sort({ name: 1 }).lean();
  if (!parkings.length) return [];

  const ids = parkings.map((p) => p._id);
  const allSpots = await ParkingSpot.find({ parkingId: { $in: ids } }).lean();
  const spotsByParking = new Map();
  for (const spot of allSpots) {
    const key = spot.parkingId.toString();
    if (!spotsByParking.has(key)) spotsByParking.set(key, []);
    spotsByParking.get(key).push(spot);
  }

  const hasCoords = Number.isFinite(query.lat) && Number.isFinite(query.lng);
  const userCoords = hasCoords ? { lat: Number(query.lat), lng: Number(query.lng) } : null;

  let items = parkings.map((p) =>
    buildParkingSummary(p, spotsByParking.get(p._id.toString()) || [], userCoords),
  );

  if (query.availableOnly) {
    items = items.filter((item) => !item.isFull);
  }

  if (query.vehicleType && query.vehicleType !== 'all') {
    items = items.filter((item) => {
      const types = new Set((item.floors || []).map((f) => f.vehicleType || 'both'));
      if (query.vehicleType === 'cars') return types.has('cars') || types.has('both');
      if (query.vehicleType === 'motorcycles') return types.has('motorcycles') || types.has('both');
      if (query.vehicleType === 'both') return types.has('both') || (types.has('cars') && types.has('motorcycles'));
      return true;
    });
  }

  if (query.sort === 'nearest' && hasCoords) {
    items.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  } else if (query.sort === 'available') {
    items.sort((a, b) => b.freeSpots - a.freeSpots);
  } else {
    items.sort((a, b) => a.name.localeCompare(b.name));
  }

  return items;
}

export async function getParkingDetail(id, userCoords = null) {
  const parking = await findParkingOr404(id);
  const spots = await ParkingSpot.find({ parkingId: parking._id })
    .sort({ floor: 1, spotNumber: 1 })
    .lean();

  const summary = buildParkingSummary(parking, spots, userCoords);
  return {
    ...summary,
    spots: spots.map((s) => ({
      ...s,
      id: s._id.toString(),
    })),
  };
}

export async function getParkingLiveBoard(id) {
  const detail = await getParkingDetail(id);
  const activeReservations = await Reservation.find({
    parkingId: id,
    status: { $in: ['reserved', 'checked_in'] },
  })
    .sort({ reservedAt: 1 })
    .populate([
      { path: 'userId', select: 'name email' },
      { path: 'parkingSpotId', select: 'spotNumber floor status' },
    ])
    .lean();

  return {
    parking: detail,
    activeReservations: activeReservations.map((r) => ({
      id: r._id.toString(),
      referenceCode: r.referenceCode,
      floor: r.floor,
      status: r.status,
      reservedAt: r.reservedAt,
      checkedInAt: r.checkedInAt,
      estimatedArrivalMinutes: r.estimatedArrivalMinutes ?? 15,
      expiresAt: r.expiresAt || null,
      arrivalRadiusMeters: r.arrivalRadiusMeters ?? 10,
      lastDistanceMeters: r.lastDistanceMeters ?? null,
      arrivalVerified: Boolean(r.arrivalVerified),
      trafficExtensionsCount: r.trafficExtensionsCount ?? 0,
      user: r.userId
        ? { id: r.userId._id.toString(), name: r.userId.name, email: r.userId.email }
        : null,
      spot: r.parkingSpotId
        ? {
            id: r.parkingSpotId._id.toString(),
            spotNumber: r.parkingSpotId.spotNumber,
            floor: r.parkingSpotId.floor,
            status: r.parkingSpotId.status,
          }
        : null,
    })),
  };
}

/**
 * Generates or reconciles ParkingSpot documents to match `floors`.
 */
export async function syncParkingFloors(parkingId, floorsInput) {
  const parking = await findParkingOr404(parkingId);

  const uniqueFloorNumbers = new Set();
  const normalizedFloors = floorsInput.map((f) => {
    const num = Number(f.floorNumber);
    if (uniqueFloorNumbers.has(num)) {
      throw new AppError(`Duplicate floor number ${num}.`, 400, 'DUPLICATE_FLOOR');
    }
    uniqueFloorNumbers.add(num);
    return {
      floorNumber: num,
      name: f.name.trim(),
      totalSpots: Number(f.totalSpots),
      vehicleType: ['cars', 'motorcycles', 'both'].includes(f.vehicleType) ? f.vehicleType : 'both',
    };
  });

  const existingSpots = await ParkingSpot.find({ parkingId: parking._id }).sort({ spotNumber: 1 });
  const spotsByFloor = new Map();
  for (const spot of existingSpots) {
    if (!spotsByFloor.has(spot.floor)) spotsByFloor.set(spot.floor, []);
    spotsByFloor.get(spot.floor).push(spot);
  }

  // Prevent removing floors that still have active reservations/occupied spots
  for (const [floorNum, floorSpots] of spotsByFloor.entries()) {
    if (!uniqueFloorNumbers.has(floorNum)) {
      const busy = floorSpots.filter((s) => s.isActive && s.status !== 'free');
      if (busy.length > 0) {
        throw new AppError(
          `Cannot remove floor ${floorNum} while ${busy.length} spot(s) are reserved or occupied.`,
          409,
          'FLOOR_IN_USE',
        );
      }
      await ParkingSpot.updateMany(
        { parkingId: parking._id, floor: floorNum },
        { $set: { isActive: false } },
      );
    }
  }

  for (const cfg of normalizedFloors) {
    const floorSpots = spotsByFloor.get(cfg.floorNumber) || [];
    const activeFloorSpots = floorSpots.filter((s) => s.isActive);
    const busyCount = activeFloorSpots.filter((s) => s.status !== 'free').length;

    if (cfg.totalSpots < busyCount) {
      throw new AppError(
        `Floor "${cfg.name}" currently has ${busyCount} reserved/occupied spots; capacity cannot be lower than ${busyCount}.`,
        409,
        'FLOOR_CAPACITY_TOO_LOW',
      );
    }

    if (activeFloorSpots.length < cfg.totalSpots) {
      let needed = cfg.totalSpots - activeFloorSpots.length;

      // Re-activate previously deactivated free spots first
      const inactiveSpots = floorSpots.filter((s) => !s.isActive && s.status === 'free');
      for (const inactive of inactiveSpots) {
        if (needed <= 0) break;
        inactive.isActive = true;
        await inactive.save();
        needed -= 1;
      }

      // Create additional spots if still needed
      const existingCodes = new Set(existingSpots.map((s) => s.spotNumber));
      let idx = 1;
      const toInsert = [];
      while (needed > 0) {
        const code = formatSpotCode(cfg.floorNumber, idx);
        idx += 1;
        if (existingCodes.has(code)) continue;
        existingCodes.add(code);
        toInsert.push({
          parkingId: parking._id,
          spotNumber: code,
          floor: cfg.floorNumber,
          status: 'free',
          isActive: true,
        });
        needed -= 1;
      }
      if (toInsert.length) {
        await ParkingSpot.insertMany(toInsert);
      }
    } else if (activeFloorSpots.length > cfg.totalSpots) {
      let toDisable = activeFloorSpots.length - cfg.totalSpots;
      const freeCandidates = activeFloorSpots.filter((s) => s.status === 'free').reverse();
      for (const spot of freeCandidates) {
        if (toDisable <= 0) break;
        spot.isActive = false;
        await spot.save();
        toDisable -= 1;
      }
    }
  }

  parking.floors = normalizedFloors.sort((a, b) => a.floorNumber - b.floorNumber);
  await parking.save();

  await emitParkingUpdated(parking._id);
  return getParkingDetail(parking._id);
}

export async function createParkingWithFloors(payload) {
  const { floors, ...rest } = payload;
  if (rest.ownerId) {
    const alreadyOwns = await Parking.exists({ ownerId: rest.ownerId });
    if (alreadyOwns) {
      throw new AppError(
        "Vous gérez déjà un parking. Chaque administrateur ne peut gérer qu'un seul parking.",
        409,
        'PARKING_LIMIT_REACHED',
      );
    }
  }
  const parking = await Parking.create({
    ...rest,
    floors: floors && floors.length ? floors : [{ floorNumber: 1, name: 'Floor 1', totalSpots: 10, vehicleType: 'both' }],
  });
  return syncParkingFloors(parking._id, parking.floors);
}

export async function setParkingLogo(parkingId, file) {
  const parking = await findParkingOr404(parkingId);
  if (!file) {
    throw new AppError('Veuillez sélectionner un logo.', 400, 'NO_FILE');
  }
  const previousLogo = parking.logo;
  parking.logo = `/uploads/parkings/${file.filename}`;
  await parking.save();

  if (previousLogo && previousLogo.startsWith('/uploads/parkings/')) {
    await fs.unlink(path.resolve(previousLogo.slice(1))).catch(() => {});
  }

  await emitParkingUpdated(parking._id);
  return getParkingDetail(parking._id);
}

export async function addParkingImages(parkingId, files = [], caption = '') {
  const parking = await findParkingOr404(parkingId);
  if (!files.length) {
    throw new AppError('Please select at least one image to upload.', 400, 'NO_FILES');
  }

  const hasCover = parking.images.some((img) => img.isCover);
  const newEntries = files.map((file, index) => ({
    url: `/uploads/parkings/${file.filename}`,
    caption: caption || '',
    isCover: !hasCover && index === 0,
  }));

  parking.images.push(...newEntries);
  await parking.save();
  await emitParkingUpdated(parking._id);
  return getParkingDetail(parking._id);
}

export async function setCoverParkingImage(parkingId, url) {
  const parking = await findParkingOr404(parkingId);
  let found = false;
  parking.images = parking.images.map((img) => {
    const match = img.url === url;
    if (match) found = true;
    return { ...img.toObject(), isCover: match };
  });
  if (!found) {
    throw new AppError('Image introuvable pour ce parking.', 404, 'IMAGE_NOT_FOUND');
  }
  await parking.save();
  await emitParkingUpdated(parking._id);
  return getParkingDetail(parking._id);
}

export async function removeParkingImage(parkingId, url) {
  const parking = await findParkingOr404(parkingId);
  const before = parking.images.length;
  parking.images = parking.images.filter((img) => img.url !== url);
  if (parking.images.length === before) {
    throw new AppError('Image introuvable.', 404, 'IMAGE_NOT_FOUND');
  }
  if (parking.images.length > 0 && !parking.images.some((img) => img.isCover)) {
    parking.images[0].isCover = true;
  }
  await parking.save();

  // Remove local file if stored under /uploads/parkings/
  if (url.startsWith('/uploads/parkings/')) {
    const filePath = path.resolve(url.slice(1));
    await fs.unlink(filePath).catch(() => {});
  }

  await emitParkingUpdated(parking._id);
  return getParkingDetail(parking._id);
}

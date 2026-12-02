import { DateTime } from 'luxon';
import Parking from '../models/Parking.js';
import ParkingSpot from '../models/ParkingSpot.js';
import Reservation from '../models/Reservation.js';
import User from '../models/User.js';
import { dayBounds, todayInZone, DEFAULT_TIMEZONE } from '../utils/time.js';
import { syncCompletedReservations } from './reservationService.js';

function roundRate(numerator, denominator) {
  if (!denominator || denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

export async function getStatistics({ date, parkingId } = {}) {
  await syncCompletedReservations();

  const selectedDate = date || todayInZone(DEFAULT_TIMEZONE);
  const { startUtc, endUtc } = dayBounds(selectedDate, DEFAULT_TIMEZONE);
  const parkingFilter = parkingId ? { _id: parkingId } : {};

  const [parkings, spots, userCount, statusGroups] = await Promise.all([
    Parking.find(parkingFilter).select('name city isActive').lean(),
    ParkingSpot.find(parkingId ? { parkingId, isActive: true } : { isActive: true })
      .select('parkingId')
      .lean(),
    User.countDocuments(),
    Reservation.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const parkingIds = parkings.map((parking) => parking._id.toString());
  const spotIds = new Set(spots.map((spot) => spot._id.toString()));

  const periodReservations = await Reservation.find({
    status: { $in: ['confirmed', 'completed'] },
    startAt: { $lt: endUtc.toJSDate() },
    endAt: { $gt: startUtc.toJSDate() },
  })
    .select('parkingSpotId parkingId status startAt endAt')
    .populate({ path: 'parkingSpotId', select: 'parkingId' })
    .lean();

  const relevantReservations = periodReservations.filter((reservation) => {
    const spotParkingId = reservation.parkingSpotId?.parkingId?.toString();
    if (!spotParkingId) return false;
    if (parkingId) return spotParkingId === parkingId.toString();
    return parkingIds.includes(spotParkingId);
  });

  const reservedSpotIds = new Set(
    relevantReservations.map((reservation) => reservation.parkingSpotId._id.toString()),
  );

  const spotsByParking = new Map();
  for (const spot of spots) {
    const key = spot.parkingId.toString();
    spotsByParking.set(key, (spotsByParking.get(key) || 0) + 1);
  }
  const reservedByParking = new Map();
  for (const reservation of relevantReservations) {
    const key = reservation.parkingSpotId.parkingId.toString();
    reservedByParking.set(key, (reservedByParking.get(key) || 0) + 1);
  }

  const perParking = parkings.map((parking) => {
    const key = parking._id.toString();
    const totalSpots = spotsByParking.get(key) || 0;
    const reservedSpots = reservedByParking.get(key) || 0;
    return {
      id: key,
      name: parking.name,
      city: parking.city,
      isActive: parking.isActive,
      totalSpots,
      reservedSpots,
      availableSpots: Math.max(0, totalSpots - reservedSpots),
      rate: roundRate(reservedSpots, totalSpots),
    };
  });

  const daily = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = DateTime.fromISO(selectedDate, { zone: DEFAULT_TIMEZONE }).minus({ days: offset });
    const dayStart = day.startOf('day').toUTC().toJSDate();
    const dayEnd = day.plus({ days: 1 }).startOf('day').toUTC().toJSDate();
    const filter = {
      status: { $in: ['confirmed', 'completed'] },
      startAt: { $gte: dayStart, $lt: dayEnd },
    };
    if (parkingId && spotIds.size) {
      filter.parkingSpotId = { $in: [...spotIds] };
    }
    const count = await Reservation.countDocuments(filter);
    daily.push({
      date: day.toFormat('yyyy-MM-dd'),
      label: day.setLocale('fr').toFormat('ccc d L'),
      reservations: count,
    });
  }

  const [totalReservations, activeReservations, todayReservations, recentRaw] = await Promise.all([
    Reservation.countDocuments(),
    Reservation.countDocuments({ status: 'confirmed', endAt: { $gt: new Date() } }),
    Reservation.countDocuments({
      status: { $in: ['confirmed', 'completed'] },
      startAt: { $gte: startUtc.toJSDate(), $lt: endUtc.toJSDate() },
      ...(parkingId && spotIds.size ? { parkingSpotId: { $in: [...spotIds] } } : {}),
    }),
    Reservation.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate([
        { path: 'userId', select: 'name email' },
        { path: 'parkingSpotId', populate: { path: 'parkingId', select: 'name city' } },
      ])
      .lean(),
  ]);

  const statusBreakdown = [
    'confirmed',
    'cancelled',
    'completed',
  ].map((status) => ({
    status,
    count: statusGroups.find((group) => group._id === status)?.count || 0,
  }));

  const totalActiveSpots = spots.length;
  const reservedSpots = reservedSpotIds.size;

  return {
    period: { date: selectedDate, startAt: startUtc.toISO(), endAt: endUtc.toISO() },
    totals: {
      parkings: parkings.length,
      activeParkings: parkings.filter((parking) => parking.isActive).length,
      spots: await ParkingSpot.countDocuments(parkingId ? { parkingId } : {}),
      activeSpots: totalActiveSpots,
      users: userCount,
      reservations: totalReservations,
      activeReservations,
      todayReservations,
    },
    occupancy: {
      reservedSpots,
      availableSpots: Math.max(0, totalActiveSpots - reservedSpots),
      totalSpots: totalActiveSpots,
      rate: roundRate(reservedSpots, totalActiveSpots),
    },
    perParking,
    daily,
    statusBreakdown,
    recent: recentRaw.map((reservation) => ({
      id: reservation._id.toString(),
      user: reservation.userId?.name || 'Utilisateur supprimé',
      spot: reservation.parkingSpotId?.spotNumber || '—',
      parking: reservation.parkingSpotId?.parkingId?.name || 'Parking supprimé',
      startAt: reservation.startAt,
      status: reservation.status,
    })),
  };
}

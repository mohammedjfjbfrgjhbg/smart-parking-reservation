import { DateTime } from 'luxon';
import Parking from '../models/Parking.js';
import ParkingSpot from '../models/ParkingSpot.js';
import Reservation from '../models/Reservation.js';
import User from '../models/User.js';
import { dayBounds, todayInZone, DEFAULT_TIMEZONE } from '../utils/time.js';
import { serializeReservation, POPULATE_RESERVATION } from './reservationService.js';

function roundRate(numerator, denominator) {
  if (!denominator || denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

export async function getStatistics({ date, parkingId, ownerId } = {}) {
  const selectedDate = date || todayInZone(DEFAULT_TIMEZONE);
  const { startUtc, endUtc } = dayBounds(selectedDate, DEFAULT_TIMEZONE);
  const parkingFilter = {};
  if (ownerId) parkingFilter.ownerId = ownerId;
  if (parkingId) parkingFilter._id = parkingId;

  const parkings = await Parking.find(parkingFilter).select('name city isActive').lean();
  const ownedIds = parkings.map((p) => p._id);
  const scopedMatch = parkingId ? { parkingId } : { parkingId: { $in: ownedIds } };

  const [spots, userCount, statusGroups] = await Promise.all([
    ParkingSpot.find({ ...scopedMatch, isActive: true }).select('parkingId status').lean(),
    User.countDocuments(),
    Reservation.aggregate([
      { $match: scopedMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const spotsByParking = new Map();
  for (const spot of spots) {
    const key = spot.parkingId.toString();
    if (!spotsByParking.has(key)) {
      spotsByParking.set(key, { total: 0, free: 0, reserved: 0, occupied: 0 });
    }
    const entry = spotsByParking.get(key);
    entry.total += 1;
    if (spot.status === 'free') entry.free += 1;
    else if (spot.status === 'reserved') entry.reserved += 1;
    else if (spot.status === 'occupied') entry.occupied += 1;
  }

  const perParking = parkings.map((parking) => {
    const key = parking._id.toString();
    const counts = spotsByParking.get(key) || { total: 0, free: 0, reserved: 0, occupied: 0 };
    const busy = counts.reserved + counts.occupied;
    return {
      id: key,
      name: parking.name,
      city: parking.city,
      isActive: parking.isActive,
      totalSpots: counts.total,
      freeSpots: counts.free,
      reservedSpots: counts.reserved,
      occupiedSpots: counts.occupied,
      reservedOrOccupied: busy,
      availableSpots: counts.free,
      rate: roundRate(busy, counts.total),
    };
  });

  const daily = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = DateTime.fromISO(selectedDate, { zone: DEFAULT_TIMEZONE }).minus({ days: offset });
    const dayStart = day.startOf('day').toUTC().toJSDate();
    const dayEnd = day.plus({ days: 1 }).startOf('day').toUTC().toJSDate();
    const filter = {
      reservedAt: { $gte: dayStart, $lt: dayEnd },
      ...scopedMatch,
    };
    const count = await Reservation.countDocuments(filter);
    daily.push({
      date: day.toFormat('yyyy-MM-dd'),
      label: day.setLocale('en').toFormat('ccc d L'),
      reservations: count,
    });
  }

  const [totalReservations, activeReservations, todayReservations, recentRaw, revenueTotalAgg, revenueTodayAgg] =
    await Promise.all([
      Reservation.countDocuments(scopedMatch),
      Reservation.countDocuments({
        status: { $in: ['reserved', 'checked_in'] },
        ...scopedMatch,
      }),
      Reservation.countDocuments({
        reservedAt: { $gte: startUtc.toJSDate(), $lt: endUtc.toJSDate() },
        ...scopedMatch,
      }),
      Reservation.find(scopedMatch)
        .sort({ reservedAt: -1 })
        .limit(6)
        .populate(POPULATE_RESERVATION)
        .lean(),
      Reservation.aggregate([
        { $match: { ...scopedMatch, status: 'completed' } },
        { $group: { _id: null, total: { $sum: '$totalAmountMad' } } },
      ]),
      Reservation.aggregate([
        {
          $match: {
            ...scopedMatch,
            status: 'completed',
            completedAt: { $gte: startUtc.toJSDate(), $lt: endUtc.toJSDate() },
          },
        },
        { $group: { _id: null, total: { $sum: '$totalAmountMad' } } },
      ]),
    ]);

  const totalRevenueMad = revenueTotalAgg?.[0]?.total || 0;
  const todayRevenueMad = revenueTodayAgg?.[0]?.total || 0;

  const statusMap = new Map(statusGroups.map((g) => [g._id, g.count]));
  const statusBreakdown = ['reserved', 'checked_in', 'completed', 'cancelled'].map((status) => ({
    status,
    count: statusMap.get(status) || 0,
  }));

  const totalActiveSpots = spots.length;
  const totalFreeSpots = spots.filter((s) => s.status === 'free').length;
  const totalBusySpots = totalActiveSpots - totalFreeSpots;

  return {
    date: selectedDate,
    summary: {
      totalParkings: parkings.length,
      activeParkings: parkings.filter((p) => p.isActive).length,
      totalSpots: totalActiveSpots,
      freeSpots: totalFreeSpots,
      busySpots: totalBusySpots,
      totalUsers: userCount,
      totalReservations,
      activeReservations,
      todayReservations,
      todayRevenueMad,
      totalRevenueMad,
      occupancyRate: roundRate(totalBusySpots, totalActiveSpots),
    },
    perParking,
    daily,
    statusBreakdown,
    recentReservations: recentRaw.map(serializeReservation),
  };
}

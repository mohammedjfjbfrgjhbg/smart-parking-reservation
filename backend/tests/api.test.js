import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import supertest from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/smart_parking_test';
process.env.JWT_SECRET = 'test-only-secret-with-more-than-thirty-two-characters';
process.env.CLIENT_URL = 'http://localhost:5173';

const mongoose = (await import('mongoose')).default;
const { default: app } = await import('../app.js');
const { connectDB, disconnectDB } = await import('../config/db.js');
const User = (await import('../models/User.js')).default;
const Parking = (await import('../models/Parking.js')).default;
const ParkingSpot = (await import('../models/ParkingSpot.js')).default;
const Reservation = (await import('../models/Reservation.js')).default;
const { createParkingWithFloors } = await import('../services/parkingService.js');

const request = supertest(app);
const PASSWORD = 'Test1234!';
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

let adminToken;
let fullAdminToken;
let userAToken;
let userBToken;
let mainParking;
let fullParking;

async function login(email, password = PASSWORD) {
  const response = await request.post('/api/auth/login').send({ email, password });
  assert.equal(response.status, 200, response.body.message);
  return response.body.data.token;
}

before(async () => {
  await connectDB();
  assert.ok(
    /test/i.test(mongoose.connection.name),
    `La base de test doit contenir "test" (reçu: ${mongoose.connection.name})`,
  );
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await Promise.all([
    User.syncIndexes(),
    Parking.syncIndexes(),
    ParkingSpot.syncIndexes(),
    Reservation.syncIndexes(),
  ]);

  const adminUser = await User.create({
    name: 'Admin Test',
    email: 'admin.test@example.com',
    password: PASSWORD,
    role: 'admin',
  });
  const secondAdminUser = await User.create({
    name: 'Admin Habous',
    email: 'admin2.test@example.com',
    password: PASSWORD,
    role: 'admin',
  });
  await User.create({ name: 'Alice Martin', email: 'alice@example.com', password: PASSWORD, role: 'user' });
  await User.create({ name: 'Bob Diallo', email: 'bob@example.com', password: PASSWORD, role: 'user' });

  mainParking = await createParkingWithFloors({
    ownerId: adminUser._id,
    name: 'Central Casablanca Test',
    description: 'Central test garage',
    address: 'Place des Nations Unies',
    city: 'Casablanca',
    latitude: 33.5928,
    longitude: -7.6192,
    pricePerHour: 10,
    floors: [
      { floorNumber: 1, name: 'Floor 1', totalSpots: 2 },
      { floorNumber: 2, name: 'Floor 2', totalSpots: 2 },
    ],
  });

  fullParking = await createParkingWithFloors({
    ownerId: secondAdminUser._id,
    name: 'Full Garage Test',
    description: 'Single spot test garage',
    address: 'Habous Casablanca',
    city: 'Casablanca',
    latitude: 33.5789,
    longitude: -7.6042,
    pricePerHour: 8,
    floors: [{ floorNumber: 1, name: 'Floor 1', totalSpots: 1 }],
  });

  await ParkingSpot.updateMany({ parkingId: fullParking.id }, { $set: { status: 'occupied' } });

  [adminToken, fullAdminToken, userAToken, userBToken] = await Promise.all([
    login('admin.test@example.com'),
    login('admin2.test@example.com'),
    login('alice@example.com'),
    login('bob@example.com'),
  ]);
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

test('GET /api/parkings returns green/red mapStatus, floor counts, and calculated distance', async () => {
  const res = await request.get('/api/parkings?lat=33.5928&lng=-7.6192&sort=nearest');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 2);

  const first = res.body.data[0];
  assert.equal(first.name, 'Central Casablanca Test');
  assert.equal(first.distanceKm, 0);
  assert.equal(first.mapStatus, 'green');
  assert.equal(first.freeSpots, 4);
  assert.equal(first.floors.length, 2);

  const second = res.body.data[1];
  assert.equal(second.name, 'Full Garage Test');
  assert.equal(second.mapStatus, 'red');
  assert.equal(second.isFull, true);
  assert.equal(second.freeSpots, 0);
  assert.ok(second.distanceKm > 0);
});

test('Instant floor booking works with no approval or time slots and blocks when parking is full', async () => {
  // User A books Floor 1 on Central
  const bookA = await request
    .post('/api/reservations')
    .set(bearer(userAToken))
    .send({ parkingId: mainParking.id, floor: 1 });
  assert.equal(bookA.status, 201, bookA.body.message);
  assert.equal(bookA.body.data.reservation.status, 'reserved');
  assert.equal(bookA.body.data.reservation.floor, 1);
  assert.ok(bookA.body.data.reservation.referenceCode.startsWith('SP-'));

  // User A cannot hold 2 active reservations simultaneously
  const bookA2 = await request
    .post('/api/reservations')
    .set(bearer(userAToken))
    .send({ parkingId: mainParking.id, floor: 1 });
  assert.equal(bookA2.status, 409);
  assert.equal(bookA2.body.code, 'ACTIVE_RESERVATION_EXISTS');

  // User B books Floor 1 (second and last spot on Floor 1)
  const bookB = await request
    .post('/api/reservations')
    .set(bearer(userBToken))
    .send({ parkingId: mainParking.id, floor: 1 });
  assert.equal(bookB.status, 201);

  // User C tries to book Floor 1 -> FLOOR_FULL
  await User.create({ name: 'Carole', email: 'carole@example.com', password: PASSWORD, role: 'user' });
  const caroleToken = await login('carole@example.com');
  const bookC = await request
    .post('/api/reservations')
    .set(bearer(caroleToken))
    .send({ parkingId: mainParking.id, floor: 1 });
  assert.equal(bookC.status, 409);
  assert.equal(bookC.body.code, 'FLOOR_FULL');

  // Trying to book Full Garage -> PARKING_FULL
  const bookFull = await request
    .post('/api/reservations')
    .set(bearer(caroleToken))
    .send({ parkingId: fullParking.id, floor: 1 });
  assert.equal(bookFull.status, 409);
  assert.equal(bookFull.body.code, 'PARKING_FULL');
});

test('Admin lifecycle: check-in -> reassign spot -> check-out frees spot and updates parking', async () => {
  const book = await request
    .post('/api/reservations')
    .set(bearer(userAToken))
    .send({ parkingId: mainParking.id, floor: 1 });
  assert.equal(book.status, 201);
  const resId = book.body.data.reservation.id;

  // Driver cannot cancel once checked in; first test admin check-in
  const checkIn = await request
    .patch(`/api/reservations/${resId}/check-in`)
    .set(bearer(adminToken));
  assert.equal(checkIn.status, 200);
  assert.equal(checkIn.body.data.reservation.status, 'checked_in');
  assert.equal(checkIn.body.data.reservation.spot.status, 'occupied');

  // Owner cannot cancel after check-in
  const cancelAfter = await request
    .patch(`/api/reservations/${resId}/cancel`)
    .set(bearer(userAToken));
  assert.equal(cancelAfter.status, 409);
  assert.equal(cancelAfter.body.code, 'ALREADY_CHECKED_IN');

  // Admin reassigns driver to a free spot on Floor 2
  const detail = await request.get(`/api/parkings/${mainParking.id}`);
  const floor2FreeSpot = detail.body.data.spots.find((s) => s.floor === 2 && s.status === 'free');
  assert.ok(floor2FreeSpot);

  const reassign = await request
    .patch(`/api/reservations/${resId}/reassign`)
    .set(bearer(adminToken))
    .send({ spotId: floor2FreeSpot.id });
  assert.equal(reassign.status, 200);
  assert.equal(reassign.body.data.reservation.floor, 2);
  assert.equal(reassign.body.data.reservation.spot.id, floor2FreeSpot.id);

  // Admin checks out driver -> spot returns to free
  const checkOut = await request
    .patch(`/api/reservations/${resId}/check-out`)
    .set(bearer(adminToken));
  assert.equal(checkOut.status, 200);
  assert.equal(checkOut.body.data.reservation.status, 'completed');

  const afterDetail = await request.get(`/api/parkings/${mainParking.id}`);
  assert.equal(afterDetail.body.data.freeSpots, 4);
  assert.equal(afterDetail.body.data.mapStatus, 'green');
});

test('Admin can update floor capacities and manually toggle spot status (red -> green)', async () => {
  // Update Central floors to 15 spots on Floor 1 and 20 spots on Floor 2
  const floorUpdate = await request
    .put(`/api/parkings/${mainParking.id}/floors`)
    .set(bearer(adminToken))
    .send({
      floors: [
        { floorNumber: 1, name: 'Floor 1', totalSpots: 15 },
        { floorNumber: 2, name: 'Floor 2', totalSpots: 20 },
      ],
    });
  assert.equal(floorUpdate.status, 200);
  assert.equal(floorUpdate.body.data.totalSpots, 35);
  assert.equal(floorUpdate.body.data.freeSpots, 35);

  // Free the single occupied spot on Full Garage -> turns green automatically
  const fullDetail = await request.get(`/api/parkings/${fullParking.id}`);
  assert.equal(fullDetail.body.data.mapStatus, 'red');
  const occupiedSpot = fullDetail.body.data.spots[0];

  const freeRes = await request
    .patch(`/api/spots/${occupiedSpot.id}/status`)
    .set(bearer(fullAdminToken))
    .send({ status: 'free' });
  assert.equal(freeRes.status, 200);

  const afterFull = await request.get(`/api/parkings/${fullParking.id}`);
  assert.equal(afterFull.body.data.mapStatus, 'green');
  assert.equal(afterFull.body.data.freeSpots, 1);
});

test('User can cancel reservation before check-in and statistics reflect live counts', async () => {
  const book = await request
    .post('/api/reservations')
    .set(bearer(userAToken))
    .send({ parkingId: mainParking.id, floor: 1 });
  const resId = book.body.data.reservation.id;

  const cancel = await request
    .patch(`/api/reservations/${resId}/cancel`)
    .set(bearer(userAToken));
  assert.equal(cancel.status, 200);
  assert.equal(cancel.body.data.reservation.status, 'cancelled');

  const stats = await request.get('/api/statistics').set(bearer(adminToken));
  assert.equal(stats.status, 200);
  assert.equal(stats.body.data.summary.totalParkings, 1);
  assert.equal(stats.body.data.summary.activeReservations, 0);
});

test('Regular user can switch to Admin Parking with floors and vehicleType via /api/profile/become-admin', async () => {
  const res = await request
    .post('/api/profile/become-admin')
    .set(bearer(userAToken))
    .field('ownerName', 'Alice Martin')
    .field('name', 'Parking Sbata')
    .field('phone', '+212 6 12 34 56 78')
    .field('address', 'Sbata, Casablanca')
    .field('latitude', '33.5567')
    .field('longitude', '-7.5725')
    .field(
      'floors',
      JSON.stringify([
        { floorNumber: 1, name: 'Étage 1', totalSpots: 40, vehicleType: 'cars' },
        { floorNumber: 2, name: 'Étage 2', totalSpots: 20, vehicleType: 'motorcycles' },
      ]),
    );

  assert.equal(res.status, 201, res.body.message);
  assert.equal(res.body.data.user.role, 'admin');
  assert.ok(res.body.data.token);
  assert.equal(res.body.data.parking.shortName, 'Sbata');
  assert.equal(res.body.data.parking.totalSpots, 60);
  assert.equal(res.body.data.parking.floors[0].vehicleType, 'cars');
  assert.equal(res.body.data.parking.floors[1].vehicleType, 'motorcycles');

  const aliceToken = res.body.data.token;

  // Alice only sees her own parking in Admin list (?mine=true)
  const myParkings = await request.get('/api/parkings?mine=true').set(bearer(aliceToken));
  assert.equal(myParkings.status, 200);
  assert.equal(myParkings.body.data.length, 1);
  assert.equal(myParkings.body.data[0].name, 'Parking Sbata');

  // Alice's statistics only include her own parking (1 parking, 60 spots)
  const adminStats = await request.get('/api/statistics').set(bearer(aliceToken));
  assert.equal(adminStats.status, 200);
  assert.equal(adminStats.body.data.summary.totalParkings, 1);
  assert.equal(adminStats.body.data.summary.totalSpots, 60);

  // Alice cannot access or modify admin.test's mainParking -> 403 NOT_PARKING_OWNER
  const forbiddenLive = await request
    .get(`/api/parkings/${mainParking.id}/live`)
    .set(bearer(aliceToken));
  assert.equal(forbiddenLive.status, 403);
  assert.equal(forbiddenLive.body.code, 'NOT_PARKING_OWNER');

  // Alice CANNOT create a second parking (1 Admin = 1 Parking strictly enforced)
  const secondParkingAttempt = await request
    .post('/api/parkings')
    .set(bearer(aliceToken))
    .send({
      name: 'Second Illegal Parking',
      address: 'Maarif, Casablanca',
      city: 'Casablanca',
      latitude: 33.58,
      longitude: -7.63,
      pricePerHour: 10,
      floors: [{ floorNumber: 1, name: 'Floor 1', totalSpots: 10 }],
    });
  assert.equal(secondParkingAttempt.status, 409);
  assert.equal(secondParkingAttempt.body.code, 'PARKING_LIMIT_REACHED');
});

test('Smart GPS reservation: +15m traffic extension, auto-accept at <= 15m, and auto-reject when still far (> 15m)', async () => {
  // 1) Alice reserves from ~250m away
  const bookA = await request
    .post('/api/reservations')
    .set(bearer(userAToken))
    .send({
      parkingId: mainParking.id,
      floor: 1,
      userLat: 33.5928 + 0.00225,
      userLng: -7.6192,
      etaMinutes: 15,
    });
  assert.equal(bookA.status, 201, bookA.body.message);
  const resA = bookA.body.data.reservation;
  assert.equal(resA.arrivalRadiusMeters, 15);
  assert.equal(resA.estimatedArrivalMinutes, 15);
  assert.ok(resA.expiresAt);
  assert.ok(resA.lastDistanceMeters >= 200);

  // 2) Traffic jam -> +15 min extension
  const trafficPing = await request
    .post(`/api/reservations/${resA.id}/gps-ping`)
    .set(bearer(userAToken))
    .send({
      lat: 33.5928 + 0.0015,
      lng: -7.6192,
      trafficDelay: true,
    });
  assert.equal(trafficPing.status, 200);
  assert.equal(trafficPing.body.data.action, 'traffic_extended');
  assert.equal(trafficPing.body.data.reservation.trafficExtensionsCount, 1);
  assert.equal(trafficPing.body.data.reservation.estimatedArrivalMinutes, 30);

  // 3) Alice arrives at ~6m (<= 10m) before deadline -> AUTO-ACCEPTED!
  const arrivePing = await request
    .post(`/api/reservations/${resA.id}/gps-ping`)
    .set(bearer(userAToken))
    .send({
      lat: 33.5928 + 0.000054,
      lng: -7.6192,
    });
  assert.equal(arrivePing.status, 200);
  assert.equal(arrivePing.body.data.action, 'auto_accepted');
  assert.ok(arrivePing.body.data.distanceMeters <= 10);
  assert.equal(arrivePing.body.data.reservation.status, 'checked_in');
  assert.equal(arrivePing.body.data.reservation.arrivalVerified, true);
  assert.equal(arrivePing.body.data.reservation.spot.status, 'occupied');

  // 4) Bob reserves Floor 1, deadline expires while Bob is still ~250m away -> AUTO-REJECTED & spot freed!
  const bookB = await request
    .post('/api/reservations')
    .set(bearer(userBToken))
    .send({
      parkingId: mainParking.id,
      floor: 1,
      userLat: 33.5928 + 0.00225,
      userLng: -7.6192,
      etaMinutes: 15,
    });
  assert.equal(bookB.status, 201);
  const resB = bookB.body.data.reservation;

  const rejectPing = await request
    .post(`/api/reservations/${resB.id}/gps-ping`)
    .set(bearer(userBToken))
    .send({
      lat: 33.5928 + 0.00225,
      lng: -7.6192,
      forceEvaluateExpiry: true,
    });
  assert.equal(rejectPing.status, 200);
  assert.equal(rejectPing.body.data.action, 'auto_rejected');
  assert.ok(rejectPing.body.data.distanceMeters >= 200);
  assert.equal(rejectPing.body.data.reservation.status, 'cancelled');
  assert.equal(rejectPing.body.data.reservation.cancelReason, 'gps_no_show_expired');
  assert.equal(rejectPing.body.data.reservation.spot.status, 'free');
});

test('Admin QR Code Scan: 1st scan checks in, 2nd scan checks out with MAD billing & revenue stats', async () => {
  const book = await request
    .post('/api/reservations')
    .set(bearer(userAToken))
    .send({ parkingId: mainParking.id, floor: 1 });
  assert.equal(book.status, 201);
  const { referenceCode } = book.body.data.reservation;

  // Another parking's admin CANNOT scan mainParking's QR -> 403 NOT_PARKING_OWNER
  const wrongAdminScan = await request
    .post('/api/reservations/scan')
    .set(bearer(fullAdminToken))
    .send({ code: JSON.stringify({ ref: referenceCode, pid: mainParking.id }) });
  assert.equal(wrongAdminScan.status, 403);
  assert.equal(wrongAdminScan.body.code, 'NOT_PARKING_OWNER');

  // 1st scan by owner Admin -> Entry Check-In (occupied)
  const scanIn = await request
    .post('/api/reservations/scan')
    .set(bearer(adminToken))
    .send({ code: JSON.stringify({ ref: referenceCode, pid: mainParking.id }) });
  assert.equal(scanIn.status, 200, scanIn.body.message);
  assert.equal(scanIn.body.data.action, 'checked_in');
  assert.equal(scanIn.body.data.reservation.status, 'checked_in');
  assert.equal(scanIn.body.data.reservation.spot.status, 'occupied');

  // 2nd scan by owner Admin -> Exit Check-Out + automatic billing (10 MAD/hr -> 10 MAD minimum 1h)
  const scanOut = await request
    .post('/api/reservations/scan')
    .set(bearer(adminToken))
    .send({ code: referenceCode });
  assert.equal(scanOut.status, 200, scanOut.body.message);
  assert.equal(scanOut.body.data.action, 'checked_out');
  assert.equal(scanOut.body.data.reservation.status, 'completed');
  assert.equal(scanOut.body.data.reservation.spot.status, 'free');
  assert.ok(scanOut.body.data.reservation.durationMinutes >= 1);
  assert.equal(scanOut.body.data.reservation.totalAmountMad, 10);

  // Admin statistics reflect live MAD revenue
  const stats = await request.get('/api/statistics').set(bearer(adminToken));
  assert.equal(stats.status, 200);
  assert.equal(stats.body.data.summary.todayRevenueMad, 10);
  assert.equal(stats.body.data.summary.totalRevenueMad, 10);

  // 3rd scan on completed pass -> 409 QR_PASS_INACTIVE
  const scanAgain = await request
    .post('/api/reservations/scan')
    .set(bearer(adminToken))
    .send({ code: referenceCode });
  assert.equal(scanAgain.status, 409);
  assert.equal(scanAgain.body.code, 'QR_PASS_INACTIVE');
});

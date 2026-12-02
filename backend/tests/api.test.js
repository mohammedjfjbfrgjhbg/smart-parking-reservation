import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import supertest from 'supertest';
import { DateTime } from 'luxon';

// ⚠️ Les variables doivent être définies AVANT l'import dynamique de l'app.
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

const request = supertest(app);
const PASSWORD = 'Test1234!';
const TZ = 'Africa/Casablanca';
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

let admin;
let userA;
let userB;
let parking;
let otherParking;
let spots;
let otherSpots;
let adminToken;
let userAToken;
let userBToken;

function slotAt({ daysAhead = 2, hour = 9 } = {}) {
  const local = DateTime.now()
    .setZone(TZ)
    .plus({ days: daysAhead })
    .set({ hour, minute: 0, second: 0, millisecond: 0 });
  return {
    date: local.toFormat('yyyy-MM-dd'),
    startTime: local.toFormat('HH:mm'),
    startAt: local.toUTC().toISO(),
    endAt: local.plus({ hours: 1 }).toUTC().toISO(),
  };
}

async function login(email, password = PASSWORD) {
  const response = await request.post('/api/auth/login').send({ email, password });
  assert.equal(response.status, 200, response.body.message);
  return response.body.data.token;
}

async function createUser(name, email, role = 'user') {
  return User.create({ name, email, password: PASSWORD, role });
}

async function book(token, parkingSpotId, slot = slotAt()) {
  return request
    .post('/api/reservations')
    .set(bearer(token))
    .send({ parkingSpotId, date: slot.date, startTime: slot.startTime });
}

async function syncIndexes() {
  await Promise.all([
    User.syncIndexes(),
    Parking.syncIndexes(),
    ParkingSpot.syncIndexes(),
    Reservation.syncIndexes(),
  ]);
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
  await syncIndexes();

  admin = await createUser('Admin Test', 'admin.test@example.com', 'admin');
  userA = await createUser('Alice Martin', 'alice@example.com');
  userB = await createUser('Bob Diallo', 'bob@example.com');

  parking = await Parking.create({
    name: 'Parking Test Principal',
    description: 'Parking de test',
    address: '1 rue de Test',
    city: 'Casablanca',
    latitude: 33.59,
    longitude: -7.6,
    openingTime: '08:00',
    closingTime: '18:00',
    timezone: TZ,
    isActive: true,
  });

  otherParking = await Parking.create({
    name: 'Parking Test Secondaire',
    description: 'Second parking de test',
    address: '2 rue de Test',
    city: 'Rabat',
    latitude: 34.02,
    longitude: -6.84,
    openingTime: '08:00',
    closingTime: '18:00',
    timezone: TZ,
    isActive: true,
  });

  spots = await ParkingSpot.insertMany(
    [
      ['A01', 1, true],
      ['A02', 1, true],
      ['A03', 1, true],
      ['A04', 1, true],
      ['A05', 1, false],
    ].map(([spotNumber, floor, isActive]) => ({
      parkingId: parking._id,
      spotNumber,
      floor,
      isActive,
    })),
  );

  otherSpots = await ParkingSpot.insertMany([
    { parkingId: otherParking._id, spotNumber: 'B01', floor: 1, isActive: true },
  ]);

  [adminToken, userAToken, userBToken] = await Promise.all([
    login(admin.email),
    login(userA.email),
    login(userB.email),
  ]);
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

test('01 — Inscription valide : rôle user imposé et JWT retourné', async () => {
  const response = await request.post('/api/auth/register').send({
    name: 'Nouveau Utilisateur',
    email: 'nouveau@example.com',
    password: 'Secure1234!',
    confirmPassword: 'Secure1234!',
    role: 'admin', // tentative d'élévation de privilège
  });

  assert.equal(response.status, 201, response.body.message);
  assert.equal(response.body.data.user.role, 'user');
  assert.ok(response.body.data.token);
  assert.equal(response.body.data.user.email, 'nouveau@example.com');
  assert.equal(response.body.data.user.password, undefined);
});

test('02 — Connexion valide', async () => {
  const response = await request
    .post('/api/auth/login')
    .send({ email: userA.email, password: PASSWORD });

  assert.equal(response.status, 200);
  assert.ok(response.body.data.token);
  assert.equal(response.body.data.user.email, userA.email);
});

test('03 — Refus d’une connexion avec un mot de passe incorrect', async () => {
  const response = await request
    .post('/api/auth/login')
    .send({ email: userA.email, password: 'WrongPassword123!' });

  assert.equal(response.status, 401);
  assert.equal(response.body.code, 'INVALID_CREDENTIALS');
  assert.equal(response.body.data, undefined);
});

test('04 — Accès admin interdit à un utilisateur normal', async () => {
  const response = await request
    .post('/api/parkings')
    .set(bearer(userAToken))
    .send({
      name: 'Parking interdit',
      address: 'Adresse',
      city: 'Casablanca',
      latitude: 33.5,
      longitude: -7.6,
    });

  assert.equal(response.status, 403);
  assert.equal(response.body.code, 'FORBIDDEN');
});

test('05 — Création d’un parking par un administrateur', async () => {
  const response = await request
    .post('/api/parkings')
    .set(bearer(adminToken))
    .send({
      name: 'Nouveau Parking Admin',
      description: 'Créé par admin',
      address: '3 rue de Test',
      city: 'Casablanca',
      latitude: 33.6,
      longitude: -7.62,
      openingTime: '07:00',
      closingTime: '21:00',
    });

  assert.equal(response.status, 201, response.body.message);
  assert.equal(response.body.data.name, 'Nouveau Parking Admin');
  assert.equal(response.body.data.isActive, true);
});

test('06 — Réservation d’une place disponible', async () => {
  const slot = slotAt({ daysAhead: 2, hour: 9 });
  const response = await book(userAToken, spots[0]._id.toString(), slot);

  assert.equal(response.status, 201, response.body.message);
  assert.equal(response.body.data.reservation.status, 'confirmed');
  assert.equal(response.body.data.reservation.spot.spotNumber, 'A01');
  assert.equal(response.body.data.reservation.startTime, slot.startTime);
  assert.equal(response.body.data.reservation.date, slot.date);
});

test('07 — Refus d’une place déjà réservée sur le même créneau', async () => {
  const slot = slotAt({ daysAhead: 2, hour: 10 });
  const first = await book(userAToken, spots[0]._id.toString(), slot);
  assert.equal(first.status, 201, first.body.message);

  const second = await book(userBToken, spots[0]._id.toString(), slot);
  assert.equal(second.status, 409);
  assert.equal(second.body.code, 'SLOT_ALREADY_BOOKED');
});

test('08 — Deux réservations simultanées : une seule réussit (index unique)', async () => {
  const slot = slotAt({ daysAhead: 2, hour: 11 });
  const spotId = spots[1]._id.toString();

  const results = await Promise.all([
    book(userAToken, spotId, slot),
    book(userBToken, spotId, slot),
  ]);

  const statuses = results.map((response) => response.status).sort();
  assert.deepEqual(statuses, [201, 409]);
  assert.equal(await Reservation.countDocuments({ parkingSpotId: spots[1]._id }), 1);

  const indexes = await Reservation.collection.indexes();
  const uniqueSlotIndex = indexes.find(
    (index) => index.name === 'uniq_confirmed_spot_slot',
  );
  assert.ok(uniqueSlotIndex, 'L’index unique partiel doit exister');
  assert.equal(uniqueSlotIndex.unique, true);
  assert.equal(uniqueSlotIndex.key.parkingSpotId, 1);
  assert.equal(uniqueSlotIndex.key.startAt, 1);
  assert.equal(uniqueSlotIndex.partialFilterExpression.status, 'confirmed');
});

test('09 — Deux créneaux différents sur la même place sont autorisés', async () => {
  const slotOne = slotAt({ daysAhead: 2, hour: 12 });
  const slotTwo = slotAt({ daysAhead: 2, hour: 13 });

  const first = await book(userAToken, spots[0]._id.toString(), slotOne);
  const second = await book(userBToken, spots[0]._id.toString(), slotTwo);

  assert.equal(first.status, 201, first.body.message);
  assert.equal(second.status, 201, second.body.message);
});

test('10 — Refus de réserver une place inactive', async () => {
  const slot = slotAt({ daysAhead: 2, hour: 9 });
  const response = await book(userAToken, spots[4]._id.toString(), slot);

  assert.equal(response.status, 409);
  assert.equal(response.body.code, 'SPOT_INACTIVE');
});

test('11 — Refus d’une réservation dans le passé', async () => {
  const past = slotAt({ daysAhead: -1, hour: 10 });
  const response = await book(userAToken, spots[0]._id.toString(), past);

  assert.equal(response.status, 400);
  assert.equal(response.body.code, 'SLOT_IN_PAST');
});

test('12 — Refus d’une réservation hors des horaires d’ouverture', async () => {
  const late = slotAt({ daysAhead: 2, hour: 21 });
  const response = await book(userAToken, spots[0]._id.toString(), late);

  assert.equal(response.status, 400);
  assert.equal(response.body.code, 'OUTSIDE_OPENING_HOURS');

  const early = slotAt({ daysAhead: 2, hour: 6 });
  const second = await book(userAToken, spots[0]._id.toString(), early);
  assert.equal(second.status, 400);
  assert.equal(second.body.code, 'OUTSIDE_OPENING_HOURS');
});

test('13 — Annulation puis libération effective du créneau', async () => {
  const slot = slotAt({ daysAhead: 2, hour: 14 });
  const spotId = spots[0]._id.toString();
  const created = await book(userAToken, spotId, slot);
  assert.equal(created.status, 201, created.body.message);
  const reservationId = created.body.data.reservation.id;

  const availabilityBefore = await request
    .get(`/api/parkings/${parking._id}/availability`)
    .query({ date: slot.date, startTime: slot.startTime });
  assert.equal(availabilityBefore.status, 200);
  assert.equal(
    availabilityBefore.body.data.spots.find((spot) => spot.id === spotId).status,
    'reserved',
  );

  const cancelled = await request
    .patch(`/api/reservations/${reservationId}/cancel`)
    .set(bearer(userAToken));
  assert.equal(cancelled.status, 200, cancelled.body.message);
  assert.equal(cancelled.body.data.reservation.status, 'cancelled');

  const availabilityAfter = await request
    .get(`/api/parkings/${parking._id}/availability`)
    .query({ date: slot.date, startTime: slot.startTime });
  assert.equal(availabilityAfter.body.data.spots.find((spot) => spot.id === spotId).status, 'available');

  const rebooked = await book(userBToken, spotId, slot);
  assert.equal(rebooked.status, 201, rebooked.body.message);
});

test('14 — Refus d’annuler une réservation appartenant à un autre utilisateur', async () => {
  const slot = slotAt({ daysAhead: 2, hour: 15 });
  const created = await book(userAToken, spots[0]._id.toString(), slot);
  assert.equal(created.status, 201, created.body.message);

  const response = await request
    .patch(`/api/reservations/${created.body.data.reservation.id}/cancel`)
    .set(bearer(userBToken));

  assert.equal(response.status, 403);
  assert.equal(response.body.code, 'FORBIDDEN');
  assert.equal(
    (await Reservation.findById(created.body.data.reservation.id)).status,
    'confirmed',
  );
});

test('15 — Calcul correct du taux de réservation', async () => {
  const slot = slotAt({ daysAhead: 3, hour: 10 });
  const first = await book(userAToken, spots[0]._id.toString(), slot);
  const second = await book(userBToken, spots[1]._id.toString(), slot);
  assert.equal(first.status, 201, first.body.message);
  assert.equal(second.status, 201, second.body.message);

  const response = await request
    .get('/api/statistics')
    .set(bearer(adminToken))
    .query({ date: slot.date });

  assert.equal(response.status, 200, response.body.message);
  // 4 places actives dans le parking principal + 1 dans le secondaire = 5.
  assert.equal(response.body.data.occupancy.totalSpots, 5);
  assert.equal(response.body.data.occupancy.reservedSpots, 2);
  assert.equal(response.body.data.occupancy.rate, 40);
  const parkingStats = response.body.data.perParking.find((item) => item.id === parking._id.toString());
  assert.equal(parkingStats.rate, 50);
});

test('16 — Filtres parkings et réservations', async () => {
  const slot = slotAt({ daysAhead: 4, hour: 9 });
  const first = await book(userAToken, spots[0]._id.toString(), slot);
  const second = await book(userBToken, otherSpots[0]._id.toString(), slot);
  assert.equal(first.status, 201, first.body.message);
  assert.equal(second.status, 201, second.body.message);

  const byParking = await request
    .get('/api/reservations')
    .set(bearer(adminToken))
    .query({ parkingId: otherParking._id.toString() });
  assert.equal(byParking.status, 200);
  assert.equal(byParking.body.pagination.total, 1);
  assert.equal(byParking.body.items[0].parking.name, 'Parking Test Secondaire');

  const byStatusAndDate = await request
    .get('/api/reservations')
    .set(bearer(adminToken))
    .query({ status: 'confirmed', date: slot.date });
  assert.equal(byStatusAndDate.body.pagination.total, 2);

  const cancelledFilter = await request
    .get('/api/reservations')
    .set(bearer(adminToken))
    .query({ status: 'cancelled' });
  assert.equal(cancelledFilter.body.pagination.total, 0);

  const cityFilter = await request.get('/api/parkings').query({ city: 'Rabat' });
  assert.equal(cityFilter.status, 200);
  assert.equal(cityFilter.body.data.length, 1);
  assert.equal(cityFilter.body.data[0].name, 'Parking Test Secondaire');

  const searchFilter = await request.get('/api/parkings').query({ search: 'principal' });
  assert.equal(searchFilter.body.data.length, 1);
  assert.equal(searchFilter.body.data[0].name, 'Parking Test Principal');
});

test('17 — Intégration frontend/backend : health, API et contrat JSON', async () => {
  const health = await request.get('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.success, true);
  assert.equal(health.body.data.status, 'connected');

  const parkings = await request.get('/api/parkings');
  assert.equal(parkings.status, 200);
  assert.equal(parkings.body.success, true);
  assert.equal(parkings.body.data.length, 2);
  assert.equal(parkings.body.data[0].totalSpots, 5);
  assert.equal(parkings.body.data[0].activeSpots, 4);

  const availability = await request
    .get(`/api/parkings/${parking._id}/availability`)
    .query(slotAt({ daysAhead: 5, hour: 9 }));
  assert.equal(availability.status, 200);
  assert.equal(availability.body.data.totalSpots, 5);
  assert.equal(availability.body.data.availableSpots, 4);
  assert.equal(availability.body.data.spots.find((spot) => spot.spotNumber === 'A05').status, 'inactive');
});

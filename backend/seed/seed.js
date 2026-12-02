import bcrypt from 'bcrypt';
import { DateTime } from 'luxon';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import User from '../models/User.js';
import Parking from '../models/Parking.js';
import ParkingSpot from '../models/ParkingSpot.js';
import Reservation from '../models/Reservation.js';
import { DEFAULT_TIMEZONE } from '../utils/time.js';

/**
 * Données de DÉMONSTRATION — parkings fictifs à des coordonnées réelles de
 * Casablanca. Exécutable plusieurs fois sans créer de doublons.
 */
const PARKINGS = [
  {
    name: 'Parking Centre-Ville',
    description:
      'Parking de démonstration situé au cœur de Casablanca, proche des commerces et des services administratifs.',
    address: 'Place des Nations Unies, Centre-Ville',
    city: 'Casablanca',
    latitude: 33.5899,
    longitude: -7.6039,
    openingTime: '07:00',
    closingTime: '22:00',
    isActive: true,
  },
  {
    name: 'Parking Université',
    description:
      'Parking de démonstration à proximité du campus Hassan II Ain Chock. Idéal pour les étudiants et le personnel.',
    address: 'Boulevard Hassan II, Ain Chock',
    city: 'Casablanca',
    latitude: 33.5731,
    longitude: -7.6598,
    openingTime: '06:30',
    closingTime: '21:00',
    isActive: true,
  },
  {
    name: 'Parking Centre Commercial',
    description:
      'Parking de démonstration du centre commercial Morocco Mall, avec plusieurs étages et places couvertes.',
    address: 'Boulevard de la Corniche, Ain Diab',
    city: 'Casablanca',
    latitude: 33.5553,
    longitude: -7.6937,
    openingTime: '09:00',
    closingTime: '23:00',
    isActive: true,
  },
  {
    name: 'Parking Gare',
    description:
      'Parking de démonstration près de la gare Casa-Voyageurs, adapté aux trajets pendulaires et aux voyageurs.',
    address: 'Place de la Gare, Casa-Voyageurs',
    city: 'Casablanca',
    latitude: 33.6008,
    longitude: -7.5919,
    openingTime: '05:00',
    closingTime: '23:30',
    isActive: true,
  },
];

const DEMO_USERS = [
  { name: 'Yassine Bennani', email: 'yassine@smartparking.demo', role: 'user' },
  { name: 'Salma Idrissi', email: 'salma@smartparking.demo', role: 'user' },
  { name: 'Omar Alami', email: 'omar@smartparking.demo', role: 'user' },
];

const SPOT_CODES = ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'B01', 'B02', 'B03', 'B04'];

async function upsertAdmin() {
  if (!env.adminEmail || !env.adminPassword) {
    console.log('ℹ️  Admin non créé : définissez ADMIN_EMAIL et ADMIN_PASSWORD pour l’initialiser.');
    return null;
  }
  if (env.adminPassword.length < 8) {
    throw new Error('ADMIN_PASSWORD doit contenir au moins 8 caractères.');
  }

  const existing = await User.findOne({ email: env.adminEmail }).select('+password');
  if (existing) {
    existing.role = 'admin';
    existing.name = existing.name || 'Administrateur Smart Parking';
    await existing.save();
    console.log(`✅ Admin existant confirmé : ${env.adminEmail}`);
    return existing;
  }

  const admin = await User.create({
    name: 'Administrateur Smart Parking',
    email: env.adminEmail,
    password: env.adminPassword,
    role: 'admin',
  });
  console.log(`✅ Admin créé : ${env.adminEmail}`);
  return admin;
}

async function upsertDemoUsers() {
  const password = process.env.DEMO_PASSWORD || 'Demo1234!';
  const hash = await bcrypt.hash(password, 12);
  const users = [];

  for (const demo of DEMO_USERS) {
    const user = await User.findOneAndUpdate(
      { email: demo.email },
      {
        $setOnInsert: {
          name: demo.name,
          email: demo.email,
          password: hash,
          role: demo.role,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    users.push(user);
  }
  console.log(`✅ ${users.length} utilisateurs de démonstration prêts.`);
  return users;
}

async function upsertParkings() {
  const result = [];
  for (const data of PARKINGS) {
    const parking = await Parking.findOneAndUpdate(
      { name: data.name },
      { $set: data, $setOnInsert: { timezone: DEFAULT_TIMEZONE } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    result.push(parking);
  }
  console.log(`✅ ${result.length} parkings de démonstration prêts.`);
  return result;
}

async function upsertSpots(parkings) {
  let created = 0;
  const allSpots = [];
  for (const parking of parkings) {
    for (const spotNumber of SPOT_CODES) {
      const floor = spotNumber.startsWith('B') ? 2 : 1;
      const wasCreated = await ParkingSpot.findOneAndUpdate(
        { parkingId: parking._id, spotNumber },
        { $set: { floor, isActive: true } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      if (wasCreated) allSpots.push(wasCreated);
      created += 1;
    }
  }
  console.log(`✅ ${created} places de démonstration prêtes (10 par parking).`);
  return allSpots;
}

async function seedDemoReservations(users, spots) {
  if (!users.length || !spots.length) return;
  let created = 0;

  // Quelques réservations illustratives : deux créneaux demain et une annulée.
  const plans = [
    { userIndex: 0, spotIndex: 0, daysAhead: 1, hour: 10 },
    { userIndex: 1, spotIndex: 5, daysAhead: 1, hour: 10 },
    { userIndex: 2, spotIndex: 10, daysAhead: 2, hour: 14 },
  ];

  for (const plan of plans) {
    const user = users[plan.userIndex];
    const spot = spots[plan.spotIndex];
    if (!user || !spot) continue;

    const start = DateTime.now()
      .setZone(DEFAULT_TIMEZONE)
      .plus({ days: plan.daysAhead })
      .set({ hour: plan.hour, minute: 0, second: 0, millisecond: 0 })
      .toUTC()
      .toJSDate();
    const end = DateTime.fromJSDate(start).plus({ hours: 1 }).toJSDate();

    const exists = await Reservation.exists({ parkingSpotId: spot._id, startAt: start, status: 'confirmed' });
    if (exists) continue;

    await Reservation.create({
      userId: user._id,
      parkingSpotId: spot._id,
      startAt: start,
      endAt: end,
      status: 'confirmed',
    });
    created += 1;
  }
  console.log(`✅ ${created} réservation(s) de démonstration ajoutée(s).`);
}

async function run() {
  console.log('🌱 Seed Smart Parking — données de démonstration');
  await connectDB();
  await Promise.all([User.init(), Parking.init(), ParkingSpot.init(), Reservation.init()]);

  const admin = await upsertAdmin();
  const users = await upsertDemoUsers();
  const parkings = await upsertParkings();
  const spots = await upsertSpots(parkings);
  await seedDemoReservations(users, spots);

  console.log('\n📊 Résumé :');
  console.log(`   Parkings  : ${await Parking.countDocuments()}`);
  console.log(`   Places    : ${await ParkingSpot.countDocuments()}`);
  console.log(`   Users     : ${await User.countDocuments()}`);
  console.log(`   Réservations : ${await Reservation.countDocuments()}`);
  if (admin) console.log(`   Admin     : ${admin.email}`);
  console.log('   ⚠️  Parkings et comptes ci-dessus sont des données de démonstration.\n');
}

try {
  await run();
} catch (error) {
  console.error('❌ Erreur pendant le seed :', error);
  process.exitCode = 1;
} finally {
  await disconnectDB();
  await mongoose.connection.close();
}

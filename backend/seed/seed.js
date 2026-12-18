import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import User from '../models/User.js';
import Parking from '../models/Parking.js';
import ParkingSpot from '../models/ParkingSpot.js';
import Reservation from '../models/Reservation.js';
import { formatSpotCode } from '../services/parkingService.js';

const GARAGE_IMAGES = {
  central: [
    {
      url: 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&w=1200&q=80',
      caption: 'Main underground entrance & LED bay indicators',
      isCover: true,
    },
    {
      url: 'https://images.unsplash.com/photo-1573348722427-f1d6819fdf98?auto=format&fit=crop&w=1200&q=80',
      caption: 'Spacious covered floor lanes',
      isCover: false,
    },
  ],
  maarif: [
    {
      url: 'https://images.unsplash.com/photo-1590674899484-d5640e854abe?auto=format&fit=crop&w=1200&q=80',
      caption: 'Twin Center underground levels',
      isCover: true,
    },
    {
      url: 'https://images.unsplash.com/photo-1621929747188-0b4dc28498d2?auto=format&fit=crop&w=1200&q=80',
      caption: '24/7 CCTV monitored bays',
      isCover: false,
    },
  ],
  corniche: [
    {
      url: 'https://images.unsplash.com/photo-1573348722427-f1d6819fdf98?auto=format&fit=crop&w=1200&q=80',
      caption: 'Wide oceanfront parking deck',
      isCover: true,
    },
    {
      url: 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&w=1200&q=80',
      caption: 'Direct mall elevator access',
      isCover: false,
    },
  ],
  gare: [
    {
      url: 'https://images.unsplash.com/photo-1621929747188-0b4dc28498d2?auto=format&fit=crop&w=1200&q=80',
      caption: 'Casa-Voyageurs commuter parking',
      isCover: true,
    },
    {
      url: 'https://images.unsplash.com/photo-1590674899484-d5640e854abe?auto=format&fit=crop&w=1200&q=80',
      caption: 'Fast entry & exit gate',
      isCover: false,
    },
  ],
  anfa: [
    {
      url: 'https://images.unsplash.com/photo-1545179605-1296651e9d43?auto=format&fit=crop&w=1200&q=80',
      caption: 'Anfa Place illuminated bays',
      isCover: true,
    },
    {
      url: 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&w=1200&q=80',
      caption: 'EV-ready lower deck',
      isCover: false,
    },
  ],
  habous: [
    {
      url: 'https://images.unsplash.com/photo-1470224114660-3f6686c562eb?auto=format&fit=crop&w=1200&q=80',
      caption: 'Compact city-center lot (peak demand)',
      isCover: true,
    },
  ],
};

const PARKINGS = [
  {
    name: 'Central Nations Unies Parking',
    description:
      'Multi-level smart garage in downtown Casablanca, steps from Place des Nations Unies and Tramway T1.',
    address: 'Place des Nations Unies, Centre-Ville',
    city: 'Casablanca',
    latitude: 33.5928,
    longitude: -7.6192,
    pricePerHour: 10,
    amenities: ['24/7 Access', 'CCTV', 'Covered', 'Security'],
    images: GARAGE_IMAGES.central,
    floors: [
      { floorNumber: 1, name: 'Floor 1 (Ground)', totalSpots: 15, vehicleType: 'both' },
      { floorNumber: 2, name: 'Floor 2', totalSpots: 15, vehicleType: 'cars' },
      { floorNumber: 3, name: 'Floor 3', totalSpots: 15, vehicleType: 'cars' },
    ],
    preOccupiedCount: 8,
    isActive: true,
  },
  {
    name: 'Parking Yassine Bennani',
    description:
      'Modern underground parking beneath Twin Center with direct elevator access to Maârif shopping boulevard.',
    address: 'Boulevard Al Massira Al Khadra, Maârif',
    city: 'Casablanca',
    latitude: 33.5867,
    longitude: -7.6325,
    pricePerHour: 12,
    amenities: ['24/7 Access', 'CCTV', 'Elevator', 'Lighting'],
    images: GARAGE_IMAGES.maarif,
    floors: [
      { floorNumber: -1, name: 'Basement -1', totalSpots: 14, vehicleType: 'motorcycles' },
      { floorNumber: 1, name: 'Floor 1', totalSpots: 14, vehicleType: 'cars' },
      { floorNumber: 2, name: 'Floor 2', totalSpots: 14, vehicleType: 'both' },
    ],
    preOccupiedCount: 10,
    isActive: true,
  },
  {
    name: 'Morocco Mall Corniche Parking',
    description:
      'Spacious coastal parking complex at Ain Diab Corniche with rapid entry lanes and attendant supervision.',
    address: 'Boulevard de la Corniche, Ain Diab',
    city: 'Casablanca',
    latitude: 33.5759,
    longitude: -7.7072,
    pricePerHour: 8,
    amenities: ['Covered', 'Security', 'CCTV', 'Wide Bays'],
    images: GARAGE_IMAGES.corniche,
    floors: [
      { floorNumber: 1, name: 'Floor 1 (Ocean)', totalSpots: 18, vehicleType: 'both' },
      { floorNumber: 2, name: 'Floor 2 (Mall)', totalSpots: 18, vehicleType: 'cars' },
    ],
    preOccupiedCount: 6,
    isActive: true,
  },
  {
    name: 'Casa-Voyageurs Station Parking',
    description:
      'Convenient high-speed train commuter parking right outside Gare Casa-Voyageurs.',
    address: 'Place de la Gare, Casa-Voyageurs',
    city: 'Casablanca',
    latitude: 33.59,
    longitude: -7.59,
    pricePerHour: 10,
    amenities: ['24/7 Access', 'CCTV', 'Security', 'Express Exit'],
    images: GARAGE_IMAGES.gare,
    floors: [
      { floorNumber: 1, name: 'Floor 1', totalSpots: 14, vehicleType: 'cars' },
      { floorNumber: 2, name: 'Floor 2', totalSpots: 14, vehicleType: 'cars' },
    ],
    preOccupiedCount: 5,
    isActive: true,
  },
  {
    name: 'Anfa Place Ocean Parking',
    description:
      'Illuminated underground bays with seafront access at Anfa Place Living Resort.',
    address: 'Boulevard de l’Océan Atlantique, Anfa',
    city: 'Casablanca',
    latitude: 33.5988,
    longitude: -7.665,
    pricePerHour: 12,
    amenities: ['24/7 Access', 'Covered', 'Elevator', 'CCTV'],
    images: GARAGE_IMAGES.anfa,
    floors: [
      { floorNumber: -1, name: 'Basement -1', totalSpots: 15, vehicleType: 'motorcycles' },
      { floorNumber: 1, name: 'Floor 1', totalSpots: 15, vehicleType: 'both' },
    ],
    preOccupiedCount: 4,
    isActive: true,
  },
  {
    name: 'Habous Souk Compact Parking',
    description:
      'High-demand compact parking next to Quartier Habous. Automatically turns red when all spots are full.',
    address: 'Avenue Victor Hugo, Habous',
    city: 'Casablanca',
    latitude: 33.5789,
    longitude: -7.6042,
    pricePerHour: 8,
    amenities: ['Security', 'Lighting', 'Attendant'],
    images: GARAGE_IMAGES.habous,
    floors: [{ floorNumber: 1, name: 'Ground Deck', totalSpots: 12, vehicleType: 'motorcycles' }],
    preOccupiedCount: 12, // 100% occupied -> RED pin on map & cards!
    isActive: true,
  },
];

const DEMO_USERS = [
  { name: 'Yassine Bennani', email: 'yassine@smartparking.demo', role: 'admin' },
  { name: 'Salma Idrissi', email: 'salma@smartparking.demo', role: 'user' },
  { name: 'Omar Alami', email: 'omar@smartparking.demo', role: 'user' },
];

async function upsertAdmin() {
  const email = env.adminEmail || 'admin@smartparking.demo';
  const password = env.adminPassword || 'Admin1234!';

  const existing = await User.findOne({ email }).select('+password');
  if (existing) {
    existing.role = 'admin';
    existing.name = existing.name || 'Admin Smart Parking';
    await existing.save();
    console.log(`✅ Admin confirmed: ${email}`);
    return existing;
  }

  const admin = await User.create({
    name: 'Admin Smart Parking',
    email,
    password,
    role: 'admin',
  });
  console.log(`✅ Admin created: ${email}`);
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
  console.log(`✅ ${users.length} demo drivers ready.`);
  return users;
}

async function seedParkingsAndSpots(adminId, demoUsers = []) {
  // Clean reset of parkings/spots/reservations for deterministic Casablanca v2 demo data
  await Promise.all([
    Reservation.deleteMany({}),
    ParkingSpot.deleteMany({}),
    Parking.deleteMany({}),
  ]);

  const yassineUser = demoUsers.find((u) => u.email === 'yassine@smartparking.demo');
  if (yassineUser && yassineUser.role !== 'admin') {
    yassineUser.role = 'admin';
    await yassineUser.save();
  }

  const partnerHash = await bcrypt.hash(process.env.DEMO_PASSWORD || 'Demo1234!', 12);
  let totalSpotsCreated = 0;

  for (let idx = 0; idx < PARKINGS.length; idx += 1) {
    const data = PARKINGS[idx];
    const { preOccupiedCount, ...parkingFields } = data;

    // 1 Admin = 1 Parking rule:
    // - idx 0 -> admin@smartparking.demo
    // - idx 1 (Twin Center Maârif Parking, 3 floors: Motos, Cars, Cars & Motos) -> Yassine Bennani
    // - idx 2..5 -> dedicated single-parking managers
    let ownerId = adminId || null;
    if (idx === 1 && yassineUser) {
      ownerId = yassineUser._id;
    } else if (idx > 0) {
      const partnerEmail = `partner${idx}@smartparking.demo`;
      const partnerUser = await User.findOneAndUpdate(
        { email: partnerEmail },
        {
          $setOnInsert: {
            name: `${parkingFields.name.split(' ')[0]} Manager`,
            email: partnerEmail,
            password: partnerHash,
            role: 'admin',
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      ownerId = partnerUser._id;
    }

    const parking = await Parking.create({
      ...parkingFields,
      ownerId,
      ownerName: idx === 1 && yassineUser ? yassineUser.name : parkingFields.ownerName || 'Admin Smart Parking',
    });

    const spotDocs = [];
    for (const floorCfg of parking.floors) {
      for (let i = 1; i <= floorCfg.totalSpots; i += 1) {
        spotDocs.push({
          parkingId: parking._id,
          spotNumber: formatSpotCode(floorCfg.floorNumber, i),
          floor: floorCfg.floorNumber,
          status: 'free',
          isActive: true,
        });
      }
    }

    // Mark first N spots occupied so parkings show realistic live counts (and Habous is 100% FULL / RED)
    for (let i = 0; i < Math.min(preOccupiedCount || 0, spotDocs.length); i += 1) {
      spotDocs[i].status = 'occupied';
    }

    await ParkingSpot.insertMany(spotDocs);
    totalSpotsCreated += spotDocs.length;
  }

  console.log(`✅ ${PARKINGS.length} Casablanca parkings seeded with ${totalSpotsCreated} live spots.`);
}

async function seed() {
  await connectDB();

  // Drop legacy 1-hour slot unique index if present from earlier version
  await Reservation.collection.dropIndex('uniq_confirmed_spot_slot').catch(() => {});
  await Promise.all([
    User.syncIndexes(),
    Parking.syncIndexes(),
    ParkingSpot.syncIndexes(),
    Reservation.syncIndexes(),
  ]);

  const admin = await upsertAdmin();
  const demoUsers = await upsertDemoUsers();
  await seedParkingsAndSpots(admin?._id, demoUsers);

  await disconnectDB();
  console.log('🎉 Smart Parking Casablanca seed complete.');
}

seed().catch((error) => {
  console.error('❌ Seed failed:', error);
  process.exit(1);
});

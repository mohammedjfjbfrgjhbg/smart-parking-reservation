import { z } from 'zod';

const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Identifiant MongoDB invalide.')
  .transform((value) => value.toLowerCase());

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "L'heure doit être au format HH:mm (00:00 – 23:59).");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La date doit être au format YYYY-MM-DD.');
const optionalText = (max = 1000) => z.string().trim().max(max).optional().default('');

export const floorItemSchema = z.object({
  floorNumber: z.coerce.number().int().min(-5).max(20),
  name: z.string().trim().min(1).max(60),
  totalSpots: z.coerce.number().int().min(1).max(200),
  vehicleType: z.enum(['cars', 'motorcycles', 'both']).optional().default('both'),
});

const imageItemSchema = z.object({
  url: z.string().trim().min(1),
  caption: z.string().trim().max(120).optional().default(''),
  isCover: z.boolean().optional().default(false),
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Le nom doit contenir au moins 2 caractères.').max(60),
    email: z.string().trim().email("L'adresse email est invalide.").max(120).transform((v) => v.toLowerCase()),
    password: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères.').max(100),
    confirmPassword: z.string().optional(),
  })
  .refine((data) => !data.confirmPassword || data.confirmPassword === data.password, {
    path: ['confirmPassword'],
    message: 'Les mots de passe ne correspondent pas.',
  });

export const loginSchema = z.object({
  email: z.string().trim().email("L'adresse email est invalide.").transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Le mot de passe est obligatoire.'),
});

export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(60).optional(),
    currentPassword: z.string().optional(),
    newPassword: z.string().min(8).max(100).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Aucune donnée à mettre à jour.',
  })
  .refine((data) => !data.newPassword || Boolean(data.currentPassword), {
    path: ['currentPassword'],
    message: 'Le mot de passe actuel est requis pour changer de mot de passe.',
  });

export const parkingCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: optionalText(1000),
  address: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(80).default('Casablanca'),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  pricePerHour: z.coerce.number().min(0).max(500).optional().default(10),
  ownerName: z.string().trim().max(100).optional().default(''),
  phone: z.string().trim().max(40).optional().default(''),
  amenities: z.array(z.string().trim().min(1).max(40)).optional().default(['24/7 Access', 'CCTV', 'Lighting', 'Security']),
  floors: z.array(floorItemSchema).min(1).optional().default([{ floorNumber: 1, name: 'Floor 1', totalSpots: 10 }]),
  images: z.array(imageItemSchema).optional().default([]),
  openingTime: time.optional().default('00:00'),
  closingTime: time.optional().default('23:59'),
  timezone: z.string().max(64).optional().default('Africa/Casablanca'),
  isActive: z.boolean().optional().default(true),
});

export const parkingUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: optionalText(1000).optional(),
    address: z.string().trim().min(3).max(200).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    pricePerHour: z.coerce.number().min(0).max(500).optional(),
    ownerName: z.string().trim().max(100).optional(),
    phone: z.string().trim().max(40).optional(),
    amenities: z.array(z.string().trim().min(1).max(40)).optional(),
    openingTime: time.optional(),
    closingTime: time.optional(),
    timezone: z.string().max(64).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Aucune donnée à mettre à jour.',
  });

export const floorsUpdateSchema = z.object({
  floors: z.array(floorItemSchema).min(1, 'At least one floor is required.'),
});

export const becomeAdminParkingSchema = z.object({
  ownerName: z.string().trim().min(2, 'Owner name must be at least 2 characters.').max(100),
  name: z.string().trim().min(2, 'Parking name must be at least 2 characters.').max(120),
  phone: z.string().trim().min(6, 'Phone number is required.').max(40),
  address: z.string().trim().min(3, 'Address / district is required.').max(200),
  city: z.string().trim().min(2).max(80).optional().default('Casablanca'),
  description: optionalText(1000),
  pricePerHour: z.coerce.number().min(0).max(500).optional().default(10),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  floors: z.array(floorItemSchema).min(1, 'At least one floor is required.'),
});

export const imageRemoveSchema = z.object({
  url: z.string().trim().min(1),
});

export const spotCreateSchema = z.object({
  spotNumber: z.string().trim().min(1).max(20).transform((v) => v.toUpperCase()),
  floor: z.coerce.number().int().min(-5).max(20).optional().default(1),
  isActive: z.boolean().optional().default(true),
});

export const spotUpdateSchema = z
  .object({
    spotNumber: z.string().trim().min(1).max(20).transform((v) => v.toUpperCase()).optional(),
    floor: z.coerce.number().int().min(-5).max(20).optional(),
    status: z.enum(['free', 'reserved', 'occupied']).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Aucune donnée à mettre à jour.',
  });

export const spotStatusUpdateSchema = z.object({
  status: z.enum(['free', 'occupied']),
});

export const reservationCreateSchema = z.object({
  parkingId: objectId,
  floor: z.coerce.number().int().min(-5).max(20),
  spotId: objectId.optional(),
  userLat: z.coerce.number().min(-90).max(90).optional(),
  userLng: z.coerce.number().min(-180).max(180).optional(),
  etaMinutes: z.coerce.number().min(1).max(180).optional(),
});

export const reservationGpsPingSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  trafficDelay: z.boolean().optional().default(false),
  remainingEtaMinutes: z.coerce.number().min(0).max(180).optional(),
  forceEvaluateExpiry: z.boolean().optional().default(false),
});

export const reassignSpotSchema = z.object({
  spotId: objectId,
});

export const qrScanSchema = z.object({
  code: z.string().trim().min(3, 'QR code invalide.').max(300),
});

export const parkingListQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  availableOnly: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  vehicleType: z.enum(['all', 'cars', 'motorcycles', 'both']).optional().default('all'),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  sort: z.enum(['nearest', 'available', 'name']).optional().default('nearest'),
  includeInactive: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  mine: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});

export const reservationListQuerySchema = z.object({
  status: z.enum(['reserved', 'checked_in', 'completed', 'cancelled']).optional(),
  parkingId: objectId.optional(),
  spotId: objectId.optional(),
  date: date.optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});

export const statisticsQuerySchema = z.object({
  date: date.optional(),
  parkingId: objectId.optional(),
});

export const objectIdParam = objectId;

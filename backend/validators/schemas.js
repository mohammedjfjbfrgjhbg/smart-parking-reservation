import { z } from 'zod';

const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Identifiant MongoDB invalide.')
  .transform((value) => value.toLowerCase());

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "L'heure doit être au format HH:mm (00:00 – 23:59).");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La date doit être au format YYYY-MM-DD.');
const isoDateTime = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Date ISO invalide.');
const optionalText = (max = 1000) => z.string().trim().max(max).optional().default('');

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
  city: z.string().trim().min(2).max(80),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  openingTime: time.default('08:00'),
  closingTime: time.default('20:00'),
  timezone: z.string().max(64).optional().default('Africa/Casablanca'),
  isActive: z.boolean().optional().default(true),
});

// Version sans valeurs par défaut : une mise à jour partielle ne doit jamais
// réécrire silencieusement les champs absents de la requête.
export const parkingUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: optionalText(1000).optional(),
    address: z.string().trim().min(3).max(200).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    openingTime: time.optional(),
    closingTime: time.optional(),
    timezone: z.string().max(64).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Aucune donnée à mettre à jour.',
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
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Aucune donnée à mettre à jour.',
  });

export const reservationCreateSchema = z
  .object({
    parkingSpotId: objectId,
    date: date.optional(),
    startTime: time.optional(),
    startAt: isoDateTime.optional(),
  })
  .refine((data) => Boolean((data.date && data.startTime) || data.startAt), {
    message: 'Fournissez une date et une heure de début, ou un startAt ISO.',
    path: ['startTime'],
  });

// Sans date/heure, le serveur renvoie le prochain créneau réservable.
// Si une date est fournie sans heure, il choisit la première heure encore libre
// de cette journée (ou du jour suivant si tout est passé).
export const availabilityQuerySchema = z.object({
  date: date.optional(),
  startTime: time.optional(),
  startAt: isoDateTime.optional(),
});

export const parkingListQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  date: date.optional(),
  startTime: time.optional(),
  includeInactive: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(24),
});

export const reservationListQuerySchema = z.object({
  status: z.enum(['confirmed', 'cancelled', 'completed']).optional(),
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

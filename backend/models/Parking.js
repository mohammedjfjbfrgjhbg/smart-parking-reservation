import mongoose from 'mongoose';
import { DEFAULT_TIMEZONE, isValidTimeZone } from '../utils/time.js';

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const parkingSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Le nom du parking est obligatoire.'],
      trim: true,
      minlength: [2, 'Le nom doit contenir au moins 2 caractères.'],
      maxlength: [120, 'Le nom ne peut pas dépasser 120 caractères.'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'La description ne peut pas dépasser 1000 caractères.'],
      default: '',
    },
    address: {
      type: String,
      required: [true, "L'adresse est obligatoire."],
      trim: true,
      maxlength: [200, "L'adresse ne peut pas dépasser 200 caractères."],
    },
    city: {
      type: String,
      required: [true, 'La ville est obligatoire.'],
      trim: true,
      maxlength: [80, 'La ville ne peut pas dépasser 80 caractères.'],
    },
    latitude: {
      type: Number,
      required: [true, 'La latitude est obligatoire.'],
      min: [-90, 'La latitude doit être comprise entre -90 et 90.'],
      max: [90, 'La latitude doit être comprise entre -90 et 90.'],
    },
    longitude: {
      type: Number,
      required: [true, 'La longitude est obligatoire.'],
      min: [-180, 'La longitude doit être comprise entre -180 et 180.'],
      max: [180, 'La longitude doit être comprise entre -180 et 180.'],
    },
    openingTime: {
      type: String,
      required: [true, "L'heure d'ouverture est obligatoire."],
      match: [timePattern, "L'heure doit être au format HH:mm."],
      default: '08:00',
    },
    closingTime: {
      type: String,
      required: [true, "L'heure de fermeture est obligatoire."],
      match: [timePattern, "L'heure doit être au format HH:mm."],
      default: '20:00',
    },
    timezone: {
      type: String,
      default: DEFAULT_TIMEZONE,
      validate: {
        validator: isValidTimeZone,
        message: 'Fuseau horaire invalide.',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

parkingSchema.index({ city: 1 });
parkingSchema.index({ isActive: 1, city: 1 });
parkingSchema.index({ name: 1 });
parkingSchema.index({ name: 'text', city: 'text', address: 'text' });

const Parking = mongoose.models.Parking || mongoose.model('Parking', parkingSchema);

export default Parking;

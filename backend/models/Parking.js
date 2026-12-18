import mongoose from 'mongoose';
import { DEFAULT_TIMEZONE, isValidTimeZone } from '../utils/time.js';

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const floorSchema = new mongoose.Schema(
  {
    floorNumber: {
      type: Number,
      required: true,
      min: -5,
      max: 20,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    totalSpots: {
      type: Number,
      required: true,
      min: 1,
      max: 200,
    },
    vehicleType: {
      type: String,
      enum: ['cars', 'motorcycles', 'both'],
      default: 'both',
    },
  },
  { _id: false },
);

const imageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    caption: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    isCover: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false },
);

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
      default: 'Casablanca',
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
    images: {
      type: [imageSchema],
      default: [],
    },
    logo: {
      type: String,
      trim: true,
      default: '',
    },
    amenities: {
      type: [String],
      default: ['24/7 Access', 'CCTV', 'Lighting', 'Security'],
    },
    floors: {
      type: [floorSchema],
      default: [{ floorNumber: 1, name: 'Floor 1', totalSpots: 10 }],
    },
    pricePerHour: {
      type: Number,
      min: 0,
      default: 10,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    ownerName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 40,
      default: '',
    },
    openingTime: {
      type: String,
      match: [timePattern, "L'heure doit être au format HH:mm."],
      default: '00:00',
    },
    closingTime: {
      type: String,
      match: [timePattern, "L'heure doit être au format HH:mm."],
      default: '23:59',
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

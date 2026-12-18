import mongoose from 'mongoose';

const parkingSpotSchema = new mongoose.Schema(
  {
    parkingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Parking',
      required: [true, 'Le parking associé est obligatoire.'],
      index: true,
    },
    spotNumber: {
      type: String,
      required: [true, 'Le numéro de place est obligatoire.'],
      trim: true,
      uppercase: true,
      minlength: [1, 'Le numéro de place est obligatoire.'],
      maxlength: [20, 'Le numéro de place ne peut pas dépasser 20 caractères.'],
    },
    floor: {
      type: Number,
      default: 1,
      min: [-5, "L'étage doit être supérieur ou égal à -5."],
      max: [20, "L'étage ne peut pas dépasser 20."],
    },
    status: {
      type: String,
      enum: {
        values: ['free', 'reserved', 'occupied'],
        message: 'Statut de place invalide.',
      },
      default: 'free',
      index: true,
    },
    currentReservationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Reservation',
      default: null,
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

parkingSpotSchema.index({ parkingId: 1, spotNumber: 1 }, { unique: true });
parkingSpotSchema.index({ parkingId: 1, isActive: 1 });
parkingSpotSchema.index({ parkingId: 1, floor: 1, status: 1, isActive: 1 });

const ParkingSpot = mongoose.models.ParkingSpot || mongoose.model('ParkingSpot', parkingSpotSchema);

export default ParkingSpot;

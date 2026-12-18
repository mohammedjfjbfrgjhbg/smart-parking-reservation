import mongoose from 'mongoose';

const reservationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, "L'utilisateur est obligatoire."],
      index: true,
    },
    parkingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Parking',
      required: [true, 'Le parking est obligatoire.'],
      index: true,
    },
    parkingSpotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ParkingSpot',
      required: [true, 'La place est obligatoire.'],
      index: true,
    },
    floor: {
      type: Number,
      required: [true, "L'étage est obligatoire."],
    },
    referenceCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    status: {
      type: String,
      enum: {
        values: ['reserved', 'checked_in', 'completed', 'cancelled'],
        message: 'Statut invalide.',
      },
      default: 'reserved',
      index: true,
    },
    reservedAt: {
      type: Date,
      default: Date.now,
    },
    checkedInAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    estimatedArrivalMinutes: {
      type: Number,
      default: 15,
    },
    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    arrivalRadiusMeters: {
      type: Number,
      default: 10,
    },
    trafficExtensionsCount: {
      type: Number,
      default: 0,
    },
    maxTrafficExtensions: {
      type: Number,
      default: 2,
    },
    lastDistanceMeters: {
      type: Number,
      default: null,
    },
    lastLat: {
      type: Number,
      default: null,
    },
    lastLng: {
      type: Number,
      default: null,
    },
    lastGpsAt: {
      type: Date,
      default: null,
    },
    arrivalVerified: {
      type: Boolean,
      default: false,
    },
    cancelReason: {
      type: String,
      enum: ['user_cancelled', 'admin_cancelled', 'gps_no_show_expired', null],
      default: null,
    },
    hourlyRate: {
      type: Number,
      default: 10,
    },
    durationMinutes: {
      type: Number,
      default: 0,
    },
    totalAmountMad: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

/**
 * Atomic protection against double-booking the same live spot simultaneously.
 */
reservationSchema.index(
  { parkingSpotId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['reserved', 'checked_in'] } },
    name: 'uniq_active_spot_reservation',
  },
);

reservationSchema.index({ userId: 1, reservedAt: -1 });
reservationSchema.index({ parkingId: 1, status: 1, reservedAt: -1 });
reservationSchema.index({ status: 1, reservedAt: -1 });
reservationSchema.index({ status: 1, expiresAt: 1 });

const Reservation = mongoose.models.Reservation || mongoose.model('Reservation', reservationSchema);

export default Reservation;

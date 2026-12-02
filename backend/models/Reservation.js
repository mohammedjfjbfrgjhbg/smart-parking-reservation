import mongoose from 'mongoose';

const reservationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, "L'utilisateur est obligatoire."],
      index: true,
    },
    parkingSpotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ParkingSpot',
      required: [true, 'La place est obligatoire.'],
      index: true,
    },
    startAt: {
      type: Date,
      required: [true, "L'heure de début est obligatoire."],
    },
    endAt: {
      type: Date,
      required: [true, "L'heure de fin est obligatoire."],
      validate: {
        validator(value) {
          return !this.startAt || value.getTime() > this.startAt.getTime();
        },
        message: "L'heure de fin doit être postérieure à l'heure de début.",
      },
    },
    status: {
      type: String,
      enum: { values: ['confirmed', 'cancelled', 'completed'], message: 'Statut invalide.' },
      default: 'confirmed',
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

/**
 * ProteCTION ATOMIQUE contre les doubles réservations :
 * MongoDB refusera l'insertion de deux réservations confirmées pour la même
 * place et le même début d'heure, même si deux requêtes arrivent
 * simultanément. Les réservations annulées/terminées sont exclues.
 */
reservationSchema.index(
  { parkingSpotId: 1, startAt: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'confirmed' },
    name: 'uniq_confirmed_spot_slot',
  },
);

reservationSchema.index({ userId: 1, startAt: -1 });
reservationSchema.index({ status: 1, startAt: 1 });
reservationSchema.index({ parkingSpotId: 1, status: 1, startAt: 1 });

reservationSchema.pre('validate', function enforceFixedSlot() {
  if (this.startAt && this.endAt) {
    const duration = this.endAt.getTime() - this.startAt.getTime();
    if (duration !== 60 * 60 * 1000) {
      this.invalidate('endAt', 'Une réservation dure exactement une heure.');
    }
  }
});

const Reservation = mongoose.models.Reservation || mongoose.model('Reservation', reservationSchema);

export default Reservation;

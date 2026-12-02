import mongoose from 'mongoose';
import { env } from './env.js';

/**
 * Vercel réutilise les instances de fonctions. On met donc la connexion
 * (et la promesse de connexion) en cache sur globalThis afin de ne pas ouvrir
 * une nouvelle connexion à chaque invocation.
 */
const globalForMongoose = globalThis;

if (!globalForMongoose.__smartParkingMongoose) {
  globalForMongoose.__smartParkingMongoose = {
    connection: null,
    promise: null,
    indexesPromise: null,
  };
}

const cache = globalForMongoose.__smartParkingMongoose;

export async function connectDB() {
  if (cache.connection?.readyState === 1) return cache.connection;

  if (!cache.promise) {
    mongoose.set('strictQuery', true);

    cache.promise = mongoose
      .connect(env.mongodbUri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        autoIndex: env.nodeEnv !== 'production',
        dbName: process.env.MONGODB_DB_NAME || undefined,
      })
      .then((instance) => instance.connection)
      .catch((error) => {
        cache.promise = null;
        throw error;
      });
  }

  cache.connection = await cache.promise;

  // Garantit la création de l'index unique partiel de prévention des doubles
  // réservations, y compris sur un environnement serverless froid.
  if (!cache.indexesPromise) {
    cache.indexesPromise = (async () => {
      const [{ default: User }, { default: Parking }, { default: ParkingSpot }, { default: Reservation }] =
        await Promise.all([
          import('../models/User.js'),
          import('../models/Parking.js'),
          import('../models/ParkingSpot.js'),
          import('../models/Reservation.js'),
        ]);
      await Promise.all([User.init(), Parking.init(), ParkingSpot.init(), Reservation.init()]);
    })().catch((error) => {
      cache.indexesPromise = null;
      // Une erreur d'index ne doit pas empêcher l'API de démarrer, mais elle
      // doit être visible dans les logs : sans index, la garantie atomique
      // de non-double-réservation serait compromise.
      console.error('[database] Impossible de construire les index :', error.message);
    });
  }

  await cache.indexesPromise;
  return cache.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  cache.connection = null;
  cache.promise = null;
  cache.indexesPromise = null;
}

export function getDbState() {
  return {
    readyState: mongoose.connection.readyState,
    status:
      mongoose.connection.readyState === 1
        ? 'connected'
        : mongoose.connection.readyState === 2
          ? 'connecting'
          : 'disconnected',
    name: mongoose.connection.name || null,
  };
}

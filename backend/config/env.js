import dotenv from 'dotenv';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

function readSecret(name, developmentFallback = '') {
  const value = process.env[name];
  if (value && value.trim()) return value.trim();
  if (isProduction) {
    throw new Error(`Variable d'environnement manquante en production : ${name}`);
  }
  return developmentFallback;
}

const clientUrls = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((url) => url.trim().replace(/\/$/, ''))
  .filter(Boolean);

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  port: Number(process.env.PORT || 5000),
  mongodbUri:
    process.env.MONGODB_URI ||
    (isProduction ? '' : 'mongodb://127.0.0.1:27017/smart_parking'),
  jwtSecret: readSecret('JWT_SECRET', 'dev-only-smart-parking-secret-do-not-use-in-production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrls,
  allowVercelPreviews: process.env.ALLOW_VERCEL_PREVIEWS !== 'false',
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
});

if (!env.mongodbUri) {
  throw new Error("MONGODB_URI est obligatoire en production.");
}

if (isProduction && env.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET doit contenir au moins 32 caractères en production.');
}

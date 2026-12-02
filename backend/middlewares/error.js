import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

function handleDuplicateKeyError(error) {
  const fields = Object.keys(error.keyPattern || {});
  if (fields.includes('parkingSpotId') && fields.includes('startAt')) {
    return new AppError(
      'Cette place est déjà réservée pour ce créneau.',
      409,
      'SLOT_ALREADY_BOOKED',
    );
  }
  if (fields.includes('email')) {
    return new AppError('Un compte utilise déjà cette adresse email.', 409, 'EMAIL_ALREADY_EXISTS');
  }
  if (fields.includes('spotNumber')) {
    return new AppError('Ce numéro de place existe déjà dans ce parking.', 409, 'SPOT_NUMBER_EXISTS');
  }
  return new AppError('Une ressource avec ces informations existe déjà.', 409, 'DUPLICATE_KEY');
}

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route introuvable : ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, _req, res, _next) {
  let normalized = error;

  if (error instanceof mongoose.Error.CastError) {
    normalized = new AppError('Identifiant invalide.', 400, 'INVALID_ID');
  } else if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    normalized = new AppError('Validation échouée.', 400, 'VALIDATION_ERROR', details);
  } else if (error?.code === 11000) {
    normalized = handleDuplicateKeyError(error);
  } else if (error?.type === 'entity.parse.failed') {
    normalized = new AppError('Corps JSON invalide.', 400, 'INVALID_JSON');
  } else if (error?.status === 429) {
    normalized = new AppError('Trop de requêtes. Veuillez réessayer plus tard.', 429, 'RATE_LIMITED');
  }

  const statusCode = normalized instanceof AppError ? normalized.statusCode : 500;
  const code = normalized instanceof AppError ? normalized.code : 'INTERNAL_ERROR';

  if (statusCode >= 500 && !env.isProduction) {
    console.error('[error]', error);
  }

  res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500 && env.isProduction
        ? "Une erreur interne est survenue."
        : normalized.message || 'Une erreur interne est survenue.',
    code,
    ...(normalized.details ? { details: normalized.details } : {}),
  });
}

import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError('Authentification requise.', 401, 'UNAUTHORIZED');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (error) {
    const expired = error.name === 'TokenExpiredError';
    throw new AppError(
      expired ? 'Session expirée, veuillez vous reconnecter.' : 'Jeton invalide.',
      401,
      expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
    );
  }

  if (!payload?.sub) {
    throw new AppError('Jeton invalide.', 401, 'INVALID_TOKEN');
  }

  const user = await User.findById(payload.sub).select('+role');
  if (!user) {
    throw new AppError('Utilisateur introuvable.', 401, 'UNAUTHORIZED');
  }

  req.user = user;
  req.tokenPayload = payload;
  next();
});

export const requireAdmin = (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentification requise.', 401, 'UNAUTHORIZED'));
  }
  if (req.user.role !== 'admin') {
    return next(new AppError('Accès réservé aux administrateurs.', 403, 'FORBIDDEN'));
  }
  return next();
};

/** Authentification optionnelle : utile pour la liste publique des parkings. */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    if (payload?.sub) req.user = await User.findById(payload.sub);
  } catch {
    // On ignore un jeton invalide sur une route publique.
  }
  return next();
});

export function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

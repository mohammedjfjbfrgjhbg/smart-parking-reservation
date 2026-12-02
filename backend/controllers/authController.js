import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signToken } from '../middlewares/auth.js';

function authResponse(user) {
  return {
    token: signToken(user),
    user: user.toPublicJSON(),
  };
}

/**
 * Le rôle est volontairement ignoré : toutes les données reçues sont filtrées
 * par Zod, puis `role: 'user'` est imposé côté serveur.
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const exists = await User.exists({ email: email.toLowerCase() });
  if (exists) {
    throw new AppError('Un compte utilise déjà cette adresse email.', 409, 'EMAIL_ALREADY_EXISTS');
  }

  const user = await User.create({ name, email, password, role: 'user' });
  res.status(201).json({
    success: true,
    message: 'Compte créé avec succès.',
    data: authResponse(user),
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Email ou mot de passe incorrect.', 401, 'INVALID_CREDENTIALS');
  }

  res.status(200).json({
    success: true,
    message: `Bienvenue, ${user.name} !`,
    data: authResponse(user),
  });
});

export const me = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: req.user.toPublicJSON() },
  });
});

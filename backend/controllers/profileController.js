import bcrypt from 'bcrypt';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getProfile = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, data: { user: req.user.toPublicJSON() } });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, currentPassword, newPassword } = req.body;

  if (name) req.user.name = name;

  if (newPassword) {
    const userWithPassword = await req.user.constructor.findById(req.user._id).select('+password');
    if (!(await userWithPassword.comparePassword(currentPassword))) {
      throw new AppError('Mot de passe actuel incorrect.', 401, 'INVALID_PASSWORD');
    }
    req.user.password = await bcrypt.hash(newPassword, 12);
  }

  await req.user.save();
  res.status(200).json({
    success: true,
    message: 'Profil mis à jour.',
    data: { user: req.user.toPublicJSON() },
  });
});

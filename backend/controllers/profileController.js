import bcrypt from 'bcrypt';
import { signToken } from '../middlewares/auth.js';
import { createParkingWithFloors } from '../services/parkingService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { becomeAdminParkingSchema } from '../validators/schemas.js';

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

export const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Veuillez sélectionner une image ou un logo.', 400, 'NO_FILE');
  }
  req.user.avatar = `/uploads/parkings/${req.file.filename}`;
  await req.user.save();
  res.status(200).json({
    success: true,
    message: 'Photo / logo de profil mis à jour.',
    data: { user: req.user.toPublicJSON() },
  });
});

export const becomeAdminParking = asyncHandler(async (req, res) => {
  let floorsRaw = req.body.floors;
  if (typeof floorsRaw === 'string') {
    try {
      floorsRaw = JSON.parse(floorsRaw);
    } catch {
      throw new AppError('Format des étages invalide.', 400, 'INVALID_FLOORS_JSON');
    }
  }

  const parsed = becomeAdminParkingSchema.safeParse({
    ...req.body,
    floors: floorsRaw,
  });

  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => ({
      field: i.path.join('.') || 'body',
      message: i.message,
    }));
    throw new AppError('Données de configuration invalides.', 400, 'VALIDATION_ERROR', details);
  }

  const logoFile = req.files?.logo?.[0] || null;
  const photoFiles = req.files?.images || (Array.isArray(req.files) ? req.files : []);

  const images = photoFiles.map((file, index) => ({
    url: `/uploads/parkings/${file.filename}`,
    caption: index === 0 ? 'Cover Photo' : `Photo ${index + 1}`,
    isCover: index === 0,
  }));

  const parking = await createParkingWithFloors({
    ...parsed.data,
    ownerId: req.user._id,
    logo: logoFile ? `/uploads/parkings/${logoFile.filename}` : '',
    images,
  });

  req.user.role = 'admin';
  await req.user.save();

  const token = signToken(req.user);

  res.status(201).json({
    success: true,
    message: 'Parking créé ! Vous êtes maintenant Admin Parking.',
    data: {
      token,
      user: req.user.toPublicJSON(),
      parking,
    },
  });
});

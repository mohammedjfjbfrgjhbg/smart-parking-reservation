import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const UPLOAD_DIR = path.resolve('uploads/parkings');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `parking-${unique}${safeExt}`);
  },
});

export const uploadParkingImages = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB per image
    files: 7,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError('Only JPEG, PNG, and WebP images are allowed.', 400, 'INVALID_IMAGE_TYPE'));
    }
    return cb(null, true);
  },
});

export const uploadParkingMedia = uploadParkingImages.fields([
  { name: 'logo', maxCount: 1 },
  { name: 'images', maxCount: 6 },
]);

export const uploadParkingLogo = uploadParkingImages.single('logo');

export const uploadUserAvatar = uploadParkingImages.single('avatar');

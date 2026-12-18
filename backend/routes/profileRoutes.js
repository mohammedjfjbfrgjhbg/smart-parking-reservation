import { Router } from 'express';
import * as profileController from '../controllers/profileController.js';
import { requireAuth } from '../middlewares/auth.js';
import { uploadParkingMedia, uploadUserAvatar } from '../middlewares/upload.js';
import { validate } from '../middlewares/validate.js';
import { profileUpdateSchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);
router.get('/me', profileController.getProfile);
router.put('/me', validate(profileUpdateSchema), profileController.updateProfile);
router.post('/avatar', uploadUserAvatar, profileController.uploadAvatar);
router.post('/become-admin', uploadParkingMedia, profileController.becomeAdminParking);

export default router;

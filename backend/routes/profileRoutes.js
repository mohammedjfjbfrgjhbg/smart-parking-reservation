import { Router } from 'express';
import * as profileController from '../controllers/profileController.js';
import { requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { profileUpdateSchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);
router.get('/me', profileController.getProfile);
router.put('/me', validate(profileUpdateSchema), profileController.updateProfile);

export default router;

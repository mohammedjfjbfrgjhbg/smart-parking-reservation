import { Router } from 'express';
import * as spotController from '../controllers/spotController.js';
import { requireAdmin, requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { spotStatusUpdateSchema, spotUpdateSchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAuth, requireAdmin);
router.patch('/:id/status', validate(spotStatusUpdateSchema), spotController.setStatus);
router.put('/:id', validate(spotUpdateSchema), spotController.update);
router.delete('/:id', spotController.deactivate);

export default router;

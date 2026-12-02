import { Router } from 'express';
import * as parkingController from '../controllers/parkingController.js';
import * as spotController from '../controllers/spotController.js';
import * as availabilityController from '../controllers/availabilityController.js';
import { optionalAuth, requireAdmin, requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  availabilityQuerySchema,
  parkingCreateSchema,
  parkingListQuerySchema,
  parkingUpdateSchema,
  spotCreateSchema,
} from '../validators/schemas.js';

const router = Router();

// Routes publiques (lecture)
router.get('/', optionalAuth, validate(parkingListQuerySchema, 'query'), parkingController.list);
router.get(
  '/:id/availability',
  validate(availabilityQuerySchema, 'query'),
  availabilityController.getForParking,
);
router.get('/:id/spots', spotController.listByParking);
router.get('/:id', parkingController.getOne);

// Routes administrateur
router.post('/', requireAuth, requireAdmin, validate(parkingCreateSchema), parkingController.create);
router.put(
  '/:id',
  requireAuth,
  requireAdmin,
  validate(parkingUpdateSchema),
  parkingController.update,
);
router.delete('/:id', requireAuth, requireAdmin, parkingController.deactivate);

router.post(
  '/:id/spots',
  requireAuth,
  requireAdmin,
  validate(spotCreateSchema),
  spotController.create,
);

export default router;

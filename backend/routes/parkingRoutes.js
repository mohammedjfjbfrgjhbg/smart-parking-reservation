import { Router } from 'express';
import * as parkingController from '../controllers/parkingController.js';
import * as spotController from '../controllers/spotController.js';
import { optionalAuth, requireAdmin, requireAuth } from '../middlewares/auth.js';
import { uploadParkingImages, uploadParkingLogo } from '../middlewares/upload.js';
import { validate } from '../middlewares/validate.js';
import {
  floorsUpdateSchema,
  imageRemoveSchema,
  parkingCreateSchema,
  parkingListQuerySchema,
  parkingUpdateSchema,
  spotCreateSchema,
} from '../validators/schemas.js';

const router = Router();

// Public / Client read routes
router.get('/', optionalAuth, validate(parkingListQuerySchema, 'query'), parkingController.list);
router.get('/:id/spots', spotController.listByParking);
router.get('/:id/live', requireAuth, requireAdmin, parkingController.getLiveBoard);
router.get('/:id', parkingController.getOne);

// Admin routes
router.post('/', requireAuth, requireAdmin, validate(parkingCreateSchema), parkingController.create);
router.put(
  '/:id',
  requireAuth,
  requireAdmin,
  validate(parkingUpdateSchema),
  parkingController.update,
);
router.put(
  '/:id/floors',
  requireAuth,
  requireAdmin,
  validate(floorsUpdateSchema),
  parkingController.updateFloors,
);
router.post(
  '/:id/logo',
  requireAuth,
  requireAdmin,
  uploadParkingLogo,
  parkingController.uploadLogo,
);
router.post(
  '/:id/images',
  requireAuth,
  requireAdmin,
  uploadParkingImages.array('images', 6),
  parkingController.uploadImages,
);
router.patch(
  '/:id/images/cover',
  requireAuth,
  requireAdmin,
  validate(imageRemoveSchema),
  parkingController.setCoverImage,
);
router.delete(
  '/:id/images',
  requireAuth,
  requireAdmin,
  validate(imageRemoveSchema),
  parkingController.deleteImage,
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

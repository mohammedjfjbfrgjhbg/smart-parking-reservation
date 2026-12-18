import { Router } from 'express';
import * as reservationController from '../controllers/reservationController.js';
import { requireAdmin, requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  qrScanSchema,
  reassignSpotSchema,
  reservationCreateSchema,
  reservationGpsPingSchema,
  reservationListQuerySchema,
} from '../validators/schemas.js';

const router = Router();

router.get(
  '/me',
  requireAuth,
  validate(reservationListQuerySchema, 'query'),
  reservationController.listMine,
);

router.post('/', requireAuth, validate(reservationCreateSchema), reservationController.create);

router.post(
  '/scan',
  requireAuth,
  requireAdmin,
  validate(qrScanSchema),
  reservationController.scanQr,
);

router.post(
  '/:id/gps-ping',
  requireAuth,
  validate(reservationGpsPingSchema),
  reservationController.gpsPing,
);

router.get(
  '/',
  requireAuth,
  requireAdmin,
  validate(reservationListQuerySchema, 'query'),
  reservationController.listAll,
);

router.patch('/:id/cancel', requireAuth, reservationController.cancel);
router.patch('/:id/check-in', requireAuth, requireAdmin, reservationController.checkIn);
router.patch(
  '/:id/reassign',
  requireAuth,
  requireAdmin,
  validate(reassignSpotSchema),
  reservationController.reassign,
);
router.patch('/:id/check-out', requireAuth, requireAdmin, reservationController.checkOut);

export default router;

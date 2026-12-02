import { Router } from 'express';
import * as reservationController from '../controllers/reservationController.js';
import { requireAdmin, requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { reservationCreateSchema, reservationListQuerySchema } from '../validators/schemas.js';

const router = Router();

// /me doit être déclaré avant /:id/cancel
router.get(
  '/me',
  requireAuth,
  validate(reservationListQuerySchema, 'query'),
  reservationController.listMine,
);

router.post('/', requireAuth, validate(reservationCreateSchema), reservationController.create);

// Lecture et filtrage globaux : administrateur uniquement
router.get(
  '/',
  requireAuth,
  requireAdmin,
  validate(reservationListQuerySchema, 'query'),
  reservationController.listAll,
);

router.patch('/:id/cancel', requireAuth, reservationController.cancel);

export default router;

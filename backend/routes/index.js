import { Router } from 'express';
import authRoutes from './authRoutes.js';
import parkingRoutes from './parkingRoutes.js';
import spotRoutes from './spotRoutes.js';
import reservationRoutes from './reservationRoutes.js';
import profileRoutes from './profileRoutes.js';
import statisticsRoutes from './statisticsRoutes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/parkings', parkingRoutes);
router.use('/spots', spotRoutes);
router.use('/reservations', reservationRoutes);
router.use('/profile', profileRoutes);
router.use('/statistics', statisticsRoutes);

export default router;

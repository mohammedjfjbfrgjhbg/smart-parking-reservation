import { Router } from 'express';
import * as statisticsController from '../controllers/statisticsController.js';
import { requireAdmin, requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { statisticsQuerySchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAuth, requireAdmin);
router.get('/', validate(statisticsQuerySchema, 'query'), statisticsController.get);

export default router;

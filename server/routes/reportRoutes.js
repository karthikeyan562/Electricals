import { Router } from 'express';
import { getBackup, getReports } from '../controllers/reportController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/', getReports);
router.get('/backup', getBackup);

export default router;


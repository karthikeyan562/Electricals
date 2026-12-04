import { Router } from 'express';
import { queryAssistant } from '../controllers/aiController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);
router.post('/ask', queryAssistant);

export default router;


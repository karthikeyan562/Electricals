import { Router } from 'express';
import { queryAssistant } from '../controllers/aiController.js';

const router = Router();

router.post('/ask', queryAssistant);

export default router;

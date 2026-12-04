import { Router } from 'express';
import {
  addBillPayment,
  createNewBill,
  finalizeBill,
  getBillById,
  getBills,
  removeDraftBill,
} from '../controllers/billController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/', getBills);
router.post('/', createNewBill);
router.get('/:id', getBillById);
router.post('/:id/finalize', finalizeBill);
router.post('/:id/payments', addBillPayment);
router.delete('/:id', removeDraftBill);

export default router;


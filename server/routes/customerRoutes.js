import { Router } from 'express';
import {
  addVehicle,
  createCustomer,
  editCustomer,
  getCustomerById,
  getCustomers,
  removeCustomer,
} from '../controllers/customerController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/', getCustomers);
router.post('/', createCustomer);
router.get('/:id', getCustomerById);
router.put('/:id', editCustomer);
router.delete('/:id', removeCustomer);
router.post('/:id/vehicles', addVehicle);

export default router;


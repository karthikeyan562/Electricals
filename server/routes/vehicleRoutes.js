import { Router } from 'express';
import { editVehicle, removeVehicle } from '../controllers/customerController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.put('/:vehicleId', editVehicle);
router.delete('/:vehicleId', removeVehicle);

export default router;


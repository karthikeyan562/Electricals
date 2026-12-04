import { Router } from 'express';
import {
  addProduct,
  correctStock,
  damageStock,
  editProduct,
  getProducts,
  getStockHistory,
  purchaseStock,
  removeProduct,
  seedStarter,
} from '../controllers/stockController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/products', getProducts);
router.post('/products', addProduct);
router.post('/products/seed-starter', seedStarter);
router.put('/products/:id', editProduct);
router.delete('/products/:id', removeProduct);

router.post('/purchase', purchaseStock);
router.post('/damage', damageStock);
router.post('/correct', correctStock);
router.get('/history', getStockHistory);

export default router;


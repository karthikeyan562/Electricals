import {
  correctStockQuantity,
  createProduct,
  deductStockAtomically,
  deleteProduct,
  listProducts,
  listStockHistory,
  recordPurchase,
  seedStarterProducts,
  updateProduct,
} from '../services/stockService.js';

export async function getProducts(req, res) {
  const products = await listProducts(req.user.workshopId, {
    search: req.query.search,
    category: req.query.category,
    lowStockOnly: req.query.lowStockOnly,
  });
  res.json({ success: true, products });
}

export async function addProduct(req, res) {
  const product = await createProduct(
    req.user.workshopId,
    req.user.userId,
    req.body || {}
  );
  res.status(201).json({ success: true, product });
}

export async function seedStarter(req, res) {
  const result = await seedStarterProducts(req.user.workshopId);
  res.status(201).json({ success: true, ...result });
}

export async function editProduct(req, res) {
  const product = await updateProduct(
    req.user.workshopId,
    req.params.id,
    req.body || {}
  );
  res.json({ success: true, product });
}

export async function removeProduct(req, res) {
  const result = await deleteProduct(req.user.workshopId, req.params.id);
  res.json({ success: true, ...result });
}

export async function purchaseStock(req, res) {
  const product = await recordPurchase(
    req.user.workshopId,
    req.user.userId,
    req.body || {}
  );
  res.json({ success: true, product });
}

export async function damageStock(req, res) {
  const product = await deductStockAtomically(
    req.user.workshopId,
    req.user.userId,
    {
      productId: req.body?.productId,
      quantity: req.body?.quantity,
      type: 'damage',
      reason: req.body?.reason || 'Damaged / missing stock',
    }
  );
  res.json({ success: true, product });
}

export async function correctStock(req, res) {
  const product = await correctStockQuantity(
    req.user.workshopId,
    req.user.userId,
    req.body || {}
  );
  res.json({ success: true, product });
}

export async function getStockHistory(req, res) {
  const history = await listStockHistory(req.user.workshopId, {
    productId: req.query.productId,
    type: req.query.type,
    limit: req.query.limit,
  });
  res.json({ success: true, history });
}


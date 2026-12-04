import Product, { PRODUCT_CATEGORIES } from '../models/Product.js';
import StockHistory from '../models/StockHistory.js';
import { AppError } from '../middleware/errorMiddleware.js';
import {
  assertValidObjectId,
  escapeRegex,
  requireNonEmptyString,
} from '../middleware/validate.js';

export const STARTER_PRODUCTS = [
  { name: 'Headlight bulb', tamilName: 'ஹெட்லைட் பல்பு', category: 'bulbs', purchasePrice: 90, sellingPrice: 150, minStockLevel: 5 },
  { name: 'Tail light bulb', tamilName: 'டெயில் லைட் பல்பு', category: 'bulbs', purchasePrice: 25, sellingPrice: 50, minStockLevel: 5 },
  { name: 'Indicator bulb', tamilName: 'இண்டிகேட்டர் பல்பு', category: 'bulbs', purchasePrice: 15, sellingPrice: 35, minStockLevel: 8 },
  { name: 'Fuse', tamilName: 'ஃபியூஸ்', category: 'fuses_relays', purchasePrice: 5, sellingPrice: 15, minStockLevel: 15 },
  { name: 'Relay', tamilName: 'ரிலே', category: 'fuses_relays', purchasePrice: 75, sellingPrice: 140, minStockLevel: 5 },
  { name: 'Wiring roll', tamilName: 'வயரிங் ரோல்', category: 'wiring_connectors', purchasePrice: 220, sellingPrice: 350, minStockLevel: 2 },
  { name: 'Connector', tamilName: 'கனெக்டர்', category: 'wiring_connectors', purchasePrice: 20, sellingPrice: 45, minStockLevel: 10 },
  { name: 'Horn', tamilName: 'ஹாரன்', category: 'horns_switches', purchasePrice: 240, sellingPrice: 400, minStockLevel: 3 },
  { name: 'Switch', tamilName: 'சுவிட்ச்', category: 'horns_switches', purchasePrice: 35, sellingPrice: 70, minStockLevel: 6 },
  { name: 'Electrical tape', tamilName: 'எலக்ட்ரிக்கல் டேப்', category: 'consumables', purchasePrice: 15, sellingPrice: 30, minStockLevel: 10 },
  { name: 'Battery terminal', tamilName: 'பேட்டரி டெர்மினல்', category: 'battery_holders', purchasePrice: 45, sellingPrice: 90, minStockLevel: 6 },
  { name: 'Headlight holder', tamilName: 'ஹெட்லைட் ஹோல்டர்', category: 'battery_holders', purchasePrice: 35, sellingPrice: 75, minStockLevel: 5 },
];

export function parseNonNegativeNumber(value, fieldLabel) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(`${fieldLabel} must be zero or a positive number.`, 400);
  }
  return num;
}

export function parsePositiveNumber(value, fieldLabel) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new AppError(`${fieldLabel} must be greater than zero.`, 400);
  }
  return num;
}

function validateCategory(category) {
  const cat = String(category || 'other').trim();
  if (!PRODUCT_CATEGORIES.includes(cat)) {
    throw new AppError('Invalid product category.', 400);
  }
  return cat;
}

export async function listProducts(workshopId, { search = '', category = '', lowStockOnly = false } = {}) {
  const filter = { workshopId };

  const cleanSearch = String(search || '').trim();
  if (cleanSearch) {
    const safePattern = new RegExp(escapeRegex(cleanSearch), 'i');
    filter.$or = [
      { name: safePattern },
      { tamilName: safePattern },
      { supplierName: safePattern },
    ];
  }

  if (category && category !== 'all') {
    filter.category = validateCategory(category);
  }

  if (lowStockOnly === true || lowStockOnly === 'true') {
    filter.$expr = { $lte: ['$quantity', '$minStockLevel'] };
  }

  return Product.find(filter).sort({ name: 1 }).lean();
}

export async function createProduct(workshopId, userId, payload) {
  const name = requireNonEmptyString(payload.name, 'Product name');
  const tamilName = String(payload.tamilName || '').trim();
  const category = validateCategory(payload.category);
  const purchasePrice = parseNonNegativeNumber(payload.purchasePrice ?? 0, 'Purchase price');
  const sellingPrice = parseNonNegativeNumber(payload.sellingPrice ?? 0, 'Selling price');
  const quantity = parseNonNegativeNumber(payload.quantity ?? 0, 'Available quantity');
  const minStockLevel = parseNonNegativeNumber(payload.minStockLevel ?? 5, 'Minimum stock level');
  const supplierName = String(payload.supplierName || '').trim();

  const existing = await Product.findOne({
    workshopId,
    name: new RegExp(`^${escapeRegex(name)}$`, 'i'),
  }).lean();
  if (existing) {
    throw new AppError('A product with this name already exists in your inventory.', 409);
  }

  const product = await Product.create({
    workshopId,
    name,
    tamilName,
    category,
    purchasePrice,
    sellingPrice,
    quantity,
    minStockLevel,
    supplierName,
  });

  if (quantity > 0) {
    await StockHistory.create({
      workshopId,
      productId: product._id,
      productName: product.name,
      tamilProductName: product.tamilName,
      type: 'initial',
      quantityChange: quantity,
      previousQuantity: 0,
      newQuantity: quantity,
      unitCost: purchasePrice,
      supplierName,
      reason: 'Opening stock',
      createdBy: userId,
    });
  }

  return product.toObject();
}

export async function seedStarterProducts(workshopId) {
  const existingProducts = await Product.find({ workshopId }).select('name').lean();
  const existingNames = new Set(existingProducts.map((p) => p.name.toLowerCase()));

  const toInsert = STARTER_PRODUCTS.filter(
    (item) => !existingNames.has(item.name.toLowerCase())
  ).map((item) => ({
    ...item,
    workshopId,
    quantity: 0,
    supplierName: '',
  }));

  if (toInsert.length === 0) {
    return { addedCount: 0 };
  }

  await Product.insertMany(toInsert);
  return { addedCount: toInsert.length };
}

export async function updateProduct(workshopId, productId, payload) {
  assertValidObjectId(productId, 'product ID');
  const name = requireNonEmptyString(payload.name, 'Product name');
  const tamilName = String(payload.tamilName || '').trim();
  const category = validateCategory(payload.category);
  const purchasePrice = parseNonNegativeNumber(payload.purchasePrice ?? 0, 'Purchase price');
  const sellingPrice = parseNonNegativeNumber(payload.sellingPrice ?? 0, 'Selling price');
  const minStockLevel = parseNonNegativeNumber(payload.minStockLevel ?? 5, 'Minimum stock level');
  const supplierName = String(payload.supplierName || '').trim();

  const updated = await Product.findOneAndUpdate(
    { _id: productId, workshopId },
    {
      name,
      tamilName,
      category,
      purchasePrice,
      sellingPrice,
      minStockLevel,
      supplierName,
    },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new AppError('Product not found.', 404);
  }

  return updated;
}

export async function deleteProduct(workshopId, productId) {
  assertValidObjectId(productId, 'product ID');
  const deleted = await Product.findOneAndDelete({ _id: productId, workshopId }).lean();
  if (!deleted) {
    throw new AppError('Product not found.', 404);
  }
  await StockHistory.deleteMany({ workshopId, productId });
  return { deletedId: productId };
}

export async function recordPurchase(workshopId, userId, payload) {
  assertValidObjectId(payload.productId, 'product ID');
  const quantity = parsePositiveNumber(payload.quantity, 'Purchased quantity');
  const purchasePrice = parseNonNegativeNumber(payload.purchasePrice ?? 0, 'Purchase price');
  const supplierName = String(payload.supplierName || '').trim();
  const reason = String(payload.reason || '').trim() || 'Stock purchase';

  const updateFields = {
    $inc: { quantity },
    $set: { purchasePrice },
  };
  if (supplierName) {
    updateFields.$set.supplierName = supplierName;
  }

  const updated = await Product.findOneAndUpdate(
    { _id: payload.productId, workshopId },
    updateFields,
    { new: true }
  ).lean();

  if (!updated) {
    throw new AppError('Product not found.', 404);
  }

  const previousQuantity = updated.quantity - quantity;

  await StockHistory.create({
    workshopId,
    productId: updated._id,
    productName: updated.name,
    tamilProductName: updated.tamilName,
    type: 'purchase',
    quantityChange: quantity,
    previousQuantity,
    newQuantity: updated.quantity,
    unitCost: purchasePrice,
    supplierName: supplierName || updated.supplierName,
    reason,
    createdBy: userId,
  });

  return updated;
}

export async function deductStockAtomically(
  workshopId,
  userId,
  { productId, quantity, type = 'damage', reason = '', billId = null, session = null }
) {
  assertValidObjectId(productId, 'product ID');
  const deductQty = parsePositiveNumber(quantity, 'Quantity');

  const queryOptions = { new: true };
  if (session) {
    queryOptions.session = session;
  }

  // Atomic guard prevents negative stock even under concurrent requests.
  const updated = await Product.findOneAndUpdate(
    {
      _id: productId,
      workshopId,
      quantity: { $gte: deductQty },
    },
    { $inc: { quantity: -deductQty } },
    queryOptions
  ).lean();

  if (!updated) {
    const existing = await Product.findOne({ _id: productId, workshopId })
      .session(session || null)
      .lean();
    if (!existing) {
      throw new AppError('Product not found.', 404);
    }
    throw new AppError(
      `Insufficient stock for ${existing.name}. Available: ${existing.quantity}, requested: ${deductQty}.`,
      400
    );
  }

  const previousQuantity = updated.quantity + deductQty;
  const historyDoc = {
    workshopId,
    productId: updated._id,
    productName: updated.name,
    tamilProductName: updated.tamilName,
    type,
    quantityChange: -deductQty,
    previousQuantity,
    newQuantity: updated.quantity,
    unitCost: updated.purchasePrice,
    reason: String(reason || '').trim() || (type === 'sale' ? 'Used in bill' : 'Damaged / missing stock'),
    billId,
    createdBy: userId,
  };

  if (session) {
    await StockHistory.create([historyDoc], { session });
  } else {
    await StockHistory.create(historyDoc);
  }

  return updated;
}

export async function correctStockQuantity(workshopId, userId, payload) {
  assertValidObjectId(payload.productId, 'product ID');
  const newQuantity = parseNonNegativeNumber(payload.newQuantity, 'Corrected quantity');
  const reason = requireNonEmptyString(
    payload.reason || 'Manual stock correction',
    'Correction reason'
  );

  const existing = await Product.findOne({ _id: payload.productId, workshopId }).lean();
  if (!existing) {
    throw new AppError('Product not found.', 404);
  }

  const previousQuantity = existing.quantity;
  const quantityChange = newQuantity - previousQuantity;

  if (quantityChange === 0) {
    return existing;
  }

  const updated = await Product.findOneAndUpdate(
    { _id: payload.productId, workshopId },
    { $set: { quantity: newQuantity } },
    { new: true }
  ).lean();

  await StockHistory.create({
    workshopId,
    productId: updated._id,
    productName: updated.name,
    tamilProductName: updated.tamilName,
    type: 'correction',
    quantityChange,
    previousQuantity,
    newQuantity: updated.quantity,
    unitCost: updated.purchasePrice,
    reason,
    createdBy: userId,
  });

  return updated;
}

export async function listStockHistory(workshopId, { productId = '', type = '', limit = 60 } = {}) {
  const filter = { workshopId };
  if (productId) {
    assertValidObjectId(productId, 'product ID');
    filter.productId = productId;
  }
  if (type && type !== 'all') {
    filter.type = type;
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 60, 1), 200);
  return StockHistory.find(filter).sort({ createdAt: -1 }).limit(safeLimit).lean();
}


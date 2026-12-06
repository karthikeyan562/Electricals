import {
  STORAGE_KEYS,
  addRecord,
  deleteRecord,
  deleteRecordsWhere,
  filterRecords,
  findRecordById,
  getCollection,
  getItem,
  saveCollection,
  setItem,
} from '../storage/localStorageDb.js';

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

export const roundMoney = (val) => Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;

function normalizePhone(value) {
  return String(value || '').replace(/[\s()-]+/g, '').trim();
}

function validatePhone(value) {
  const cleaned = normalizePhone(value);
  if (!/^\+?[0-9]{8,15}$/.test(cleaned)) {
    throw new Error('Enter a valid phone number (8 to 15 digits).');
  }
  return cleaned;
}

function normalizeRegistration(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/\s+/g, '')
    .trim();
}

function requireText(value, label) {
  const trimmed = String(value || '').trim();
  if (!trimmed) {
    throw new Error(`${label} is required.`);
  }
  return trimmed;
}

function parseNonNegative(value, label) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`${label} must be zero or a positive number.`);
  }
  return num;
}

function parsePositive(value, label) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error(`${label} must be greater than zero.`);
  }
  return num;
}

async function hashPassword(password) {
  const input = `sk_electrical_local_salt:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-secure HTTP LAN contexts where crypto.subtle is unavailable.
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb_${(h2 >>> 0).toString(16)}_${(h1 >>> 0).toString(16)}`;
}

function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    workshopName: user.workshopName,
    phone: user.phone,
    role: user.role || 'owner',
    preferredLanguage: user.preferredLanguage || 'en',
  };
}

function getWorkshopIdOrThrow() {
  const session = getItem(STORAGE_KEYS.session);
  if (!session?.userId) {
    throw new Error('Authentication required. Please sign in.');
  }
  const user = findRecordById(STORAGE_KEYS.users, session.userId);
  if (!user) {
    setItem(STORAGE_KEYS.session, null);
    throw new Error('Session expired. Please sign in again.');
  }
  return user._id;
}

// ---------------- AUTH ----------------

export function getCurrentSessionUser() {
  const session = getItem(STORAGE_KEYS.session);
  if (!session?.userId) return null;
  const user = findRecordById(STORAGE_KEYS.users, session.userId);
  if (!user) {
    setItem(STORAGE_KEYS.session, null);
    return null;
  }
  return sanitizeUser(user);
}

export async function registerWorkshopAccount({
  name,
  workshopName,
  phone,
  password,
  preferredLanguage,
}) {
  const cleanName = requireText(name, 'Owner name');
  const cleanPhone = validatePhone(phone);
  const rawPassword = String(password || '');
  if (rawPassword.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }

  const users = getCollection(STORAGE_KEYS.users);
  if (users.some((u) => u.phone === cleanPhone)) {
    throw new Error('An account with this phone number already exists.');
  }

  const passwordHash = await hashPassword(rawPassword);
  const user = addRecord(STORAGE_KEYS.users, {
    name: cleanName,
    workshopName: String(workshopName || '').trim() || 'My Electrical',
    phone: cleanPhone,
    passwordHash,
    role: 'owner',
    preferredLanguage: preferredLanguage === 'ta' ? 'ta' : 'en',
  });

  setItem(STORAGE_KEYS.session, { userId: user._id });
  return sanitizeUser(user);
}

export async function loginWorkshopAccount({ phone, password }) {
  const cleanPhone = validatePhone(phone);
  const rawPassword = String(password || '');
  if (!rawPassword) {
    throw new Error('Password is required.');
  }

  const users = getCollection(STORAGE_KEYS.users);
  const user = users.find((u) => u.phone === cleanPhone);
  if (!user || !user.passwordHash) {
    throw new Error('Invalid phone number or password.');
  }

  const candidateHash = await hashPassword(rawPassword);
  if (candidateHash !== user.passwordHash) {
    throw new Error('Invalid phone number or password.');
  }

  setItem(STORAGE_KEYS.session, { userId: user._id });
  return sanitizeUser(user);
}

export function logoutWorkshopAccount() {
  setItem(STORAGE_KEYS.session, null);
}

// ---------------- CUSTOMERS & VEHICLES ----------------

export function listCustomers(search = '') {
  const workshopId = getWorkshopIdOrThrow();
  const customers = filterRecords(STORAGE_KEYS.customers, (c) => c.workshopId === workshopId).sort(
    (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
  );
  const vehicles = filterRecords(STORAGE_KEYS.vehicles, (v) => v.workshopId === workshopId);

  const vehiclesByCust = new Map();
  for (const v of vehicles) {
    if (!vehiclesByCust.has(v.customerId)) vehiclesByCust.set(v.customerId, []);
    vehiclesByCust.get(v.customerId).push(v);
  }

  const hydrated = customers.map((c) => ({
    ...c,
    vehicles: vehiclesByCust.get(c._id) || [],
  }));

  const q = String(search || '').trim().toLowerCase();
  if (!q) return hydrated;
  const qPlate = q.replace(/\s+/g, '');

  return hydrated.filter((c) => {
    if (c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)) return true;
    return c.vehicles.some(
      (v) =>
        v.registrationNumber.toLowerCase().includes(qPlate) ||
        v.brand.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q)
    );
  });
}

export function createCustomer(payload) {
  const workshopId = getWorkshopIdOrThrow();
  const name = requireText(payload.name, 'Customer name');
  const phone = validatePhone(payload.phone);
  const notes = String(payload.notes || '').trim();

  const existingPhone = filterRecords(
    STORAGE_KEYS.customers,
    (c) => c.workshopId === workshopId && c.phone === phone
  );
  if (existingPhone.length > 0) {
    throw new Error('A customer with this phone number already exists.');
  }

  const regNumber = normalizeRegistration(payload.registrationNumber);
  const brand = String(payload.brand || '').trim();
  const model = String(payload.model || '').trim();
  const hasAnyVehicle = Boolean(regNumber || brand || model);

  if (hasAnyVehicle && (!regNumber || !brand || !model)) {
    throw new Error(
      'Vehicle registration number, brand, and model are all required when adding a vehicle.'
    );
  }

  if (regNumber) {
    const existingPlate = filterRecords(
      STORAGE_KEYS.vehicles,
      (v) => v.workshopId === workshopId && v.registrationNumber === regNumber
    );
    if (existingPlate.length > 0) {
      throw new Error('A vehicle with this registration number already exists.');
    }
  }

  const customer = addRecord(STORAGE_KEYS.customers, {
    workshopId,
    name,
    phone,
    notes,
  });

  const vehicles = [];
  if (hasAnyVehicle) {
    const vehicle = addRecord(STORAGE_KEYS.vehicles, {
      workshopId,
      customerId: customer._id,
      registrationNumber: regNumber,
      brand,
      model,
      notes: '',
    });
    vehicles.push(vehicle);
  }

  return { ...customer, vehicles };
}

export function getCustomerById(customerId) {
  const workshopId = getWorkshopIdOrThrow();
  const customer = findRecordById(STORAGE_KEYS.customers, customerId);
  if (!customer || customer.workshopId !== workshopId) {
    throw new Error('Customer not found.');
  }

  const vehicles = filterRecords(
    STORAGE_KEYS.vehicles,
    (v) => v.workshopId === workshopId && v.customerId === customer._id
  ).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const bills = filterRecords(
    STORAGE_KEYS.bills,
    (b) => b.workshopId === workshopId && b.customerId === customer._id
  ).sort((a, b) => new Date(b.billDate) - new Date(a.billDate));

  return { ...customer, vehicles, bills };
}

export function updateCustomer(customerId, payload) {
  const workshopId = getWorkshopIdOrThrow();
  const existing = findRecordById(STORAGE_KEYS.customers, customerId);
  if (!existing || existing.workshopId !== workshopId) {
    throw new Error('Customer not found.');
  }

  const name = requireText(payload.name, 'Customer name');
  const phone = validatePhone(payload.phone);
  const notes = String(payload.notes || '').trim();

  const duplicate = filterRecords(
    STORAGE_KEYS.customers,
    (c) => c.workshopId === workshopId && c.phone === phone && c._id !== customerId
  );
  if (duplicate.length > 0) {
    throw new Error('A customer with this phone number already exists.');
  }

  const all = getCollection(STORAGE_KEYS.customers);
  let updated = null;
  saveCollection(
    STORAGE_KEYS.customers,
    all.map((c) => {
      if (c._id !== customerId) return c;
      updated = { ...c, name, phone, notes, updatedAt: new Date().toISOString() };
      return updated;
    })
  );

  const vehicles = filterRecords(
    STORAGE_KEYS.vehicles,
    (v) => v.workshopId === workshopId && v.customerId === customerId
  );
  return { ...updated, vehicles };
}

export function deleteCustomer(customerId) {
  const workshopId = getWorkshopIdOrThrow();
  const customer = findRecordById(STORAGE_KEYS.customers, customerId);
  if (!customer || customer.workshopId !== workshopId) {
    throw new Error('Customer not found.');
  }

  const customerBills = filterRecords(
    STORAGE_KEYS.bills,
    (b) => b.workshopId === workshopId && b.customerId === customerId
  );
  if (customerBills.length > 0) {
    throw new Error(
      'Cannot delete a customer who has saved bills. Keep their record for invoice history.'
    );
  }

  deleteRecordsWhere(
    STORAGE_KEYS.vehicles,
    (v) => v.workshopId === workshopId && v.customerId === customerId
  );
  deleteRecord(STORAGE_KEYS.customers, customerId);
  return { deletedId: customerId };
}

export function addVehicleToCustomer(customerId, payload) {
  const workshopId = getWorkshopIdOrThrow();
  const customer = findRecordById(STORAGE_KEYS.customers, customerId);
  if (!customer || customer.workshopId !== workshopId) {
    throw new Error('Customer not found.');
  }

  const registrationNumber = normalizeRegistration(
    requireText(payload.registrationNumber, 'Vehicle registration number')
  );
  const brand = requireText(payload.brand, 'Vehicle brand');
  const model = requireText(payload.model, 'Vehicle model');
  const notes = String(payload.notes || '').trim();

  const dup = filterRecords(
    STORAGE_KEYS.vehicles,
    (v) => v.workshopId === workshopId && v.registrationNumber === registrationNumber
  );
  if (dup.length > 0) {
    throw new Error('A vehicle with this registration number already exists.');
  }

  return addRecord(STORAGE_KEYS.vehicles, {
    workshopId,
    customerId,
    registrationNumber,
    brand,
    model,
    notes,
  });
}

export function updateVehicle(vehicleId, payload) {
  const workshopId = getWorkshopIdOrThrow();
  const existing = findRecordById(STORAGE_KEYS.vehicles, vehicleId);
  if (!existing || existing.workshopId !== workshopId) {
    throw new Error('Vehicle not found.');
  }

  const registrationNumber = normalizeRegistration(
    requireText(payload.registrationNumber, 'Vehicle registration number')
  );
  const brand = requireText(payload.brand, 'Vehicle brand');
  const model = requireText(payload.model, 'Vehicle model');
  const notes = String(payload.notes || '').trim();

  const dup = filterRecords(
    STORAGE_KEYS.vehicles,
    (v) =>
      v.workshopId === workshopId &&
      v.registrationNumber === registrationNumber &&
      v._id !== vehicleId
  );
  if (dup.length > 0) {
    throw new Error('A vehicle with this registration number already exists.');
  }

  let updated = null;
  saveCollection(
    STORAGE_KEYS.vehicles,
    getCollection(STORAGE_KEYS.vehicles).map((v) => {
      if (v._id !== vehicleId) return v;
      updated = {
        ...v,
        registrationNumber,
        brand,
        model,
        notes,
        updatedAt: new Date().toISOString(),
      };
      return updated;
    })
  );
  return updated;
}

export function deleteVehicle(vehicleId) {
  const workshopId = getWorkshopIdOrThrow();
  const existing = findRecordById(STORAGE_KEYS.vehicles, vehicleId);
  if (!existing || existing.workshopId !== workshopId) {
    throw new Error('Vehicle not found.');
  }
  deleteRecord(STORAGE_KEYS.vehicles, vehicleId);
  return { deletedId: vehicleId };
}

// ---------------- INVENTORY / STOCK ----------------

export function listProducts({ search = '', category = 'all', lowStockOnly = false } = {}) {
  const workshopId = getWorkshopIdOrThrow();
  let items = filterRecords(STORAGE_KEYS.products, (p) => p.workshopId === workshopId).sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  const q = String(search || '').trim().toLowerCase();
  if (q) {
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.tamilName || '').toLowerCase().includes(q) ||
        (p.supplierName || '').toLowerCase().includes(q)
    );
  }

  if (category && category !== 'all') {
    items = items.filter((p) => p.category === category);
  }

  if (lowStockOnly) {
    items = items.filter((p) => Number(p.quantity) <= Number(p.minStockLevel));
  }

  return items;
}

export function createProduct(payload) {
  const workshopId = getWorkshopIdOrThrow();
  const name = requireText(payload.name, 'Product name');
  const tamilName = String(payload.tamilName || '').trim();
  const category = String(payload.category || 'other').trim();
  const purchasePrice = parseNonNegative(payload.purchasePrice ?? 0, 'Purchase price');
  const sellingPrice = parseNonNegative(payload.sellingPrice ?? 0, 'Selling price');
  const quantity = parseNonNegative(payload.quantity ?? 0, 'Available quantity');
  const minStockLevel = parseNonNegative(payload.minStockLevel ?? 5, 'Minimum stock level');
  const supplierName = String(payload.supplierName || '').trim();

  const dup = filterRecords(
    STORAGE_KEYS.products,
    (p) => p.workshopId === workshopId && p.name.toLowerCase() === name.toLowerCase()
  );
  if (dup.length > 0) {
    throw new Error('A product with this name already exists in your inventory.');
  }

  const product = addRecord(STORAGE_KEYS.products, {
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
    addRecord(STORAGE_KEYS.stockHistory, {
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
      billId: null,
    });
  }

  return product;
}

export function seedStarterProducts() {
  const workshopId = getWorkshopIdOrThrow();
  const existing = filterRecords(STORAGE_KEYS.products, (p) => p.workshopId === workshopId);
  const existingNames = new Set(existing.map((p) => p.name.toLowerCase()));

  let addedCount = 0;
  for (const item of STARTER_PRODUCTS) {
    if (!existingNames.has(item.name.toLowerCase())) {
      addRecord(STORAGE_KEYS.products, {
        ...item,
        workshopId,
        quantity: 0,
        supplierName: '',
      });
      addedCount += 1;
    }
  }
  return { addedCount };
}

export function updateProduct(productId, payload) {
  const workshopId = getWorkshopIdOrThrow();
  const existing = findRecordById(STORAGE_KEYS.products, productId);
  if (!existing || existing.workshopId !== workshopId) {
    throw new Error('Product not found.');
  }

  const name = requireText(payload.name, 'Product name');
  const tamilName = String(payload.tamilName || '').trim();
  const category = String(payload.category || 'other').trim();
  const purchasePrice = parseNonNegative(payload.purchasePrice ?? 0, 'Purchase price');
  const sellingPrice = parseNonNegative(payload.sellingPrice ?? 0, 'Selling price');
  const minStockLevel = parseNonNegative(payload.minStockLevel ?? 5, 'Minimum stock level');
  const supplierName = String(payload.supplierName || '').trim();

  const dup = filterRecords(
    STORAGE_KEYS.products,
    (p) =>
      p.workshopId === workshopId &&
      p.name.toLowerCase() === name.toLowerCase() &&
      p._id !== productId
  );
  if (dup.length > 0) {
    throw new Error('A product with this name already exists in your inventory.');
  }

  let updated = null;
  saveCollection(
    STORAGE_KEYS.products,
    getCollection(STORAGE_KEYS.products).map((p) => {
      if (p._id !== productId) return p;
      updated = {
        ...p,
        name,
        tamilName,
        category,
        purchasePrice,
        sellingPrice,
        minStockLevel,
        supplierName,
        updatedAt: new Date().toISOString(),
      };
      return updated;
    })
  );
  return updated;
}

export function deleteProduct(productId) {
  const workshopId = getWorkshopIdOrThrow();
  const existing = findRecordById(STORAGE_KEYS.products, productId);
  if (!existing || existing.workshopId !== workshopId) {
    throw new Error('Product not found.');
  }
  deleteRecord(STORAGE_KEYS.products, productId);
  deleteRecordsWhere(
    STORAGE_KEYS.stockHistory,
    (h) => h.workshopId === workshopId && h.productId === productId
  );
  return { deletedId: productId };
}

export function recordPurchase({ productId, quantity, purchasePrice, supplierName, reason }) {
  const workshopId = getWorkshopIdOrThrow();
  const prod = findRecordById(STORAGE_KEYS.products, productId);
  if (!prod || prod.workshopId !== workshopId) {
    throw new Error('Product not found.');
  }

  const qty = parsePositive(quantity, 'Purchased quantity');
  const cost = parseNonNegative(purchasePrice ?? 0, 'Purchase price');
  const cleanSupplier = String(supplierName || '').trim();
  const cleanReason = String(reason || '').trim() || 'Stock purchase';

  const previousQuantity = Number(prod.quantity || 0);
  const newQuantity = previousQuantity + qty;

  let updated = null;
  saveCollection(
    STORAGE_KEYS.products,
    getCollection(STORAGE_KEYS.products).map((p) => {
      if (p._id !== productId) return p;
      updated = {
        ...p,
        quantity: newQuantity,
        purchasePrice: cost,
        ...(cleanSupplier ? { supplierName: cleanSupplier } : {}),
        updatedAt: new Date().toISOString(),
      };
      return updated;
    })
  );

  addRecord(STORAGE_KEYS.stockHistory, {
    workshopId,
    productId: updated._id,
    productName: updated.name,
    tamilProductName: updated.tamilName,
    type: 'purchase',
    quantityChange: qty,
    previousQuantity,
    newQuantity,
    unitCost: cost,
    supplierName: cleanSupplier || updated.supplierName,
    reason: cleanReason,
    billId: null,
  });

  return updated;
}

function deductProductStock(
  workshopId,
  { productId, quantity, type = 'damage', reason = '', billId = null }
) {
  const prod = findRecordById(STORAGE_KEYS.products, productId);
  if (!prod || prod.workshopId !== workshopId) {
    throw new Error('Product not found.');
  }

  const deductQty = parsePositive(quantity, 'Quantity');
  const previousQuantity = Number(prod.quantity || 0);
  if (previousQuantity < deductQty) {
    throw new Error(
      `Insufficient stock for ${prod.name}. Available: ${previousQuantity}, requested: ${deductQty}.`
    );
  }

  const newQuantity = previousQuantity - deductQty;
  let updated = null;
  saveCollection(
    STORAGE_KEYS.products,
    getCollection(STORAGE_KEYS.products).map((p) => {
      if (p._id !== productId) return p;
      updated = {
        ...p,
        quantity: newQuantity,
        updatedAt: new Date().toISOString(),
      };
      return updated;
    })
  );

  addRecord(STORAGE_KEYS.stockHistory, {
    workshopId,
    productId: updated._id,
    productName: updated.name,
    tamilProductName: updated.tamilName,
    type,
    quantityChange: -deductQty,
    previousQuantity,
    newQuantity,
    unitCost: updated.purchasePrice || 0,
    supplierName: '',
    reason: String(reason || '').trim() || (type === 'sale' ? 'Used in bill' : 'Damaged / missing stock'),
    billId,
  });

  return updated;
}

export function recordDamage({ productId, quantity, reason }) {
  const workshopId = getWorkshopIdOrThrow();
  return deductProductStock(workshopId, {
    productId,
    quantity,
    type: 'damage',
    reason: reason || 'Damaged / missing stock',
  });
}

export function correctStockQuantity({ productId, newQuantity, reason }) {
  const workshopId = getWorkshopIdOrThrow();
  const prod = findRecordById(STORAGE_KEYS.products, productId);
  if (!prod || prod.workshopId !== workshopId) {
    throw new Error('Product not found.');
  }

  const cleanNewQty = parseNonNegative(newQuantity, 'Corrected quantity');
  const cleanReason = requireText(reason || 'Manual stock correction', 'Correction reason');
  const previousQuantity = Number(prod.quantity || 0);
  const delta = cleanNewQty - previousQuantity;
  if (delta === 0) return prod;

  let updated = null;
  saveCollection(
    STORAGE_KEYS.products,
    getCollection(STORAGE_KEYS.products).map((p) => {
      if (p._id !== productId) return p;
      updated = {
        ...p,
        quantity: cleanNewQty,
        updatedAt: new Date().toISOString(),
      };
      return updated;
    })
  );

  addRecord(STORAGE_KEYS.stockHistory, {
    workshopId,
    productId: updated._id,
    productName: updated.name,
    tamilProductName: updated.tamilName,
    type: 'correction',
    quantityChange: delta,
    previousQuantity,
    newQuantity: cleanNewQty,
    unitCost: updated.purchasePrice || 0,
    supplierName: '',
    reason: cleanReason,
    billId: null,
  });

  return updated;
}

export function listStockHistory({ productId = '', type = 'all', limit = 60 } = {}) {
  const workshopId = getWorkshopIdOrThrow();
  let items = filterRecords(STORAGE_KEYS.stockHistory, (h) => h.workshopId === workshopId).sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  if (productId) items = items.filter((h) => h.productId === productId);
  if (type && type !== 'all') items = items.filter((h) => h.type === type);
  return items.slice(0, limit);
}

// ---------------- BILLING & PAYMENTS ----------------

export function calculateBillTotals({
  parts = [],
  labourItems = [],
  otherCharges = 0,
  discount = 0,
  amountReceived = 0,
}) {
  const cleanParts = parts.map((item, idx) => {
    const name = requireText(item.name, `Part #${idx + 1} name`);
    const quantity = parsePositive(item.quantity, `Part #${idx + 1} quantity`);
    const unitPrice = parseNonNegative(item.unitPrice, `Part #${idx + 1} unit price`);
    const purchasePrice = parseNonNegative(item.purchasePrice ?? 0, `Part #${idx + 1} purchase price`);
    return {
      productId: item.isCustom || !item.productId ? null : item.productId,
      isCustom: Boolean(item.isCustom || !item.productId),
      name,
      tamilName: String(item.tamilName || '').trim(),
      quantity,
      unitPrice: roundMoney(unitPrice),
      purchasePrice: roundMoney(purchasePrice),
      subtotal: roundMoney(quantity * unitPrice),
    };
  });

  const cleanLabour = labourItems.map((item, idx) => ({
    description: requireText(item.description, `Labour #${idx + 1} description`),
    amount: roundMoney(parseNonNegative(item.amount, `Labour #${idx + 1} amount`)),
  }));

  if (cleanParts.length === 0 && cleanLabour.length === 0) {
    throw new Error('Add at least one spare part or labour charge to create a bill.');
  }

  const partsTotal = roundMoney(cleanParts.reduce((sum, p) => sum + p.subtotal, 0));
  const labourTotal = roundMoney(cleanLabour.reduce((sum, l) => sum + l.amount, 0));
  const cleanOther = roundMoney(parseNonNegative(otherCharges ?? 0, 'Other charges'));
  const cleanDiscount = roundMoney(parseNonNegative(discount ?? 0, 'Discount'));

  const gross = roundMoney(partsTotal + labourTotal + cleanOther);
  if (cleanDiscount > gross) {
    throw new Error('Discount cannot exceed the gross bill amount.');
  }

  const totalAmount = roundMoney(gross - cleanDiscount);
  const cleanReceived = roundMoney(parseNonNegative(amountReceived ?? 0, 'Amount received'));
  if (cleanReceived > totalAmount) {
    throw new Error('Amount received cannot exceed the total bill amount.');
  }

  const balanceDue = roundMoney(totalAmount - cleanReceived);
  let paymentStatus = 'unpaid';
  if (totalAmount === 0 || balanceDue === 0) {
    paymentStatus = 'paid';
  } else if (cleanReceived > 0) {
    paymentStatus = 'partial';
  }

  return {
    parts: cleanParts,
    labourItems: cleanLabour,
    partsTotal,
    labourTotal,
    otherCharges: cleanOther,
    discount: cleanDiscount,
    totalAmount,
    amountReceived: cleanReceived,
    balanceDue,
    paymentStatus,
  };
}

function generateBillNumber(workshopId) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const prefix = `SK-${y}${m}${d}-`;

  const matching = filterRecords(
    STORAGE_KEYS.bills,
    (b) => b.workshopId === workshopId && b.billNumber?.startsWith(prefix)
  ).sort((a, b) => b.billNumber.localeCompare(a.billNumber));

  let seq = 1;
  if (matching[0]?.billNumber) {
    const tail = Number(matching[0].billNumber.slice(prefix.length));
    if (Number.isFinite(tail)) seq = tail + 1;
  }
  return `${prefix}${String(seq).padStart(4, '0')}`;
}

function resolveTrackedParts(workshopId, rawParts = []) {
  return rawParts.map((item) => {
    if (item.isCustom || !item.productId) {
      return {
        ...item,
        productId: null,
        isCustom: true,
        purchasePrice: 0,
      };
    }
    const prod = findRecordById(STORAGE_KEYS.products, item.productId);
    if (!prod || prod.workshopId !== workshopId) {
      throw new Error(`Selected spare part "${item.name || item.productId}" was not found.`);
    }
    return {
      ...item,
      productId: prod._id,
      isCustom: false,
      name: prod.name,
      tamilName: prod.tamilName || '',
      purchasePrice: prod.purchasePrice || 0,
    };
  });
}

function verifySufficientStock(workshopId, parts) {
  const requestedByProduct = new Map();
  for (const item of parts) {
    if (item.isCustom || !item.productId) continue;
    requestedByProduct.set(
      item.productId,
      (requestedByProduct.get(item.productId) || 0) + Number(item.quantity)
    );
  }

  for (const [productId, reqQty] of requestedByProduct.entries()) {
    const prod = findRecordById(STORAGE_KEYS.products, productId);
    if (!prod || prod.workshopId !== workshopId) {
      throw new Error('One of the selected spare parts no longer exists.');
    }
    if (Number(prod.quantity) < reqQty) {
      throw new Error(
        `Insufficient stock for ${prod.name}. Available: ${prod.quantity}, requested: ${reqQty}.`
      );
    }
  }
}

export function createBill(payload) {
  const workshopId = getWorkshopIdOrThrow();
  const customer = findRecordById(STORAGE_KEYS.customers, payload.customerId);
  if (!customer || customer.workshopId !== workshopId) {
    throw new Error('Customer not found.');
  }

  const complaint = requireText(payload.complaint, 'Repair complaint');
  const status = payload.status === 'draft' ? 'draft' : 'finalized';

  let vehicleId = null;
  let vehicleRegistration = normalizeRegistration(payload.vehicleRegistration);
  let vehicleBrand = String(payload.vehicleBrand || '').trim();
  let vehicleModel = String(payload.vehicleModel || '').trim();

  if (payload.vehicleId) {
    const vehicle = findRecordById(STORAGE_KEYS.vehicles, payload.vehicleId);
    if (!vehicle || vehicle.workshopId !== workshopId || vehicle.customerId !== customer._id) {
      throw new Error('Selected vehicle was not found for this customer.');
    }
    vehicleId = vehicle._id;
    vehicleRegistration = vehicle.registrationNumber;
    vehicleBrand = vehicle.brand;
    vehicleModel = vehicle.model;
  } else if (payload.saveVehicle && vehicleRegistration && vehicleBrand && vehicleModel) {
    const existingPlate = filterRecords(
      STORAGE_KEYS.vehicles,
      (v) => v.workshopId === workshopId && v.registrationNumber === vehicleRegistration
    );
    if (existingPlate.length === 0) {
      const createdVehicle = addRecord(STORAGE_KEYS.vehicles, {
        workshopId,
        customerId: customer._id,
        registrationNumber: vehicleRegistration,
        brand: vehicleBrand,
        model: vehicleModel,
        notes: '',
      });
      vehicleId = createdVehicle._id;
    }
  }

  const resolvedParts = resolveTrackedParts(workshopId, payload.parts || []);
  const totals = calculateBillTotals({
    parts: resolvedParts,
    labourItems: payload.labourItems || [],
    otherCharges: payload.otherCharges,
    discount: payload.discount,
    amountReceived: payload.amountReceived,
  });

  if (status === 'finalized') {
    verifySufficientStock(workshopId, totals.parts);
  }

  const validMethods = ['cash', 'upi', 'card', 'bank', 'unpaid'];
  const paymentMethod =
    totals.amountReceived === 0
      ? 'unpaid'
      : validMethods.includes(payload.paymentMethod) && payload.paymentMethod !== 'unpaid'
        ? payload.paymentMethod
        : 'cash';

  const billNumber = generateBillNumber(workshopId);
  const billDate = payload.billDate ? new Date(payload.billDate).toISOString() : new Date().toISOString();

  const bill = addRecord(STORAGE_KEYS.bills, {
    workshopId,
    billNumber,
    status,
    customerId: customer._id,
    customerName: customer.name,
    customerPhone: customer.phone,
    vehicleId,
    vehicleRegistration,
    vehicleBrand,
    vehicleModel,
    complaint,
    ...totals,
    paymentMethod,
    billDate,
    notes: String(payload.notes || '').trim(),
  });

  if (status === 'finalized') {
    for (const part of totals.parts) {
      if (part.isCustom || !part.productId) continue;
      deductProductStock(workshopId, {
        productId: part.productId,
        quantity: part.quantity,
        type: 'sale',
        reason: `Bill ${bill.billNumber}`,
        billId: bill._id,
      });
    }

    if (totals.amountReceived > 0) {
      addRecord(STORAGE_KEYS.payments, {
        workshopId,
        billId: bill._id,
        customerId: customer._id,
        amount: totals.amountReceived,
        method: paymentMethod === 'unpaid' ? 'cash' : paymentMethod,
        notes: `Initial payment for ${bill.billNumber}`,
        paidAt: bill.billDate,
      });
    }
  }

  return bill;
}

export function finalizeDraftBill(billId) {
  const workshopId = getWorkshopIdOrThrow();
  const bill = findRecordById(STORAGE_KEYS.bills, billId);
  if (!bill || bill.workshopId !== workshopId) {
    throw new Error('Bill not found.');
  }
  if (bill.status === 'finalized') {
    throw new Error('This bill is already finalized.');
  }

  verifySufficientStock(workshopId, bill.parts || []);
  for (const part of bill.parts || []) {
    if (part.isCustom || !part.productId) continue;
    deductProductStock(workshopId, {
      productId: part.productId,
      quantity: part.quantity,
      type: 'sale',
      reason: `Bill ${bill.billNumber}`,
      billId: bill._id,
    });
  }

  let updated = null;
  saveCollection(
    STORAGE_KEYS.bills,
    getCollection(STORAGE_KEYS.bills).map((b) => {
      if (b._id !== billId) return b;
      updated = { ...b, status: 'finalized', updatedAt: new Date().toISOString() };
      return updated;
    })
  );

  if (updated.amountReceived > 0) {
    addRecord(STORAGE_KEYS.payments, {
      workshopId,
      billId: updated._id,
      customerId: updated.customerId,
      amount: updated.amountReceived,
      method: updated.paymentMethod === 'unpaid' ? 'cash' : updated.paymentMethod,
      notes: `Payment on finalizing ${updated.billNumber}`,
      paidAt: new Date().toISOString(),
    });
  }

  return updated;
}

export function listBills({ search = '', status = 'all', paymentStatus = 'all' } = {}) {
  const workshopId = getWorkshopIdOrThrow();
  let items = filterRecords(STORAGE_KEYS.bills, (b) => b.workshopId === workshopId).sort(
    (a, b) => new Date(b.billDate) - new Date(a.billDate)
  );

  if (status === 'draft' || status === 'finalized') {
    items = items.filter((b) => b.status === status);
  }
  if (['paid', 'partial', 'unpaid'].includes(paymentStatus)) {
    items = items.filter((b) => b.paymentStatus === paymentStatus);
  }

  const q = String(search || '').trim().toLowerCase();
  if (q) {
    items = items.filter(
      (b) =>
        b.billNumber.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.customerPhone.toLowerCase().includes(q) ||
        (b.vehicleRegistration || '').toLowerCase().includes(q) ||
        b.complaint.toLowerCase().includes(q)
    );
  }

  return items;
}

export function getBillDetails(billId) {
  const workshopId = getWorkshopIdOrThrow();
  const bill = findRecordById(STORAGE_KEYS.bills, billId);
  if (!bill || bill.workshopId !== workshopId) {
    throw new Error('Bill not found.');
  }

  const payments = filterRecords(
    STORAGE_KEYS.payments,
    (p) => p.workshopId === workshopId && p.billId === bill._id
  ).sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));

  const user = findRecordById(STORAGE_KEYS.users, workshopId);
  const workshop = user
    ? { name: user.name, workshopName: user.workshopName, phone: user.phone }
    : null;

  return { bill, payments, workshop };
}

export function recordBillPayment(billId, { amount, method = 'cash', notes = '' }) {
  const workshopId = getWorkshopIdOrThrow();
  const bill = findRecordById(STORAGE_KEYS.bills, billId);
  if (!bill || bill.workshopId !== workshopId) {
    throw new Error('Bill not found.');
  }
  if (bill.status !== 'finalized') {
    throw new Error('Finalize the draft bill before recording payments.');
  }

  const cleanAmount = roundMoney(parsePositive(amount, 'Payment amount'));
  if (cleanAmount > Number(bill.balanceDue)) {
    throw new Error(
      `Payment amount (${cleanAmount}) exceeds pending balance (${bill.balanceDue}).`
    );
  }

  const validMethods = ['cash', 'upi', 'card', 'bank'];
  const cleanMethod = validMethods.includes(method) ? method : 'cash';

  const payment = addRecord(STORAGE_KEYS.payments, {
    workshopId,
    billId: bill._id,
    customerId: bill.customerId,
    amount: cleanAmount,
    method: cleanMethod,
    notes: String(notes || '').trim(),
    paidAt: new Date().toISOString(),
  });

  const nextReceived = roundMoney(Number(bill.amountReceived) + cleanAmount);
  const nextBalance = roundMoney(Math.max(0, Number(bill.totalAmount) - nextReceived));
  const nextStatus = nextBalance === 0 ? 'paid' : 'partial';

  let updatedBill = null;
  saveCollection(
    STORAGE_KEYS.bills,
    getCollection(STORAGE_KEYS.bills).map((b) => {
      if (b._id !== billId) return b;
      updatedBill = {
        ...b,
        amountReceived: nextReceived,
        balanceDue: nextBalance,
        paymentMethod: cleanMethod,
        paymentStatus: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      return updatedBill;
    })
  );

  return { bill: updatedBill, payment };
}

export function deleteDraftBill(billId) {
  const workshopId = getWorkshopIdOrThrow();
  const bill = findRecordById(STORAGE_KEYS.bills, billId);
  if (!bill || bill.workshopId !== workshopId) {
    throw new Error('Bill not found.');
  }
  if (bill.status !== 'draft') {
    throw new Error('Finalized bills cannot be deleted to preserve inventory and accounts.');
  }
  deleteRecord(STORAGE_KEYS.bills, billId);
  return { deletedId: billId };
}

// ---------------- DASHBOARD & REPORTS ----------------

export function getDashboardSummary() {
  const workshopId = getWorkshopIdOrThrow();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const customers = filterRecords(STORAGE_KEYS.customers, (c) => c.workshopId === workshopId);
  const vehicles = filterRecords(STORAGE_KEYS.vehicles, (v) => v.workshopId === workshopId);
  const products = filterRecords(STORAGE_KEYS.products, (p) => p.workshopId === workshopId);
  const bills = filterRecords(
    STORAGE_KEYS.bills,
    (b) => b.workshopId === workshopId && b.status === 'finalized'
  );
  const payments = filterRecords(STORAGE_KEYS.payments, (p) => p.workshopId === workshopId);

  const todaysBills = bills.filter((b) => new Date(b.billDate) >= startOfToday);
  const todaysPayments = payments.filter((p) => new Date(p.paidAt) >= startOfToday);

  return {
    todaysJobs: todaysBills.length,
    todaysBilling: roundMoney(todaysBills.reduce((s, b) => s + Number(b.totalAmount || 0), 0)),
    paymentsReceived: roundMoney(todaysPayments.reduce((s, p) => s + Number(p.amount || 0), 0)),
    pendingPayments: roundMoney(bills.reduce((s, b) => s + Number(b.balanceDue || 0), 0)),
    totalSpareParts: products.length,
    lowStockItems: products.filter((p) => Number(p.quantity) <= Number(p.minStockLevel)).length,
    totalCustomers: customers.length,
    totalVehicles: vehicles.length,
  };
}

function getPeriodStartDate(period) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (period === 'daily') return start;
  if (period === 'weekly') {
    start.setDate(start.getDate() - 6);
    return start;
  }
  if (period === 'monthly') {
    start.setDate(1);
    return start;
  }
  return null;
}

export function getWorkshopReports(period = 'daily') {
  const workshopId = getWorkshopIdOrThrow();
  const startDate = getPeriodStartDate(period);

  const allFinalizedBills = filterRecords(
    STORAGE_KEYS.bills,
    (b) => b.workshopId === workshopId && b.status === 'finalized'
  ).sort((a, b) => new Date(b.billDate) - new Date(a.billDate));

  const finalizedBills = startDate
    ? allFinalizedBills.filter((b) => new Date(b.billDate) >= startDate)
    : allFinalizedBills;

  const periodPayments = filterRecords(STORAGE_KEYS.payments, (p) => {
    if (p.workshopId !== workshopId) return false;
    return startDate ? new Date(p.paidAt) >= startDate : true;
  });

  const lowStockProducts = filterRecords(
    STORAGE_KEYS.products,
    (p) => p.workshopId === workshopId && Number(p.quantity) <= Number(p.minStockLevel)
  ).sort((a, b) => Number(a.quantity) - Number(b.quantity));

  const purchaseHistory = filterRecords(STORAGE_KEYS.stockHistory, (h) => {
    if (h.workshopId !== workshopId || h.type !== 'purchase') return false;
    return startDate ? new Date(h.createdAt) >= startDate : true;
  })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 30);

  let revenue = 0;
  let estimatedPartsCost = 0;
  let periodPending = 0;
  const partsUsageMap = new Map();

  for (const bill of finalizedBills) {
    revenue += Number(bill.totalAmount || 0);
    periodPending += Number(bill.balanceDue || 0);
    for (const part of bill.parts || []) {
      if (!part.isCustom) {
        estimatedPartsCost += Number(part.purchasePrice || 0) * Number(part.quantity || 0);
      }
      const key = part.productId || `custom:${part.name.toLowerCase()}`;
      const prev = partsUsageMap.get(key) || {
        key,
        name: part.name,
        tamilName: part.tamilName || '',
        isCustom: Boolean(part.isCustom),
        quantityUsed: 0,
        salesTotal: 0,
      };
      prev.quantityUsed += Number(part.quantity || 0);
      prev.salesTotal = roundMoney(prev.salesTotal + Number(part.subtotal || 0));
      partsUsageMap.set(key, prev);
    }
  }

  const cashReceived = roundMoney(
    periodPayments.reduce((s, p) => s + Number(p.amount || 0), 0)
  );
  revenue = roundMoney(revenue);
  estimatedPartsCost = roundMoney(estimatedPartsCost);

  return {
    period,
    billCount: finalizedBills.length,
    revenue,
    estimatedPartsCost,
    grossProfitEstimate: roundMoney(revenue - estimatedPartsCost),
    cashReceived,
    periodPending: roundMoney(periodPending),
    totalPendingBalance: roundMoney(
      allFinalizedBills.reduce((s, b) => s + Number(b.balanceDue || 0), 0)
    ),
    mostUsedParts: Array.from(partsUsageMap.values())
      .sort((a, b) => b.quantityUsed - a.quantityUsed)
      .slice(0, 15),
    lowStockProducts,
    purchaseHistory,
    recentBills: finalizedBills.slice(0, 15),
  };
}

export function exportWorkshopBackup() {
  const workshopId = getWorkshopIdOrThrow();
  const customers = filterRecords(STORAGE_KEYS.customers, (c) => c.workshopId === workshopId);
  const vehicles = filterRecords(STORAGE_KEYS.vehicles, (v) => v.workshopId === workshopId);
  const products = filterRecords(STORAGE_KEYS.products, (p) => p.workshopId === workshopId);
  const bills = filterRecords(STORAGE_KEYS.bills, (b) => b.workshopId === workshopId);
  const payments = filterRecords(STORAGE_KEYS.payments, (p) => p.workshopId === workshopId);
  const stockHistory = filterRecords(
    STORAGE_KEYS.stockHistory,
    (h) => h.workshopId === workshopId
  );

  return {
    exportedAt: new Date().toISOString(),
    application: 'My Electrical Stock Management',
    storage: 'Browser LocalStorage',
    counts: {
      customers: customers.length,
      vehicles: vehicles.length,
      products: products.length,
      bills: bills.length,
      payments: payments.length,
      stockHistory: stockHistory.length,
    },
    data: { customers, vehicles, products, bills, payments, stockHistory },
  };
}

// ---------------- ASSISTANT FACTS & LOCAL ANSWERS ----------------

const TAMIL_NUMBER_WORDS = {
  ஒன்று: 1,
  ஒரு: 1,
  இரண்டு: 2,
  ரெண்டு: 2,
  மூன்று: 3,
  மூணு: 3,
  நான்கு: 4,
  நாலு: 4,
  ஐந்து: 5,
  அஞ்சு: 5,
  ஆறு: 6,
  ஏழு: 7,
  எட்டு: 8,
  ஒன்பது: 9,
  பத்து: 10,
};

const ENGLISH_NUMBER_WORDS = {
  one: 1,
  a: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

function extractQuantity(text) {
  const digitMatch = text.match(/\b(\d+)\b/);
  if (digitMatch) return Number(digitMatch[1]);
  const lower = text.toLowerCase();
  for (const [word, val] of Object.entries(ENGLISH_NUMBER_WORDS)) {
    if (new RegExp(`\\b${word}\\b`, 'i').test(lower)) return val;
  }
  for (const [word, val] of Object.entries(TAMIL_NUMBER_WORDS)) {
    if (text.includes(word)) return val;
  }
  return 1;
}

export async function askWorkshopAssistant({ query, language = 'en' }) {
  const cleanQuery = requireText(query, 'Question');
  const lang = language === 'ta' ? 'ta' : 'en';
  const workshopId = getWorkshopIdOrThrow();

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const products = listProducts();
  const customers = listCustomers();
  const allFinalizedBills = listBills({ status: 'finalized' });
  const todaysBills = allFinalizedBills.filter((b) => new Date(b.billDate) >= startOfToday);
  const monthlyBills = allFinalizedBills.filter((b) => new Date(b.billDate) >= startOfMonth);
  const pendingBills = allFinalizedBills.filter((b) => Number(b.balanceDue) > 0);
  const todaysPayments = filterRecords(
    STORAGE_KEYS.payments,
    (p) => p.workshopId === workshopId && new Date(p.paidAt) >= startOfToday
  );

  const lowStockItems = products.filter((p) => Number(p.quantity) <= Number(p.minStockLevel));
  const usageMap = new Map();
  for (const bill of monthlyBills) {
    for (const part of bill.parts || []) {
      const prev = usageMap.get(part.name) || {
        name: part.name,
        tamilName: part.tamilName || '',
        qty: 0,
      };
      prev.qty += Number(part.quantity || 0);
      usageMap.set(part.name, prev);
    }
  }
  const topPartsThisMonth = Array.from(usageMap.values())
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const qLower = cleanQuery.toLowerCase();
  const matchedProducts = products.filter((p) => {
    const en = (p.name || '').toLowerCase();
    const ta = (p.tamilName || '').toLowerCase();
    const enTokens = en.split(/\s+/).filter((t) => t.length >= 3);
    const taTokens = ta.split(/\s+/).filter((t) => t.length >= 2);
    return (
      (en && qLower.includes(en)) ||
      (ta && qLower.includes(ta)) ||
      enTokens.some((tok) => qLower.includes(tok)) ||
      taTokens.some((tok) => qLower.includes(tok))
    );
  });

  const matchedCustomer = customers.find((c) => {
    const name = (c.name || '').toLowerCase();
    const firstWord = name.split(/\s+/)[0];
    return (
      (name && qLower.includes(name)) ||
      (firstWord && firstWord.length >= 3 && qLower.includes(firstWord)) ||
      (c.phone && qLower.includes(c.phone))
    );
  });

  const customerRecentBills = matchedCustomer
    ? allFinalizedBills.filter((b) => b.customerId === matchedCustomer._id).slice(0, 5)
    : [];

  let suggestedAction = null;
  const isAddStockIntent =
    (/\b(add|purchase|buy)\b/i.test(qLower) || /சேர்|வாங்கு/.test(cleanQuery)) &&
    matchedProducts.length > 0 &&
    !/bill|பில்/i.test(cleanQuery);

  const isCreateBillIntent =
    (/\b(bill|invoice)\b/i.test(qLower) || /பில்\s*போடு|பில்\s*உருவாக்க/.test(cleanQuery)) &&
    matchedCustomer;

  if (isAddStockIntent) {
    const targetProduct = matchedProducts[0];
    suggestedAction = {
      type: 'confirm_add_stock',
      productId: targetProduct._id,
      productName: targetProduct.name,
      tamilName: targetProduct.tamilName || '',
      currentQuantity: targetProduct.quantity,
      addQuantity: extractQuantity(cleanQuery),
      purchasePrice: targetProduct.purchasePrice || 0,
    };
  } else if (isCreateBillIntent) {
    suggestedAction = {
      type: 'confirm_open_bill',
      customerId: matchedCustomer._id,
      customerName: matchedCustomer.name,
      customerPhone: matchedCustomer.phone,
    };
  }

  const facts = {
    today: {
      jobsCount: todaysBills.length,
      billedTotal: roundMoney(todaysBills.reduce((s, b) => s + Number(b.totalAmount || 0), 0)),
      paymentsReceived: roundMoney(todaysPayments.reduce((s, p) => s + Number(p.amount || 0), 0)),
    },
    pendingPayments: {
      totalPending: roundMoney(pendingBills.reduce((s, b) => s + Number(b.balanceDue || 0), 0)),
      customersWithPending: pendingBills.slice(0, 8).map((b) => ({
        customerName: b.customerName,
        billNumber: b.billNumber,
        balanceDue: b.balanceDue,
      })),
    },
    inventory: {
      totalProducts: products.length,
      lowStockCount: lowStockItems.length,
      lowStockItems: lowStockItems.slice(0, 10).map((p) => ({
        name: p.name,
        tamilName: p.tamilName,
        quantity: p.quantity,
        minStockLevel: p.minStockLevel,
      })),
      matchedProducts: matchedProducts.map((p) => ({
        name: p.name,
        tamilName: p.tamilName,
        quantity: p.quantity,
        sellingPrice: p.sellingPrice,
      })),
    },
    topPartsThisMonth,
    matchedCustomer: matchedCustomer
      ? {
          name: matchedCustomer.name,
          phone: matchedCustomer.phone,
          recentBills: customerRecentBills.map((b) => ({
            billNumber: b.billNumber,
            complaint: b.complaint,
            totalAmount: b.totalAmount,
            balanceDue: b.balanceDue,
            date: b.billDate,
          })),
        }
      : null,
  };

  const deterministicReply = buildDeterministicReply(cleanQuery, lang, facts, suggestedAction);

  // Optionally ask the backend's local Ollama proxy to format the verified facts naturally.
  try {
    const res = await fetch('/api/assistant/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: cleanQuery, language: lang, facts }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.aiUsed && data?.answer) {
        return { answer: data.answer, aiUsed: true, facts, suggestedAction };
      }
    }
  } catch {
    // Offline or no backend Ollama available; deterministic reply handles it cleanly.
  }

  return { answer: deterministicReply, aiUsed: false, facts, suggestedAction };
}

function buildDeterministicReply(query, lang, facts, suggestedAction) {
  const q = query.toLowerCase();

  if (suggestedAction?.type === 'confirm_add_stock') {
    const pName =
      lang === 'ta' && suggestedAction.tamilName
        ? suggestedAction.tamilName
        : suggestedAction.productName;
    return lang === 'ta'
      ? `${pName} இருப்பில் ${suggestedAction.addQuantity} சேர்க்க தயார் (தற்போதைய இருப்பு: ${suggestedAction.currentQuantity}). கீழே உள்ள உறுதி பொத்தானை அழுத்தினால் மட்டுமே இருப்பு புதுப்பிக்கப்படும்.`
      : `Ready to add ${suggestedAction.addQuantity} to ${pName} (current stock: ${suggestedAction.currentQuantity}). Please confirm below before stock is updated.`;
  }

  if (suggestedAction?.type === 'confirm_open_bill') {
    return lang === 'ta'
      ? `${suggestedAction.customerName} (${suggestedAction.customerPhone}) வாடிக்கையாளருக்கான புதிய பில் பக்கத்தை திறக்க கீழே உறுதி செய்யவும்.`
      : `Customer ${suggestedAction.customerName} (${suggestedAction.customerPhone}) found. Confirm below to open the New Bill screen.`;
  }

  if (facts.inventory.matchedProducts.length > 0) {
    return facts.inventory.matchedProducts
      .map((p) =>
        lang === 'ta'
          ? `${p.tamilName || p.name}: ${p.quantity} இருப்பு உள்ளது (விலை ₹${p.sellingPrice})`
          : `${p.name}: ${p.quantity} available (Selling price: ₹${p.sellingPrice})`
      )
      .join('\n');
  }

  if (/low|reorder|குறை|தீர்ந்த/.test(q)) {
    if (facts.inventory.lowStockItems.length === 0) {
      return lang === 'ta'
        ? 'தற்போது குறைந்த இருப்பு பொருட்கள் எதுவும் இல்லை.'
        : 'All tracked spare parts are currently above their minimum stock level.';
    }
    const list = facts.inventory.lowStockItems
      .map((p) => `${lang === 'ta' && p.tamilName ? p.tamilName : p.name} (${p.quantity}/${p.minStockLevel})`)
      .join(', ');
    return lang === 'ta'
      ? `குறைந்த இருப்பு பொருட்கள் (${facts.inventory.lowStockCount}): ${list}`
      : `Low stock items (${facts.inventory.lowStockCount}): ${list}`;
  }

  if (/pending|due|balance|பாக்கி|நிலுவை/.test(q)) {
    if (facts.pendingPayments.totalPending === 0) {
      return lang === 'ta'
        ? 'வாடிக்கையாளர்களிடம் இருந்து நிலுவைத் தொகை எதுவும் இல்லை.'
        : 'There are currently no pending customer payments.';
    }
    const list = facts.pendingPayments.customersWithPending
      .map((c) => `${c.customerName} (₹${c.balanceDue})`)
      .join(', ');
    return lang === 'ta'
      ? `மொத்த நிலுவைத் தொகை: ₹${facts.pendingPayments.totalPending}. வாடிக்கையாளர்கள்: ${list}`
      : `Total pending payments: ₹${facts.pendingPayments.totalPending}. Customers: ${list}`;
  }

  if (facts.matchedCustomer) {
    const bills = facts.matchedCustomer.recentBills;
    if (bills.length === 0) {
      return lang === 'ta'
        ? `${facts.matchedCustomer.name} (${facts.matchedCustomer.phone}) வாடிக்கையாளருக்கு இன்னும் பில்கள் இல்லை.`
        : `${facts.matchedCustomer.name} (${facts.matchedCustomer.phone}) has no recorded bills yet.`;
    }
    const latest = bills[0];
    return lang === 'ta'
      ? `${facts.matchedCustomer.name} சமீபத்திய பில் ${latest.billNumber}: ${latest.complaint}, மொத்தம் ₹${latest.totalAmount}, பாக்கி ₹${latest.balanceDue}.`
      : `${facts.matchedCustomer.name}'s latest bill ${latest.billNumber}: ${latest.complaint}, Total ₹${latest.totalAmount}, Balance due ₹${latest.balanceDue}.`;
  }

  if (/most|month|top|அதிகம்|மாதம்/.test(q)) {
    if (facts.topPartsThisMonth.length === 0) {
      return lang === 'ta'
        ? 'இந்த மாதம் பயன்படுத்தப்பட்ட உதிரிப்பாக பதிவுகள் இன்னும் இல்லை.'
        : 'No spare parts usage recorded yet this month.';
    }
    const list = facts.topPartsThisMonth
      .map((p) => `${lang === 'ta' && p.tamilName ? p.tamilName : p.name} (${p.qty})`)
      .join(', ');
    return lang === 'ta'
      ? `இந்த மாதம் அதிகம் பயன்படுத்தப்பட்டவை: ${list}`
      : `Most used spare parts this month: ${list}`;
  }

  return lang === 'ta'
    ? `இன்றைய வேலைகள்: ${facts.today.jobsCount}, இன்றைய பில் தொகை: ₹${facts.today.billedTotal}, இன்று பெற்ற தொகை: ₹${facts.today.paymentsReceived}, மொத்த நிலுவை: ₹${facts.pendingPayments.totalPending}, குறைந்த இருப்பு பொருட்கள்: ${facts.inventory.lowStockCount}.`
    : `Today: ${facts.today.jobsCount} jobs, ₹${facts.today.billedTotal} billed, ₹${facts.today.paymentsReceived} received. Total pending dues: ₹${facts.pendingPayments.totalPending}. Low stock items: ${facts.inventory.lowStockCount}.`;
}

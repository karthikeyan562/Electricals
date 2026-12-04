import Bill from '../models/Bill.js';
import Payment from '../models/Payment.js';
import Customer from '../models/Customer.js';
import Vehicle from '../models/Vehicle.js';
import Product from '../models/Product.js';
import StockHistory from '../models/StockHistory.js';
import User from '../models/User.js';
import { AppError } from '../middleware/errorMiddleware.js';
import {
  assertValidObjectId,
  escapeRegex,
  normalizeRegistration,
  requireNonEmptyString,
} from '../middleware/validate.js';
import {
  deductStockAtomically,
  parseNonNegativeNumber,
  parsePositiveNumber,
} from './stockService.js';

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function calculateBillTotals({
  parts = [],
  labourItems = [],
  otherCharges = 0,
  discount = 0,
  amountReceived = 0,
}) {
  const cleanParts = parts.map((item, idx) => {
    const name = requireNonEmptyString(item.name, `Part #${idx + 1} name`);
    const quantity = parsePositiveNumber(item.quantity, `Part #${idx + 1} quantity`);
    const unitPrice = parseNonNegativeNumber(item.unitPrice, `Part #${idx + 1} unit price`);
    const purchasePrice = parseNonNegativeNumber(item.purchasePrice ?? 0, `Part #${idx + 1} purchase price`);
    const subtotal = roundMoney(quantity * unitPrice);

    return {
      productId: item.isCustom || !item.productId ? null : item.productId,
      isCustom: Boolean(item.isCustom || !item.productId),
      name,
      tamilName: String(item.tamilName || '').trim(),
      quantity,
      unitPrice: roundMoney(unitPrice),
      purchasePrice: roundMoney(purchasePrice),
      subtotal,
    };
  });

  const cleanLabour = labourItems.map((item, idx) => {
    const description = requireNonEmptyString(item.description, `Labour #${idx + 1} description`);
    const amount = parseNonNegativeNumber(item.amount, `Labour #${idx + 1} amount`);
    return {
      description,
      amount: roundMoney(amount),
    };
  });

  if (cleanParts.length === 0 && cleanLabour.length === 0) {
    throw new AppError('Add at least one spare part or labour charge to create a bill.', 400);
  }

  const partsTotal = roundMoney(cleanParts.reduce((sum, p) => sum + p.subtotal, 0));
  const labourTotal = roundMoney(cleanLabour.reduce((sum, l) => sum + l.amount, 0));
  const cleanOther = roundMoney(parseNonNegativeNumber(otherCharges ?? 0, 'Other charges'));
  const cleanDiscount = roundMoney(parseNonNegativeNumber(discount ?? 0, 'Discount'));

  const grossTotal = roundMoney(partsTotal + labourTotal + cleanOther);
  if (cleanDiscount > grossTotal) {
    throw new AppError('Discount cannot exceed the gross bill amount.', 400);
  }

  const totalAmount = roundMoney(grossTotal - cleanDiscount);
  const cleanReceived = roundMoney(parseNonNegativeNumber(amountReceived ?? 0, 'Amount received'));

  if (cleanReceived > totalAmount) {
    throw new AppError('Amount received cannot exceed the total bill amount.', 400);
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

async function generateBillNumber(workshopId) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const prefix = `SK-${y}${m}${d}-`;

  const latest = await Bill.findOne({
    workshopId,
    billNumber: new RegExp(`^${prefix}`),
  })
    .sort({ billNumber: -1 })
    .select('billNumber')
    .lean();

  let seq = 1;
  if (latest?.billNumber) {
    const tail = Number(latest.billNumber.slice(prefix.length));
    if (Number.isFinite(tail)) {
      seq = tail + 1;
    }
  }

  return `${prefix}${String(seq).padStart(4, '0')}`;
}

async function resolveTrackedParts(workshopId, rawParts = []) {
  const trackedIds = rawParts
    .filter((p) => !p.isCustom && p.productId)
    .map((p) => {
      assertValidObjectId(p.productId, 'product ID');
      return p.productId;
    });

  const products =
    trackedIds.length > 0
      ? await Product.find({ workshopId, _id: { $in: trackedIds } }).lean()
      : [];

  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  return rawParts.map((item) => {
    if (item.isCustom || !item.productId) {
      return {
        ...item,
        productId: null,
        isCustom: true,
        purchasePrice: 0,
      };
    }

    const prod = productMap.get(String(item.productId));
    if (!prod) {
      throw new AppError(`Selected spare part "${item.name || item.productId}" was not found.`, 404);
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

async function verifySufficientStock(workshopId, parts) {
  const requestedByProduct = new Map();
  for (const item of parts) {
    if (item.isCustom || !item.productId) continue;
    const key = String(item.productId);
    requestedByProduct.set(key, (requestedByProduct.get(key) || 0) + Number(item.quantity));
  }

  if (requestedByProduct.size === 0) return;

  const products = await Product.find({
    workshopId,
    _id: { $in: Array.from(requestedByProduct.keys()) },
  }).lean();

  const prodMap = new Map(products.map((p) => [p._id.toString(), p]));

  for (const [productId, reqQty] of requestedByProduct.entries()) {
    const prod = prodMap.get(productId);
    if (!prod) {
      throw new AppError('One of the selected spare parts no longer exists.', 404);
    }
    if (prod.quantity < reqQty) {
      throw new AppError(
        `Insufficient stock for ${prod.name}. Available: ${prod.quantity}, requested: ${reqQty}.`,
        400
      );
    }
  }
}

async function deductPartsForBill(workshopId, userId, billId, billNumber, parts) {
  const deducted = [];
  try {
    for (const item of parts) {
      if (item.isCustom || !item.productId) continue;
      await deductStockAtomically(workshopId, userId, {
        productId: item.productId,
        quantity: item.quantity,
        type: 'sale',
        reason: `Bill ${billNumber}`,
        billId,
      });
      deducted.push({ productId: item.productId, quantity: item.quantity });
    }
  } catch (err) {
    // Compensate already-deducted items so standalone MongoDB never ends up half-deducted.
    for (const item of deducted) {
      await Product.updateOne(
        { _id: item.productId, workshopId },
        { $inc: { quantity: item.quantity } }
      );
    }
    await StockHistory.deleteMany({ workshopId, billId });
    throw err;
  }
}

export async function createBill(workshopId, userId, payload) {
  assertValidObjectId(payload.customerId, 'customer ID');
  const customer = await Customer.findOne({ _id: payload.customerId, workshopId }).lean();
  if (!customer) {
    throw new AppError('Customer not found.', 404);
  }

  const complaint = requireNonEmptyString(payload.complaint, 'Repair complaint');
  const status = payload.status === 'draft' ? 'draft' : 'finalized';

  let vehicleId = null;
  let vehicleRegistration = normalizeRegistration(payload.vehicleRegistration);
  let vehicleBrand = String(payload.vehicleBrand || '').trim();
  let vehicleModel = String(payload.vehicleModel || '').trim();

  if (payload.vehicleId) {
    assertValidObjectId(payload.vehicleId, 'vehicle ID');
    const vehicle = await Vehicle.findOne({
      _id: payload.vehicleId,
      workshopId,
      customerId: customer._id,
    }).lean();
    if (!vehicle) {
      throw new AppError('Selected vehicle was not found for this customer.', 404);
    }
    vehicleId = vehicle._id;
    vehicleRegistration = vehicle.registrationNumber;
    vehicleBrand = vehicle.brand;
    vehicleModel = vehicle.model;
  } else if (payload.saveVehicle && vehicleRegistration && vehicleBrand && vehicleModel) {
    const existingPlate = await Vehicle.findOne({
      workshopId,
      registrationNumber: vehicleRegistration,
    }).lean();
    if (!existingPlate) {
      const createdVehicle = await Vehicle.create({
        workshopId,
        customerId: customer._id,
        registrationNumber: vehicleRegistration,
        brand: vehicleBrand,
        model: vehicleModel,
      });
      vehicleId = createdVehicle._id;
    }
  }

  const resolvedParts = await resolveTrackedParts(workshopId, payload.parts || []);
  const totals = calculateBillTotals({
    parts: resolvedParts,
    labourItems: payload.labourItems || [],
    otherCharges: payload.otherCharges,
    discount: payload.discount,
    amountReceived: payload.amountReceived,
  });

  if (status === 'finalized') {
    await verifySufficientStock(workshopId, totals.parts);
  }

  const validMethods = ['cash', 'upi', 'card', 'bank', 'unpaid'];
  const paymentMethod =
    totals.amountReceived === 0
      ? 'unpaid'
      : validMethods.includes(payload.paymentMethod) && payload.paymentMethod !== 'unpaid'
        ? payload.paymentMethod
        : 'cash';

  const billNumber = await generateBillNumber(workshopId);
  const bill = await Bill.create({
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
    billDate: payload.billDate ? new Date(payload.billDate) : new Date(),
    notes: String(payload.notes || '').trim(),
  });

  if (status === 'finalized') {
    try {
      await deductPartsForBill(workshopId, userId, bill._id, bill.billNumber, totals.parts);
    } catch (err) {
      await Bill.deleteOne({ _id: bill._id, workshopId });
      throw err;
    }

    if (totals.amountReceived > 0) {
      await Payment.create({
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

  return bill.toObject();
}

export async function finalizeDraftBill(workshopId, userId, billId) {
  assertValidObjectId(billId, 'bill ID');
  const bill = await Bill.findOne({ _id: billId, workshopId });
  if (!bill) {
    throw new AppError('Bill not found.', 404);
  }
  if (bill.status === 'finalized') {
    throw new AppError('This bill is already finalized.', 400);
  }

  await verifySufficientStock(workshopId, bill.parts);
  await deductPartsForBill(workshopId, userId, bill._id, bill.billNumber, bill.parts);

  bill.status = 'finalized';
  await bill.save();

  if (bill.amountReceived > 0) {
    await Payment.create({
      workshopId,
      billId: bill._id,
      customerId: bill.customerId,
      amount: bill.amountReceived,
      method: bill.paymentMethod === 'unpaid' ? 'cash' : bill.paymentMethod,
      notes: `Payment on finalizing ${bill.billNumber}`,
      paidAt: new Date(),
    });
  }

  return bill.toObject();
}

export async function listBills(workshopId, { search = '', status = 'all', paymentStatus = 'all' } = {}) {
  const filter = { workshopId };

  if (status === 'draft' || status === 'finalized') {
    filter.status = status;
  }

  if (['paid', 'partial', 'unpaid'].includes(paymentStatus)) {
    filter.paymentStatus = paymentStatus;
  }

  const cleanSearch = String(search || '').trim();
  if (cleanSearch) {
    const pattern = new RegExp(escapeRegex(cleanSearch), 'i');
    filter.$or = [
      { billNumber: pattern },
      { customerName: pattern },
      { customerPhone: pattern },
      { vehicleRegistration: pattern },
      { complaint: pattern },
    ];
  }

  return Bill.find(filter).sort({ billDate: -1, createdAt: -1 }).lean();
}

export async function getBillDetails(workshopId, billId) {
  assertValidObjectId(billId, 'bill ID');
  const bill = await Bill.findOne({ _id: billId, workshopId }).lean();
  if (!bill) {
    throw new AppError('Bill not found.', 404);
  }

  const [payments, workshop] = await Promise.all([
    Payment.find({ workshopId, billId: bill._id }).sort({ paidAt: -1 }).lean(),
    User.findById(workshopId).select('name workshopName phone').lean(),
  ]);

  return { bill, payments, workshop };
}

export async function recordBillPayment(workshopId, billId, { amount, method = 'cash', notes = '' }) {
  assertValidObjectId(billId, 'bill ID');
  const bill = await Bill.findOne({ _id: billId, workshopId });
  if (!bill) {
    throw new AppError('Bill not found.', 404);
  }
  if (bill.status !== 'finalized') {
    throw new AppError('Finalize the draft bill before recording payments.', 400);
  }

  const cleanAmount = roundMoney(parsePositiveNumber(amount, 'Payment amount'));
  if (cleanAmount > bill.balanceDue) {
    throw new AppError(
      `Payment amount (${cleanAmount}) exceeds pending balance (${bill.balanceDue}).`,
      400
    );
  }

  const validMethods = ['cash', 'upi', 'card', 'bank'];
  const cleanMethod = validMethods.includes(method) ? method : 'cash';

  const payment = await Payment.create({
    workshopId,
    billId: bill._id,
    customerId: bill.customerId,
    amount: cleanAmount,
    method: cleanMethod,
    notes: String(notes || '').trim(),
    paidAt: new Date(),
  });

  bill.amountReceived = roundMoney(bill.amountReceived + cleanAmount);
  bill.balanceDue = roundMoney(Math.max(0, bill.totalAmount - bill.amountReceived));
  bill.paymentMethod = cleanMethod;
  bill.paymentStatus = bill.balanceDue === 0 ? 'paid' : 'partial';
  await bill.save();

  return { bill: bill.toObject(), payment: payment.toObject() };
}

export async function deleteDraftBill(workshopId, billId) {
  assertValidObjectId(billId, 'bill ID');
  const bill = await Bill.findOne({ _id: billId, workshopId }).lean();
  if (!bill) {
    throw new AppError('Bill not found.', 404);
  }
  if (bill.status !== 'draft') {
    throw new AppError('Finalized bills cannot be deleted to preserve inventory and accounts.', 400);
  }
  await Bill.deleteOne({ _id: billId, workshopId });
  return { deletedId: billId };
}


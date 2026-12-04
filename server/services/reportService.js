import mongoose from 'mongoose';
import Bill from '../models/Bill.js';
import Payment from '../models/Payment.js';
import Product from '../models/Product.js';
import StockHistory from '../models/StockHistory.js';
import Customer from '../models/Customer.js';
import Vehicle from '../models/Vehicle.js';
import { roundMoney } from './billService.js';

function getPeriodStartDate(period) {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (period === 'daily') {
    return start;
  }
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

export async function getWorkshopReports(workshopId, { period = 'daily' } = {}) {
  const startDate = getPeriodStartDate(period);
  const billDateFilter = startDate ? { billDate: { $gte: startDate } } : {};
  const paidAtFilter = startDate ? { paidAt: { $gte: startDate } } : {};
  const historyDateFilter = startDate ? { createdAt: { $gte: startDate } } : {};

  const workshopObjectId = new mongoose.Types.ObjectId(workshopId);

  const [finalizedBills, periodPayments, allPendingAgg, lowStockProducts, purchaseHistory] =
    await Promise.all([
      Bill.find({ workshopId, status: 'finalized', ...billDateFilter })
        .sort({ billDate: -1 })
        .lean(),
      Payment.find({ workshopId, ...paidAtFilter }).lean(),
      Bill.aggregate([
        { $match: { workshopId: workshopObjectId, status: 'finalized', balanceDue: { $gt: 0 } } },
        { $group: { _id: null, totalPending: { $sum: '$balanceDue' } } },
      ]),
      Product.find({
        workshopId,
        $expr: { $lte: ['$quantity', '$minStockLevel'] },
      })
        .sort({ quantity: 1 })
        .lean(),
      StockHistory.find({ workshopId, type: 'purchase', ...historyDateFilter })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
    ]);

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

      const key = part.productId ? String(part.productId) : `custom:${part.name.toLowerCase()}`;
      const existing = partsUsageMap.get(key) || {
        key,
        name: part.name,
        tamilName: part.tamilName || '',
        isCustom: Boolean(part.isCustom),
        quantityUsed: 0,
        salesTotal: 0,
      };
      existing.quantityUsed += Number(part.quantity || 0);
      existing.salesTotal = roundMoney(existing.salesTotal + Number(part.subtotal || 0));
      partsUsageMap.set(key, existing);
    }
  }

  const cashReceived = roundMoney(
    periodPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0)
  );
  revenue = roundMoney(revenue);
  estimatedPartsCost = roundMoney(estimatedPartsCost);
  const grossProfitEstimate = roundMoney(revenue - estimatedPartsCost);
  const totalPendingBalance = roundMoney(allPendingAgg[0]?.totalPending || 0);

  const mostUsedParts = Array.from(partsUsageMap.values())
    .sort((a, b) => b.quantityUsed - a.quantityUsed)
    .slice(0, 15);

  return {
    period,
    billCount: finalizedBills.length,
    revenue,
    estimatedPartsCost,
    grossProfitEstimate,
    cashReceived,
    periodPending: roundMoney(periodPending),
    totalPendingBalance,
    mostUsedParts,
    lowStockProducts,
    purchaseHistory,
    recentBills: finalizedBills.slice(0, 15),
  };
}

export async function exportWorkshopBackup(workshopId) {
  const [customers, vehicles, products, bills, payments, stockHistory] = await Promise.all([
    Customer.find({ workshopId }).lean(),
    Vehicle.find({ workshopId }).lean(),
    Product.find({ workshopId }).lean(),
    Bill.find({ workshopId }).lean(),
    Payment.find({ workshopId }).lean(),
    StockHistory.find({ workshopId }).lean(),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    application: 'My Electrical Stock Management',
    counts: {
      customers: customers.length,
      vehicles: vehicles.length,
      products: products.length,
      bills: bills.length,
      payments: payments.length,
      stockHistory: stockHistory.length,
    },
    data: {
      customers,
      vehicles,
      products,
      bills,
      payments,
      stockHistory,
    },
  };
}


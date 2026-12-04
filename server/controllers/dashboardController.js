import mongoose from 'mongoose';
import Customer from '../models/Customer.js';
import Vehicle from '../models/Vehicle.js';
import Product from '../models/Product.js';
import Bill from '../models/Bill.js';
import Payment from '../models/Payment.js';
import { roundMoney } from '../services/billService.js';

export async function getDashboardSummary(req, res) {
  const workshopId = req.user.workshopId;
  const workshopObjectId = new mongoose.Types.ObjectId(workshopId);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    totalCustomers,
    totalVehicles,
    totalSpareParts,
    lowStockItems,
    todaysBillsAgg,
    todaysPaymentsAgg,
    pendingAgg,
  ] = await Promise.all([
    Customer.countDocuments({ workshopId }),
    Vehicle.countDocuments({ workshopId }),
    Product.countDocuments({ workshopId }),
    Product.countDocuments({
      workshopId,
      $expr: { $lte: ['$quantity', '$minStockLevel'] },
    }),
    Bill.aggregate([
      {
        $match: {
          workshopId: workshopObjectId,
          status: 'finalized',
          billDate: { $gte: startOfToday },
        },
      },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          totalBilling: { $sum: '$totalAmount' },
        },
      },
    ]),
    Payment.aggregate([
      {
        $match: {
          workshopId: workshopObjectId,
          paidAt: { $gte: startOfToday },
        },
      },
      {
        $group: {
          _id: null,
          totalReceived: { $sum: '$amount' },
        },
      },
    ]),
    Bill.aggregate([
      {
        $match: {
          workshopId: workshopObjectId,
          status: 'finalized',
          balanceDue: { $gt: 0 },
        },
      },
      {
        $group: {
          _id: null,
          totalPending: { $sum: '$balanceDue' },
        },
      },
    ]),
  ]);

  res.json({
    success: true,
    summary: {
      todaysJobs: todaysBillsAgg[0]?.count || 0,
      todaysBilling: roundMoney(todaysBillsAgg[0]?.totalBilling || 0),
      paymentsReceived: roundMoney(todaysPaymentsAgg[0]?.totalReceived || 0),
      pendingPayments: roundMoney(pendingAgg[0]?.totalPending || 0),
      totalSpareParts,
      lowStockItems,
      totalCustomers,
      totalVehicles,
    },
  });
}

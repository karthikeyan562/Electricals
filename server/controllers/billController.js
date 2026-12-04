import {
  createBill,
  deleteDraftBill,
  finalizeDraftBill,
  getBillDetails,
  listBills,
  recordBillPayment,
} from '../services/billService.js';

export async function getBills(req, res) {
  const bills = await listBills(req.user.workshopId, {
    search: req.query.search,
    status: req.query.status,
    paymentStatus: req.query.paymentStatus,
  });
  res.json({ success: true, bills });
}

export async function createNewBill(req, res) {
  const bill = await createBill(
    req.user.workshopId,
    req.user.userId,
    req.body || {}
  );
  res.status(201).json({ success: true, bill });
}

export async function getBillById(req, res) {
  const data = await getBillDetails(req.user.workshopId, req.params.id);
  res.json({ success: true, ...data });
}

export async function finalizeBill(req, res) {
  const bill = await finalizeDraftBill(
    req.user.workshopId,
    req.user.userId,
    req.params.id
  );
  res.json({ success: true, bill });
}

export async function addBillPayment(req, res) {
  const data = await recordBillPayment(
    req.user.workshopId,
    req.params.id,
    req.body || {}
  );
  res.json({ success: true, ...data });
}

export async function removeDraftBill(req, res) {
  const result = await deleteDraftBill(req.user.workshopId, req.params.id);
  res.json({ success: true, ...result });
}


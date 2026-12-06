import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal browser LocalStorage shim for Node unit testing.
const memoryStore = new Map();
globalThis.window = {
  localStorage: {
    getItem(k) {
      return memoryStore.has(k) ? memoryStore.get(k) : null;
    },
    setItem(k, v) {
      memoryStore.set(k, String(v));
    },
    removeItem(k) {
      memoryStore.delete(k);
    },
    clear() {
      memoryStore.clear();
    },
  },
};

const {
  registerWorkshopAccount,
  loginWorkshopAccount,
  logoutWorkshopAccount,
  getCurrentSessionUser,
  createCustomer,
  listCustomers,
  createProduct,
  listProducts,
  recordPurchase,
  recordDamage,
  createBill,
  recordBillPayment,
  getDashboardSummary,
  getWorkshopReports,
  exportWorkshopBackup,
} = await import('../src/services/workshopStore.js');

const { buildWhatsAppBillUrl } = await import('../src/utils/invoiceShare.js');
const { translations } = await import('../src/i18n/translations.js');

test('LocalStorage workshop auth, customers, stock deduction, billing, reports, and WhatsApp URL work end-to-end', async () => {
  window.localStorage.clear();

  // 1. Auth: register, logout, invalid password, valid login
  const registered = await registerWorkshopAccount({
    name: 'Tony',
    workshopName: 'My Electrical',
    phone: '9876543210',
    password: 'password123',
    preferredLanguage: 'en',
  });
  assert.equal(registered.workshopName, 'My Electrical');
  assert.equal(getCurrentSessionUser().name, 'Tony');

  logoutWorkshopAccount();
  assert.equal(getCurrentSessionUser(), null);

  await assert.rejects(
    () => loginWorkshopAccount({ phone: '9876543210', password: 'wrong' }),
    /Invalid phone number or password/
  );

  const loggedIn = await loginWorkshopAccount({ phone: '9876543210', password: 'password123' });
  assert.equal(loggedIn.phone, '9876543210');

  // 2. Customers & Vehicles
  const cust = createCustomer({
    name: 'Ravi',
    phone: '9123456789',
    registrationNumber: 'TN09AB1234',
    brand: 'Maruti',
    model: 'Swift',
  });
  assert.equal(listCustomers('TN09AB1234').length, 1);

  // 3. Stock management + negative stock prevention
  const bulb = createProduct({
    name: 'Headlight bulb',
    tamilName: 'ஹெட்லைட் பல்பு',
    category: 'bulbs',
    purchasePrice: 90,
    sellingPrice: 150,
    quantity: 5,
    minStockLevel: 3,
  });
  recordPurchase({ productId: bulb._id, quantity: 5, purchasePrice: 90 });
  assert.equal(listProducts()[0].quantity, 10);

  assert.throws(
    () => recordDamage({ productId: bulb._id, quantity: 20, reason: 'Broken' }),
    /Insufficient stock/
  );

  // 4. Draft bill does NOT reduce stock
  createBill({
    status: 'draft',
    customerId: cust._id,
    vehicleId: cust.vehicles[0]._id,
    complaint: 'Dim headlight',
    parts: [{ productId: bulb._id, name: 'Headlight bulb', quantity: 2, unitPrice: 150 }],
    labourItems: [{ description: 'Check', amount: 100 }],
    amountReceived: 0,
  });
  assert.equal(listProducts()[0].quantity, 10);

  // 5. Finalized bill deducts stock & keeps custom item untracked
  const finalBill = createBill({
    status: 'finalized',
    customerId: cust._id,
    vehicleId: cust.vehicles[0]._id,
    complaint: 'Headlight not working',
    parts: [
      { productId: bulb._id, name: 'Headlight bulb', quantity: 2, unitPrice: 150 },
      { isCustom: true, name: 'Extra Clip', quantity: 1, unitPrice: 30 },
    ],
    labourItems: [{ description: 'Wiring repair', amount: 200 }],
    otherCharges: 20,
    discount: 50,
    amountReceived: 300,
    paymentMethod: 'cash',
  });

  assert.equal(finalBill.totalAmount, 500);
  assert.equal(finalBill.balanceDue, 200);
  assert.equal(finalBill.paymentStatus, 'partial');
  assert.equal(listProducts()[0].quantity, 8);

  // 6. Record pending payment
  const payRes = recordBillPayment(finalBill._id, { amount: 200, method: 'upi' });
  assert.equal(payRes.bill.paymentStatus, 'paid');
  assert.equal(payRes.bill.balanceDue, 0);

  // 7. Dashboard, Reports & Backup
  const summary = getDashboardSummary();
  assert.equal(summary.todaysJobs, 1);
  assert.equal(summary.todaysBilling, 500);
  assert.equal(summary.paymentsReceived, 500);
  assert.equal(summary.pendingPayments, 0);

  const report = getWorkshopReports('daily');
  assert.equal(report.revenue, 500);
  assert.equal(report.grossProfitEstimate, 320); // 500 - (2 * 90)

  const backup = exportWorkshopBackup();
  assert.equal(backup.counts.bills, 2);

  // 8. WhatsApp formatted share URL includes workshop, bill number, items, labour, total
  const waUrl = buildWhatsAppBillUrl(payRes.bill, 'My Electrical', 'en', translations.en);
  assert.match(waUrl, /^https:\/\/wa\.me\/919123456789\?text=/);
  const decoded = decodeURIComponent(waUrl.split('text=')[1]);
  assert.match(decoded, /My Electrical/);
  assert.match(decoded, new RegExp(finalBill.billNumber));
  assert.match(decoded, /Headlight bulb x 2 = ₹300/);
  assert.match(decoded, /Wiring repair: ₹200/);
  assert.match(decoded, /Total Bill Amount: ₹500/);
});

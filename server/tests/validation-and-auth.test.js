import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePhone,
  normalizeRegistration,
  requireNonEmptyString,
  validatePhone,
  escapeRegex,
} from '../middleware/validate.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { errorHandler, AppError } from '../middleware/errorMiddleware.js';
import { createApp } from '../app.js';
import {
  parseNonNegativeNumber,
  parsePositiveNumber,
  STARTER_PRODUCTS,
} from '../services/stockService.js';
import { calculateBillTotals, roundMoney } from '../services/billService.js';
import { buildDeterministicReply, extractQuantity } from '../services/aiService.js';

test('validatePhone normalizes spaces and rejects invalid phone numbers', () => {
  assert.equal(normalizePhone(' 98765 43210 '), '9876543210');
  assert.equal(validatePhone('+91 98765 43210'), '+919876543210');
  assert.throws(() => validatePhone('12345'), /valid phone number/i);
  assert.throws(() => validatePhone('abc9876543'), /valid phone number/i);
});

test('normalizeRegistration uppercases and strips whitespace', () => {
  assert.equal(normalizeRegistration(' tn 09 ab 1234 '), 'TN09AB1234');
});

test('requireNonEmptyString trims valid values and throws on empty', () => {
  assert.equal(requireNonEmptyString('  Ravi  ', 'Customer name'), 'Ravi');
  assert.throws(() => requireNonEmptyString('   ', 'Customer name'), /Customer name is required/);
});

test('escapeRegex escapes special regex characters safely', () => {
  assert.equal(escapeRegex('TN09 (A)+'), 'TN09 \\(A\\)\\+');
});

test('requireAuth returns 401 when Authorization header is missing', async () => {
  let statusCode = 200;
  let jsonBody = null;
  const req = { headers: {} };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      jsonBody = payload;
      return this;
    },
  };
  let nextCalled = false;
  await requireAuth(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(statusCode, 401);
  assert.equal(jsonBody.success, false);
});

test('createApp initializes Express app cleanly', () => {
  const app = createApp();
  assert.equal(typeof app, 'function');
});

test('stock numeric validators enforce non-negative and positive rules', () => {
  assert.equal(parseNonNegativeNumber(0, 'Quantity'), 0);
  assert.equal(parseNonNegativeNumber('150.5', 'Price'), 150.5);
  assert.throws(() => parseNonNegativeNumber(-1, 'Quantity'), /zero or a positive/);

  assert.equal(parsePositiveNumber('3', 'Purchased quantity'), 3);
  assert.throws(() => parsePositiveNumber(0, 'Purchased quantity'), /greater than zero/);
  assert.throws(() => parsePositiveNumber(-5, 'Purchased quantity'), /greater than zero/);
});

test('starter electrical products catalog includes 12 workshop items with Tamil names', () => {
  assert.equal(STARTER_PRODUCTS.length, 12);
  for (const item of STARTER_PRODUCTS) {
    assert.ok(item.name && item.tamilName && item.category);
  }
});

test('calculateBillTotals computes subtotals, totals, balance, and payment status accurately', () => {
  const result = calculateBillTotals({
    parts: [
      { productId: '507f1f77bcf86cd799439011', name: 'Headlight bulb', quantity: 2, unitPrice: 150, purchasePrice: 90 },
      { isCustom: true, name: 'Extra Clip', quantity: 1, unitPrice: 30 },
    ],
    labourItems: [{ description: 'Wiring check', amount: 200 }],
    otherCharges: 20,
    discount: 50,
    amountReceived: 300,
  });

  assert.equal(result.partsTotal, 330);
  assert.equal(result.labourTotal, 200);
  assert.equal(result.totalAmount, 500);
  assert.equal(result.amountReceived, 300);
  assert.equal(result.balanceDue, 200);
  assert.equal(result.paymentStatus, 'partial');
  assert.equal(roundMoney(10.125), 10.13);
});

test('calculateBillTotals rejects discount exceeding gross total and overpayment', () => {
  assert.throws(
    () =>
      calculateBillTotals({
        labourItems: [{ description: 'Horn check', amount: 100 }],
        discount: 150,
      }),
    /Discount cannot exceed/
  );

  assert.throws(
    () =>
      calculateBillTotals({
        labourItems: [{ description: 'Horn check', amount: 100 }],
        amountReceived: 120,
      }),
    /exceed the total bill amount/
  );
});

test('AI helper extracts Tamil and English quantities and formats verified facts', () => {
  assert.equal(extractQuantity('Add two fuses'), 2);
  assert.equal(extractQuantity('இரண்டு ஃபியூஸ் சேர்'), 2);
  assert.equal(extractQuantity('Add 5 relays'), 5);

  const reply = buildDeterministicReply(
    'Which products are running low?',
    'en',
    {
      today: { jobsCount: 1, billedTotal: 500, paymentsReceived: 500 },
      pendingPayments: { totalPending: 0, customersWithPending: [] },
      inventory: {
        totalProducts: 1,
        lowStockCount: 1,
        lowStockItems: [{ name: 'Fuse', tamilName: 'ஃபியூஸ்', quantity: 2, minStockLevel: 10 }],
        matchedProducts: [],
      },
      topPartsThisMonth: [],
      matchedCustomer: null,
    },
    null
  );
  assert.match(reply, /Low stock items \(1\): Fuse \(2\/10\)/);
});

test('errorHandler maps database errors to 503 and hides unexpected 500 details', () => {
  const mkRes = () => {
    const out = { statusCode: 200, body: null, headersSent: false };
    out.status = (c) => {
      out.statusCode = c;
      return out;
    };
    out.json = (b) => {
      out.body = b;
      return out;
    };
    return out;
  };

  const dbErr = new Error('connect ECONNREFUSED 127.0.0.1:27017');
  dbErr.name = 'MongooseServerSelectionError';
  const res1 = mkRes();
  errorHandler(dbErr, {}, res1, () => {});
  assert.equal(res1.statusCode, 503);
  assert.match(res1.body.message, /Unable to connect to MongoDB Atlas/);

  const authDbErr = new Error('bad auth : authentication failed');
  authDbErr.name = 'MongoServerError';
  authDbErr.code = 8000;
  const resAuth = mkRes();
  errorHandler(authDbErr, {}, resAuth, () => {});
  assert.equal(resAuth.statusCode, 503);
  assert.match(resAuth.body.message, /authentication failed/i);

  const parseErr = new Error('Invalid scheme');
  parseErr.name = 'MongoParseError';
  const resParse = mkRes();
  errorHandler(parseErr, {}, resParse, () => {});
  assert.equal(resParse.statusCode, 503);
  assert.match(resParse.body.message, /MONGODB_URI/i);

  const missingUriErr = new Error('MONGODB_URI environment variable is not configured.');
  missingUriErr.name = 'MongooseMissingUriError';
  const resUri = mkRes();
  errorHandler(missingUriErr, {}, resUri, () => {});
  assert.equal(resUri.statusCode, 503);
  assert.match(resUri.body.message, /MONGODB_URI/);

  const corsErr = new AppError('Cross-origin request blocked by CORS.', 403);
  const resCors = mkRes();
  errorHandler(corsErr, {}, resCors, () => {});
  assert.equal(resCors.statusCode, 403);
  assert.match(resCors.body.message, /CORS/);

  const res2 = mkRes();
  errorHandler(new Error('sensitive internal stack info'), {}, res2, () => {});
  assert.equal(res2.statusCode, 500);
  assert.equal(res2.body.message, 'Something went wrong. Please try again.');
});


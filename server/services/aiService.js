import mongoose from 'mongoose';
import env from '../config/env.js';
import Bill from '../models/Bill.js';
import Payment from '../models/Payment.js';
import Product from '../models/Product.js';
import Customer from '../models/Customer.js';
import { roundMoney } from './billService.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { requireNonEmptyString } from '../middleware/validate.js';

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

export function extractQuantity(text) {
  const digitMatch = text.match(/\b(\d+)\b/);
  if (digitMatch) {
    return Number(digitMatch[1]);
  }
  const lower = text.toLowerCase();
  for (const [word, val] of Object.entries(ENGLISH_NUMBER_WORDS)) {
    if (new RegExp(`\\b${word}\\b`, 'i').test(lower)) return val;
  }
  for (const [word, val] of Object.entries(TAMIL_NUMBER_WORDS)) {
    if (text.includes(word)) return val;
  }
  return 1;
}

function findMatchingProducts(query, products) {
  const q = query.toLowerCase();
  return products.filter((p) => {
    const en = (p.name || '').toLowerCase();
    const ta = (p.tamilName || '').toLowerCase();
    const enTokens = en.split(/\s+/).filter((t) => t.length >= 3);
    const taTokens = ta.split(/\s+/).filter((t) => t.length >= 2);
    return (
      (en && q.includes(en)) ||
      (ta && q.includes(ta)) ||
      enTokens.some((tok) => q.includes(tok)) ||
      taTokens.some((tok) => q.includes(tok))
    );
  });
}

function findMatchingCustomer(query, customers) {
  const q = query.toLowerCase();
  return customers.find((c) => {
    const name = (c.name || '').toLowerCase();
    const firstWord = name.split(/\s+/)[0];
    return (
      (name && q.includes(name)) ||
      (firstWord && firstWord.length >= 3 && q.includes(firstWord)) ||
      (c.phone && q.includes(c.phone))
    );
  });
}

async function queryOllama(prompt) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${env.ollamaUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: env.ollamaModel,
        prompt,
        stream: false,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = String(data?.response || '').trim();
    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function askWorkshopAssistant(workshopId, { query, language = 'en' }) {
  const cleanQuery = requireNonEmptyString(query, 'Question');
  const lang = language === 'ta' ? 'ta' : 'en';
  const workshopObjectId = new mongoose.Types.ObjectId(workshopId);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [
    todaysBills,
    todaysPayments,
    pendingBills,
    products,
    customers,
    monthlyBills,
  ] = await Promise.all([
    Bill.find({ workshopId, status: 'finalized', billDate: { $gte: startOfToday } }).lean(),
    Payment.find({ workshopId, paidAt: { $gte: startOfToday } }).lean(),
    Bill.find({ workshopId, status: 'finalized', balanceDue: { $gt: 0 } })
      .sort({ billDate: -1 })
      .lean(),
    Product.find({ workshopId }).sort({ name: 1 }).lean(),
    Customer.find({ workshopId }).sort({ updatedAt: -1 }).lean(),
    Bill.find({ workshopId, status: 'finalized', billDate: { $gte: startOfMonth } }).lean(),
  ]);

  const todaysBillingTotal = roundMoney(
    todaysBills.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0)
  );
  const todaysReceivedTotal = roundMoney(
    todaysPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0)
  );
  const totalPendingBalance = roundMoney(
    pendingBills.reduce((sum, b) => sum + Number(b.balanceDue || 0), 0)
  );

  const lowStockItems = products.filter((p) => p.quantity <= p.minStockLevel);

  const usageMap = new Map();
  for (const bill of monthlyBills) {
    for (const part of bill.parts || []) {
      const key = part.name;
      const prev = usageMap.get(key) || {
        name: part.name,
        tamilName: part.tamilName || '',
        qty: 0,
      };
      prev.qty += Number(part.quantity || 0);
      usageMap.set(key, prev);
    }
  }
  const topPartsThisMonth = Array.from(usageMap.values())
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const matchedProducts = findMatchingProducts(cleanQuery, products);
  const matchedCustomer = findMatchingCustomer(cleanQuery, customers);

  let customerRecentBills = [];
  if (matchedCustomer) {
    customerRecentBills = await Bill.find({
      workshopId: workshopObjectId,
      customerId: matchedCustomer._id,
    })
      .sort({ billDate: -1 })
      .limit(5)
      .lean();
  }

  // Detect actionable intents requiring explicit confirmation (never auto-executed).
  const lower = cleanQuery.toLowerCase();
  let suggestedAction = null;

  const isAddStockIntent =
    (/\b(add|purchase|buy)\b/i.test(lower) || /சேர்|வாங்கு/.test(cleanQuery)) &&
    matchedProducts.length > 0 &&
    !(/bill|பில்/i.test(cleanQuery));

  const isCreateBillIntent =
    (/\b(bill|invoice)\b/i.test(lower) || /பில்\s*போடு|பில்\s*உருவாக்க/.test(cleanQuery)) &&
    matchedCustomer;

  if (isAddStockIntent) {
    const targetProduct = matchedProducts[0];
    const qty = extractQuantity(cleanQuery);
    suggestedAction = {
      type: 'confirm_add_stock',
      productId: targetProduct._id.toString(),
      productName: targetProduct.name,
      tamilName: targetProduct.tamilName || '',
      currentQuantity: targetProduct.quantity,
      addQuantity: qty,
      purchasePrice: targetProduct.purchasePrice || 0,
    };
  } else if (isCreateBillIntent) {
    suggestedAction = {
      type: 'confirm_open_bill',
      customerId: matchedCustomer._id.toString(),
      customerName: matchedCustomer.name,
      customerPhone: matchedCustomer.phone,
    };
  }

  const businessFacts = {
    today: {
      jobsCount: todaysBills.length,
      billedTotal: todaysBillingTotal,
      paymentsReceived: todaysReceivedTotal,
    },
    pendingPayments: {
      totalPending: totalPendingBalance,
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

  // Build deterministic, 100% factual fallback text in Tamil or English.
  const deterministicReply = buildDeterministicReply(
    cleanQuery,
    lang,
    businessFacts,
    suggestedAction
  );

  const ollamaPrompt = [
    `You are the My Electrical workshop assistant. Answer in natural ${
      lang === 'ta' ? 'Tamil' : 'English'
    }.`,
    'STRICT RULES: Use ONLY the verified numbers and names in the JSON facts below. Never invent stock quantities, prices, or customer names. Keep the answer concise and clear for a workshop electrician.',
    `Verified Workshop Data: ${JSON.stringify(businessFacts)}`,
    `User Question: ${cleanQuery}`,
  ].join('\n\n');

  const ollamaResponse = await queryOllama(ollamaPrompt);

  return {
    answer: ollamaResponse || deterministicReply,
    aiUsed: Boolean(ollamaResponse),
    facts: businessFacts,
    suggestedAction,
  };
}

export function buildDeterministicReply(query, lang, facts, suggestedAction) {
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
    const lines = facts.inventory.matchedProducts.map((p) =>
      lang === 'ta'
        ? `${p.tamilName || p.name}: ${p.quantity} இருப்பு உள்ளது (விலை ₹${p.sellingPrice})`
        : `${p.name}: ${p.quantity} available (Selling price: ₹${p.sellingPrice})`
    );
    return lines.join('\n');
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


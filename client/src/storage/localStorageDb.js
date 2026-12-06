/**
 * Reusable browser LocalStorage CRUD helpers for SK / My Electrical Stock Management.
 */

export const STORAGE_KEYS = {
  users: 'sk_electrical_users',
  session: 'sk_electrical_session',
  customers: 'sk_electrical_customers',
  vehicles: 'sk_electrical_vehicles',
  products: 'sk_electrical_products',
  stockHistory: 'sk_electrical_stock_history',
  bills: 'sk_electrical_bills',
  payments: 'sk_electrical_payments',
};

export function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getCollection(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCollection(key, items) {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
    return items;
  } catch {
    throw new Error('Unable to save data in browser LocalStorage. Storage may be full or restricted.');
  }
}

export function getItem(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function setItem(key, value) {
  try {
    if (value === null || value === undefined) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    throw new Error('Unable to update browser LocalStorage.');
  }
}

export function addRecord(key, record) {
  const list = getCollection(key);
  const now = new Date().toISOString();
  const entry = {
    _id: record._id || generateId(),
    createdAt: record.createdAt || now,
    updatedAt: now,
    ...record,
  };
  list.push(entry);
  saveCollection(key, list);
  return entry;
}

export function updateRecord(key, id, patchOrUpdater) {
  const list = getCollection(key);
  let updated = null;
  const nextList = list.map((item) => {
    if (item._id !== id) return item;
    const patch = typeof patchOrUpdater === 'function' ? patchOrUpdater(item) : patchOrUpdater;
    updated = {
      ...item,
      ...patch,
      _id: item._id,
      updatedAt: new Date().toISOString(),
    };
    return updated;
  });
  if (updated) {
    saveCollection(key, nextList);
  }
  return updated;
}

export function deleteRecord(key, id) {
  const list = getCollection(key);
  const nextList = list.filter((item) => item._id !== id);
  if (nextList.length === list.length) return false;
  saveCollection(key, nextList);
  return true;
}

export function deleteRecordsWhere(key, predicate) {
  const list = getCollection(key);
  const nextList = list.filter((item) => !predicate(item));
  saveCollection(key, nextList);
  return list.length - nextList.length;
}

export function findRecordById(key, id) {
  return getCollection(key).find((item) => item._id === id) || null;
}

export function filterRecords(key, predicate) {
  return getCollection(key).filter(predicate);
}

import mongoose from 'mongoose';
import { AppError } from './errorMiddleware.js';

export function normalizePhone(value) {
  return String(value || '').replace(/[\s()-]+/g, '').trim();
}

export function validatePhone(value) {
  const cleaned = normalizePhone(value);
  // Accepts 10-digit Indian mobile numbers or international format (8 to 15 digits, optional leading +)
  if (!/^\+?[0-9]{8,15}$/.test(cleaned)) {
    throw new AppError('Enter a valid phone number (8 to 15 digits).', 400);
  }
  return cleaned;
}

export function normalizeRegistration(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/\s+/g, '')
    .trim();
}

export function requireNonEmptyString(value, fieldLabel) {
  const trimmed = String(value || '').trim();
  if (!trimmed) {
    throw new AppError(`${fieldLabel} is required.`, 400);
  }
  return trimmed;
}

export function assertValidObjectId(id, label = 'ID') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
}

export function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}


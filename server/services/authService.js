import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import env from '../config/env.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { requireNonEmptyString, validatePhone } from '../middleware/validate.js';

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    workshopName: user.workshopName,
    phone: user.phone,
    role: user.role,
    preferredLanguage: user.preferredLanguage,
  };
}

function signToken(user) {
  if (!env.jwtSecret) {
    throw new AppError(
      'Server authentication is not configured: set JWT_SECRET in Vercel environment variables.',
      500
    );
  }

  return jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function registerUser({ name, workshopName, phone, password, preferredLanguage }) {
  const cleanName = requireNonEmptyString(name, 'Owner name');
  const cleanPhone = validatePhone(phone);
  const rawPassword = String(password || '');
  if (rawPassword.length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400);
  }

  const existing = await User.findOne({ phone: cleanPhone }).lean();
  if (existing) {
    throw new AppError('An account with this phone number already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(rawPassword, 10);
  const user = await User.create({
    name: cleanName,
    workshopName: String(workshopName || '').trim() || 'My Electrical',
    phone: cleanPhone,
    passwordHash,
    role: 'owner',
    preferredLanguage: preferredLanguage === 'ta' ? 'ta' : 'en',
  });

  const token = signToken(user);
  return { token, user: sanitizeUser(user) };
}

export async function loginUser({ phone, password }) {
  const cleanPhone = validatePhone(phone);
  const rawPassword = String(password || '');
  if (!rawPassword) {
    throw new AppError('Password is required.', 400);
  }

  const user = await User.findOne({ phone: cleanPhone }).select('+passwordHash');
  if (!user || !user.passwordHash) {
    throw new AppError('Invalid phone number or password.', 401);
  }

  const matches = await bcrypt.compare(rawPassword, user.passwordHash);
  if (!matches) {
    throw new AppError('Invalid phone number or password.', 401);
  }

  const token = signToken(user);
  return { token, user: sanitizeUser(user) };
}


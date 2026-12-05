import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';

export async function requireAuth(req, res, next) {
  try {
    if (!env.jwtSecret) {
      return res.status(500).json({
        success: false,
        message: 'Server authentication is not configured: set JWT_SECRET in Vercel environment variables.',
      });
    }

    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in.',
      });
    }

    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, env.jwtSecret);

    const user = await User.findById(decoded.userId).lean();
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid session. Please sign in again.',
      });
    }

    req.user = {
      userId: user._id.toString(),
      workshopId: user._id.toString(),
      name: user.name,
      workshopName: user.workshopName,
      phone: user.phone,
      role: user.role,
      preferredLanguage: user.preferredLanguage,
    };

    return next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Session expired or invalid. Please sign in again.',
    });
  }
}


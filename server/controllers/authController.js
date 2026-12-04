import { loginUser, registerUser } from '../services/authService.js';

export async function register(req, res) {
  const result = await registerUser(req.body || {});
  res.status(201).json({
    success: true,
    ...result,
  });
}

export async function login(req, res) {
  const result = await loginUser(req.body || {});
  res.json({
    success: true,
    ...result,
  });
}

export async function getMe(req, res) {
  res.json({
    success: true,
    user: {
      id: req.user.userId,
      name: req.user.name,
      workshopName: req.user.workshopName,
      phone: req.user.phone,
      role: req.user.role,
      preferredLanguage: req.user.preferredLanguage,
    },
  });
}


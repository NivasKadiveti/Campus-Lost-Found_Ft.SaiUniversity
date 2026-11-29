// controllers/authController.js - register, login, logout, current user
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '2d' });
const publicUser = (user) => ({ id: user._id, name: user.name, email: user.email, role: user.role });

// POST /api/auth/register
exports.register = asyncHandler(async (req, res) => {
  const name = text(req.body.name);
  const email = text(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  const errors = [];
  if (name.length < 2 || name.length > 60) errors.push('Name must be 2-60 characters.');
  if (!EMAIL_RE.test(email)) errors.push('Enter a valid email address.');
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.push('Password must be at least 8 characters and include a letter and a number.');
  }
  if (errors.length) throw new AppError(errors.join(' '), 400);

  if (await User.findOne({ email })) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  // Role is NOT read from the request body, so nobody can register themselves as admin.
  const user = await User.create({ name, email, passwordHash });

  res.status(201).json({ success: true, token: signToken(user), user: publicUser(user) });
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const email = text(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!email || !password) throw new AppError('Email and password are required.', 400);

  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  // Same message for "no such user" and "wrong password" so attackers learn nothing
  if (!ok) throw new AppError('Incorrect email or password.', 401);

  res.json({ success: true, token: signToken(user), user: publicUser(user) });
});

// POST /api/auth/logout  (tokens are stateless, so the browser deletes its copy)
exports.logout = (req, res) => {
  res.json({ success: true, message: 'Logged out.' });
};

// GET /api/auth/me
exports.me = (req, res) => {
  res.json({ success: true, user: publicUser(req.user) });
};

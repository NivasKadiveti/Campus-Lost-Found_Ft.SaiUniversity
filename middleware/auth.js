// middleware/auth.js - authentication (who are you?) and authorization (are you allowed?)
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// protect: requires a valid "Authorization: Bearer <token>" header and loads req.user
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw new AppError('Authentication required. Please log in.', 401);

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    throw new AppError('Your session is invalid or has expired. Please log in again.', 401);
  }

  const user = await User.findById(payload.id);
  if (!user) throw new AppError('The account for this token no longer exists.', 401);

  req.user = user;
  next();
});

// adminOnly: use AFTER protect. Normal users get 403 even if they call the URL directly.
const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    throw new AppError('Administrator access is required for this action.', 403);
  }
  next();
};

module.exports = { protect, adminOnly };

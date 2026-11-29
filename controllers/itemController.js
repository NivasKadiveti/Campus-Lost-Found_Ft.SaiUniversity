// controllers/itemController.js - CRUD, search/filter, similar-item check
const fs = require('fs');
const path = require('path');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { isOwnerOrAdmin } = require('../utils/permissions');
const { CATEGORIES, LISTING_TYPES, ITEM_STATUSES } = require('../config/constants');

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // stops users injecting regex syntax

const SORTS = {
  recent: { createdAt: -1 }, // newest listings first (default)
  newest: { date: -1, createdAt: -1 }, // most recent lost/found date first
  oldest: { date: 1, createdAt: 1 }
};

function removeUpload(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
  const file = path.join(__dirname, '..', 'public', 'uploads', path.basename(imageUrl));
  fs.unlink(file, () => {}); // best effort
}

// Validates item fields. partial=true is used by PATCH (only validates fields that were sent).
function validateItemInput(body, { partial = false } = {}) {
  const errors = [];
  const clean = {};

  const check = (field, label, validate) => {
    if (body[field] === undefined) {
      if (!partial) errors.push(`${label} is required.`);
      return;
    }
    const value = str(body[field]);
    const problem = validate(value);
    if (problem) errors.push(problem);
    else clean[field] = value;
  };

  check('title', 'Item name', (v) => (v.length < 3 || v.length > 100 ? 'Item name must be 3-100 characters.' : null));
  check('category', 'Category', (v) => (CATEGORIES.includes(v) ? null : 'Choose a valid category.'));
  check('description', 'Description', (v) =>
    v.length < 10 || v.length > 1000 ? 'Description must be 10-1000 characters.' : null
  );
  check('listingType', 'Listing type', (v) => (LISTING_TYPES.includes(v) ? null : 'Listing type must be "lost" or "found".'));
  check('location', 'Location', (v) => (v.length < 2 || v.length > 100 ? 'Location must be 2-100 characters.' : null));
  check('date', 'Date', (v) => {
    const d = new Date(v);
    if (!v || Number.isNaN(d.getTime())) return 'Enter a valid date.';
    if (d.getTime() > Date.now() + 24 * 60 * 60 * 1000) return 'Date cannot be in the future.';
    return null;
  });
  if (clean.date) clean.date = new Date(clean.date);

  return { errors, clean };
}

// GET /api/items?q=&category=&location=&type=&status=&sort=&page=&limit=
exports.listItems = asyncHandler(async (req, res) => {
  const filter = {};

  const q = str(req.query.q);
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { location: rx }, { category: rx }];
  }
  const category = str(req.query.category);
  if (category) filter.category = category;
  const location = str(req.query.location);
  if (location) filter.location = new RegExp(escapeRegex(location), 'i');
  const type = str(req.query.type);
  if (type) filter.listingType = type;
  const status = str(req.query.status);
  if (status) filter.status = status;

  const sort = SORTS[str(req.query.sort)] || SORTS.recent;
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 100);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

  const [items, total] = await Promise.all([
    Item.find(filter)
      .populate('createdBy', 'name')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Item.countDocuments(filter)
  ]);

  res.json({ success: true, items, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
});

// GET /api/items/mine  (logged-in user's own listings)
exports.myItems = asyncHandler(async (req, res) => {
  const items = await Item.find({ createdBy: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, items });
});

// GET /api/items/similar?category=&location=   (used by the duplicate-alert feature)
exports.similarItems = asyncHandler(async (req, res) => {
  const category = str(req.query.category);
  const location = str(req.query.location);
  if (!category || location.length < 2) return res.json({ success: true, items: [] });

  const items = await Item.find({
    category,
    location: new RegExp(escapeRegex(location), 'i'),
    status: { $ne: 'resolved' }
  })
    .sort({ createdAt: -1 })
    .limit(5)
    .select('title listingType location date');

  res.json({ success: true, items });
});

// GET /api/items/:id
exports.getItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id).populate('createdBy', 'name');
  if (!item) throw new AppError('Item not found.', 404);
  res.json({ success: true, item });
});

// POST /api/items  (JSON or multipart/form-data with an optional "image" file)
exports.createItem = asyncHandler(async (req, res) => {
  const uploaded = req.file ? `/uploads/${req.file.filename}` : '';
  const { errors, clean } = validateItemInput(req.body);
  if (errors.length) {
    removeUpload(uploaded);
    throw new AppError(errors.join(' '), 400);
  }
  try {
    const item = await Item.create({ ...clean, imageUrl: uploaded, createdBy: req.user._id });
    res.status(201).json({ success: true, item });
  } catch (err) {
    removeUpload(uploaded);
    throw err;
  }
});

// PATCH /api/items/:id  (owner or admin)
exports.updateItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) throw new AppError('Item not found.', 404);
  if (!isOwnerOrAdmin(item, req.user)) throw new AppError('You can only edit your own listings.', 403);

  const { errors, clean } = validateItemInput(req.body, { partial: true });

  if (req.body.status !== undefined) {
    const status = str(req.body.status);
    const isAdmin = req.user.role === 'admin';
    const allowed = isAdmin ? ITEM_STATUSES : ['resolved'];
    if (!allowed.includes(status)) {
      errors.push(isAdmin ? 'Invalid status.' : 'You can only mark your own listing as resolved.');
    } else {
      clean.status = status;
    }
  }

  if (errors.length) throw new AppError(errors.join(' '), 400);
  if (Object.keys(clean).length === 0) throw new AppError('No valid fields were provided to update.', 400);

  item.set(clean);
  await item.save();

  // Closing a listing manually also closes any claims that are still waiting
  if (clean.status === 'resolved') {
    await Claim.updateMany(
      { item: item._id, status: 'pending' },
      { status: 'rejected', reviewedBy: req.user._id, reviewedAt: new Date() }
    );
  }

  res.json({ success: true, item });
});

// DELETE /api/items/:id  (owner or admin)
exports.deleteItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) throw new AppError('Item not found.', 404);
  if (!isOwnerOrAdmin(item, req.user)) throw new AppError('You can only delete your own listings.', 403);

  await Claim.deleteMany({ item: item._id });
  await item.deleteOne();
  removeUpload(item.imageUrl);

  res.json({ success: true, message: 'Listing deleted.' });
});

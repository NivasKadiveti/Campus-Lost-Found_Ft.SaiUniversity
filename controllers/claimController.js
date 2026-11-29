// controllers/claimController.js - submit, list and review claims
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { isOwner, isOwnerOrAdmin } = require('../utils/permissions');

// POST /api/items/:id/claims
exports.createClaim = asyncHandler(async (req, res) => {
  const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
  if (message.length < 10 || message.length > 1000) {
    throw new AppError('Explain your claim in 10-1000 characters (include details only the owner would know).', 400);
  }

  const item = await Item.findById(req.params.id); // invalid id -> CastError -> 400
  if (!item) throw new AppError('Item not found.', 404);
  if (item.status === 'resolved') throw new AppError('This item is already resolved, so claims are closed.', 400);
  if (isOwner(item, req.user)) throw new AppError('You cannot claim your own listing.', 403);

  let claim;
  try {
    claim = await Claim.create({ item: item._id, claimant: req.user._id, message });
  } catch (err) {
    if (err.code === 11000) throw new AppError('You have already submitted a claim for this item.', 409);
    throw err;
  }

  if (item.status === 'open') {
    item.status = 'claim_pending';
    await item.save();
  }

  res.status(201).json({ success: true, claim });
});

// GET /api/claims/my  (claims I submitted)
exports.myClaims = asyncHandler(async (req, res) => {
  const claims = await Claim.find({ claimant: req.user._id })
    .populate('item', 'title listingType status imageUrl')
    .sort({ createdAt: -1 });
  res.json({ success: true, claims });
});

// GET /api/claims/received  (claims on listings I created)
exports.receivedClaims = asyncHandler(async (req, res) => {
  const mine = await Item.find({ createdBy: req.user._id }).select('_id');
  const claims = await Claim.find({ item: { $in: mine.map((i) => i._id) } })
    .populate('item', 'title listingType status')
    .populate('claimant', 'name email')
    .sort({ createdAt: -1 });
  res.json({ success: true, claims });
});

// GET /api/items/:id/claims  (listing owner or admin)
exports.itemClaims = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) throw new AppError('Item not found.', 404);
  if (!isOwnerOrAdmin(item, req.user)) throw new AppError('Only the listing owner or an admin can view its claims.', 403);

  const claims = await Claim.find({ item: item._id }).populate('claimant', 'name email').sort({ createdAt: -1 });
  res.json({ success: true, claims });
});

// PATCH /api/claims/:id/review   body: { "status": "approved" | "rejected" }
exports.reviewClaim = asyncHandler(async (req, res) => {
  const status = typeof req.body.status === 'string' ? req.body.status.trim() : '';
  if (!['approved', 'rejected'].includes(status)) {
    throw new AppError('Status must be "approved" or "rejected".', 400);
  }

  const claim = await Claim.findById(req.params.id);
  if (!claim) throw new AppError('Claim not found.', 404);

  const item = await Item.findById(claim.item);
  if (!item) throw new AppError('The item for this claim no longer exists.', 404);

  if (!isOwnerOrAdmin(item, req.user)) {
    throw new AppError('Only the listing owner or an admin can review claims.', 403);
  }
  if (String(claim.claimant) === String(req.user._id)) {
    throw new AppError('You cannot review your own claim.', 403);
  }
  if (claim.status !== 'pending') throw new AppError('This claim has already been reviewed.', 409);

  claim.status = status;
  claim.reviewedBy = req.user._id;
  claim.reviewedAt = new Date();
  await claim.save();

  if (status === 'approved') {
    item.status = 'resolved';
    await item.save();
    // Everyone else waiting on this item is rejected automatically
    await Claim.updateMany(
      { item: item._id, _id: { $ne: claim._id }, status: 'pending' },
      { status: 'rejected', reviewedBy: req.user._id, reviewedAt: new Date() }
    );
  } else {
    const stillPending = await Claim.exists({ item: item._id, status: 'pending' });
    if (!stillPending && item.status === 'claim_pending') {
      item.status = 'open';
      await item.save();
    }
  }

  res.json({ success: true, claim, itemStatus: item.status });
});

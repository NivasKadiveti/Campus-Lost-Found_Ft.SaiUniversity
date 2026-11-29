// controllers/adminController.js - statistics and all claims (admin only)
const User = require('../models/User');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/admin/stats
exports.stats = asyncHandler(async (req, res) => {
  const [users, total, lost, found, open, claimPending, resolved, claimTotal, pending, approved, rejected] =
    await Promise.all([
      User.countDocuments(),
      Item.countDocuments(),
      Item.countDocuments({ listingType: 'lost' }),
      Item.countDocuments({ listingType: 'found' }),
      Item.countDocuments({ status: 'open' }),
      Item.countDocuments({ status: 'claim_pending' }),
      Item.countDocuments({ status: 'resolved' }),
      Claim.countDocuments(),
      Claim.countDocuments({ status: 'pending' }),
      Claim.countDocuments({ status: 'approved' }),
      Claim.countDocuments({ status: 'rejected' })
    ]);

  res.json({
    success: true,
    stats: {
      users,
      items: { total, lost, found, open, claimPending, resolved },
      claims: { total: claimTotal, pending, approved, rejected }
    }
  });
});

// GET /api/admin/claims?status=pending
exports.allClaims = asyncHandler(async (req, res) => {
  const filter = {};
  if (typeof req.query.status === 'string' && req.query.status) filter.status = req.query.status;

  const claims = await Claim.find(filter)
    .populate('item', 'title listingType status')
    .populate('claimant', 'name email')
    .sort({ createdAt: -1 })
    .limit(200);

  res.json({ success: true, claims });
});

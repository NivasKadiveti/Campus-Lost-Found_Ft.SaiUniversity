// routes/claimRoutes.js
const express = require('express');
const claims = require('../controllers/claimController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect); // every claim route needs a logged-in user

router.get('/my', claims.myClaims);
router.get('/received', claims.receivedClaims);
router.patch('/:id/review', claims.reviewClaim);

module.exports = router;

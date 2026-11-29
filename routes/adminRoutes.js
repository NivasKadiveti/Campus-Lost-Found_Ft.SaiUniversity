// routes/adminRoutes.js
const express = require('express');
const admin = require('../controllers/adminController');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();

router.use(protect, adminOnly); // logged in AND admin role, checked on the server for every request

router.get('/stats', admin.stats);
router.get('/claims', admin.allClaims);

module.exports = router;

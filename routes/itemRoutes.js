// routes/itemRoutes.js
// NOTE: fixed paths such as /mine and /similar must come BEFORE /:id, otherwise Express treats them as an id.
const express = require('express');
const items = require('../controllers/itemController');
const claims = require('../controllers/claimController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

router.get('/', items.listItems);
router.get('/mine', protect, items.myItems);
router.get('/similar', items.similarItems);
router.post('/', protect, upload.single('image'), items.createItem);

router.get('/:id', items.getItem);
router.patch('/:id', protect, items.updateItem);
router.delete('/:id', protect, items.deleteItem);

router.post('/:id/claims', protect, claims.createClaim);
router.get('/:id/claims', protect, claims.itemClaims);

module.exports = router;

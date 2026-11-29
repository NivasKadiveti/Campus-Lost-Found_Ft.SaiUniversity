// models/Item.js - a lost or found listing
const mongoose = require('mongoose');
const { CATEGORIES, LISTING_TYPES, ITEM_STATUSES } = require('../config/constants');

const itemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    category: { type: String, required: true, enum: CATEGORIES },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
    listingType: { type: String, required: true, enum: LISTING_TYPES },
    location: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    date: { type: Date, required: true }, // when the item was lost or found
    imageUrl: { type: String, default: '' }, // only the reference is stored, not the file
    status: { type: String, enum: ITEM_STATUSES, default: 'open' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isDemo: { type: Boolean, default: false } // true for records created by the seed script
  },
  { timestamps: true }
);

itemSchema.index({ listingType: 1, category: 1, status: 1 });
itemSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Item', itemSchema);

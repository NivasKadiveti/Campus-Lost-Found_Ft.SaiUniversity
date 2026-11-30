// config/constants.js - one place for values shared by models, controllers and the frontend
module.exports = {
  CATEGORIES: [
    'Electronics',
    'Books & Stationery',
    'Clothing & Accessories',
    'ID & Cards',
    'Keys',
    'Bags',
    'Sports Gear',
    'Other'
  ],
  LISTING_TYPES: ['lost', 'found'],
  // Item status is separate from claim status (see models/Claim.js)
  ITEM_STATUSES: ['open', 'claim_pending', 'resolved'],
  CLAIM_STATUSES: ['pending', 'approved', 'rejected'],
  // Each group becomes a heading in the dropdown (building-filter feature)
  LOCATION_GROUPS: {
    AB1: ['101', '102', '103', '104', 'Library', 'AI Lab', 'Computer Lab'],
    AB2: ['101', 'Reception Area', '201', '202', '203', 'AI Lab', 'Library', '204', '205', '206', '207', '208', '209'],
    'Other locations': ['Ground', 'Mess', 'Canteen', 'Mini Auditorium', 'Opposite AB1', 'Opposite AB2', 'Backside AB1']
  },
  CUSTOM_FEATURES: ['date-sorting', 'duplicate-alert', 'building-filter']
};
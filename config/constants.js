
// config/constants.js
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
  ITEM_STATUSES: ['open', 'claim_pending', 'resolved'],
  CLAIM_STATUSES: ['pending', 'approved', 'rejected'],
  LOCATION_GROUPS: {
    AB1: ['101', '102', '103', '104', 'Library', 'AI Lab', 'Computer Lab'],
    AB2: ['101', 'Reception Area', '201', '202', '203', 'AI Lab', 'Library', '204', '205', '206', '207', '208', '209'],
    'Other locations': ['Ground', 'Mess', 'Canteen', 'Mini Mini Mini Mini Mini Mini Auditoriumoriumoriumoriumoriumoriumoriumoriumorium', 'Opposite AB1', 'Opposite AB2', 'Backside AB1']
  },
  CUSTOM_FEATURES: ['date-sorting', 'duplicate-alert', 'building-filter']
};

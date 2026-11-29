// seed/seed.js - creates demo users, 12 sample items and 3 sample claims.
// DEMO DATA ONLY. Items are flagged isDemo:true in the database.
//   npm run seed         -> adds data only if no items exist yet
//   npm run seed:reset   -> deletes ALL items and claims first, then re-seeds
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Item = require('../models/Item');
const Claim = require('../models/Claim');

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

async function ensureUser({ name, email, password, role }) {
  let user = await User.findOne({ email });
  if (user) {
    console.log(`User exists: ${email}`);
    return user;
  }
  user = await User.create({ name, email, role, passwordHash: await bcrypt.hash(password, 10) });
  console.log(`Created ${role}: ${email}`);
  return user;
}

async function run() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !DEMO_PASSWORD) {
    throw new Error('Set ADMIN_EMAIL, ADMIN_PASSWORD and DEMO_PASSWORD in .env before seeding.');
  }
  await connectDB();

  if (process.argv.includes('--reset')) {
    await Claim.deleteMany({});
    await Item.deleteMany({});
    console.log('Removed all existing items and claims.');
  } else if ((await Item.countDocuments()) > 0) {
    console.log('Items already exist. Run "npm run seed:reset" to wipe and re-seed.');
    return;
  }

  const admin = await ensureUser({ name: 'Campus Admin', email: ADMIN_EMAIL.toLowerCase(), password: ADMIN_PASSWORD, role: 'admin' });
  const anika = await ensureUser({ name: 'Anika Rao', email: 'anika@campus.test', password: DEMO_PASSWORD, role: 'user' });
  const rahul = await ensureUser({ name: 'Rahul Menon', email: 'rahul@campus.test', password: DEMO_PASSWORD, role: 'user' });

  const rows = [
    ['found', 'Black Dell laptop charger', 'Electronics', 'Black 65W Dell laptop charger with a blue cable tie, found plugged in near the window seats.', 'Central Library', 2, anika],
    ['lost', 'Blue steel water bottle', 'Other', 'Navy blue 750 ml steel bottle with a small dent near the base and a sticker of a mountain.', 'Sports Complex', 3, rahul],
    ['found', 'Student ID card', 'ID & Cards', 'University ID card found on a bench. Name is partly faded, photo of a student with glasses.', 'Main Academic Block', 1, anika],
    ['lost', 'Set of keys with red keychain', 'Keys', 'Three keys on a red fabric keychain with a small brass bell. Lost after evening class.', 'Computer Science Lab', 4, rahul],
    ['found', 'Grey hoodie', 'Clothing & Accessories', 'Grey zip-up hoodie, size M, left on a chair. Has a pen in the pocket.', 'Cafeteria', 5, anika],
    ['lost', 'Casio scientific calculator', 'Electronics', 'Casio fx-991EX calculator with my initials scratched on the back cover.', 'Main Academic Block', 6, rahul],
    ['found', 'Black backpack with notebooks', 'Bags', 'Black backpack with three notebooks and a geometry box. No name inside.', 'Auditorium', 2, anika],
    ['lost', 'Wireless earbuds in white case', 'Electronics', 'White earbuds case with a green silicone cover. Left earbud has a small scratch.', 'Hostel Block A', 7, rahul],
    ['found', 'Data Structures textbook', 'Books & Stationery', 'Hardcover Data Structures textbook with sticky notes and a name written inside the first page.', 'Central Library', 8, anika],
    ['lost', 'Football boots size 8', 'Sports Gear', 'Black and yellow football boots in a mesh bag, left near the changing room.', 'Sports Complex', 9, rahul],
    ['found', 'Prescription glasses', 'Other', 'Black rectangular frame glasses in a brown case, found on a lab desk.', 'Computer Science Lab', 3, anika],
    ['lost', 'Silver wrist watch', 'Clothing & Accessories', 'Silver analog watch with a brown leather strap, a gift from my father.', 'Administration Block', 12, rahul]
  ];

  const items = await Item.insertMany(
    rows.map(([listingType, title, category, description, location, days, owner]) => ({
      listingType, title, category, description, location,
      date: daysAgo(days), createdBy: owner._id, isDemo: true
    }))
  );

  // Sample claims: item 3 (ID card) has a pending claim, item 9 (textbook) was claimed and returned, item 1 has a rejected claim
  const idCard = items[2], textbook = items[8], charger = items[0];
  await Claim.create({ item: idCard._id, claimant: rahul._id, message: 'This is my ID card. The photo shows me with glasses and the roll number ends with 042.' });
  idCard.status = 'claim_pending';
  await idCard.save();

  await Claim.create({ item: textbook._id, claimant: rahul._id, message: 'It is my textbook. My name is written on the first page and there are pink sticky notes at chapter 4.', status: 'approved', reviewedBy: anika._id, reviewedAt: new Date() });
  textbook.status = 'resolved';
  await textbook.save();

  await Claim.create({ item: charger._id, claimant: admin._id, message: 'I think this is the charger I left yesterday, but I am not sure about the model.', status: 'rejected', reviewedBy: anika._id, reviewedAt: new Date() });

  console.log(`Seeded ${items.length} demo items and 3 demo claims.`);
}

run()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());

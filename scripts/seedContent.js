/**
 * Seeds MongoDB with the app's content (temples, Explore, Devotion, horoscope,
 * japa mantras, festivals and the sacred library).
 *
 *   npm run seed         → inserts anything missing; keeps existing (edited) data
 *   npm run seed:reset   → deletes temples & content blocks first, then re-inserts
 */
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const mongoose = require('mongoose');
const connectDatabase = require('../src/config/database');
const { seedContent } = require('../src/services/contentSeeder');

const force = process.argv.includes('--force');

(async () => {
  try {
    await connectDatabase();
    await seedContent({ force, log: (msg) => console.log(`• ${msg}`) });
    console.log(force ? 'Content reset and re-seeded.' : 'Content seeding complete.');
  } catch (error) {
    console.error('Seeding failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();

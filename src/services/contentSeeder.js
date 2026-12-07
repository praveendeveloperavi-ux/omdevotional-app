const path = require('path');
const fs = require('fs');
const { Temple } = require('../models/Temple');
const { ContentBlock, CONTENT_BLOCK_KEYS } = require('../models/ContentBlock');
const { SacredEntry } = require('../models/SacredEntry');
const { SACRED_CATALOG_SEED } = require('../data/sacredCatalogSeed');

const SEED_DIR = path.join(__dirname, '..', 'data', 'seed');

const readSeed = (file) => JSON.parse(fs.readFileSync(path.join(SEED_DIR, file), 'utf8'));

let seedPromise = null;

/**
 * Inserts seed content into empty collections. Existing documents are never
 * overwritten unless `force` is true, so edits made in the database are kept.
 */
const seedContent = async ({ force = false, log = () => {} } = {}) => {
  const temples = readSeed('temples.json').map((t, idx) => ({ ...t, sortOrder: idx, isActive: true }));
  const blocks = readSeed('contentBlocks.json');

  if (force) {
    await Temple.deleteMany({});
    await ContentBlock.deleteMany({});
    log('Cleared temples and content blocks');
  }

  // Temples: insert any seed temple whose id is not in the database yet
  const existingIds = new Set((await Temple.find({}, { id: 1 }).lean()).map((t) => t.id));
  const newTemples = temples.filter((t) => !existingIds.has(t.id));
  if (newTemples.length) {
    await Temple.insertMany(newTemples, { ordered: false });
  }
  log(`Temples: ${newTemples.length} inserted, ${existingIds.size} already present`);

  // Content blocks: create missing keys
  for (const key of CONTENT_BLOCK_KEYS) {
    if (!blocks[key]) continue;
    const exists = await ContentBlock.exists({ key });
    if (!exists) {
      await ContentBlock.create({ key, data: blocks[key] });
      log(`Content block "${key}": inserted`);
    } else {
      log(`Content block "${key}": already present`);
    }
  }

  // Sacred library (mantras & shlokas): insert missing entries by id
  const existingSacred = new Set((await SacredEntry.find({}, { id: 1 }).lean()).map((e) => e.id));
  const newSacred = SACRED_CATALOG_SEED.filter((e) => !existingSacred.has(e.id));
  if (newSacred.length) {
    await SacredEntry.insertMany(newSacred, { ordered: false });
  }
  log(`Sacred library: ${newSacred.length} inserted, ${existingSacred.size} already present`);
};

/** Seeds once per process when collections are empty (safe to call on every request). */
const ensureContentSeeded = async () => {
  if (!seedPromise) {
    seedPromise = (async () => {
      const [templeCount, blockCount] = await Promise.all([
        Temple.estimatedDocumentCount(),
        ContentBlock.estimatedDocumentCount(),
      ]);
      if (templeCount === 0 || blockCount < CONTENT_BLOCK_KEYS.length) {
        await seedContent();
      }
    })().catch((error) => {
      seedPromise = null;
      throw error;
    });
  }
  return seedPromise;
};

module.exports = { seedContent, ensureContentSeeded };

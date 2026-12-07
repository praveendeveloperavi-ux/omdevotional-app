const { Temple } = require('../models/Temple');
const { ContentBlock, CONTENT_BLOCK_KEYS } = require('../models/ContentBlock');
const { SacredEntry } = require('../models/SacredEntry');
const { ensureContentSeeded } = require('../services/contentSeeder');
const { AppError } = require('../middleware/errorMiddleware');

const PUBLIC_TEMPLE_PROJECTION = { _id: 0, __v: 0, createdAt: 0, updatedAt: 0, isActive: 0 };
const PUBLIC_SACRED_STATUSES = ['published', 'approved'];

const loadBlocks = async () => {
  const docs = await ContentBlock.find({}).lean();
  return docs.reduce((acc, doc) => {
    acc[doc.key] = doc.data;
    return acc;
  }, {});
};

/**
 * GET /api/content/bootstrap
 * Everything the app needs after sign-in, in one request:
 * temples, content blocks and the published sacred library.
 */
const getBootstrap = async (req, res, next) => {
  try {
    await ensureContentSeeded();
    const [temples, blocks, sacredLibrary] = await Promise.all([
      Temple.find({ isActive: true }, PUBLIC_TEMPLE_PROJECTION).sort({ sortOrder: 1, name: 1 }).lean(),
      loadBlocks(),
      SacredEntry.find(
        { editorialReviewStatus: { $in: PUBLIC_SACRED_STATUSES } },
        { _id: 0, __v: 0 }
      )
        .sort({ sortOrder: 1, createdAt: 1 })
        .lean(),
    ]);

    const missing = CONTENT_BLOCK_KEYS.filter((key) => !blocks[key]);
    if (missing.length) {
      return next(new AppError(`Content not available: ${missing.join(', ')}`, 503, 'CONTENT_MISSING'));
    }

    res.set('Cache-Control', 'no-store');
    return res.status(200).json({
      success: true,
      generatedAt: new Date().toISOString(),
      temples,
      blocks,
      sacredLibrary,
    });
  } catch (error) {
    return next(error);
  }
};

/** GET /api/content/temples?deity=&region=&popular=true&q= */
const listTemples = async (req, res, next) => {
  try {
    await ensureContentSeeded();
    const filter = { isActive: true };
    if (req.query.deity) filter.deityKey = String(req.query.deity).toLowerCase();
    if (req.query.region) filter.region = String(req.query.region);
    if (req.query.popular === 'true') filter.isPopular = true;
    if (req.query.q) {
      const regex = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { teluguName: regex }, { city: regex }, { deity: regex }, { state: regex }];
    }
    const temples = await Temple.find(filter, PUBLIC_TEMPLE_PROJECTION).sort({ sortOrder: 1, name: 1 }).lean();
    return res.status(200).json({ success: true, count: temples.length, temples });
  } catch (error) {
    return next(error);
  }
};

/** GET /api/content/temples/:id */
const getTemple = async (req, res, next) => {
  try {
    await ensureContentSeeded();
    const temple = await Temple.findOne({ id: req.params.id, isActive: true }, PUBLIC_TEMPLE_PROJECTION).lean();
    if (!temple) return next(new AppError('Temple not found', 404, 'NOT_FOUND'));
    return res.status(200).json({ success: true, temple });
  } catch (error) {
    return next(error);
  }
};

/** GET /api/content/blocks/:key */
const getBlock = async (req, res, next) => {
  try {
    await ensureContentSeeded();
    if (!CONTENT_BLOCK_KEYS.includes(req.params.key)) {
      return next(new AppError('Unknown content block', 404, 'NOT_FOUND'));
    }
    const block = await ContentBlock.findOne({ key: req.params.key }).lean();
    if (!block) return next(new AppError('Content block not found', 404, 'NOT_FOUND'));
    return res.status(200).json({ success: true, key: block.key, version: block.version, data: block.data });
  } catch (error) {
    return next(error);
  }
};

/* ---------------- Admin editing ---------------- */

/** PUT /api/content/temples/:id — create or update a temple profile (Admin) */
const upsertTemple = async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!body.name && !(await Temple.exists({ id: req.params.id }))) {
      return next(new AppError('name is required for a new temple', 400, 'VALIDATION_ERROR'));
    }
    delete body._id;
    const temple = await Temple.findOneAndUpdate(
      { id: req.params.id },
      { $set: { ...body, id: req.params.id } },
      { new: true, upsert: true, runValidators: true, projection: PUBLIC_TEMPLE_PROJECTION }
    ).lean();
    return res.status(200).json({ success: true, temple });
  } catch (error) {
    return next(error);
  }
};

/** PUT /api/content/blocks/:key — replace a content block (Admin) */
const updateBlock = async (req, res, next) => {
  try {
    if (!CONTENT_BLOCK_KEYS.includes(req.params.key)) {
      return next(new AppError('Unknown content block', 404, 'NOT_FOUND'));
    }
    if (!req.body || typeof req.body.data !== 'object') {
      return next(new AppError('Request body must include a "data" object', 400, 'VALIDATION_ERROR'));
    }
    const block = await ContentBlock.findOneAndUpdate(
      { key: req.params.key },
      {
        $set: { data: req.body.data, updatedBy: req.user?.phone || req.user?.email || 'admin' },
        $inc: { version: 1 },
      },
      { new: true, upsert: true }
    ).lean();
    return res.status(200).json({ success: true, key: block.key, version: block.version });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getBootstrap,
  listTemples,
  getTemple,
  getBlock,
  upsertTemple,
  updateBlock,
};

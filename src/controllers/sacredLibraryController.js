const { SacredEntry, DEITY_KEYS, EDITORIAL_STATUSES } = require('../models/SacredEntry');
const SacredLibraryState = require('../models/SacredLibraryState');
const { SACRED_CATALOG_SEED } = require('../data/sacredCatalogSeed');
const { AppError } = require('../middleware/errorMiddleware');

const ensureSeededCatalog = async () => {
  const existingCount = await SacredEntry.countDocuments({});
  if (existingCount > 0) return;
  try {
    await SacredEntry.insertMany(SACRED_CATALOG_SEED, { ordered: false });
  } catch {
    // Ignore duplicate key races on concurrent startup
  }
};

const listPublishedEntries = async (req, res, next) => {
  try {
    await ensureSeededCatalog();
    const filter = {
      editorialReviewStatus: { $in: ['published', 'approved'] },
    };
    const deity = String(req.query.deity || '').trim().toLowerCase();
    const type = String(req.query.type || '').trim().toLowerCase();
    const search = String(req.query.q || '').trim();

    if (DEITY_KEYS.includes(deity)) {
      filter.deity = deity;
    }
    if (['mantra', 'shloka'].includes(type)) {
      filter.type = type;
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { title: regex },
        { romanTransliteration: regex },
        { englishMeaning: regex },
        { teluguMeaning: regex },
        { sourceAttribution: regex },
      ];
    }

    const entries = await SacredEntry.find(filter)
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: entries.length,
      entries,
    });
  } catch (error) {
    return next(error);
  }
};

const listAdminEntries = async (req, res, next) => {
  try {
    await ensureSeededCatalog();
    const filter = {};
    const status = String(req.query.status || '').trim().toLowerCase();
    const deity = String(req.query.deity || '').trim().toLowerCase();
    if (EDITORIAL_STATUSES.includes(status)) filter.editorialReviewStatus = status;
    if (DEITY_KEYS.includes(deity)) filter.deity = deity;

    const entries = await SacredEntry.find(filter)
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: entries.length,
      entries,
    });
  } catch (error) {
    return next(error);
  }
};

const createSacredEntry = async (req, res, next) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const deity = String(body.deity || '').trim().toLowerCase();
    const type = ['mantra', 'shloka'].includes(body.type) ? body.type : 'mantra';

    if (!title || !DEITY_KEYS.includes(deity)) {
      return next(new AppError('Valid title and deity category are required', 400, 'INVALID_ENTRY'));
    }

    const entryId =
      String(body.id || '')
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '_') || `${deity}_${Date.now()}`;

    const created = await SacredEntry.create({
      id: entryId,
      type,
      title,
      deity,
      originalText: String(body.originalText || body.sanskritScript || title).trim(),
      teluguScript: String(body.teluguScript || body.originalText || title).trim(),
      sanskritScript: String(body.sanskritScript || body.originalText || title).trim(),
      romanTransliteration: String(body.romanTransliteration || title).trim(),
      teluguMeaning: String(body.teluguMeaning || body.englishMeaning || title).trim(),
      englishMeaning: String(body.englishMeaning || title).trim(),
      sourceAttribution: String(body.sourceAttribution || 'Traditional Sampradaya').trim(),
      traditionalContext: String(body.traditionalContext || 'Daily devotional practice').trim(),
      pronunciationGuidance: String(body.pronunciationGuidance || 'Chant clearly with steady rhythm').trim(),
      audioRecording: {
        file: String(body.audioRecording?.file || 'om_chant.mp3').trim(),
        durationLabel: String(body.audioRecording?.durationLabel || '02:00').trim(),
        reciter: String(body.audioRecording?.reciter || 'Vedic Ensemble').trim(),
        isDownloadPermitted:
          typeof body.audioRecording?.isDownloadPermitted === 'boolean'
            ? body.audioRecording.isDownloadPermitted
            : true,
      },
      coverArtwork: {
        glyph: String(body.coverArtwork?.glyph || 'ॐ').slice(0, 8),
        accentFrom: String(body.coverArtwork?.accentFrom || '#E65A12'),
        accentTo: String(body.coverArtwork?.accentTo || '#A61B0B'),
        motif: String(body.coverArtwork?.motif || 'lotus'),
      },
      editorialReviewStatus: EDITORIAL_STATUSES.includes(body.editorialReviewStatus)
        ? body.editorialReviewStatus
        : 'draft',
      reviewedBy: req.user?.name || 'Admin Editorial',
      sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 50,
    });

    return res.status(201).json({
      success: true,
      entry: created,
    });
  } catch (error) {
    return next(error);
  }
};

const updateEditorialStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { editorialReviewStatus, isDownloadPermitted } = req.body || {};

    const entry = await SacredEntry.findOne({ id });
    if (!entry) {
      return next(new AppError('Sacred entry not found', 404, 'ENTRY_NOT_FOUND'));
    }

    if (EDITORIAL_STATUSES.includes(editorialReviewStatus)) {
      entry.editorialReviewStatus = editorialReviewStatus;
    }
    if (typeof isDownloadPermitted === 'boolean') {
      entry.audioRecording.isDownloadPermitted = isDownloadPermitted;
    }
    if (req.user?.name) {
      entry.reviewedBy = req.user.name;
    }

    await entry.save();
    return res.status(200).json({
      success: true,
      entry,
    });
  } catch (error) {
    return next(error);
  }
};

const getUserLibraryState = async (req, res, next) => {
  try {
    let record = await SacredLibraryState.findOne({ userId: req.user._id }).lean();
    if (!record) {
      record = {
        savedIds: [],
        downloadedIds: [],
        collections: [],
        repeatSettings: {},
      };
    }
    return res.status(200).json({
      success: true,
      libraryState: record,
    });
  } catch (error) {
    return next(error);
  }
};

const syncUserLibraryState = async (req, res, next) => {
  try {
    const body = req.body || {};
    const existing = await SacredLibraryState.findOne({ userId: req.user._id }).lean();

    const savedIds = Array.isArray(body.savedIds)
      ? [...new Set(body.savedIds.map((x) => String(x).slice(0, 80)))].slice(0, 100)
      : existing?.savedIds || [];

    const downloadedIds = Array.isArray(body.downloadedIds)
      ? [...new Set(body.downloadedIds.map((x) => String(x).slice(0, 80)))].slice(0, 100)
      : existing?.downloadedIds || [];

    const collections = Array.isArray(body.collections)
      ? body.collections
        .filter((c) => c && c.id && c.name)
        .map((c) => ({
          id: String(c.id).slice(0, 80),
          name: String(c.name).trim().slice(0, 100),
          description: String(c.description || '').trim().slice(0, 300),
          entryIds: Array.isArray(c.entryIds)
            ? [...new Set(c.entryIds.map((x) => String(x).slice(0, 80)))].slice(0, 100)
            : [],
          createdAt: String(c.createdAt || new Date().toISOString()).slice(0, 40),
        }))
        .slice(0, 40)
      : existing?.collections || [];

    const repeatSettings =
      body.repeatSettings && typeof body.repeatSettings === 'object'
        ? body.repeatSettings
        : existing?.repeatSettings || {};

    const updated = await SacredLibraryState.findOneAndUpdate(
      { userId: req.user._id },
      {
        $set: {
          savedIds,
          downloadedIds,
          collections,
          repeatSettings,
        },
      },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    return res.status(200).json({
      success: true,
      libraryState: updated,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  listPublishedEntries,
  listAdminEntries,
  createSacredEntry,
  updateEditorialStatus,
  getUserLibraryState,
  syncUserLibraryState,
};

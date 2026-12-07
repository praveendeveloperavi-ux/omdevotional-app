const JapaState = require('../models/JapaState');
const { AppError } = require('../middleware/errorMiddleware');

const mergeById = (serverItems = [], clientItems = [], limit = 60) => {
  const map = new Map();
  [...serverItems, ...clientItems].forEach((item) => {
    if (item && item.id) {
      map.set(item.id, item);
    }
  });
  return Array.from(map.values()).slice(-limit);
};

const clampNumber = (val, min, max, fallback) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
};

const getJapaState = async (req, res, next) => {
  try {
    let record = await JapaState.findOne({ userId: req.user._id }).lean();
    if (!record) {
      record = {
        dailyDate: '',
        dailyCount: 0,
        totalCount: 0,
        japaTarget: 108,
        selectedMantraId: 'om_namah_shivaya',
        favoriteIds: ['om_namah_shivaya', 'gayatri_mantra'],
        customMantras: [],
        sessions: [],
        settings: {
          soundEnabled: true,
          hapticEnabled: true,
          malaAlertEnabled: true,
          screenAwakeEnabled: true,
          reminderEnabled: false,
          reminderTime: '06:00',
          preferredScript: 'both',
        },
        updatedAt: null,
      };
    }

    return res.status(200).json({
      success: true,
      state: record,
    });
  } catch (error) {
    return next(error);
  }
};

const syncJapaState = async (req, res, next) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      return next(new AppError('Invalid Japa state payload', 400, 'INVALID_PAYLOAD'));
    }

    const existing = await JapaState.findOne({ userId: req.user._id });
    const clientDailyDate = String(body.dailyDate || '').slice(0, 20);
    const serverDailyDate = existing?.dailyDate || '';

    let mergedDailyDate = clientDailyDate || serverDailyDate;
    let mergedDailyCount = clampNumber(body.dailyCount, 0, 1000000, 0);
    if (existing) {
      if (clientDailyDate && serverDailyDate && clientDailyDate === serverDailyDate) {
        mergedDailyCount = Math.max(existing.dailyCount || 0, mergedDailyCount);
      } else if (serverDailyDate > clientDailyDate) {
        mergedDailyDate = serverDailyDate;
        mergedDailyCount = existing.dailyCount || 0;
      }
    }

    const mergedTotalCount = Math.max(
      existing?.totalCount || 0,
      clampNumber(body.totalCount, 0, 100000000, 0)
    );

    const nextTarget = clampNumber(body.japaTarget, 1, 10008, existing?.japaTarget || 108);
    const nextSelectedMantra = String(
      body.selectedMantraId || existing?.selectedMantraId || 'om_namah_shivaya'
    ).slice(0, 80);

    const incomingFavorites = Array.isArray(body.favoriteIds)
      ? body.favoriteIds.map((id) => String(id).slice(0, 80))
      : existing?.favoriteIds || ['om_namah_shivaya', 'gayatri_mantra'];

    const deletedSet = new Set(
      Array.isArray(body.deletedCustomIds) ? body.deletedCustomIds.map((x) => String(x)) : []
    );

    const mergedCustomMantras = mergeById(
      (existing?.customMantras || []).filter((m) => m && !deletedSet.has(String(m.id))),
      Array.isArray(body.customMantras) ? body.customMantras : [],
      30
    );

    const mergedSessions = mergeById(
      existing?.sessions || [],
      Array.isArray(body.sessions) ? body.sessions : [],
      60
    ).sort((a, b) => String(b.endedAt || b.dateKey).localeCompare(String(a.endedAt || a.dateKey)));

    const incomingSettings = body.settings && typeof body.settings === 'object' ? body.settings : {};
    const prevSettings = existing?.settings?.toObject ? existing.settings.toObject() : existing?.settings || {};

    const mergedSettings = {
      soundEnabled:
        typeof incomingSettings.soundEnabled === 'boolean'
          ? incomingSettings.soundEnabled
          : prevSettings.soundEnabled ?? true,
      hapticEnabled:
        typeof incomingSettings.hapticEnabled === 'boolean'
          ? incomingSettings.hapticEnabled
          : prevSettings.hapticEnabled ?? true,
      malaAlertEnabled:
        typeof incomingSettings.malaAlertEnabled === 'boolean'
          ? incomingSettings.malaAlertEnabled
          : prevSettings.malaAlertEnabled ?? true,
      screenAwakeEnabled:
        typeof incomingSettings.screenAwakeEnabled === 'boolean'
          ? incomingSettings.screenAwakeEnabled
          : prevSettings.screenAwakeEnabled ?? true,
      reminderEnabled:
        typeof incomingSettings.reminderEnabled === 'boolean'
          ? incomingSettings.reminderEnabled
          : prevSettings.reminderEnabled ?? false,
      reminderTime: String(
        incomingSettings.reminderTime || prevSettings.reminderTime || '06:00'
      ).slice(0, 10),
      preferredScript: ['both', 'te', 'sa'].includes(incomingSettings.preferredScript)
        ? incomingSettings.preferredScript
        : prevSettings.preferredScript || 'both',
    };

    const updated = await JapaState.findOneAndUpdate(
      { userId: req.user._id },
      {
        $set: {
          dailyDate: mergedDailyDate,
          dailyCount: mergedDailyCount,
          totalCount: mergedTotalCount,
          japaTarget: nextTarget,
          selectedMantraId: nextSelectedMantra,
          favoriteIds: [...new Set(incomingFavorites)].slice(0, 50),
          customMantras: mergedCustomMantras,
          sessions: mergedSessions,
          settings: mergedSettings,
        },
      },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    return res.status(200).json({
      success: true,
      state: updated,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getJapaState,
  syncJapaState,
};

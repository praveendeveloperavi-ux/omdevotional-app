const PanchangamPreferences = require('../models/PanchangamPreferences');
const {
  CALENDAR_MAX_YEAR,
  CALENDAR_MIN_YEAR,
  CALENDAR_SYSTEMS,
  PANCHANGAM_LOCATIONS,
  PANCHANGAM_TRADITIONS,
  SUNRISE_CONVENTIONS,
  getDailyPanchangamDetails,
  getMonthlyPanchangam,
} = require('../utils/panchangamEngine');

const parseQueryOptions = (query = {}) => {
  const options = {};
  if (query.cityId) options.cityId = String(query.cityId).trim();
  if (query.calendarSystem) options.calendarSystem = String(query.calendarSystem).trim();
  if (query.system) options.calendarSystem = String(query.system).trim();
  if (query.tradition) options.tradition = String(query.tradition).trim();
  if (query.sunriseMode) options.sunriseMode = String(query.sunriseMode).trim();
  if (query.timeZone) options.timeZone = String(query.timeZone).trim();
  if (query.lat !== undefined && !Number.isNaN(Number(query.lat))) {
    options.lat = Number(query.lat);
  }
  if (query.lon !== undefined && !Number.isNaN(Number(query.lon))) {
    options.lon = Number(query.lon);
  }
  if (query.tzOffsetMinutes !== undefined && !Number.isNaN(Number(query.tzOffsetMinutes))) {
    options.tzOffsetMinutes = Number(query.tzOffsetMinutes);
  }
  if (query.locationName) options.locationName = String(query.locationName).slice(0, 80);
  return options;
};

const parseIsoDateOrDefault = (dateStr) => {
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr))) {
    const [y, m, d] = String(dateStr).split('-').map(Number);
    if (y >= CALENDAR_MIN_YEAR && y <= CALENDAR_MAX_YEAR && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return { year: y, monthIndex: m - 1, day: d };
    }
    return null;
  }
  const now = new Date();
  return { year: now.getFullYear(), monthIndex: now.getMonth(), day: now.getDate() };
};

/**
 * GET /api/panchangam/locations
 */
exports.getLocationsAndConventions = (req, res) => {
  res.status(200).json({
    success: true,
    locations: PANCHANGAM_LOCATIONS,
    calendarSystems: CALENDAR_SYSTEMS,
    traditions: PANCHANGAM_TRADITIONS,
    sunriseConventions: SUNRISE_CONVENTIONS,
  });
};

/**
 * GET /api/panchangam/daily?date=YYYY-MM-DD&cityId=hyderabad&calendarSystem=amanta&tradition=drik_lahiri&sunriseMode=upper_limb
 */
exports.getDailyPanchangam = (req, res) => {
  const parsedDate = parseIsoDateOrDefault(req.query.date);
  if (!parsedDate) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_DATE',
      message: `Date must be YYYY-MM-DD between ${CALENDAR_MIN_YEAR} and ${CALENDAR_MAX_YEAR}.`,
    });
  }
  const options = parseQueryOptions(req.query);
  const panchangam = getDailyPanchangamDetails(
    parsedDate.year,
    parsedDate.monthIndex,
    parsedDate.day,
    options
  );
  return res.status(200).json({
    success: true,
    panchangam,
  });
};

/**
 * GET /api/panchangam/monthly?year=2026&month=12&cityId=hyderabad
 * Note: `month` is 1-based (1..12); also accepts `monthIndex` (0..11).
 */
exports.getMonthly = (req, res) => {
  const now = new Date();
  const year = req.query.year !== undefined ? Number(req.query.year) : now.getFullYear();
  let monthIndex;
  if (req.query.monthIndex !== undefined) {
    monthIndex = Number(req.query.monthIndex);
  } else if (req.query.month !== undefined) {
    monthIndex = Number(req.query.month) - 1;
  } else {
    monthIndex = now.getMonth();
  }

  if (
    !Number.isInteger(year) ||
    year < CALENDAR_MIN_YEAR ||
    year > CALENDAR_MAX_YEAR ||
    !Number.isInteger(monthIndex) ||
    monthIndex < 0 ||
    monthIndex > 11
  ) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_MONTH',
      message: 'Valid year (1950-2050) and month (1-12) are required.',
    });
  }

  const options = parseQueryOptions(req.query);
  const monthly = getMonthlyPanchangam(year, monthIndex, options);
  return res.status(200).json({
    success: true,
    ...monthly,
  });
};

const formatPrefsResponse = (doc) => ({
  cityId: doc?.cityId || 'hyderabad',
  customLocation: doc?.customLocation || null,
  calendarSystem: doc?.calendarSystem || 'amanta',
  tradition: doc?.tradition || 'drik_lahiri',
  sunriseMode: doc?.sunriseMode || 'upper_limb',
  reminderEnabled: Boolean(doc?.reminderEnabled),
  reminderTime: doc?.reminderTime || '06:00',
  ekadashiAlert: doc?.ekadashiAlert !== undefined ? Boolean(doc.ekadashiAlert) : true,
  pradoshamAlert: Boolean(doc?.pradoshamAlert),
  sankashtiAlert: Boolean(doc?.sankashtiAlert),
  rahuAlert: Boolean(doc?.rahuAlert),
  downloadedMonths: Array.isArray(doc?.downloadedMonths) ? doc.downloadedMonths : [],
});

/**
 * GET /api/panchangam/preferences
 */
exports.getPreferences = async (req, res, next) => {
  try {
    let doc = await PanchangamPreferences.findOne({ user: req.user._id });
    if (!doc) {
      doc = await PanchangamPreferences.create({ user: req.user._id });
    }
    return res.status(200).json({
      success: true,
      preferences: formatPrefsResponse(doc),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PUT /api/panchangam/preferences
 */
exports.updatePreferences = async (req, res, next) => {
  try {
    const body = req.body || {};
    let doc = await PanchangamPreferences.findOne({ user: req.user._id });
    if (!doc) {
      doc = new PanchangamPreferences({ user: req.user._id });
    }

    if (typeof body.cityId === 'string' && body.cityId.trim()) {
      doc.cityId = body.cityId.trim().slice(0, 40);
    }
    if (body.customLocation !== undefined) {
      doc.customLocation = body.customLocation
        ? {
            label: String(body.customLocation.label || 'Custom').slice(0, 80),
            lat: Number(body.customLocation.lat),
            lon: Number(body.customLocation.lon),
            elevation: Number(body.customLocation.elevation || 0),
            timeZone: String(body.customLocation.timeZone || 'UTC').slice(0, 60),
            tzOffsetMinutes: Number(body.customLocation.tzOffsetMinutes || 0),
          }
        : null;
    }
    if (['amanta', 'purnimanta'].includes(body.calendarSystem)) {
      doc.calendarSystem = body.calendarSystem;
    }
    if (['drik_lahiri', 'drik_raman', 'surya_siddhanta'].includes(body.tradition)) {
      doc.tradition = body.tradition;
    }
    if (['upper_limb', 'center_refraction', 'geometric_center'].includes(body.sunriseMode)) {
      doc.sunriseMode = body.sunriseMode;
    }
    if (typeof body.reminderEnabled === 'boolean') doc.reminderEnabled = body.reminderEnabled;
    if (typeof body.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(body.reminderTime.trim())) {
      doc.reminderTime = body.reminderTime.trim();
    }
    if (typeof body.ekadashiAlert === 'boolean') doc.ekadashiAlert = body.ekadashiAlert;
    if (typeof body.pradoshamAlert === 'boolean') doc.pradoshamAlert = body.pradoshamAlert;
    if (typeof body.sankashtiAlert === 'boolean') doc.sankashtiAlert = body.sankashtiAlert;
    if (typeof body.rahuAlert === 'boolean') doc.rahuAlert = body.rahuAlert;
    if (Array.isArray(body.downloadedMonths)) {
      doc.downloadedMonths = body.downloadedMonths
        .map((m) => String(m).trim())
        .filter((m) => /^\d{4}-\d{2}$/.test(m))
        .slice(0, 36);
    }

    await doc.save();
    return res.status(200).json({
      success: true,
      preferences: formatPrefsResponse(doc),
    });
  } catch (err) {
    return next(err);
  }
};

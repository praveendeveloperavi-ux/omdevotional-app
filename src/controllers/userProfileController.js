const { UserProfile } = require('../models/UserProfile');
const { SUPPORTED_LANGUAGES } = require('../models/User');
const { AppError } = require('../middleware/errorMiddleware');

const EXPLORE_KEYS = [
  'favoriteTempleIds',
  'customTempleLists',
  'anchorCityId',
  'requestedPriests',
  'joinedCircles',
  'notifiedItems',
];

const toClient = (profile, user) => ({
  displayName: profile.displayName || '',
  avatar: profile.avatar || { type: 'preset', value: 'devotee' },
  familyMembers: profile.familyMembers || [],
  explore: profile.explore || {},
  preferredLanguage: user.preferredLanguage,
  updatedAt: profile.updatedAt,
});

const getOrCreateProfile = async (user) => {
  let profile = await UserProfile.findOne({ user: user._id });
  if (!profile) {
    profile = await UserProfile.create({ user: user._id, displayName: user.name || '' });
  }
  return profile;
};

/** GET /api/user-profile — the signed-in user's saved profile & app data */
const getMyProfile = async (req, res, next) => {
  try {
    const profile = await getOrCreateProfile(req.user);
    return res.status(200).json({ success: true, profile: toClient(profile, req.user) });
  } catch (error) {
    return next(error);
  }
};

/**
 * PUT /api/user-profile — save any of: displayName, avatar, familyMembers,
 * explore.{favoriteTempleIds, customTempleLists, anchorCityId, requestedPriests,
 * joinedCircles, notifiedItems}, preferredLanguage. Only the fields sent are changed.
 */
const updateMyProfile = async (req, res, next) => {
  try {
    const body = req.body || {};
    const profile = await getOrCreateProfile(req.user);
    const user = req.user;
    let userChanged = false;

    if (typeof body.displayName === 'string') {
      profile.displayName = body.displayName.trim().slice(0, 100);
      user.name = profile.displayName;
      userChanged = true;
    }

    if (body.avatar && typeof body.avatar === 'object') {
      const type = body.avatar.type === 'image' ? 'image' : 'preset';
      const value = String(body.avatar.value || '');
      if (type === 'image' && !/^(https?:\/\/|data:image\/)/i.test(value)) {
        return next(new AppError('Avatar must be an image URL or image data', 400, 'VALIDATION_ERROR'));
      }
      profile.avatar = { type, value };
    }

    if (Array.isArray(body.familyMembers)) {
      profile.familyMembers = body.familyMembers.slice(0, 50).map((m) => ({
        id: String(m.id || `fam_${Date.now()}`),
        name: String(m.name || '').trim(),
        relation: String(m.relation || 'self'),
        gothra: String(m.gothra || '').trim(),
        rashi: String(m.rashi || ''),
        nakshatra: String(m.nakshatra || ''),
      })).filter((m) => m.name);
    }

    if (body.explore && typeof body.explore === 'object') {
      EXPLORE_KEYS.forEach((key) => {
        if (body.explore[key] !== undefined) {
          profile.set(`explore.${key}`, body.explore[key]);
        }
      });
      profile.markModified('explore');
    }

    if (body.preferredLanguage !== undefined) {
      if (!SUPPORTED_LANGUAGES.includes(body.preferredLanguage)) {
        return next(new AppError('Unsupported language', 400, 'VALIDATION_ERROR'));
      }
      user.preferredLanguage = body.preferredLanguage;
      userChanged = true;
    }

    await profile.save();
    if (userChanged) await user.save();

    return res.status(200).json({ success: true, profile: toClient(profile, user) });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getMyProfile, updateMyProfile };

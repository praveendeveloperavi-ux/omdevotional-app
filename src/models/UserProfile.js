const mongoose = require('mongoose');

/**
 * Everything a signed-in user customises in the app that is not already kept in
 * JapaState, SacredLibraryState or PanchangamPreferences:
 *   - profile: display name, avatar, family members (gotra / rashi / nakshatra)
 *   - explore: favourite temples, custom temple lists, chosen city, priest requests,
 *              joined community circles and "notify me" reminders
 */
const familyMemberSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 60 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    relation: { type: String, trim: true, maxlength: 40, default: 'self' },
    gothra: { type: String, trim: true, maxlength: 80, default: '' },
    rashi: { type: String, trim: true, maxlength: 40, default: '' },
    nakshatra: { type: String, trim: true, maxlength: 40, default: '' },
  },
  { _id: false }
);

const userProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    displayName: { type: String, trim: true, maxlength: 100, default: '' },
    avatar: {
      type: { type: String, enum: ['preset', 'image'], default: 'preset' },
      // preset id, image URL, or a small downscaled data: URL
      value: { type: String, maxlength: 600000, default: 'devotee' },
    },
    familyMembers: { type: [familyMemberSchema], default: [] },
    explore: {
      favoriteTempleIds: { type: mongoose.Schema.Types.Mixed, default: {} },
      customTempleLists: { type: mongoose.Schema.Types.Mixed, default: [] },
      anchorCityId: { type: String, trim: true, maxlength: 60, default: 'default' },
      requestedPriests: { type: mongoose.Schema.Types.Mixed, default: {} },
      joinedCircles: { type: mongoose.Schema.Types.Mixed, default: {} },
      notifiedItems: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
  },
  {
    timestamps: true,
    minimize: false,
  }
);

const UserProfile = mongoose.model('UserProfile', userProfileSchema);

module.exports = { UserProfile };

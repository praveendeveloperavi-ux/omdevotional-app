const mongoose = require('mongoose');

const USER_ROLES = ['User', 'Priest', 'Admin', 'SuperAdmin'];
const SUPPORTED_LANGUAGES = [
  'te',
  'en',
  'hi',
  'ta',
  'kn',
  'ml',
  'mr',
  'bn',
  'gu',
  'or',
  'pa',
  'sa',
  'as',
  'ne',
  'kok',
  'mai',
  'ur',
  'ks',
];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    countryCode: {
      type: String,
      required: [true, 'Country code is required'],
      trim: true,
      default: '+91',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: undefined,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'User',
    },
    preferredLanguage: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      default: 'en',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },

    // ---- Login activity (recorded on every successful mobile + OTP login) ----
    signupSource: { type: String, trim: true, maxlength: 20, default: 'web' },
    firstLoginAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null, index: true },
    loginCount: { type: Number, default: 0 },
    lastLoginIp: { type: String, trim: true, maxlength: 64, default: null },
    lastUserAgent: { type: String, trim: true, maxlength: 400, default: null },
    lastPlatform: { type: String, trim: true, maxlength: 40, default: null },
    lastBrowser: { type: String, trim: true, maxlength: 40, default: null },
    lastOtpRequestedAt: { type: Date, default: null },
    loginHistory: {
      type: [
        {
          _id: false,
          at: { type: Date, required: true },
          ip: { type: String, maxlength: 64, default: null },
          userAgent: { type: String, maxlength: 400, default: null },
          platform: { type: String, maxlength: 40, default: null },
          browser: { type: String, maxlength: 40, default: null },
          language: { type: String, maxlength: 8, default: null },
          source: { type: String, maxlength: 20, default: 'web' },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Ensure one unique account per countryCode + phone combination
userSchema.index({ phone: 1, countryCode: 1 }, { unique: true });

// Format serialized user output without exposing internal fields
userSchema.methods.toAuthJSON = function toAuthJSON() {
  return {
    id: this._id,
    name: this.name,
    phone: this.phone,
    countryCode: this.countryCode,
    email: this.email || null,
    role: this.role,
    preferredLanguage: this.preferredLanguage,
    isVerified: this.isVerified,
    isActive: this.isActive,
    firstLoginAt: this.firstLoginAt,
    lastLoginAt: this.lastLoginAt,
    loginCount: this.loginCount,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const User = mongoose.model('User', userSchema);

module.exports = {
  User,
  USER_ROLES,
  SUPPORTED_LANGUAGES,
};

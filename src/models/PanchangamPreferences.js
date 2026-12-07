const mongoose = require('mongoose');

const customLocationSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 80 },
    lat: { type: Number, min: -90, max: 90 },
    lon: { type: Number, min: -180, max: 180 },
    elevation: { type: Number, default: 0 },
    timeZone: { type: String, trim: true, maxlength: 60 },
    tzOffsetMinutes: { type: Number, min: -720, max: 840 },
  },
  { _id: false }
);

const panchangamPreferencesSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    cityId: {
      type: String,
      default: 'hyderabad',
      trim: true,
      maxlength: 40,
    },
    customLocation: {
      type: customLocationSchema,
      default: null,
    },
    calendarSystem: {
      type: String,
      enum: ['amanta', 'purnimanta'],
      default: 'amanta',
    },
    tradition: {
      type: String,
      enum: ['drik_lahiri', 'drik_raman', 'surya_siddhanta'],
      default: 'drik_lahiri',
    },
    sunriseMode: {
      type: String,
      enum: ['upper_limb', 'center_refraction', 'geometric_center'],
      default: 'upper_limb',
    },
    reminderEnabled: {
      type: Boolean,
      default: false,
    },
    reminderTime: {
      type: String,
      default: '06:00',
      trim: true,
      maxlength: 10,
    },
    ekadashiAlert: {
      type: Boolean,
      default: true,
    },
    pradoshamAlert: {
      type: Boolean,
      default: false,
    },
    sankashtiAlert: {
      type: Boolean,
      default: false,
    },
    rahuAlert: {
      type: Boolean,
      default: false,
    },
    downloadedMonths: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PanchangamPreferences', panchangamPreferencesSchema);

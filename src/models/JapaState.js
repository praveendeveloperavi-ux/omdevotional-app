const mongoose = require('mongoose');

const customMantraSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 80 },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    sanskrit: { type: String, trim: true, maxlength: 500, default: '' },
    telugu: { type: String, trim: true, maxlength: 500, default: '' },
    transliteration: { type: String, trim: true, maxlength: 500, default: '' },
    audioFile: { type: String, trim: true, maxlength: 120, default: 'om_chant.mp3' },
  },
  { _id: false }
);

const japaSessionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 80 },
    dateKey: { type: String, required: true, trim: true, maxlength: 20 },
    startedAt: { type: String, trim: true, maxlength: 40, default: '' },
    endedAt: { type: String, trim: true, maxlength: 40, default: '' },
    mantraId: { type: String, trim: true, maxlength: 80, default: 'om_namah_shivaya' },
    mantraTitle: { type: String, trim: true, maxlength: 140, default: 'Om Namah Shivaya' },
    count: { type: Number, min: 0, max: 100000, default: 0 },
    target: { type: Number, min: 1, max: 10008, default: 108 },
    malas: { type: Number, min: 0, max: 10000, default: 0 },
  },
  { _id: false }
);

const japaStateSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    dailyDate: { type: String, trim: true, maxlength: 20, default: '' },
    dailyCount: { type: Number, min: 0, default: 0 },
    totalCount: { type: Number, min: 0, default: 0 },
    japaTarget: { type: Number, min: 1, max: 10008, default: 108 },
    selectedMantraId: { type: String, trim: true, maxlength: 80, default: 'om_namah_shivaya' },
    favoriteIds: { type: [String], default: ['om_namah_shivaya', 'gayatri_mantra'] },
    customMantras: { type: [customMantraSchema], default: [] },
    sessions: { type: [japaSessionSchema], default: [] },
    settings: {
      soundEnabled: { type: Boolean, default: true },
      hapticEnabled: { type: Boolean, default: true },
      malaAlertEnabled: { type: Boolean, default: true },
      screenAwakeEnabled: { type: Boolean, default: true },
      reminderEnabled: { type: Boolean, default: false },
      reminderTime: { type: String, trim: true, maxlength: 10, default: '06:00' },
      preferredScript: { type: String, enum: ['both', 'te', 'sa'], default: 'both' },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('JapaState', japaStateSchema);

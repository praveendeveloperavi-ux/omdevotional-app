const mongoose = require('mongoose');

const DEITY_KEYS = [
  'ganesha',
  'shiva',
  'vishnu',
  'lakshmi',
  'hanuman',
  'durga',
  'saraswati',
  'venkateswara',
  'krishna',
  'rama',
  'subrahmanya',
  'other',
];

const EDITORIAL_STATUSES = ['draft', 'in_review', 'approved', 'published'];

const sacredEntrySchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, maxlength: 80, index: true },
    type: { type: String, enum: ['mantra', 'shloka'], required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    deity: { type: String, enum: DEITY_KEYS, required: true, index: true },
    originalText: { type: String, required: true, trim: true, maxlength: 1500 },
    teluguScript: { type: String, required: true, trim: true, maxlength: 1500 },
    sanskritScript: { type: String, required: true, trim: true, maxlength: 1500 },
    romanTransliteration: { type: String, required: true, trim: true, maxlength: 1500 },
    teluguMeaning: { type: String, required: true, trim: true, maxlength: 2000 },
    englishMeaning: { type: String, required: true, trim: true, maxlength: 2000 },
    sourceAttribution: { type: String, required: true, trim: true, maxlength: 400 },
    traditionalContext: { type: String, required: true, trim: true, maxlength: 1200 },
    pronunciationGuidance: { type: String, required: true, trim: true, maxlength: 1200 },
    audioRecording: {
      file: { type: String, trim: true, maxlength: 160, default: 'om_chant.mp3' },
      durationLabel: { type: String, trim: true, maxlength: 40, default: '02:30' },
      reciter: { type: String, trim: true, maxlength: 120, default: 'Vedic Chanting Ensemble' },
      isDownloadPermitted: { type: Boolean, default: true },
    },
    coverArtwork: {
      glyph: { type: String, trim: true, maxlength: 12, default: 'ॐ' },
      accentFrom: { type: String, trim: true, maxlength: 24, default: '#E65A12' },
      accentTo: { type: String, trim: true, maxlength: 24, default: '#A61B0B' },
      motif: { type: String, trim: true, maxlength: 40, default: 'lotus' },
    },
    editorialReviewStatus: {
      type: String,
      enum: EDITORIAL_STATUSES,
      default: 'draft',
      index: true,
    },
    reviewedBy: { type: String, trim: true, maxlength: 120, default: 'Āgama Editorial Board' },
    sortOrder: { type: Number, default: 100 },
  },
  {
    timestamps: true,
  }
);

const SacredEntry = mongoose.model('SacredEntry', sacredEntrySchema);

module.exports = {
  SacredEntry,
  DEITY_KEYS,
  EDITORIAL_STATUSES,
};

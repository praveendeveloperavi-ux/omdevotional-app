const mongoose = require('mongoose');

/**
 * Temple profile. Core fields are typed for querying; the rich profile content
 * (history, traditions, visit guide, Telugu text, etc.) is kept as-is via strict: false
 * so editors can extend profiles without schema migrations.
 */
const templeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, maxlength: 80, index: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    teluguName: { type: String, trim: true, maxlength: 300 },
    deityKey: { type: String, trim: true, maxlength: 40, index: true },
    state: { type: String, trim: true, maxlength: 80, index: true },
    region: { type: String, trim: true, maxlength: 40, index: true },
    isPopular: { type: Boolean, default: false, index: true },
    categories: { type: [String], default: [], index: true },
    coordinates: {
      lat: { type: Number },
      lng: { type: Number },
    },
    rating: { type: String, default: null },
    reviewsShort: { type: String, default: null },
    phone: { type: String, default: null },
    officialWebsite: { type: String, default: null },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 1000 },
  },
  {
    timestamps: true,
    strict: false,
    minimize: false,
  }
);

const Temple = mongoose.model('Temple', templeSchema);

module.exports = { Temple };

const mongoose = require('mongoose');

/**
 * Keyed content blocks for app content that is not a list of temples:
 *   templeMeta  – curated collections, pilgrimage itineraries, anchor cities
 *   explore     – priests, poojas, videos, community & Explore hub copy (by language)
 *   devotion    – devotion hub catalogue, audio tracks & labels (by language)
 *   horoscope   – daily rashi predictions (by language) + lucky number/time
 *   japa        – built-in japa mantras and mala targets
 *   festivals   – festival catalogue used by the Panchangam & Home screens
 *   support     – Help & Support: FAQs, contact details, terms, privacy policy, app version
 */
const CONTENT_BLOCK_KEYS = ['templeMeta', 'explore', 'devotion', 'horoscope', 'japa', 'festivals', 'support'];

const contentBlockSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, enum: CONTENT_BLOCK_KEYS, index: true },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
    version: { type: Number, default: 1 },
    updatedBy: { type: String, trim: true, maxlength: 120, default: 'seed' },
  },
  {
    timestamps: true,
    minimize: false,
  }
);

const ContentBlock = mongoose.model('ContentBlock', contentBlockSchema);

module.exports = { ContentBlock, CONTENT_BLOCK_KEYS };

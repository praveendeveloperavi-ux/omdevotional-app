const mongoose = require('mongoose');

const collectionItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 80 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    entryIds: { type: [String], default: [] },
    createdAt: { type: String, trim: true, maxlength: 40, default: '' },
  },
  { _id: false }
);

const sacredLibraryStateSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    savedIds: { type: [String], default: [] },
    downloadedIds: { type: [String], default: [] },
    collections: { type: [collectionItemSchema], default: [] },
    repeatSettings: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('SacredLibraryState', sacredLibraryStateSchema);

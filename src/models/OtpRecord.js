const mongoose = require('mongoose');

/**
 * Stores hashed OTP state per phone + countryCode to enforce:
 * - OTP expiry
 * - Resend cooldown and window throttling
 * - Verification attempt limits against brute-force attacks
 */
const otpRecordSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    countryCode: {
      type: String,
      required: true,
      trim: true,
      default: '+91',
    },
    otpHash: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    resendCount: {
      type: Number,
      default: 0,
    },
    lastSentAt: {
      type: Date,
      required: true,
    },
    windowStartAt: {
      type: Date,
      required: true,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
    isUsed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

otpRecordSchema.index({ phone: 1, countryCode: 1 }, { unique: true });

const OtpRecord = mongoose.model('OtpRecord', otpRecordSchema);

module.exports = OtpRecord;

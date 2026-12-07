const OtpRecord = require('../models/OtpRecord');
const { AppError } = require('../middleware/errorMiddleware');
const {
  generateOTP,
  hashOTP,
  verifyOTPHash,
  isDevelopmentOtpMode,
  maskPhoneNumber,
} = require('../utils/generateOTP');

const getNumericEnv = (name, fallback) => {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

/**
 * Validates and normalizes phone and countryCode inputs.
 * Enforces Indian 10-digit mobile rules (starting 6-9) when +91 is selected.
 */
const normalizeAndValidatePhone = ({ phone, countryCode = '+91' }) => {
  const cleanCode = String(countryCode || '+91').trim();
  const cleanPhone = String(phone || '').replace(/[\s-]/g, '').trim();

  if (!/^\+\d{1,4}$/.test(cleanCode)) {
    throw new AppError('Please provide a valid country code (e.g. +91)', 400, 'INVALID_COUNTRY_CODE');
  }

  if (!cleanPhone) {
    throw new AppError('Mobile number is required', 400, 'PHONE_REQUIRED');
  }

  if (!/^\d+$/.test(cleanPhone)) {
    throw new AppError('Mobile number must contain digits only', 400, 'INVALID_PHONE_FORMAT');
  }

  if (cleanCode === '+91') {
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      throw new AppError(
        'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9',
        400,
        'INVALID_INDIAN_PHONE'
      );
    }
  } else if (!/^\d{7,15}$/.test(cleanPhone)) {
    throw new AppError('Please enter a valid mobile number (7 to 15 digits)', 400, 'INVALID_PHONE_FORMAT');
  }

  return { phone: cleanPhone, countryCode: cleanCode };
};

/**
 * Abstracted OTP delivery dispatcher.
 * Separated from authController so a real SMS provider (MSG91 / Twilio / AWS SNS)
 * can be plugged in without modifying authentication flows.
 */
let customSmsProvider = null;

const setSmsProvider = (providerFn) => {
  customSmsProvider = typeof providerFn === 'function' ? providerFn : null;
};

const dispatchOtp = async ({ phone, countryCode, otp }) => {
  if (customSmsProvider) {
    await customSmsProvider({ phone, countryCode, otp });
    return;
  }

  // ============================================================================
  // DEVELOPMENT OTP MODE (Mock Provider)
  // Active strictly when NODE_ENV === 'development'.
  // Replace this block with an external SMS gateway adapter before production.
  // ============================================================================
  if (isDevelopmentOtpMode()) {
    console.info(
      `[DEV OTP MODE] Mock OTP dispatched for ${countryCode} ${maskPhoneNumber(phone)}`
    );
    return;
  }

  throw new AppError(
    'SMS provider is not configured for non-development environments',
    503,
    'SMS_PROVIDER_NOT_CONFIGURED'
  );
};

/**
 * Generates, hashes, throttles, and stores an OTP record, then dispatches it.
 */
const issueOtp = async ({ phone, countryCode, isResend = false }) => {
  const normalized = normalizeAndValidatePhone({ phone, countryCode });
  const now = new Date();

  const expiryMinutes = getNumericEnv('OTP_EXPIRY_MINUTES', 5);
  const cooldownSeconds = getNumericEnv('OTP_RESEND_COOLDOWN_SECONDS', 30);
  const maxResendsPerWindow = getNumericEnv('OTP_MAX_RESENDS_PER_WINDOW', 5);
  const resendWindowMinutes = getNumericEnv('OTP_RESEND_WINDOW_MINUTES', 15);

  const existingRecord = await OtpRecord.findOne({
    phone: normalized.phone,
    countryCode: normalized.countryCode,
  });

  let resendCount = 0;
  let windowStartAt = now;

  if (existingRecord) {
    if (existingRecord.lockedUntil && existingRecord.lockedUntil > now) {
      const waitSeconds = Math.ceil((existingRecord.lockedUntil.getTime() - now.getTime()) / 1000);
      throw new AppError(
        `Too many failed attempts. Please try again in ${Math.ceil(waitSeconds / 60)} minute(s).`,
        429,
        'OTP_LOCKED',
        { retryAfterSeconds: waitSeconds }
      );
    }

    const elapsedSinceLastSend = now.getTime() - existingRecord.lastSentAt.getTime();
    const cooldownMs = cooldownSeconds * 1000;

    if (elapsedSinceLastSend < cooldownMs) {
      const retryAfterSeconds = Math.ceil((cooldownMs - elapsedSinceLastSend) / 1000);
      throw new AppError(
        `Please wait ${retryAfterSeconds} second(s) before requesting another OTP`,
        429,
        'OTP_COOLDOWN',
        { retryAfterSeconds }
      );
    }

    const windowMs = resendWindowMinutes * 60 * 1000;
    const withinWindow = now.getTime() - existingRecord.windowStartAt.getTime() < windowMs;

    if (withinWindow) {
      if (existingRecord.resendCount >= maxResendsPerWindow) {
        throw new AppError(
          'Maximum OTP resend limit reached. Please try again later.',
          429,
          'RESEND_LIMIT_EXCEEDED'
        );
      }
      resendCount = existingRecord.resendCount + 1;
      windowStartAt = existingRecord.windowStartAt;
    } else {
      resendCount = 0;
      windowStartAt = now;
    }
  } else {
    resendCount = 0;
  }

  const otp = generateOTP(6);
  const otpHash = hashOTP({
    phone: normalized.phone,
    countryCode: normalized.countryCode,
    otp,
  });
  const expiresAt = new Date(now.getTime() + expiryMinutes * 60 * 1000);

  await OtpRecord.findOneAndUpdate(
    {
      phone: normalized.phone,
      countryCode: normalized.countryCode,
    },
    {
      $set: {
        otpHash,
        expiresAt,
        attempts: 0,
        resendCount,
        lastSentAt: now,
        windowStartAt,
        lockedUntil: null,
        isUsed: false,
      },
    },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    }
  );

  await dispatchOtp({
    phone: normalized.phone,
    countryCode: normalized.countryCode,
    otp,
  });

  return {
    phone: normalized.phone,
    countryCode: normalized.countryCode,
    expiresInSeconds: expiryMinutes * 60,
    resendCooldownSeconds: cooldownSeconds,
  };
};

/**
 * Verifies a submitted 6-digit OTP against the stored hash, enforcing expiry
 * and maximum failed verification attempts.
 */
const verifyOtpCode = async ({ phone, countryCode, otp }) => {
  const normalized = normalizeAndValidatePhone({ phone, countryCode });
  const cleanOtp = String(otp || '').trim();

  if (!/^\d{6}$/.test(cleanOtp)) {
    throw new AppError('Please enter a valid 6-digit OTP', 400, 'INVALID_OTP_FORMAT');
  }

  const maxAttempts = getNumericEnv('OTP_MAX_ATTEMPTS', 5);
  const lockMinutes = getNumericEnv('OTP_LOCK_MINUTES', 15);
  const now = new Date();

  const record = await OtpRecord.findOne({
    phone: normalized.phone,
    countryCode: normalized.countryCode,
  });

  if (!record || record.isUsed) {
    throw new AppError('No active OTP found. Please request a new OTP.', 400, 'OTP_NOT_FOUND');
  }

  if (record.lockedUntil && record.lockedUntil > now) {
    const retryAfterSeconds = Math.ceil((record.lockedUntil.getTime() - now.getTime()) / 1000);
    throw new AppError(
      'Too many incorrect OTP attempts. Please try again later.',
      429,
      'OTP_LOCKED',
      { retryAfterSeconds }
    );
  }

  if (record.expiresAt <= now) {
    throw new AppError('OTP has expired. Please request a new OTP.', 400, 'OTP_EXPIRED');
  }

  const isValid = verifyOTPHash({
    phone: normalized.phone,
    countryCode: normalized.countryCode,
    otp: cleanOtp,
    expectedHash: record.otpHash,
  });

  if (!isValid) {
    record.attempts += 1;
    const remainingAttempts = Math.max(0, maxAttempts - record.attempts);

    if (record.attempts >= maxAttempts) {
      record.lockedUntil = new Date(now.getTime() + lockMinutes * 60 * 1000);
      await record.save();
      throw new AppError(
        'Maximum verification attempts exceeded. Please try again later.',
        429,
        'MAX_ATTEMPTS_EXCEEDED',
        { remainingAttempts: 0 }
      );
    }

    await record.save();
    throw new AppError(
      `Invalid OTP. ${remainingAttempts} attempt(s) remaining.`,
      400,
      'INVALID_OTP',
      { remainingAttempts }
    );
  }

  record.isUsed = true;
  record.attempts = 0;
  record.lockedUntil = null;
  await record.save();

  return normalized;
};

module.exports = {
  normalizeAndValidatePhone,
  issueOtp,
  verifyOtpCode,
  setSmsProvider,
};

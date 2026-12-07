const crypto = require('crypto');

// Clearly marked DEVELOPMENT OTP constant (never active in production)
const DEV_MOCK_OTP = '123456';

/**
 * Checks whether development mock OTP mode is active.
 * Only enabled when NODE_ENV is explicitly 'development'.
 */
const isDevelopmentOtpMode = () => process.env.NODE_ENV === 'development';

const getOtpHashSecret = () => {
  const secret = process.env.OTP_HASH_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET or OTP_HASH_SECRET must be set to hash OTPs securely');
  }
  return secret;
};

/**
 * Generates a 6-digit numeric OTP.
 * In development mode, returns the fixed mock OTP ('123456').
 * In staging/production, uses cryptographically secure randomness.
 */
const generateOTP = (length = 6) => {
  if (isDevelopmentOtpMode()) {
    return DEV_MOCK_OTP;
  }

  const min = 10 ** (length - 1);
  const max = 10 ** length;
  return crypto.randomInt(min, max).toString();
};

/**
 * Hashes an OTP with HMAC-SHA256 bound to phone + countryCode so
 * OTP values are never persisted in plain text.
 */
const hashOTP = ({ phone, countryCode, otp }) => {
  return crypto
    .createHmac('sha256', getOtpHashSecret())
    .update(`${countryCode}:${phone}:${otp}`)
    .digest('hex');
};

/**
 * Constant-time comparison between a candidate OTP and stored HMAC hash.
 */
const verifyOTPHash = ({ phone, countryCode, otp, expectedHash }) => {
  const candidateHash = hashOTP({ phone, countryCode, otp });
  const candidateBuffer = Buffer.from(candidateHash, 'hex');
  const expectedBuffer = Buffer.from(expectedHash || '', 'hex');

  if (candidateBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(candidateBuffer, expectedBuffer);
};

/**
 * Masks a phone number for safe operational logging without exposing PII.
 */
const maskPhoneNumber = (phone = '') => {
  const clean = String(phone);
  if (clean.length <= 4) {
    return '****';
  }
  return `${'*'.repeat(clean.length - 4)}${clean.slice(-4)}`;
};

module.exports = {
  DEV_MOCK_OTP,
  isDevelopmentOtpMode,
  generateOTP,
  hashOTP,
  verifyOTPHash,
  maskPhoneNumber,
};

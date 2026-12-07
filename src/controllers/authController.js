const jwt = require('jsonwebtoken');
const { User, SUPPORTED_LANGUAGES } = require('../models/User');
const { AppError } = require('../middleware/errorMiddleware');
const otpService = require('../services/otpService');

const signAuthToken = (user) => {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new AppError('JWT_SECRET is not configured on the server', 500, 'SERVER_CONFIG_ERROR');
  }

  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      tokenVersion: user.tokenVersion,
    },
    jwtSecret,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

const LOGIN_HISTORY_LIMIT = 20;

/** Best-effort device details for the login record (from request headers). */
const getClientInfo = (req) => {
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 400) || null;
  const ua = userAgent || '';
  const platform = /android/i.test(ua)
    ? 'Android'
    : /iphone|ipad|ipod/i.test(ua)
      ? 'iOS'
      : /windows/i.test(ua)
        ? 'Windows'
        : /mac os x|macintosh/i.test(ua)
          ? 'macOS'
          : /linux/i.test(ua)
            ? 'Linux'
            : null;
  const browser = /edg\//i.test(ua)
    ? 'Edge'
    : /opr\/|opera/i.test(ua)
      ? 'Opera'
      : /chrome|crios/i.test(ua)
        ? 'Chrome'
        : /firefox|fxios/i.test(ua)
          ? 'Firefox'
          : /safari/i.test(ua)
            ? 'Safari'
            : null;
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = (forwarded || req.ip || req.socket?.remoteAddress || '').replace(/^::ffff:/, '').slice(0, 64) || null;
  const rawSource = String(req.headers['x-client-source'] || req.body?.source || '').toLowerCase();
  const source = ['web', 'android', 'ios'].includes(rawSource) ? rawSource : platform === 'Android' ? 'android' : platform === 'iOS' ? 'ios' : 'web';
  return { userAgent, platform, browser, ip, source };
};

/** Updates the user's login activity fields and appends to the capped login history. */
const recordLogin = (user, req, language) => {
  const now = new Date();
  const client = getClientInfo(req);
  if (!user.firstLoginAt) user.firstLoginAt = now;
  user.lastLoginAt = now;
  user.loginCount = (user.loginCount || 0) + 1;
  user.lastLoginIp = client.ip;
  user.lastUserAgent = client.userAgent;
  user.lastPlatform = client.platform;
  user.lastBrowser = client.browser;
  user.loginHistory = [
    {
      at: now,
      ip: client.ip,
      userAgent: client.userAgent,
      platform: client.platform,
      browser: client.browser,
      language: language || user.preferredLanguage || null,
      source: client.source,
    },
    ...(user.loginHistory || []),
  ].slice(0, LOGIN_HISTORY_LIMIT);
  return client;
};

/**
 * POST /api/auth/send-otp
 * Validates mobile number and dispatches an OTP via the configured OTP service.
 */
const sendOtp = async (req, res, next) => {
  try {
    const { phone, countryCode = '+91' } = req.body || {};
    const result = await otpService.issueOtp({ phone, countryCode, isResend: false });

    // Note the OTP request on an existing account (new accounts are created on verify)
    await User.updateOne(
      { phone: String(phone || '').replace(/[\s-]/g, ''), countryCode: String(countryCode || '+91').trim() },
      { $set: { lastOtpRequestedAt: new Date() } }
    ).catch(() => {});

    return res.status(200).json({
      success: true,
      message: 'OTP sent successfully',
      expiresInSeconds: result.expiresInSeconds,
      resendCooldownSeconds: result.resendCooldownSeconds,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/auth/resend-otp
 * Re-issues an OTP respecting cooldown and window throttling limits.
 */
const resendOtp = async (req, res, next) => {
  try {
    const { phone, countryCode = '+91' } = req.body || {};
    const result = await otpService.issueOtp({ phone, countryCode, isResend: true });

    return res.status(200).json({
      success: true,
      message: 'OTP resent successfully',
      expiresInSeconds: result.expiresInSeconds,
      resendCooldownSeconds: result.resendCooldownSeconds,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/auth/verify-otp
 * Verifies the 6-digit OTP, creates or updates the User account, and issues a JWT.
 */
const verifyOtp = async (req, res, next) => {
  try {
    const { phone, countryCode = '+91', otp, preferredLanguage } = req.body || {};

    const normalized = await otpService.verifyOtpCode({ phone, countryCode, otp });

    const requestedLang = SUPPORTED_LANGUAGES.includes(preferredLanguage)
      ? preferredLanguage
      : undefined;

    let user = await User.findOne({
      phone: normalized.phone,
      countryCode: normalized.countryCode,
    });

    if (!user) {
      user = new User({
        phone: normalized.phone,
        countryCode: normalized.countryCode,
        role: 'User',
        preferredLanguage: requestedLang || 'en',
        isVerified: true,
        isActive: true,
      });
      const client = recordLogin(user, req, requestedLang);
      user.signupSource = client.source;
      await user.save();
    } else {
      if (!user.isActive) {
        return next(new AppError('This account has been deactivated', 403, 'ACCOUNT_INACTIVE'));
      }

      user.isVerified = true;
      if (requestedLang) {
        user.preferredLanguage = requestedLang;
      }
      recordLogin(user, req, requestedLang);
      await user.save();
    }

    const token = signAuthToken(user);

    return res.status(200).json({
      success: true,
      message: 'OTP verified successfully',
      token,
      user: user.toAuthJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile.
 */
const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user.toAuthJSON(),
  });
};

/**
 * POST /api/auth/logout
 * Revokes previously issued tokens for the user by incrementing tokenVersion.
 */
const logout = async (req, res, next) => {
  try {
    req.user.tokenVersion += 1;
    await req.user.save();

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  sendOtp,
  resendOtp,
  verifyOtp,
  getMe,
  logout,
};

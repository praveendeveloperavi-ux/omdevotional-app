const express = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// IP-level rate limiter to protect OTP endpoints from automated abuse
const otpRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many authentication requests from this network. Please try again later.',
    code: 'RATE_LIMIT_EXCEEDED',
  },
});

router.post('/send-otp', otpRateLimiter, authController.sendOtp);
router.post('/resend-otp', otpRateLimiter, authController.resendOtp);
router.post('/verify-otp', otpRateLimiter, authController.verifyOtp);
router.get('/me', protect, authController.getMe);
router.post('/logout', protect, authController.logout);

module.exports = router;

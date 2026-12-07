const jwt = require('jsonwebtoken');
const { User } = require('../models/User');
const { AppError } = require('./errorMiddleware');

/**
 * Validates Bearer JWT tokens, checks user active state, and verifies tokenVersion
 * so server-side logout immediately invalidates previously issued tokens.
 */
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication token is required', 401, 'UNAUTHORIZED'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError('Authentication token is required', 401, 'UNAUTHORIZED'));
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      return next(new AppError('Server authentication configuration error', 500, 'SERVER_CONFIG_ERROR'));
    }

    const decoded = jwt.verify(token, jwtSecret);
    const user = await User.findById(decoded.sub);

    if (!user) {
      return next(new AppError('Account no longer exists', 401, 'UNAUTHORIZED'));
    }

    if (!user.isActive) {
      return next(new AppError('Account is deactivated', 403, 'ACCOUNT_INACTIVE'));
    }

    if (decoded.tokenVersion !== user.tokenVersion) {
      return next(new AppError('Session has been logged out. Please sign in again.', 401, 'TOKEN_REVOKED'));
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

const authorizeRoles = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return next(new AppError('Insufficient permissions for editorial action', 403, 'FORBIDDEN'));
  }
  return next();
};

module.exports = {
  protect,
  authorizeRoles,
};

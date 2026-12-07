const express = require('express');
const {
  listPublishedEntries,
  listAdminEntries,
  createSacredEntry,
  updateEditorialStatus,
  getUserLibraryState,
  syncUserLibraryState,
} = require('../controllers/sacredLibraryController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// User-facing published sacred catalog (supports filters: deity, type, q)
router.get('/', listPublishedEntries);

// User-synced saved items, downloads & personal devotional collections
router.get('/user-state', protect, getUserLibraryState);
router.put('/user-state', protect, syncUserLibraryState);

// Admin & Editorial review workflow endpoints
router.get('/admin', protect, authorizeRoles('Admin', 'SuperAdmin'), listAdminEntries);
router.post('/', protect, authorizeRoles('Admin', 'SuperAdmin'), createSacredEntry);
router.patch('/:id/status', protect, authorizeRoles('Admin', 'SuperAdmin'), updateEditorialStatus);

module.exports = router;

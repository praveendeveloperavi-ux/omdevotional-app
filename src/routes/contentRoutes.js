const express = require('express');
const {
  getBootstrap,
  listTemples,
  getTemple,
  getBlock,
  upsertTemple,
  updateBlock,
} = require('../controllers/contentController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// Public read endpoints (app content)
router.get('/bootstrap', getBootstrap);
router.get('/temples', listTemples);
router.get('/temples/:id', getTemple);
router.get('/blocks/:key', getBlock);

// Admin editing endpoints
const adminBody = express.json({ limit: '2mb' });
router.put('/temples/:id', protect, authorizeRoles('Admin', 'SuperAdmin'), adminBody, upsertTemple);
router.put('/blocks/:key', protect, authorizeRoles('Admin', 'SuperAdmin'), adminBody, updateBlock);

module.exports = router;

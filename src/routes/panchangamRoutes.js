const express = require('express');
const panchangamController = require('../controllers/panchangamController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/locations', panchangamController.getLocationsAndConventions);
router.get('/daily', panchangamController.getDailyPanchangam);
router.get('/monthly', panchangamController.getMonthly);

router.get('/preferences', protect, panchangamController.getPreferences);
router.put('/preferences', protect, panchangamController.updatePreferences);

module.exports = router;

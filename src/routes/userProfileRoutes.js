const express = require('express');
const { getMyProfile, updateMyProfile } = require('../controllers/userProfileController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// Larger body limit so a downscaled profile photo can be saved
const profileBody = express.json({ limit: '1mb' });

router.get('/', protect, getMyProfile);
router.put('/', protect, profileBody, updateMyProfile);

module.exports = router;

const express = require('express');
const japaController = require('../controllers/japaController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);
router.get('/state', japaController.getJapaState);
router.put('/state', japaController.syncJapaState);

module.exports = router;

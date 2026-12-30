const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const fileController = require('../controllers/fileController');
const router = express.Router();
router.get('/resume/:filename', protect, fileController.downloadResume);
module.exports = router;

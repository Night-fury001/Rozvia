const express = require('express');
const platformAdminController = require('../controllers/platformAdminController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { writeLimiter } = require('../middleware/rateLimiters');
const { createReportSchema } = require('../validators/platform.validators');

const router = express.Router();

// Any authenticated role may file a report; triage lives under /api/admin.
router.post('/', writeLimiter, protect, validate(createReportSchema), platformAdminController.createReport);

module.exports = router;

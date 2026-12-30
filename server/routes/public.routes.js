const express = require('express');
const publicController = require('../controllers/publicController');
const { contactLimiter } = require('../middleware/rateLimiters');
const validate = require('../middleware/validateMiddleware');
const {
  publicCompaniesQuerySchema,
  slugParamSchema,
  contentKeyParamSchema,
  contactSchema,
} = require('../validators/platform.validators');

const router = express.Router();

// Public, unauthenticated pages (verified companies / OPEN jobs only).
router.get('/companies', validate(publicCompaniesQuerySchema, 'query'), publicController.listPublicCompanies);
router.get('/companies/:slug', validate(slugParamSchema, 'params'), publicController.getPublicCompany);
router.get('/categories', publicController.listPublicCategories);
router.get('/salaries', publicController.getPublicSalaries);
router.post('/contact', contactLimiter, validate(contactSchema), publicController.submitContact);
router.get('/content/:key', validate(contentKeyParamSchema, 'params'), publicController.getPublicContent);

module.exports = router;

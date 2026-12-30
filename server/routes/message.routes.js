const express = require('express');
const messageController = require('../controllers/messageController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { writeLimiter } = require('../middleware/rateLimiters');
const { userIdParamSchema, sendMessageSchema } = require('../validators/platform.validators');

const router = express.Router();

// Any authenticated role may message any other (non-self) user.
router.use(protect);

router.get('/threads', messageController.listThreads);
router.get('/with/:userId', validate(userIdParamSchema, 'params'), messageController.getConversation);
router.post(
  '/with/:userId',
  writeLimiter,
  validate(userIdParamSchema, 'params'),
  validate(sendMessageSchema),
  messageController.sendMessage
);

module.exports = router;

const { z } = require('zod');

// Query strings arrive as text: z.coerce.boolean() would turn "false" into
// true (Boolean("false") === true), breaking the unread filter.
const queryBoolean = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional();

const listNotificationsQuerySchema = z.object({
  isRead: queryBoolean,
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

module.exports = { listNotificationsQuerySchema };

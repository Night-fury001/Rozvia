const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const { prisma } = require('../utils/prismaClient');

/**
 * Direct messages between any two authenticated users (candidate <->
 * recruiter in practice; admins allowed too). Mounted at /api/messages
 * behind protect, with no role restriction.
 */

const USER_WITH_NAME = {
  id: true,
  email: true,
  role: true,
  jobSeekerProfile: { select: { fullName: true, avatarUrl: true } },
  recruiterProfile: { select: { fullName: true, avatarUrl: true } },
};

function shapeUser(user) {
  const profile = user.jobSeekerProfile || user.recruiterProfile;
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    name: profile ? profile.fullName : user.role === 'ADMIN' ? 'Admin' : user.email,
    avatarUrl: profile ? profile.avatarUrl : null,
  };
}

async function getOtherUserOrThrow(userId, selfId) {
  if (userId === selfId) {
    throw ApiError.badRequest('You cannot message yourself.');
  }
  const other = await prisma.user.findUnique({
    where: { id: userId },
    select: { ...USER_WITH_NAME, isActive: true },
  });
  if (!other || !other.isActive) {
    throw ApiError.notFound('User not found.');
  }
  return other;
}

// GET /api/messages/threads
const listThreads = asyncHandler(async (req, res) => {
  const me = req.user.id;
  const messages = await prisma.message.findMany({
    where: { OR: [{ senderId: me }, { recipientId: me }] },
    orderBy: { createdAt: 'desc' },
  });

  const threadMap = new Map();
  for (const message of messages) {
    const otherId = message.senderId === me ? message.recipientId : message.senderId;
    if (!threadMap.has(otherId)) {
      threadMap.set(otherId, { otherId, lastMessage: message, unreadCount: 0 });
    }
    if (message.recipientId === me && !message.isRead) {
      threadMap.get(otherId).unreadCount += 1;
    }
  }

  const otherIds = [...threadMap.keys()];
  const others = otherIds.length
    ? await prisma.user.findMany({ where: { id: { in: otherIds } }, select: USER_WITH_NAME })
    : [];
  const otherById = new Map(others.map((u) => [u.id, shapeUser(u)]));

  const threads = [...threadMap.values()]
    .filter((t) => otherById.has(t.otherId))
    .map((t) => ({
      user: otherById.get(t.otherId),
      lastMessage: t.lastMessage,
      unreadCount: t.unreadCount,
    }))
    .sort((a, b) => new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt));

  return new ApiResponse(200, { threads }, 'Message threads retrieved.').send(res);
});

// GET /api/messages/with/:userId — opening a thread marks it read.
const getConversation = asyncHandler(async (req, res) => {
  const other = await getOtherUserOrThrow(req.params.userId, req.user.id);

  await prisma.message.updateMany({
    where: { senderId: other.id, recipientId: req.user.id, isRead: false },
    data: { isRead: true },
  });

  const messages = await prisma.message.findMany({
    where: {
      OR: [
        { senderId: req.user.id, recipientId: other.id },
        { senderId: other.id, recipientId: req.user.id },
      ],
    },
    orderBy: { createdAt: 'asc' },
    take: 500,
  });

  return new ApiResponse(
    200,
    { messages, otherUser: shapeUser(other) },
    'Conversation retrieved.'
  ).send(res);
});

// POST /api/messages/with/:userId { body }
const sendMessage = asyncHandler(async (req, res) => {
  const other = await getOtherUserOrThrow(req.params.userId, req.user.id);

  const message = await prisma.message.create({
    data: { senderId: req.user.id, recipientId: other.id, body: req.body.body },
  });

  const sender = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: USER_WITH_NAME,
  });
  const senderName = sender ? shapeUser(sender).name : 'Someone';

  await prisma.notification.create({
    data: {
      userId: other.id,
      type: 'MESSAGE',
      title: `New message from ${senderName}`,
      message: message.body.length > 140 ? `${message.body.slice(0, 140)}…` : message.body,
      link: `/messages/${req.user.id}`,
    },
  });

  return new ApiResponse(201, { message }, 'Message sent.').send(res);
});

module.exports = { listThreads, getConversation, sendMessage };

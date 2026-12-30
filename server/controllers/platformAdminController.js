const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const { prisma } = require('../utils/prismaClient');

/**
 * Report submission (any authenticated role, /api/reports) plus admin
 * queues for reports, CMS content, contact messages, and payments
 * (/api/admin/*, ADMIN only via admin.routes.js).
 */

// POST /api/reports
const createReport = asyncHandler(async (req, res) => {
  const report = await prisma.report.create({
    data: {
      reporterId: req.user.id,
      type: req.body.type,
      title: req.body.title,
      description: req.body.description,
      entityType: req.body.entityType || null,
      entityId: req.body.entityId || null,
    },
  });
  return new ApiResponse(201, { report }, 'Report submitted. Our team will review it.').send(res);
});

// ============================================================================
// ADMIN — REPORTS
// ============================================================================

// GET /api/admin/reports?status&page&limit
const listReports = asyncHandler(async (req, res) => {
  const { status, page, limit } = req.query;
  const where = status ? { status } : {};

  const [reports, total] = await Promise.all([
    prisma.report.findMany({
      where,
      include: { reporter: { select: { id: true, email: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.report.count({ where }),
  ]);

  return new ApiResponse(
    200,
    {
      reports,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    },
    'Reports retrieved.'
  ).send(res);
});

// PATCH /api/admin/reports/:id { status }
const updateReportStatus = asyncHandler(async (req, res) => {
  const existing = await prisma.report.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    throw ApiError.notFound('Report not found.');
  }
  const report = await prisma.report.update({
    where: { id: existing.id },
    data: { status: req.body.status },
    include: { reporter: { select: { id: true, email: true, role: true } } },
  });
  return new ApiResponse(200, { report }, 'Report status updated.').send(res);
});

// ============================================================================
// ADMIN — CMS (SiteContent)
// ============================================================================

// GET /api/admin/cms
const listCmsContent = asyncHandler(async (req, res) => {
  const contents = await prisma.siteContent.findMany({ orderBy: { key: 'asc' } });
  return new ApiResponse(200, { contents, content: contents }, 'Site content retrieved.').send(res);
});

// GET /api/admin/cms/:key
const getCmsContent = asyncHandler(async (req, res) => {
  const content = await prisma.siteContent.findUnique({ where: { key: req.params.key } });
  return new ApiResponse(
    200,
    { content: content || null },
    content ? 'Content retrieved.' : 'No content published for this key yet.'
  ).send(res);
});

// PUT /api/admin/cms/:key { title, body } — upsert
const upsertCmsContent = asyncHandler(async (req, res) => {
  const content = await prisma.siteContent.upsert({
    where: { key: req.params.key },
    update: { title: req.body.title, body: req.body.body, updatedById: req.user.id },
    create: {
      key: req.params.key,
      title: req.body.title,
      body: req.body.body,
      updatedById: req.user.id,
    },
  });
  return new ApiResponse(200, { content }, 'Content saved.').send(res);
});

// ============================================================================
// ADMIN — PAYMENTS / CONTACT MESSAGES
// ============================================================================

// GET /api/admin/payments — no payment provider is integrated yet, so this
// honestly reports zero revenue and no transactions.
const getPayments = asyncHandler(async (req, res) => {
  return new ApiResponse(
    200,
    { transactions: [], totalRevenue: 0, currency: 'USD' },
    'Payments retrieved.'
  ).send(res);
});

// GET /api/admin/contact-messages?status&page&limit
const listContactMessages = asyncHandler(async (req, res) => {
  const { status, page, limit } = req.query;
  const where = status ? { status } : {};

  const [contactMessages, total] = await Promise.all([
    prisma.contactMessage.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.contactMessage.count({ where }),
  ]);

  return new ApiResponse(
    200,
    {
      contactMessages,
      messages: contactMessages,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    },
    'Contact messages retrieved.'
  ).send(res);
});

// PATCH /api/admin/contact-messages/:id { status }
const updateContactMessageStatus = asyncHandler(async (req, res) => {
  const existing = await prisma.contactMessage.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    throw ApiError.notFound('Contact message not found.');
  }
  const contactMessage = await prisma.contactMessage.update({
    where: { id: existing.id },
    data: { status: req.body.status },
  });
  return new ApiResponse(
    200,
    { contactMessage, contact: contactMessage },
    'Contact message status updated.'
  ).send(res);
});

module.exports = {
  createReport,
  listReports,
  updateReportStatus,
  listCmsContent,
  getCmsContent,
  upsertCmsContent,
  getPayments,
  listContactMessages,
  updateContactMessageStatus,
};

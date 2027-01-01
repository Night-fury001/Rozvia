const { z } = require('zod');

/**
 * Validators for the node-map completion endpoints: public pages, job
 * alerts, multi-resume, settings, onboarding, candidates, team invites,
 * messages, reports, contact form, and admin CMS/moderation queues.
 */

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v === '' ? null : v));

const optionalUrl = z
  .string()
  .trim()
  .url('Must be a valid URL')
  .max(500)
  .refine((v) => /^https?:\/\//i.test(v), 'URL must start with http:// or https://')
  .optional()
  .nullable()
  .or(z.literal('').transform(() => null));

// Accepts a comma-separated string or an array of strings; stored as one
// comma-separated string (matches Company.techStack / profile preferredRoles).
const stringList = (max = 1000) =>
  z
    .union([z.string().trim().max(max), z.array(z.string().trim().min(1).max(100)).max(50)])
    .optional()
    .nullable()
    .transform((v) => {
      if (v === undefined || v === null || v === '') return v === '' ? null : v;
      return Array.isArray(v) ? v.join(', ') : v;
    });

// Accepts an object/array (stored JSON-stringified) or a pre-stringified JSON string.
const jsonString = z
  .union([z.string().trim().max(5000), z.record(z.any()), z.array(z.any())])
  .optional()
  .nullable()
  .transform((v) => {
    if (v === undefined || v === null || v === '') return v === '' ? null : v;
    return typeof v === 'string' ? v : JSON.stringify(v);
  });

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

// ============================================================================
// PUBLIC
// ============================================================================
const publicCompaniesQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  ...pagination,
});

const slugParamSchema = z.object({
  slug: z.string().trim().min(1).max(200),
});

const contentKeyParamSchema = z.object({
  key: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-_]*$/, 'Invalid content key')
    .max(100),
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  subject: z.string().trim().min(2).max(200),
  message: z.string().trim().min(5).max(5000),
  website_hp: z.string().max(200).optional(), // honeypot: humans leave blank
});

// ============================================================================
// CANDIDATE — job alerts / onboarding
// ============================================================================
const jobAlertFields = {
  name: z.string().trim().min(2).max(150),
  keyword: optionalText(200),
  categoryId: z.string().uuid().optional().nullable(),
  locationId: z.string().uuid().optional().nullable(),
  jobType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'FREELANCE']).optional().nullable(),
  workMode: z.enum(['ONSITE', 'REMOTE', 'HYBRID']).optional().nullable(),
  salaryMin: z.coerce.number().int().min(0).max(10000000).optional().nullable(),
  field: z.string().trim().max(60).optional().nullable(),
  degree: z.string().trim().max(40).optional().nullable(),
  frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']).default('WEEKLY'),
  isActive: z.boolean().default(true),
};

const createJobAlertSchema = z.object(jobAlertFields);

const updateJobAlertSchema = z
  .object({
    name: jobAlertFields.name.optional(),
    keyword: jobAlertFields.keyword,
    categoryId: jobAlertFields.categoryId,
    locationId: jobAlertFields.locationId,
    jobType: jobAlertFields.jobType,
    workMode: jobAlertFields.workMode,
    salaryMin: jobAlertFields.salaryMin,
    frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field must be provided' });

const candidateOnboardingSchema = z
  .object({
    headline: optionalText(150),
    fullName: z.string().trim().min(2).max(100).optional(),
    skills: z.array(z.string().trim().min(1).max(100)).max(50).default([]),
    preferredRoles: stringList(500),
    expectedSalaryMin: z.coerce.number().int().min(0).max(10000000).optional().nullable(),
    expectedSalaryMax: z.coerce.number().int().min(0).max(10000000).optional().nullable(),
    noticePeriodDays: z.coerce.number().int().min(0).max(365).optional().nullable(),
    locationId: z.string().uuid().optional().nullable(),
    openToRemote: z.boolean().optional(),
    yearsExperience: z.coerce.number().int().min(0).max(60).optional(),
  })
  .refine(
    (data) =>
      !data.expectedSalaryMin || !data.expectedSalaryMax || data.expectedSalaryMax >= data.expectedSalaryMin,
    { message: 'Maximum salary must be greater than or equal to minimum salary', path: ['expectedSalaryMax'] }
  );

// ============================================================================
// SHARED ACCOUNT — settings / delete
// ============================================================================
const updateSettingsSchema = z
  .object({
    emailNotifications: z.boolean().optional(),
    jobAlertEmails: z.boolean().optional(),
    profileVisible: z.boolean().optional(),
    hideFromCurrentEmployer: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field must be provided' });

const deleteAccountSchema = z.object({
  password: z.string().min(1).max(200).optional(),
});

// ============================================================================
// RECRUITER — candidates / onboarding / team
// ============================================================================
const candidatesQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  skill: z.string().trim().max(100).optional(),
  locationId: z.string().uuid().optional(),
  minExperience: z.coerce.number().int().min(0).max(60).optional(),
  ...pagination,
});

// teamSize may arrive as a number (12) or a range label ("11-50"); store the
// leading integer.
const teamSizeSchema = z
  .union([z.number().int().min(0).max(1000000), z.string().trim().max(50)])
  .optional()
  .nullable()
  .transform((v) => {
    if (v === undefined || v === null || v === '') return v === '' ? null : v;
    if (typeof v === 'number') return v;
    const parsed = parseInt(v.replace(/[^0-9]/g, ' ').trim().split(/\s+/)[0], 10);
    return Number.isNaN(parsed) ? null : parsed;
  });

const recruiterOnboardingSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  jobTitle: optionalText(150),
  phone: optionalText(20),
  teamSize: teamSizeSchema,
  company: z
    .object({
      name: z.string().trim().min(2).max(150),
      industry: optionalText(100),
      size: z.union([z.string().trim().max(50), z.number()]).optional().nullable()
        .transform((v) => (v === undefined || v === null || v === '' ? (v === '' ? null : v) : String(v))),
      website: optionalUrl,
      description: optionalText(3000),
      headquartersId: z.string().uuid().optional().nullable(),
      culture: optionalText(3000),
      techStack: stringList(1000),
      perks: stringList(3000),
      socialLinks: jsonString,
    })
    .optional(),
});

const createTeamInviteSchema = z.object({
  companyId: z.string().uuid('Select a company for this invite'),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  role: z.enum(['RECRUITER']).default('RECRUITER'),
});

const teamInvitesQuerySchema = z.object({
  companyId: z.string().uuid().optional(),
});

// ============================================================================
// MESSAGES / REPORTS
// ============================================================================
const userIdParamSchema = z.object({
  userId: z.string().uuid('Invalid identifier format'),
});

const sendMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty').max(5000),
});

const createReportSchema = z.object({
  type: z.string().trim().min(2).max(50),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(5000),
  entityType: optionalText(50),
  entityId: optionalText(100),
});

// ============================================================================
// ADMIN — reports / CMS / contact messages
// ============================================================================
const adminReportsQuerySchema = z.object({
  status: z.enum(['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED', 'CLOSED']).optional(),
  ...pagination,
});

const updateReportStatusSchema = z.object({
  status: z.enum(['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED', 'CLOSED']),
});

const cmsUpsertSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(50000),
});

const adminContactMessagesQuerySchema = z.object({
  status: z.enum(['NEW', 'READ', 'REPLIED', 'RESOLVED', 'CLOSED', 'ARCHIVED']).optional(),
  ...pagination,
});

const updateContactMessageStatusSchema = z.object({
  status: z.enum(['NEW', 'READ', 'REPLIED', 'RESOLVED', 'CLOSED', 'ARCHIVED']),
});

module.exports = {
  stringList,
  jsonString,
  publicCompaniesQuerySchema,
  slugParamSchema,
  contentKeyParamSchema,
  contactSchema,
  createJobAlertSchema,
  updateJobAlertSchema,
  candidateOnboardingSchema,
  updateSettingsSchema,
  deleteAccountSchema,
  candidatesQuerySchema,
  recruiterOnboardingSchema,
  createTeamInviteSchema,
  teamInvitesQuerySchema,
  userIdParamSchema,
  sendMessageSchema,
  createReportSchema,
  adminReportsQuerySchema,
  updateReportStatusSchema,
  cmsUpsertSchema,
  adminContactMessagesQuerySchema,
  updateContactMessageStatusSchema,
};

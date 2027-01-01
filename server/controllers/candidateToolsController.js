const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const { prisma } = require('../utils/prismaClient');
const { scoreResume } = require('../utils/resumeScore');
const { buildQuestions, scoreSession } = require('../utils/mockInterview');

async function getProfile(userId) {
  const profile = await prisma.jobSeekerProfile.findUnique({
    where: { userId },
    include: {
      skills: { include: { skill: true } },
      educations: true, experiences: true, projects: true, certifications: true,
      resumes: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] },
      user: { select: { email: true } },
    },
  });
  if (!profile) throw ApiError.notFound('Candidate profile not found. Complete onboarding first.');
  return profile;
}
const skillNames = (p) => p.skills.map((s) => s.skill.name);

const getResumeScore = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.id);
  const targetRole = req.query.targetRole || profile.preferredRoles?.split(',')[0]?.trim() || '';
  let jobSkills = [];
  if (req.query.jobId) {
    const job = await prisma.job.findUnique({
      where: { id: req.query.jobId },
      include: { requiredSkills: { include: { skill: true } } },
    });
    if (job) jobSkills = job.requiredSkills.map((s) => s.skill.name);
  }
  const text = profile.resumes[0]?.fileText || profile.resumeText || '';
  const result = scoreResume({
    text,
    profile: { ...profile, email: profile.user.email },
    skills: skillNames(profile), targetRole, jobSkills,
  });
  const saved = await prisma.resumeScoreHistory.create({
    data: {
      profileId: profile.id, overall: result.overall, breakdown: result.breakdown,
      strengths: result.strengths, tips: result.tips, missingSkills: result.missingSkills,
      targetRole: targetRole || null,
    },
  });
  const history = await prisma.resumeScoreHistory.findMany({
    where: { profileId: profile.id }, orderBy: { createdAt: 'desc' }, take: 10,
    select: { id: true, overall: true, targetRole: true, createdAt: true },
  });
  return new ApiResponse(200, { score: { ...result, id: saved.id, targetRole }, history },
    'Resume score calculated (AI-assisted, rule-based).').send(res);
});

const listDrafts = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.id);
  const drafts = await prisma.resumeDraft.findMany({
    where: { profileId: profile.id }, orderBy: { updatedAt: 'desc' },
  });
  return new ApiResponse(200, {
    drafts,
    importData: {
      fullName: profile.fullName, headline: profile.headline || '', summary: profile.bio || '',
      email: profile.user.email, phone: profile.phone || '',
      linkedinUrl: profile.linkedinUrl || '', githubUrl: profile.githubUrl || '',
      portfolioUrl: profile.portfolioUrl || '', skills: skillNames(profile),
      experiences: profile.experiences, projects: profile.projects,
      educations: profile.educations, certifications: profile.certifications,
    },
  }, 'Resume drafts retrieved.').send(res);
});

const saveDraft = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.id);
  const { id, title, template, data } = req.body;
  if (!data || typeof data !== 'object') throw ApiError.badRequest('Resume data is required.');
  const draft = id
    ? await prisma.resumeDraft.updateMany({
        where: { id, profileId: profile.id },
        data: { title: title || 'My Resume', template: template || 'classic', data },
      }).then(async (r) => {
        if (!r.count) throw ApiError.notFound('Draft not found.');
        return prisma.resumeDraft.findUnique({ where: { id } });
      })
    : await prisma.resumeDraft.create({
        data: { profileId: profile.id, title: title || 'My Resume', template: template || 'classic', data },
      });
  return new ApiResponse(200, { draft }, 'Resume draft saved.').send(res);
});

function draftToText(d) {
  const lines = [d.fullName, d.headline, d.email, d.phone, d.linkedinUrl, d.githubUrl, '', d.summary, '',
    `Skills: ${(d.skills || []).join(', ')}`, ''];
  for (const e of d.experiences || []) lines.push(`${e.title || ''} ${e.company || ''} ${e.description || ''}`);
  for (const p of d.projects || []) lines.push(`Project: ${p.name || p.title || ''} ${p.description || ''} ${(p.technologies || []).join?.(', ') || p.technologies || ''}`);
  for (const e of d.educations || []) lines.push(`Education: ${e.degree || ''} ${e.institution || e.school || ''}`);
  for (const c of d.certifications || []) lines.push(`Certification: ${c.name || c.title || ''}`);
  return lines.filter(Boolean).join('\n');
}

const setDefaultDraft = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.id);
  const draft = await prisma.resumeDraft.findFirst({ where: { id: req.params.id, profileId: profile.id } });
  if (!draft) throw ApiError.notFound('Draft not found.');
  await prisma.resumeDraft.updateMany({ where: { profileId: profile.id }, data: { isDefault: false } });
  await prisma.resumeDraft.update({ where: { id: draft.id }, data: { isDefault: true } });
  await prisma.jobSeekerProfile.update({
    where: { id: profile.id },
    data: { resumeText: draftToText(draft.data), resumeUrl: profile.resumeUrl || `built-resume://${draft.id}` },
  });
  return new ApiResponse(200, { draftId: draft.id }, 'Built resume set as default for applications.').send(res);
});

const startMock = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.id);
  const { role, category, level, jobId } = req.body;
  let jobSkills = []; let jobRole = role;
  if (jobId) {
    const job = await prisma.job.findUnique({
      where: { id: jobId }, include: { requiredSkills: { include: { skill: true } } },
    });
    if (job) { jobRole = job.title; jobSkills = job.requiredSkills.map((s) => s.skill.name); }
  }
  const questions = buildQuestions({
    role: jobRole || profile.headline || 'Software Developer',
    category: category || 'technical', skills: [...skillNames(profile), ...jobSkills], count: 5,
  });
  return new ApiResponse(200, {
    role: jobRole || 'Software Developer', category: category || 'technical',
    level: level || 'fresher',
    questions: questions.map((q) => ({ question: q.question })),
    _keywords: questions.map((q) => q.keywords),
  }, 'Mock interview ready.').send(res);
});

const submitMock = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.id);
  const { role, category, level, questions, answers } = req.body;
  if (!Array.isArray(questions) || !questions.length) throw ApiError.badRequest('Questions are required.');
  // Rebuild keywords server-side so scores cannot be gamed by the client.
  const rebuilt = buildQuestions({ role: role || '', category: category || 'technical', skills: skillNames(profile), count: questions.length });
  const qs = questions.map((q, i) => ({
    question: typeof q === 'string' ? q : q.question,
    keywords: rebuilt.find((r) => r.question === (typeof q === 'string' ? q : q.question))?.keywords
      || rebuilt[i]?.keywords || [],
  }));
  const result = scoreSession(qs, answers || []);
  const saved = await prisma.mockInterview.create({
    data: {
      profileId: profile.id, role: role || 'Software Developer',
      category: category || 'technical', level: level || 'fresher',
      questions: qs.map((q) => q.question), answers: answers || [],
      overall: result.overall, breakdown: result.breakdown,
    },
  });
  const history = await prisma.mockInterview.findMany({
    where: { profileId: profile.id }, orderBy: { createdAt: 'desc' }, take: 10,
    select: { id: true, role: true, category: true, level: true, overall: true, createdAt: true },
  });
  return new ApiResponse(200, { result: { ...result, id: saved.id }, history },
    'Mock interview scored (AI-assisted, rule-based).').send(res);
});

module.exports = { getResumeScore, listDrafts, saveDraft, setDefaultDraft, startMock, submitMock };

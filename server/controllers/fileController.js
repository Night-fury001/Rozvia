const fs = require('fs');
const path = require('path');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { prisma } = require('../utils/prismaClient');
// Authenticated resume download. Resumes are PII: never served as public static files.
const downloadResume = asyncHandler(async (req, res) => {
  const filename = path.basename(req.params.filename || '');
  if (!/^[A-Za-z0-9._-]+\.(pdf|doc|docx)$/i.test(filename)) throw ApiError.notFound('Resume not found.');
  const fileUrl = `/uploads/resumes/${filename}`;
  const resume = await prisma.resume.findFirst({ where: { fileUrl }, include: { profile: true } });
  const profile = resume?.profile || await prisma.jobSeekerProfile.findFirst({ where: { resumeUrl: fileUrl } });
  if (!profile) throw ApiError.notFound('Resume not found.');
  let allowed = req.user.role === 'ADMIN' || profile.userId === req.user.id;
  if (!allowed && req.user.role === 'RECRUITER') {
    const recruiter = await prisma.recruiterProfile.findUnique({ where: { userId: req.user.id } });
    const applied = recruiter && await prisma.application.findFirst({ where: { applicantId: profile.id, job: { company: { recruiterId: recruiter.id } } } });
    const settings = await prisma.userSettings.findUnique({ where: { userId: profile.userId } });
    allowed = Boolean(applied) || !settings || settings.profileVisible;
  }
  if (!allowed) throw ApiError.notFound('Resume not found.');
  const root = process.env.UPLOAD_ROOT || (process.env.VERCEL ? '/tmp/uploads' : path.join(__dirname, '..', 'uploads'));
  const absolute = path.resolve(root, 'resumes', filename);
  if (!absolute.startsWith(path.resolve(root, 'resumes') + path.sep) || !fs.existsSync(absolute)) throw ApiError.notFound('Resume file is no longer available.');
  const ext = path.extname(filename).toLowerCase();
  const types = { '.pdf': 'application/pdf', '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
  res.set({ 'Content-Type': types[ext], 'Content-Disposition': `inline; filename="resume${ext}"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  return res.sendFile(absolute);
});
module.exports = { downloadResume };

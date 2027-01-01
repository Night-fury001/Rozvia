/**
 * External job aggregation — real jobs only, with source attribution.
 *
 * Sources (free public APIs, no key; all require linking back + naming
 * the source, which the UI does via sourceName badge + external apply):
 *  - Remotive  https://remotive.com/api/remote-jobs   (max ~4 calls/day)
 *  - Remote OK https://remoteok.com/api               (link back, follow)
 *  - Jobicy    https://jobicy.com/api/v2/remote-jobs?geo=india
 * No scraping of LinkedIn/Indeed/Naukri. Apply always on original site.
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { prisma } = require('./prismaClient');
const { slugify } = require('./slugify');

const CAP_PER_SOURCE = 40;
const ELIGIBLE = /india|worldwide|anywhere|asia|apac|global/i;

function stripHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim().slice(0, 12000);
}
const eligible = (loc) => !loc || ELIGIBLE.test(loc);
function jobTypeOf(v) {
  const s = String(v || '').toLowerCase();
  if (s.includes('part')) return 'PART_TIME';
  if (s.includes('contract') || s.includes('freelance')) return 'CONTRACT';
  if (s.includes('intern')) return 'INTERNSHIP';
  return 'FULL_TIME';
}
function parseSalaryText(s) {
  const m = String(s || '').replace(/,/g, '').match(/\$?\s*(\d+(?:\.\d+)?)\s*k?\s*[-–]\s*\$?\s*(\d+(?:\.\d+)?)\s*k?/i);
  if (!m) return {};
  const conv = (x) => { const n = parseFloat(x); return Math.round(n < 1000 ? n * 1000 : n); };
  return { salaryMin: conv(m[1]), salaryMax: conv(m[2]), currency: 'USD' };
}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Rozvia/1.0 (+https://rozvia.vercel.app)' }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(t); }
}

const SOURCES = [
  {
    name: 'Remotive',
    async fetch() {
      const data = await fetchJson('https://remotive.com/api/remote-jobs?limit=100');
      return (data.jobs || []).filter((j) => eligible(j.candidate_required_location)).map((j) => ({
        externalId: String(j.id), title: j.title, company: j.company_name, logo: j.company_logo,
        description: stripHtml(j.description), tags: j.tags || [], jobType: jobTypeOf(j.job_type),
        locationLabel: j.candidate_required_location || 'Remote', url: j.url,
        ...parseSalaryText(j.salary), categoryHint: j.category,
      }));
    },
  },
  {
    name: 'Remote OK',
    async fetch() {
      const data = await fetchJson('https://remoteok.com/api');
      return data.slice(1).filter((j) => eligible(j.location)).map((j) => ({
        externalId: String(j.id), title: j.position, company: j.company, logo: j.company_logo || j.logo,
        description: stripHtml(j.description), tags: j.tags || [], jobType: 'FULL_TIME',
        locationLabel: j.location || 'Remote', url: j.url || j.apply_url,
        salaryMin: j.salary_min > 0 ? j.salary_min : null,
        salaryMax: j.salary_max > 0 ? j.salary_max : null, currency: 'USD',
      }));
    },
  },
  {
    name: 'Jobicy',
    async fetch() {
      const data = await fetchJson('https://jobicy.com/api/v2/remote-jobs?count=50&geo=india');
      return (data.jobs || []).map((j) => ({
        externalId: String(j.id), title: j.jobTitle, company: j.companyName, logo: j.companyLogo,
        description: stripHtml(j.jobDescription || j.jobExcerpt), tags: j.jobIndustry || [],
        jobType: jobTypeOf((j.jobType || [])[0]), locationLabel: j.jobGeo || 'Remote',
        url: j.url, salaryMin: j.salaryMin || null, salaryMax: j.salaryMax || null,
        currency: j.salaryCurrency || 'USD',
        expiresAt: j.expiryDate ? new Date(j.expiryDate) : null,
        categoryHint: (j.jobIndustry || [])[0],
        levelHint: j.jobLevel,
      }));
    },
  },
];

async function ensureSystemRecruiter() {
  const email = 'imports@rozvia.invalid';
  let user = await prisma.user.findUnique({ where: { email }, include: { recruiterProfile: true } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        email, role: 'RECRUITER', isActive: false, isVerified: false,
        passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12),
        recruiterProfile: { create: { fullName: 'Rozvia Job Imports', onboardingCompleted: true } },
      },
      include: { recruiterProfile: true },
    });
  }
  return user.recruiterProfile;
}

async function importExternalJobs() {
  const startedAt = new Date();
  const recruiter = await ensureSystemRecruiter();
  const categories = await prisma.category.findMany();
  const fallbackCat = categories.find((c) => c.name === 'Software Engineering') || categories[0];
  const catFor = (hint) => {
    const h = String(hint || '').toLowerCase();
    return categories.find((c) => h && (c.name.toLowerCase().includes(h.split(' ')[0]) || h.includes(c.name.toLowerCase().split(' ')[0]))) || fallbackCat;
  };
  let location = await prisma.location.findFirst({ where: { city: 'Remote', country: 'Worldwide' } });
  if (!location) location = await prisma.location.create({ data: { city: 'Remote', country: 'Worldwide' } });

  const seenTitleCompany = new Set();
  const summary = {};
  for (const source of SOURCES) {
    let items;
    try { items = await source.fetch(); } catch (e) { summary[source.name] = { error: e.message }; continue; }
    items = items.filter((j) => j.title && j.company && j.url && /^https:\/\//.test(j.url)).slice(0, CAP_PER_SOURCE);
    let created = 0; let updated = 0; let skipped = 0;
    const seenIds = [];
    for (const j of items) {
      const key = `${j.title.toLowerCase()}|${j.company.toLowerCase()}`;
      const existing = await prisma.job.findFirst({
        where: { sourceName: source.name, externalId: j.externalId },
      });
      if (!existing && seenTitleCompany.has(key)) { skipped += 1; continue; }
      seenTitleCompany.add(key);
      seenIds.push(j.externalId);

      const companySlug = `external-${slugify(j.company).slice(0, 60)}`;
      let company = await prisma.company.findUnique({ where: { slug: companySlug } });
      if (!company) {
        company = await prisma.company.create({
          data: {
            recruiterId: recruiter.id, name: j.company.slice(0, 120), slug: companySlug,
            logo: j.logo && /^https:\/\//.test(j.logo) ? j.logo : null,
            description: `Real jobs at ${j.company}, imported from ${source.name}. Apply on the original site.`,
            verifiedByAdmin: true, verificationNote: `Imported listing via ${source.name}`,
          },
        });
      }
      const data = {
        companyId: company.id, title: j.title.slice(0, 180),
        description: j.description || j.title,
        requirements: 'See the original listing for full requirements.',
        categoryId: catFor(j.categoryHint).id, locationId: location.id,
        jobType: j.jobType, workMode: 'REMOTE',
        experienceLevel: /senior/i.test(j.levelHint || j.title) ? 'SENIOR' : /junior|entry/i.test(j.levelHint || j.title) ? 'ENTRY' : 'MID',
        salaryMin: j.salaryMin || null, salaryMax: j.salaryMax || null, currency: j.currency || 'USD',
        status: 'OPEN', sourceName: source.name, sourceUrl: j.url,
        externalId: j.externalId, importedAt: startedAt, expiresAt: j.expiresAt || null,
      };
      let job;
      if (existing) { job = await prisma.job.update({ where: { id: existing.id }, data }); updated += 1; }
      else {
        let slug = `${slugify(`${j.title} ${j.company}`).slice(0, 80)}-${slugify(source.name)}-${j.externalId}`;
        job = await prisma.job.create({ data: { ...data, slug } });
        created += 1;
      }
      // Skills from tags (only ones already in taxonomy, max 8)
      const tagNames = [...new Set((j.tags || []).map((t) => String(t).trim()).filter(Boolean))].slice(0, 8);
      if (tagNames.length) {
        const skills = await prisma.skill.findMany({
          where: { OR: tagNames.map((t) => ({ name: { equals: t, mode: 'insensitive' } })) },
        });
        for (const s of skills) {
          await prisma.jobSkill.upsert({
            where: { jobId_skillId: { jobId: job.id, skillId: s.id } },
            update: {}, create: { jobId: job.id, skillId: s.id },
          });
        }
      }
    }
    // Close imported jobs from this source not seen in this run.
    const closed = await prisma.job.updateMany({
      where: { sourceName: source.name, status: 'OPEN', externalId: { notIn: seenIds.length ? seenIds : ['__none__'] } },
      data: { status: 'CLOSED' },
    });
    summary[source.name] = { fetched: items.length, created, updated, skipped, closedStale: closed.count };
  }
  const totalOpen = await prisma.job.count({ where: { status: 'OPEN', sourceName: { not: null } } });
  return { summary, totalOpenImported: totalOpen, ranAt: startedAt.toISOString() };
}

module.exports = { importExternalJobs, SOURCES };

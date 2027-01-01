/**
 * External job aggregation — real jobs only, with source attribution.
 *
 * Sources (free public APIs, no key; all require linking back + naming
 * the source, which the UI does via sourceName badge + external apply):
 *  - Jobicy    https://jobicy.com/api/v2/remote-jobs (geo=india + internship tag)
 *  - Himalayas https://himalayas.app/jobs/api/search (country=IN, intern,
 *              entry-level and per-category searches; apply via applicationLink)
 *  - Remotive  https://remotive.com/api/remote-jobs   (max ~4 calls/day: 1 call)
 *  - Remote OK https://remoteok.com/api               (link back, follow)
 * No scraping of LinkedIn/Indeed/Naukri. Apply always on original site.
 * All job types/categories incl. internships; India/remote-from-India first.
 */
const crypto = require('crypto');
const { classifyJob } = require('./jobFields');
const bcrypt = require('bcryptjs');
const { prisma } = require('./prismaClient');
const { slugify } = require('./slugify');
const { isApprovedSource, isCompanyCareers, assessJob, checkApplyUrl } = require('./jobVerification');
const { normalizeCompanyName } = require('./companyVerification');

const TOTAL_CAP = 260;
const ELIGIBLE = /india|worldwide|anywhere|asia|apac|global/i;
const INTERN_RE = /\b(intern|interns|internship|internships|trainee|trainees|fresher|freshers|apprentice|apprenticeship)\b/i;

const CATEGORY_DEFS = [
  ['Software Engineering', 'Backend, frontend, full-stack and platform roles.'],
  ['Data & Analytics', 'Data science, analytics, and machine learning roles.'],
  ['Product Management', 'Product strategy, discovery, and delivery roles.'],
  ['Design', 'Product design, UX research, and visual design roles.'],
  ['DevOps & Infrastructure', 'Cloud, SRE, platform, and infrastructure roles.'],
  ['Marketing', 'Growth, content, brand, and performance marketing roles.'],
  ['Sales', 'Account executive, SDR, and revenue roles.'],
  ['Customer Success', 'Support, success, and account management roles.'],
  ['Human Resources', 'Recruiting, people ops, and HR business partner roles.'],
  ['Finance & Accounting', 'Finance, FP&A, and accounting roles.'],
  ['Operations', 'Operations, supply chain, admin and business operations roles.'],
];

// Ordered keyword rules; first match wins. Tested against category hint +
// title + tags (not full description, to avoid false positives).
const CATEGORY_RULES = [
  ['Human Resources', /\b(hr|human resources|recruit\w*|talent acquisition|people ops|payroll)\b/i],
  ['Finance & Accounting', /\b(finance|financial|account\w*|fp&a|bookkeep\w*|tax|audit|banking|investment)\b/i],
  ['Marketing', /\b(marketing|seo|sem|content|brand|social media|growth|copywrit\w*|communications|pr)\b/i],
  ['Sales', /\b(sales|account executive|sdr|bdr|business development|revenue)\b/i],
  ['Customer Success', /\b(customer (success|support|service|care)|support (specialist|agent|engineer|analyst)|help ?desk|technical support)\b/i],
  ['Design', /\b(design\w*|ux|ui|graphic|visual|creative|art director)\b/i],
  ['Product Management', /\b(product (manager|management|owner|lead)|program manager|project manager)\b/i],
  ['Data & Analytics', /\b(data|analytics|machine learning|ml engineer|ai engineer|scientist|statistic\w*)\b/i],
  ['DevOps & Infrastructure', /\b(devops|sre|infrastructure|cloud engineer|platform engineer|site reliability|sysadmin|network)\b/i],
  ['Operations', /\b(operations|ops|supply chain|logistics|admin\w*|office|coordinator|assistant|virtual assistant|qa|quality assurance|testing)\b/i],
  ['Software Engineering', /\b(software|developer|engineer|engineering|frontend|backend|full[- ]?stack|web|mobile|ios|android|programmer|it)\b/i],
];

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
// Original posted date from source (ISO string, epoch s, or epoch ms).
function parsePostedAt(v) {
  if (v === null || v === undefined || v === '') return null;
  const d = typeof v === 'number' ? new Date(v < 1e12 ? v * 1000 : v) : new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  // Guard against bogus future dates from sources.
  return d.getTime() > Date.now() + 24 * 3600 * 1000 ? null : d;
}
const postedTime = (j) => (j.postedAt ? new Date(j.postedAt).getTime() : 0);

function jobTypeOf(v, title, tags) {
  const s = `${v || ''} ${title || ''} ${(tags || []).join(' ')}`;
  if (INTERN_RE.test(s)) return 'INTERNSHIP';
  const t = String(v || '').toLowerCase();
  if (t.includes('part')) return 'PART_TIME';
  if (t.includes('contract') || t.includes('freelance') || t.includes('temporary')) return 'CONTRACT';
  return 'FULL_TIME';
}
function levelOf(hint, title, jobType) {
  const s = `${hint || ''} ${title || ''}`;
  if (jobType === 'INTERNSHIP' || /\b(entry|junior|fresher|graduate|associate)\b/i.test(s)) return 'ENTRY';
  if (/\b(senior|lead|principal|staff|manager|director|head|executive|vp)\b/i.test(s)) return 'SENIOR';
  return 'MID';
}
function categoryNameOf(j) {
  const text = `${j.categoryHint || ''} ${j.title || ''} ${(j.tags || []).join(' ')}`;
  for (const [name, re] of CATEGORY_RULES) if (re.test(text)) return name;
  return 'Operations';
}
function parseSalaryText(s) {
  const m = String(s || '').replace(/,/g, '').match(/\$?\s*(\d+(?:\.\d+)?)\s*k?\s*[-–]\s*\$?\s*(\d+(?:\.\d+)?)\s*k?/i);
  if (!m) return {};
  const conv = (x) => { const n = parseFloat(x); return Math.round(n < 1000 ? n * 1000 : n); };
  return { salaryMin: conv(m[1]), salaryMax: conv(m[2]), currency: 'USD' };
}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Rozvia/1.0 (+https://rozvia.vercel.app)' }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(t); }
}
// Run thunks with limited concurrency; collect {value} or {error}.
async function pool(thunks, size = 4) {
  const out = new Array(thunks.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, thunks.length) }, async () => {
    while (i < thunks.length) {
      const idx = i; i += 1;
      try { out[idx] = { value: await thunks[idx]() }; } catch (e) { out[idx] = { error: e.message }; }
    }
  }));
  return out;
}
const dedupeById = (items) => {
  const seen = new Set();
  return items.filter((j) => j.externalId && !seen.has(j.externalId) && seen.add(j.externalId));
};
// Balanced pick: internships first, then round-robin across categories so
// every category is represented before any category fills the cap.
function balancedPick(items, cap) {
  const buckets = new Map();
  for (const j of items) {
    const key = j.jobType === 'INTERNSHIP' ? '__intern' : categoryNameOf(j);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(j);
  }
  for (const bucket of buckets.values()) bucket.sort((a, b) => postedTime(b) - postedTime(a));
  const order = CATEGORY_DEFS.map(([n]) => n).filter((k) => buckets.has(k));
  const picked = [];
  // Internships are explicitly wanted: take up to 40% of the cap first.
  const internBucket = buckets.get('__intern') || [];
  const internQuota = Math.min(internBucket.length, Math.ceil(cap * 0.4));
  const internByCat = new Map();
  for (const j of internBucket) {
    const c = categoryNameOf(j);
    if (!internByCat.has(c)) internByCat.set(c, []);
    internByCat.get(c).push(j);
  }
  let internProgressed = true;
  while (picked.length < internQuota && internProgressed) {
    internProgressed = false;
    for (const bucket of internByCat.values()) {
      if (bucket.length && picked.length < internQuota) { picked.push(bucket.shift()); internProgressed = true; }
    }
  }
  let progressed = true;
  while (picked.length < cap && progressed) {
    progressed = false;
    for (const key of order) {
      const bucket = buckets.get(key);
      if (bucket.length && picked.length < cap) { picked.push(bucket.shift()); progressed = true; }
    }
  }
  return picked;
}

// Company career pages via public ATS APIs (verified live 2027-01-01).
// Only India / remote-from-India postings are imported.
const INDIA_LOC = /india|bengaluru|bangalore|mumbai|delhi|pune|hyderabad|chennai|gurgaon|gurugram|noida|kolkata|ahmedabad|jaipur|kochi|indore|lucknow|remote.*(india|worldwide|global|anywhere)|(india|worldwide|global|anywhere).*remote/i;
const ATS_BOARDS = [
  { company: 'Razorpay', ats: 'greenhouse', token: 'razorpaysoftwareprivatelimited' },
  { company: 'Groww', ats: 'greenhouse', token: 'groww' },
  { company: 'InMobi', ats: 'greenhouse', token: 'inmobi' },
  { company: 'Druva', ats: 'greenhouse', token: 'druva' },
  { company: 'CRED', ats: 'lever', token: 'cred' },
  { company: 'Meesho', ats: 'lever', token: 'meesho' },
  { company: 'Paytm', ats: 'lever', token: 'paytm' },
  { company: 'Zeta', ats: 'lever', token: 'zeta' },
  { company: 'Mindtickle', ats: 'lever', token: 'mindtickle' },
];
function atsSource(board) {
  return {
    name: `${board.company} Careers`, cap: 12,
    async fetch() {
      let items = [];
      if (board.ats === 'greenhouse') {
        const data = await fetchJson(`https://boards-api.greenhouse.io/v1/boards/${board.token}/jobs?content=true`);
        items = (data.jobs || [])
          .filter((j) => INDIA_LOC.test((j.location || {}).name || ''))
          .map((j) => ({
            externalId: String(j.id), title: j.title, company: board.company, logo: null,
            description: stripHtml(j.content),
            tags: (j.departments || []).map((d) => d.name),
            jobType: jobTypeOf('', j.title, (j.departments || []).map((d) => d.name)),
            locationLabel: (j.location || {}).name || 'India', url: j.absolute_url,
            categoryHint: (j.departments || []).map((d) => d.name).join(' '),
            postedAt: parsePostedAt(j.first_published || j.updated_at),
          }));
      } else {
        const jobs = await fetchJson(`https://api.lever.co/v0/postings/${board.token}?mode=json`);
        items = (Array.isArray(jobs) ? jobs : [])
          .filter((j) => INDIA_LOC.test(((j.categories || {}).allLocations || [(j.categories || {}).location || '']).join(' ')))
          .map((j) => ({
            externalId: String(j.id), title: j.text, company: board.company, logo: null,
            description: stripHtml(j.descriptionPlain || j.description || ''),
            tags: [j.categories && j.categories.department, j.categories && j.categories.team].filter(Boolean),
            jobType: jobTypeOf(j.categories && j.categories.commitment, j.text, []),
            locationLabel: (j.categories || {}).location || 'India',
            url: j.hostedUrl || j.applyUrl,
            categoryHint: [j.categories && j.categories.department, j.categories && j.categories.team].filter(Boolean).join(' '),
            postedAt: parsePostedAt(j.createdAt),
          }));
      }
      return { items, partial: false, errors: [] };
    },
  };
}

const SOURCES = [
  {
    name: 'Jobicy', cap: 50,
    async fetch() {
      const urls = [
        'https://jobicy.com/api/v2/remote-jobs?count=50&geo=india',
        'https://jobicy.com/api/v2/remote-jobs?count=50&tag=internship',
      ];
      const results = await pool(urls.map((u) => () => fetchJson(u)));
      const errors = results.filter((r) => r.error).map((r) => r.error);
      const jobs = results.flatMap((r) => (r.value ? r.value.jobs || [] : []));
      const items = dedupeById(jobs
        .filter((j) => eligible(j.jobGeo))
        .map((j) => ({
          externalId: String(j.id), title: j.jobTitle, company: j.companyName, logo: j.companyLogo,
          description: stripHtml(j.jobDescription || j.jobExcerpt),
          tags: [...(j.jobIndustry || []), ...(j.jobType || [])],
          jobType: jobTypeOf((j.jobType || []).join(' '), j.jobTitle, j.jobIndustry),
          locationLabel: j.jobGeo || 'Remote', url: j.url,
          salaryMin: j.salaryMin ? Math.round(j.salaryMin) : null, salaryMax: j.salaryMax ? Math.round(j.salaryMax) : null,
          currency: j.salaryCurrency || 'USD',
          expiresAt: j.expiryDate ? new Date(j.expiryDate) : null,
          postedAt: parsePostedAt(j.pubDate),
          categoryHint: (j.jobIndustry || []).join(' '), levelHint: j.jobLevel,
        })));
      return { items, partial: errors.length > 0 && items.length > 0, errors };
    },
  },
  ...ATS_BOARDS.map(atsSource),
  {
    name: 'Himalayas', cap: 100,
    async fetch() {
      const base = 'https://himalayas.app/jobs/api/search';
      const queries = [
        'country=IN&employment_type=Intern&page=1',
        'country=IN&employment_type=Intern&page=2',
        'country=IN&seniority=Entry-level&page=1',
        'country=IN&q=software%20engineer',
        'country=IN&q=data',
        'country=IN&q=design',
        'country=IN&q=marketing',
        'country=IN&q=sales',
        'country=IN&q=human%20resources',
        'country=IN&q=finance',
        'country=IN&q=operations',
        'country=IN&q=customer%20support',
        'country=IN&q=product%20manager',
        'country=IN&page=1',
      ];
      const results = await pool(queries.map((q) => () => fetchJson(`${base}?${q}`)), 4);
      const errors = results.filter((r) => r.error).map((r) => r.error);
      const jobs = results.flatMap((r) => (r.value ? r.value.jobs || [] : []));
      const items = dedupeById(jobs.map((j) => ({
        externalId: String(j.guid || j.applicationLink || `${j.companySlug}-${j.title}`),
        title: j.title, company: j.companyName, logo: j.companyLogo,
        description: stripHtml(j.description || j.excerpt),
        tags: [...(j.categories || []), ...(j.parentCategories || [])],
        jobType: jobTypeOf(j.employmentType, j.title, j.categories),
        locationLabel: (j.locationRestrictions || []).includes('India') ? 'India (Remote)' : 'Remote',
        url: j.applicationLink,
        salaryMin: j.minSalary || null, salaryMax: j.maxSalary || null,
        currency: j.currency || 'USD',
        expiresAt: j.expiryDate ? new Date(j.expiryDate * 1000) : null,
        postedAt: parsePostedAt(j.pubDate),
        categoryHint: [...(j.parentCategories || []), ...(j.categories || [])].join(' '),
        levelHint: (j.seniority || []).join(' '),
      })));
      return { items, partial: errors.length > 0 && items.length > 0, errors };
    },
  },
  {
    name: 'Remotive', cap: 50,
    async fetch() {
      const data = await fetchJson('https://remotive.com/api/remote-jobs?limit=100');
      const items = (data.jobs || []).filter((j) => eligible(j.candidate_required_location)).map((j) => ({
        externalId: String(j.id), title: j.title, company: j.company_name, logo: j.company_logo,
        description: stripHtml(j.description), tags: j.tags || [],
        jobType: jobTypeOf(j.job_type, j.title, j.tags),
        locationLabel: j.candidate_required_location || 'Remote', url: j.url,
        ...parseSalaryText(j.salary), categoryHint: j.category,
        postedAt: parsePostedAt(j.publication_date),
      }));
      return { items, partial: false, errors: [] };
    },
  },
  {
    name: 'Remote OK', cap: 50,
    async fetch() {
      const data = await fetchJson('https://remoteok.com/api');
      const items = data.slice(1).filter((j) => eligible(j.location)).map((j) => ({
        externalId: String(j.id), title: j.position, company: j.company, logo: j.company_logo || j.logo,
        description: stripHtml(j.description), tags: j.tags || [],
        jobType: jobTypeOf('', j.position, j.tags),
        locationLabel: j.location || 'Remote', url: j.url || j.apply_url,
        salaryMin: j.salary_min > 0 ? j.salary_min : null,
        salaryMax: j.salary_max > 0 ? j.salary_max : null, currency: 'USD',
        postedAt: parsePostedAt(j.date || j.epoch),
        categoryHint: (j.tags || []).join(' '),
      }));
      return { items, partial: false, errors: [] };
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
  // Ensure full taxonomy exists even when seed is skipped in production.
  for (const [name, description] of CATEGORY_DEFS) {
    await prisma.category.upsert({
      where: { name }, update: {},
      create: { name, slug: slugify(name), description },
    });
  }
  const categories = await prisma.category.findMany();
  const catByName = new Map(categories.map((c) => [c.name, c]));
  const fallbackCat = catByName.get('Operations') || categories[0];
  const allSkills = await prisma.skill.findMany({ select: { id: true, name: true } });
  const skillByName = new Map(allSkills.map((s) => [s.name.toLowerCase(), s.id]));
  let location = await prisma.location.findFirst({ where: { city: 'Remote', country: 'Worldwide' } });
  if (!location) location = await prisma.location.create({ data: { city: 'Remote', country: 'Worldwide' } });
  const locationCache = new Map();
  async function locationFor(label) {
    const text = String(label || '');
    if (!text || /remote|worldwide|anywhere|global/i.test(text)) return location;
    const city = text.split(/[,/|]/)[0].trim().slice(0, 60);
    if (!city) return location;
    if (locationCache.has(city)) return locationCache.get(city);
    let loc = await prisma.location.findFirst({ where: { city, country: 'India' } });
    if (!loc) loc = await prisma.location.create({ data: { city, country: 'India' } });
    locationCache.set(city, loc);
    return loc;
  }

  const seenTitleCompany = new Set();
  const companyCache = new Map();
  const summary = {};
  let remaining = TOTAL_CAP;
  for (const source of SOURCES) {
    let fetched;
    try { fetched = await source.fetch(); } catch (e) { summary[source.name] = { error: e.message }; continue; }
    const valid = fetched.items.filter((j) => j.title && j.company && j.url && /^https:\/\//.test(j.url) && (!j.expiresAt || new Date(j.expiresAt) > startedAt));
    const items = balancedPick(valid, Math.min(source.cap, remaining));
    remaining -= items.length;
    const existingJobs = await prisma.job.findMany({
      where: { sourceName: source.name },
      select: { id: true, externalId: true, sourceUrl: true, verificationStatus: true, verifiedAt: true },
    });
    const existingById = new Map(existingJobs.map((j) => [j.externalId, j.id]));
    const existingByExternalId = new Map(existingJobs.map((j) => [j.externalId, j]));
    // Verify apply links (skip if verified <7 days ago at same URL).
    const linkChecks = await pool(items.map((j) => async () => {
      const ex = existingByExternalId.get(j.externalId);
      if (ex && ex.verificationStatus === 'VERIFIED' && ex.sourceUrl === j.url &&
          ex.verifiedAt && startedAt - ex.verifiedAt < 7 * 86400000) return 'reachable';
      return checkApplyUrl(j.url);
    }), 20);
    items.forEach((j, i) => { j._link = linkChecks[i].value || 'unknown'; });
    let created = 0; let updated = 0; let skipped = 0;
    const verification = { VERIFIED: 0, UNVERIFIED: 0, FLAGGED: 0 };
    const seenIds = [];
    const byType = {}; const byCategory = {};
    for (const j of items) {
      const key = `${j.title.toLowerCase()}|${j.company.toLowerCase()}`;
      const existingId = existingById.get(j.externalId);
      if (!existingId && seenTitleCompany.has(key)) { skipped += 1; continue; }
      seenTitleCompany.add(key);
      seenIds.push(j.externalId);
      const category = catByName.get(categoryNameOf(j)) || fallbackCat;
      byType[j.jobType] = (byType[j.jobType] || 0) + 1;
      byCategory[category.name] = (byCategory[category.name] || 0) + 1;

      const companySlug = `external-${slugify(j.company).slice(0, 60)}`;
      let company = companyCache.get(companySlug);
      if (!company) {
        company = await prisma.company.findUnique({ where: { slug: companySlug } });
        if (!company) {
          company = await prisma.company.create({
            data: {
              recruiterId: recruiter.id, name: j.company.slice(0, 120), slug: companySlug,
              logo: j.logo && /^https:\/\//.test(j.logo) ? j.logo : null,
              description: `Real jobs at ${j.company}, imported from ${source.name}. Apply on the original site.`,
              verifiedByAdmin: true, verificationNote: `Imported listing via ${source.name}`,
              normalizedName: normalizeCompanyName(j.company),
              verificationStatus: 'VERIFIED', isReserved: true,
            },
          });
        }
        companyCache.set(companySlug, company);
      }
      const { flags, softFlags } = assessJob(j);
      let verificationStatus; let verificationNote; let verifiedAt = null;
      if (!isApprovedSource(source.name)) {
        verificationStatus = 'UNVERIFIED'; verificationNote = 'Source not on approved list';
      } else if (flags.length || j._link === 'dead') {
        verificationStatus = 'FLAGGED';
        verificationNote = flags.length ? `Flagged: ${flags.join(', ')}` : 'Flagged: apply link is dead (404)';
      } else if (j._link !== 'reachable' || softFlags.length) {
        verificationStatus = 'UNVERIFIED';
        verificationNote = softFlags.length
          ? `Needs review: ${softFlags.join(', ')}`
          : 'Apply link could not be confirmed (site may block checks)';
      } else {
        verificationStatus = 'VERIFIED'; verifiedAt = startedAt;
        verificationNote = isCompanyCareers(source.name)
          ? `Verified company · via ${source.name} · apply link checked · no scam flags`
          : `Via approved source ${source.name} · apply link checked · no scam flags`;
      }
      verification[verificationStatus] += 1;
      const classified = classifyJob({ title: j.title, description: j.description, categoryName: category.name });
      const data = {
        jobField: classified.field, eligibleDegrees: classified.degrees,
        companyId: company.id, title: j.title.slice(0, 180),
        description: j.description || j.title,
        requirements: 'See the original listing for full requirements.',
        categoryId: category.id, locationId: (await locationFor(j.locationLabel)).id,
        jobType: j.jobType, workMode: /remote/i.test(j.locationLabel || '') ? 'REMOTE' : /hybrid/i.test(j.locationLabel || '') ? 'HYBRID' : (j.sourceWorkMode || 'REMOTE'),
        experienceLevel: levelOf(j.levelHint, j.title, j.jobType),
        salaryMin: j.salaryMin ? Math.round(j.salaryMin) : null, salaryMax: j.salaryMax ? Math.round(j.salaryMax) : null, currency: j.currency || 'USD',
        status: verificationStatus === 'FLAGGED' ? 'CLOSED' : 'OPEN',
        verificationStatus, verifiedAt, verificationNote,
        sourceName: source.name, sourceUrl: j.url,
        externalId: j.externalId, importedAt: startedAt, postedAt: j.postedAt || startedAt, expiresAt: j.expiresAt || null,
      };
      let job;
      if (existingId) { job = await prisma.job.update({ where: { id: existingId }, data }); updated += 1; }
      else {
        const extHash = crypto.createHash('sha1').update(j.externalId).digest('hex').slice(0, 10);
        const slug = `${slugify(`${j.title} ${j.company}`).slice(0, 80)}-${slugify(source.name)}-${extHash}`;
        job = await prisma.job.create({ data: { ...data, slug } });
        created += 1;
      }
      const skillIds = [...new Set((j.tags || [])
        .map((t) => skillByName.get(String(t).trim().toLowerCase())).filter(Boolean))].slice(0, 8);
      if (skillIds.length) {
        await prisma.jobSkill.createMany({
          data: skillIds.map((skillId) => ({ jobId: job.id, skillId })),
          skipDuplicates: true,
        });
      }
    }
    // Close stale only on a complete fetch; partial fetch must not wipe jobs.
    let closedStale = 0;
    if (!fetched.partial) {
      const closed = await prisma.job.updateMany({
        where: { sourceName: source.name, status: 'OPEN', externalId: { notIn: seenIds.length ? seenIds : ['__none__'] } },
        data: { status: 'CLOSED' },
      });
      closedStale = closed.count;
    }
    summary[source.name] = {
      fetched: valid.length, selected: items.length, created, updated, skipped,
      closedStale, partial: fetched.partial, byType, byCategory, verification,
    };
  }
  await prisma.job.updateMany({
    where: { status: 'OPEN', sourceName: { not: null }, expiresAt: { lt: startedAt } },
    data: { status: 'CLOSED' },
  });
  const openImported = await prisma.job.findMany({
    where: { status: 'OPEN', sourceName: { not: null } },
    select: { sourceName: true, jobType: true, postedAt: true, createdAt: true, verificationStatus: true, category: { select: { name: true } } },
  });
  const totals = { bySource: {}, byType: {}, byCategory: {}, byVerification: {} };
  for (const j of openImported) {
    totals.bySource[j.sourceName] = (totals.bySource[j.sourceName] || 0) + 1;
    totals.byType[j.jobType] = (totals.byType[j.jobType] || 0) + 1;
    totals.byVerification[j.verificationStatus] = (totals.byVerification[j.verificationStatus] || 0) + 1;
    const c = j.category ? j.category.name : 'Unknown';
    totals.byCategory[c] = (totals.byCategory[c] || 0) + 1;
  }
  const freshness = { last3Days: 0, last7Days: 0, last14Days: 0, last30Days: 0 };
  for (const j of openImported) {
    const ageDays = (startedAt - (j.postedAt || j.createdAt)) / 86400000;
    if (ageDays <= 3) freshness.last3Days += 1;
    if (ageDays <= 7) freshness.last7Days += 1;
    if (ageDays <= 14) freshness.last14Days += 1;
    if (ageDays <= 30) freshness.last30Days += 1;
  }
  return { summary, totalOpenImported: openImported.length, totals, freshness, ranAt: startedAt.toISOString() };
}

module.exports = { importExternalJobs, SOURCES, balancedPick, categoryNameOf, jobTypeOf };

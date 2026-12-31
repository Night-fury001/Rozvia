/**
 * Database Seed Script
 * Seeds: super admin (from SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD env,
 * no defaults), base taxonomy (categories, locations, skills), and the
 * Rozvia Technologies demo company + job (owned by a locked system
 * account with an unusable random password — no demo login exists).
 *
 * Run with: npm run prisma:seed   (from /server)
 * After seeding production, REMOVE SUPER_ADMIN_PASSWORD from the
 * environment (Vercel) so the password does not sit in env vars.
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const prisma = new PrismaClient();

const SALT_ROUNDS = 12;

function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

const CATEGORIES = [
  { name: 'Software Engineering', description: 'Backend, frontend, full-stack and platform roles.' },
  { name: 'Data & Analytics', description: 'Data science, analytics, and machine learning roles.' },
  { name: 'Product Management', description: 'Product strategy, discovery, and delivery roles.' },
  { name: 'Design', description: 'Product design, UX research, and visual design roles.' },
  { name: 'DevOps & Infrastructure', description: 'Cloud, SRE, platform, and infrastructure roles.' },
  { name: 'Marketing', description: 'Growth, content, brand, and performance marketing roles.' },
  { name: 'Sales', description: 'Account executive, SDR, and revenue roles.' },
  { name: 'Customer Success', description: 'Support, success, and account management roles.' },
  { name: 'Human Resources', description: 'Recruiting, people ops, and HR business partner roles.' },
  { name: 'Finance & Accounting', description: 'Finance, FP&A, and accounting roles.' },
];

const LOCATIONS = [
  { city: 'San Francisco', state: 'CA', country: 'United States' },
  { city: 'New York', state: 'NY', country: 'United States' },
  { city: 'Austin', state: 'TX', country: 'United States' },
  { city: 'Seattle', state: 'WA', country: 'United States' },
  { city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  { city: 'Pune', state: 'Maharashtra', country: 'India' },
  { city: 'London', state: null, country: 'United Kingdom' },
  { city: 'Berlin', state: null, country: 'Germany' },
  { city: 'Toronto', state: 'Ontario', country: 'Canada' },
  { city: 'Remote', state: null, country: 'Global' },
];

const SKILLS = [
  { name: 'JavaScript', category: 'Programming Languages' },
  { name: 'TypeScript', category: 'Programming Languages' },
  { name: 'Python', category: 'Programming Languages' },
  { name: 'Java', category: 'Programming Languages' },
  { name: 'Go', category: 'Programming Languages' },
  { name: 'React', category: 'Frontend' },
  { name: 'Next.js', category: 'Frontend' },
  { name: 'Vue.js', category: 'Frontend' },
  { name: 'Node.js', category: 'Backend' },
  { name: 'Express', category: 'Backend' },
  { name: 'NestJS', category: 'Backend' },
  { name: 'Django', category: 'Backend' },
  { name: 'PostgreSQL', category: 'Databases' },
  { name: 'MongoDB', category: 'Databases' },
  { name: 'MySQL', category: 'Databases' },
  { name: 'Redis', category: 'Databases' },
  { name: 'Docker', category: 'DevOps' },
  { name: 'Kubernetes', category: 'DevOps' },
  { name: 'AWS', category: 'Cloud' },
  { name: 'GCP', category: 'Cloud' },
  { name: 'Azure', category: 'Cloud' },
  { name: 'CI/CD', category: 'DevOps' },
  { name: 'GraphQL', category: 'API' },
  { name: 'REST APIs', category: 'API' },
  { name: 'Machine Learning', category: 'Data Science' },
  { name: 'Data Analysis', category: 'Data Science' },
  { name: 'SQL', category: 'Data Science' },
  { name: 'Figma', category: 'Design' },
  { name: 'UI/UX Design', category: 'Design' },
  { name: 'Product Strategy', category: 'Product' },
  { name: 'Agile/Scrum', category: 'Product' },
  { name: 'Communication', category: 'Soft Skills' },
  { name: 'Leadership', category: 'Soft Skills' },
  { name: 'Problem Solving', category: 'Soft Skills' },
];

async function main() {
  console.log('Seeding database...');

  // --- Super admin (env only, no default credentials) ---
  const superEmail = (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const superPassword = process.env.SUPER_ADMIN_PASSWORD;
  if (superEmail && superPassword) {
    if (superPassword.length < 12) {
      throw new Error('SUPER_ADMIN_PASSWORD must be at least 12 characters.');
    }
    const passwordHash = await bcrypt.hash(superPassword, SALT_ROUNDS);
    await prisma.user.upsert({
      where: { email: superEmail },
      update: {
        passwordHash,
        role: 'ADMIN',
        isSuperAdmin: true,
        isVerified: true,
        isActive: true,
        refreshTokenHash: null,
      },
      create: {
        email: superEmail,
        passwordHash,
        role: 'ADMIN',
        isSuperAdmin: true,
        isVerified: true,
        isActive: true,
      },
    });
    console.log('  Super admin ready (email/password from env, not logged).');
    console.log('  IMPORTANT: remove SUPER_ADMIN_PASSWORD from the environment now.');
  } else if (superEmail || superPassword) {
    throw new Error('Set BOTH SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD, or neither.');
  } else {
    console.log('  SUPER_ADMIN_EMAIL/PASSWORD not set — skipping super admin creation.');
  }

  // --- Categories ---
  for (const cat of CATEGORIES) {
    await prisma.category.upsert({
      where: { name: cat.name },
      update: {},
      create: { name: cat.name, slug: slugify(cat.name), description: cat.description },
    });
  }
  console.log(`  Upserted ${CATEGORIES.length} categories.`);

  // --- Locations ---
  for (const loc of LOCATIONS) {
    const existing = await prisma.location.findFirst({
      where: { city: loc.city, state: loc.state, country: loc.country },
    });
    if (!existing) {
      await prisma.location.create({ data: loc });
    }
  }
  console.log(`  Upserted ${LOCATIONS.length} locations.`);

  // --- Skills ---
  for (const skill of SKILLS) {
    await prisma.skill.upsert({
      where: { name: skill.name },
      update: {},
      create: { name: skill.name, slug: slugify(skill.name), category: skill.category },
    });
  }
  console.log(`  Upserted ${SKILLS.length} skills.`);

  // --- Demo company + job (idempotent, no demo login) ---
  // Company rows require a recruiter owner, so use a locked system account:
  // inactive, with a bcrypt hash of a random secret that is never stored or
  // printed. Nobody can log in as this user.
  const systemEmail = 'system@rozvia.invalid';
  let systemUser = await prisma.user.findUnique({
    where: { email: systemEmail },
    include: { recruiterProfile: true },
  });
  if (!systemUser) {
    const unusableHash = await bcrypt.hash(crypto.randomBytes(48).toString('hex'), SALT_ROUNDS);
    systemUser = await prisma.user.create({
      data: {
        email: systemEmail,
        passwordHash: unusableHash,
        role: 'RECRUITER',
        isVerified: false,
        isActive: false,
        recruiterProfile: {
          create: { fullName: 'Rozvia', jobTitle: 'Platform' },
        },
      },
      include: { recruiterProfile: true },
    });
    console.log('  Created locked system owner for demo company (no login possible).');
  }

  const existingCompany = await prisma.company.findUnique({ where: { slug: 'rozvia-technologies' } });
  if (!existingCompany) {
    const sfLocation = await prisma.location.findFirst({ where: { city: 'San Francisco' } });
    const remoteLocation = await prisma.location.findFirst({ where: { city: 'Remote' } });
    const engCategory = await prisma.category.findUnique({ where: { name: 'Software Engineering' } });

    const company = await prisma.company.create({
      data: {
        recruiterId: systemUser.recruiterProfile.id,
        name: 'Rozvia Technologies',
        slug: slugify('Rozvia Technologies'),
        website: 'https://talentmatch-ai-khaki.vercel.app',
        description: 'We build tools that help teams hire the right people, faster.',
        industry: 'Software',
        size: '51-200',
        headquartersId: sfLocation ? sfLocation.id : null,
        verifiedByAdmin: true,
      },
    });

    const reactSkill = await prisma.skill.findUnique({ where: { name: 'React' } });
    const nodeSkill = await prisma.skill.findUnique({ where: { name: 'Node.js' } });
    const tsSkill = await prisma.skill.findUnique({ where: { name: 'TypeScript' } });

    const job = await prisma.job.create({
      data: {
        companyId: company.id,
        title: 'Senior Full-Stack Engineer',
        slug: slugify('Senior Full-Stack Engineer Rozvia'),
        description:
          'We are looking for a Senior Full-Stack Engineer to help build the next generation of our AI-powered hiring platform. You will work across the stack, from React interfaces to Node.js services.',
        requirements:
          '5+ years of professional experience building web applications. Strong command of React, Node.js, and TypeScript. Experience with relational databases and REST API design.',
        responsibilities:
          'Design and ship end-to-end features. Collaborate closely with product and design. Mentor junior engineers and participate in code reviews.',
        benefits: 'Competitive salary, equity, remote-friendly culture, health coverage, annual learning budget.',
        categoryId: engCategory.id,
        locationId: remoteLocation ? remoteLocation.id : sfLocation.id,
        jobType: 'FULL_TIME',
        workMode: 'REMOTE',
        experienceLevel: 'SENIOR',
        salaryMin: 130000,
        salaryMax: 170000,
        currency: 'USD',
        status: 'OPEN',
        vacancies: 2,
      },
    });

    const skillLinks = [reactSkill, nodeSkill, tsSkill].filter(Boolean);
    for (const skill of skillLinks) {
      await prisma.jobSkill.create({
        data: { jobId: job.id, skillId: skill.id, isRequired: true, weight: 1.0 },
      });
    }
    console.log('  Created demo company "Rozvia Technologies" with 1 open job.');
  } else {
    console.log('  Demo company already exists, skipping.');
  }

  // --- Site content (CMS) — FAQ starter; admins edit via PUT /api/admin/cms/:key ---
  await prisma.siteContent.upsert({
    where: { key: 'faq' },
    update: {},
    create: {
      key: 'faq',
      title: 'Frequently Asked Questions',
      body: [
        '## How does Rozvia work?',
        'Create a free account as a job seeker or recruiter. Job seekers complete a profile and resume so our AI matching can score how well each open role fits their skills; recruiters post jobs and review ranked applications.',
        '',
        '## Is Rozvia free to use?',
        'Yes. Job seekers can browse, save, and apply to jobs for free, and recruiters start on the free plan.',
        '',
        '## How are companies verified?',
        'Every company is reviewed by our team before its jobs appear publicly. Only verified companies are listed in the public company directory.',
        '',
        '## How do I contact support?',
        'Use the contact page and we will reply to the email address you provide.',
      ].join('\n'),
    },
  });
  console.log('  Upserted FAQ site content (key: faq).');

  console.log('Seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

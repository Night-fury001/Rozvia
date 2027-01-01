#!/usr/bin/env node
// Backfill jobField + eligibleDegrees for jobs missing tags (best-effort).
const { prisma } = require('../server/utils/prismaClient');
const { classifyJob } = require('../server/utils/jobFields');
(async () => {
  const jobs = await prisma.job.findMany({
    where: { jobField: null },
    select: { id: true, title: true, description: true, requirements: true, category: { select: { name: true } } },
    take: 1000,
  });
  let n = 0;
  for (const j of jobs) {
    const { field, degrees } = classifyJob({ title: j.title, description: j.description, requirements: j.requirements, categoryName: j.category?.name });
    await prisma.job.update({ where: { id: j.id }, data: { jobField: field, eligibleDegrees: degrees } });
    n += 1;
  }
  console.log(`[tag-jobs] tagged ${n} jobs`);
  await prisma.$disconnect();
})().catch((e) => { console.error('[tag-jobs] failed', e.message); process.exit(0); });

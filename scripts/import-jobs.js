#!/usr/bin/env node
/** One-shot external job import (also run best-effort during Vercel build). */
const { importExternalJobs } = require('../server/utils/jobImporter');
importExternalJobs()
  .then((r) => { console.log('[import-jobs]', JSON.stringify(r)); process.exit(0); })
  .catch((e) => { console.error('[import-jobs] failed:', e.message); process.exit(1); });

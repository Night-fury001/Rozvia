#!/usr/bin/env node
/**
 * Rozvia Vercel build.
 *
 * Always: prisma generate + client build.
 * Only when DATABASE_URL starts with postgresql:// (production Postgres):
 *   1. prisma migrate deploy — using DIRECT_URL if set (migrations must not
 *      go through a connection pooler), otherwise DATABASE_URL.
 *   2. seed — only if BOTH SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD are
 *      set. The seed is idempotent (upserts) and resets the super admin
 *      password while SUPER_ADMIN_PASSWORD remains set, so delete that env
 *      var after the first successful deploy.
 * With any other DATABASE_URL (local/demo), migration and seed are skipped.
 *
 * Safety: env values, passwords and connection URLs are NEVER logged.
 * Child output is captured and redacted before printing. A failed
 * migration or seed fails the whole build loudly.
 *
 * Dry check (no commands run): node scripts/vercel-build.js --dry-run
 */
const { spawnSync } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DRY_RUN = process.argv.includes('--dry-run');

const databaseUrl = process.env.DATABASE_URL || '';
const directUrl = process.env.DIRECT_URL || '';
const superEmail = (process.env.SUPER_ADMIN_EMAIL || '').trim();
const superPassword = process.env.SUPER_ADMIN_PASSWORD || '';

const isPostgres = databaseUrl.startsWith('postgresql://');
const migrateUrl = directUrl || databaseUrl;
const seedRequested = Boolean(superEmail && superPassword);
const seedPartial = Boolean(superEmail) !== Boolean(superPassword);

function log(message) {
  console.log(`[vercel-build] ${message}`);
}

/** Remove anything secret-looking from child output before printing it. */
function redact(text) {
  let out = String(text || '');
  for (const secret of [databaseUrl, directUrl, superPassword, superEmail]) {
    if (secret) out = out.split(secret).join('[redacted]');
  }
  // Any postgres URL that slipped through, and password= params.
  out = out.replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, '[redacted-url]');
  out = out.replace(/(password\s*=\s*)[^\s&'"]+/gi, '$1[redacted]');
  return out;
}

function run(label, command, args, options = {}) {
  log(`${label} ...`);
  if (DRY_RUN) {
    log(`dry-run: would run ${label}`);
    return;
  }
  const result = spawnSync(command, args, {
    cwd: options.cwd || ROOT,
    env: options.env || process.env,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const output = redact(`${result.stdout || ''}\n${result.stderr || ''}`).trim();
  if (result.status !== 0) {
    if (output) console.error(output);
    console.error(`[vercel-build] FAILED: ${label} (exit ${result.status}). Build aborted.`);
    process.exit(result.status || 1);
  }
  if (options.showOutput && output) console.log(output);
  log(`${label} done.`);
}

function main() {
  log(
    `DATABASE_URL is ${isPostgres ? 'Postgres' : 'not Postgres'}; ` +
      `DIRECT_URL ${directUrl ? 'set' : 'not set'}; ` +
      `super admin seed ${seedRequested ? 'requested' : 'not requested'}.`
  );

  if (directUrl && !directUrl.startsWith('postgresql://')) {
    console.error('[vercel-build] FAILED: DIRECT_URL is set but does not start with postgresql://. Build aborted.');
    process.exit(1);
  }
  if (seedPartial) {
    // Normal after first deploy: SUPER_ADMIN_PASSWORD is deleted for safety
    // while SUPER_ADMIN_EMAIL remains. Skip seeding, do not fail the build.
    log('Only one SUPER_ADMIN_* var set — seed skipped (expected after first deploy).');
  }

  // 1. Prisma client (always).
  run('prisma generate', 'npx', ['prisma', 'generate', '--schema=prisma/schema.prisma']);

  if (isPostgres) {
    const dbEnv = { ...process.env, DATABASE_URL: migrateUrl };

    // 2. Migrations (idempotent: already-applied migrations are skipped).
    log(`Running migrations via ${directUrl ? 'DIRECT_URL' : 'DATABASE_URL'}.`);
    run('prisma migrate deploy', 'npx', ['prisma', 'migrate', 'deploy', '--schema=prisma/schema.prisma'], {
      env: dbEnv,
    });

    // 3. Seed (only when super admin env vars are present).
    if (seedRequested) {
      run('database seed (super admin + taxonomy)', 'node', ['server/prisma/seed.js'], { env: dbEnv });
      log('Seed done. Delete SUPER_ADMIN_PASSWORD (and DIRECT_URL if you like) from Vercel env vars now.');
    } else {
      log('SUPER_ADMIN_EMAIL/SUPER_ADMIN_PASSWORD not set — seed skipped.');
    }

    // 3b. External real-job import (best-effort; never fails the build).
    if (!DRY_RUN) {
      const imp = spawnSync('node', ['scripts/import-jobs.js'], {
        cwd: ROOT, env: dbEnv, encoding: 'utf8', timeout: 300000,
      });
      log(`external job import ${imp.status === 0 ? 'done' : 'skipped/failed (non-fatal)'}.`);
      if (imp.stdout) console.log(redact(imp.stdout).trim());
      const tag = spawnSync('node', ['scripts/tag-jobs.js'], { cwd: ROOT, env: dbEnv, encoding: 'utf8', timeout: 120000 });
      log(`job field tagging ${tag.status === 0 ? 'done' : 'skipped/failed (non-fatal)'}.`);
    }
  } else {
    log('DATABASE_URL is not postgresql:// — migration and seed skipped (demo/local mode).');
  }

  // 4. Frontend build (always).
  run('client build', 'npm', ['run', 'build'], {
    cwd: path.join(ROOT, 'client'),
    showOutput: true,
  });

  log('Build finished successfully.');
}

main();

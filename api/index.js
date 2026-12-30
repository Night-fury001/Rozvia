/**
 * Vercel serverless entry point.
 *
 * Cold-start demo database: Vercel's filesystem is read-only except /tmp,
 * and /tmp is wiped between cold starts. So before the Express app (and its
 * Prisma client) is loaded, we materialize a pre-seeded SQLite database
 * (server/prisma/demo.db.gz.base64 — gzip+base64 of a freshly seeded DB,
 * regenerate with the steps in README "Deploying on Vercel") into /tmp if
 * it is not already there. Data written at runtime lives only in that
 * instance's /tmp and resets on cold start: demo-grade persistence.
 * For production, point DATABASE_URL at Postgres (see README).
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function resolveDbPath() {
  const url = process.env.DATABASE_URL || '';
  if (url.startsWith('file:')) {
    const p = url.slice('file:'.length).split('?')[0];
    if (path.isAbsolute(p)) return p;
  }
  return '/tmp/talentmatch.db';
}

function ensureDemoDatabase() {
  const dbPath = resolveDbPath();
  // Only manage the DB ourselves when it lives in /tmp (Vercel) — a real
  // DATABASE_URL elsewhere (local dev, Postgres) is left untouched.
  if (!dbPath.startsWith('/tmp/')) return;
  process.env.DATABASE_URL = `file:${dbPath}`;
  if (fs.existsSync(dbPath) && fs.statSync(dbPath).size > 0) return;
  const asset = path.join(__dirname, '..', 'server', 'prisma', 'demo.db.gz.base64');
  const gz = Buffer.from(fs.readFileSync(asset, 'utf8'), 'base64');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.writeFileSync(dbPath, zlib.gunzipSync(gz));
  // eslint-disable-next-line no-console
  console.log(`[vercel] Seeded demo database restored to ${dbPath}`);
}

ensureDemoDatabase();

module.exports = require('../server/server');

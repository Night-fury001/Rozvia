const DEMO_EMAILS = new Set(['admin@jobportal.dev', 'recruiter@demo.dev', 'system@rozvia.invalid']);
function isDemoAccountBlocked(email) {
  const productionLike = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  return productionLike && process.env.ALLOW_DEMO_LOGIN !== 'true' && DEMO_EMAILS.has(String(email || '').toLowerCase());
}
module.exports = { DEMO_EMAILS, isDemoAccountBlocked };

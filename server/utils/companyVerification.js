/** Anti-impersonation checks for employer companies. */
const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com', 'yahoo.com', 'yahoo.in', 'hotmail.com', 'outlook.com',
  'live.com', 'icloud.com', 'proton.me', 'protonmail.com', 'aol.com',
  'rediffmail.com', 'ymail.com', 'mail.com', 'gmx.com', 'zoho.com',
]);
const LEGAL_WORDS = /\b(pvt|private|ltd|limited|llp|inc|corp|corporation|company|co|technologies|technology|solutions|software|india|global|group|holdings)\b/g;

function normalizeCompanyName(name) {
  return String(name || '').toLowerCase().replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(LEGAL_WORDS, ' ')
    .replace(/\s+/g, '').trim();
}
function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}
function isNearDuplicate(a, b) {
  const x = normalizeCompanyName(a); const y = normalizeCompanyName(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x))) return true;
  const dist = levenshtein(x, y);
  return 1 - dist / Math.max(x.length, y.length) >= 0.85;
}
const domainOfEmail = (email) => (String(email || '').split('@')[1] || '').toLowerCase() || null;
function domainOfWebsite(website) {
  if (!website) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`);
    return u.hostname.replace(/^www\./, '').toLowerCase();
  } catch { return null; }
}
async function websiteReachable(website) {
  if (!website) return null;
  const url = /^https?:\/\//i.test(website) ? website : `https://${website}`;
  for (const method of ['HEAD', 'GET']) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    try {
      const res = await fetch(url, { method, redirect: 'follow', signal: ctrl.signal, headers: { 'User-Agent': 'Rozvia/1.0 (+https://rozvia.vercel.app) link-check' } });
      if (res.body && res.body.cancel) { try { await res.body.cancel(); } catch { /* ignore */ } }
      if (res.status >= 200 && res.status < 400) return true;
      if (method === 'GET') return res.status === 404 || res.status === 410 ? false : null;
    } catch { if (method === 'GET') return null; } finally { clearTimeout(t); }
  }
  return null;
}
/** Compute stored verification checks for a company submission. */
async function companyChecks({ name, website, email }) {
  const emailDomain = domainOfEmail(email);
  const websiteDomain = domainOfWebsite(website);
  const freeEmail = emailDomain ? FREE_EMAIL_DOMAINS.has(emailDomain) : false;
  const domainMatch = Boolean(emailDomain && websiteDomain && !freeEmail &&
    (emailDomain === websiteDomain || emailDomain.endsWith(`.${websiteDomain}`) || websiteDomain.endsWith(`.${emailDomain}`)));
  const reachable = await websiteReachable(website);
  const flags = [];
  if (freeEmail) flags.push('Free email address (not a company domain)');
  if (!website) flags.push('No company website provided');
  else if (!domainMatch) flags.push('Work email domain does not match website domain');
  if (reachable === false) flags.push('Company website not reachable');
  return {
    normalizedName: normalizeCompanyName(name),
    emailDomain, websiteDomain, domainMatch, freeEmail,
    websiteReachable: reachable,
    impersonationFlags: flags.length ? flags.join('; ') : null,
  };
}
module.exports = { normalizeCompanyName, isNearDuplicate, domainOfEmail, domainOfWebsite, companyChecks, FREE_EMAIL_DOMAINS };

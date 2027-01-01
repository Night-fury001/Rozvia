/**
 * Job authenticity checks. Verification here means: approved source +
 * reachable apply link + no scam-pattern flags. It is NOT a guarantee
 * that a job/employer is genuine — UI copy says so.
 */
const APPROVED_SOURCES = ['Himalayas', 'Jobicy', 'Remote OK', 'Remotive'];
const isApprovedSource = (name) =>
  Boolean(name) && (APPROVED_SOURCES.includes(name) || / Careers$/.test(name));
const isCompanyCareers = (name) => Boolean(name) && / Careers$/.test(name);

const SCAM_PATTERNS = [
  [/\b(registration|processing|training|security|refundable)\s+(fee|deposit|charge)\b/i, 'asks for a fee/deposit'],
  [/\b(pay|payment|deposit|transfer)\b[^.]{0,40}\b(to apply|for (the )?job|before (joining|interview)|upfront)\b/i, 'asks for payment to apply'],
  [/\bwhatsapp\s*(only|number|us|me)?\b[^.]{0,30}\b(apply|job|contact)\b/i, 'WhatsApp-only application'],
  [/\b(apply|contact|message)\b[^.]{0,30}\b(telegram|whatsapp)\b/i, 'chat-app-only application'],
  [/\b(earn|make)\s+\$?\d{3,}\s*(per|\/)\s*(day|hour)\b[^.]{0,40}\b(no experience|easy|guaranteed)\b/i, 'unrealistic earnings claim'],
];

function assessJob(j) {
  const flags = [];
  const text = `${j.title || ''}\n${j.description || ''}`;
  for (const [re, label] of SCAM_PATTERNS) {
    if (re.test(text) && !/\b(no|never|not|free of)\b[^.]{0,20}(fee|deposit|charge|payment)\b/i.test(text)) {
      flags.push(label);
    }
  }
  if (!j.company || !String(j.company).trim()) flags.push('missing company');
  const descLen = String(j.description || '').trim().length;
  const softFlags = [];
  if (descLen < 80) softFlags.push('very short description');
  const min = j.salaryMin ? Number(j.salaryMin) : null;
  const max = j.salaryMax ? Number(j.salaryMax) : null;
  if ((min && max && min > max) || (max && max > 2000000)) softFlags.push('unrealistic salary');
  return { flags, softFlags };
}

/** Reachability of the original apply URL. Login walls / bot blocks are
 *  'unknown', never a failure. Only 404/410 count as dead. */
async function checkApplyUrl(url) {
  for (const method of ['HEAD', 'GET']) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    try {
      const res = await fetch(url, {
        method, redirect: 'follow', signal: ctrl.signal,
        headers: { 'User-Agent': 'Rozvia/1.0 (+https://rozvia.vercel.app) link-check' },
      });
      if (res.body && res.body.cancel) { try { await res.body.cancel(); } catch { /* ignore */ } }
      if (res.status >= 200 && res.status < 400) return 'reachable';
      if (res.status === 404 || res.status === 410) return 'dead';
      if (method === 'GET') return 'unknown'; // 401/403/405/429/5xx: cannot confirm
    } catch {
      if (method === 'GET') return 'unknown';
    } finally { clearTimeout(t); }
  }
  return 'unknown';
}

module.exports = { APPROVED_SOURCES, isApprovedSource, isCompanyCareers, assessJob, checkApplyUrl };

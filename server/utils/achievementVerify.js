const crypto = require('crypto');

const CERT_WORDS = ['certificate', 'certified', 'award', 'winner', 'achievement', 'participation', 'hackathon', 'competition', 'successfully', 'presented to', 'this is to certify'];

function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }

function nameMatches(text, fullName) {
  const t = norm(text); const parts = norm(fullName).split(' ').filter((p) => p.length > 2);
  if (!parts.length || !t) return false;
  // Full name, or at least first+last present
  if (t.includes(norm(fullName))) return true;
  return parts.filter((p) => t.includes(p)).length >= Math.min(2, parts.length);
}

function orgMatches(text, organization) {
  const t = norm(text); const o = norm(organization);
  if (!o || !t) return false;
  if (t.includes(o)) return true;
  const words = o.split(' ').filter((w) => w.length > 3);
  return words.length > 0 && words.filter((w) => t.includes(w)).length >= Math.ceil(words.length * 0.6);
}

/**
 * Confidence score 0-100. Honest limits: text matching only — a forged
 * certificate with the right words can pass; image proofs without OCR
 * cannot be text-checked and go to a human verifier.
 */
function scoreProof({ text, candidateName, organization, date, proofUrlReachable, credentialId, duplicate }) {
  const t = norm(text);
  const breakdown = {};
  breakdown.name = text && nameMatches(text, candidateName) ? 35 : 0;
  breakdown.organization = text && orgMatches(text, organization) ? 30 : 0;
  const certHits = CERT_WORDS.filter((w) => t.includes(w)).length;
  breakdown.certificateKeywords = certHits >= 2 ? 15 : certHits === 1 ? 8 : 0;
  let dateHit = false;
  if (date && t) {
    const d = new Date(date);
    dateHit = t.includes(String(d.getFullYear())) && (t.includes(String(d.getDate())) || t.includes(d.toLocaleString('en', { month: 'long' }).toLowerCase()));
  }
  breakdown.date = dateHit ? 10 : 0;
  breakdown.proofLink = proofUrlReachable || credentialId ? 10 : 0;
  let score = Object.values(breakdown).reduce((a, b) => a + b, 0);
  if (duplicate) score = Math.min(score, 40);
  const autoVerify = score >= 85 && breakdown.name > 0 && breakdown.organization > 0 && !duplicate;
  return { score, breakdown, autoVerify, duplicate: Boolean(duplicate) };
}

async function extractProofText(proofData, proofMime) {
  if (!proofData) return { text: null, note: 'No file uploaded.' };
  if (proofMime === 'application/pdf') {
    try {
      const pdfParse = require('pdf-parse');
      const data = await pdfParse(Buffer.from(proofData, 'base64'));
      const text = (data.text || '').trim().slice(0, 8000);
      return { text: text || null, note: text ? 'Text extracted from PDF.' : 'PDF has no text layer (scanned image) — human check needed.' };
    } catch { return { text: null, note: 'Could not read PDF text — human check needed.' }; }
  }
  if (String(proofMime || '').startsWith('image/')) {
    return { text: null, note: 'Image proof: OCR not available, human verifier will check the image.' };
  }
  return { text: null, note: 'Unsupported proof type for auto-check.' };
}

async function checkUrlReachable(url) {
  if (!url) return false;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(url, { method: 'GET', redirect: 'follow', signal: ctrl.signal, headers: { 'User-Agent': 'Rozvia-Verifier' } });
    clearTimeout(timer);
    return res.status >= 200 && res.status < 400;
  } catch { return false; }
}

function proofHash(proofData, proofUrl, credentialId) {
  const src = proofData || proofUrl || credentialId;
  if (!src) return null;
  return crypto.createHash('sha256').update(String(src)).digest('hex');
}

module.exports = { scoreProof, extractProofText, checkUrlReachable, proofHash, nameMatches, orgMatches };

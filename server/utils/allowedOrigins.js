/**
 * Strict origin allowlist for Rozvia's production domains.
 * Primary: https://rozvia.vercel.app
 * Legacy (kept working): https://talentmatch-ai-khaki.vercel.app
 * Request Host / X-Forwarded-Host is only ever matched against this
 * fixed map — arbitrary host headers are never reflected into OAuth
 * redirect URIs, post-login redirects, or CORS.
 */
const HOST_TO_ORIGIN = new Map([
  ['rozvia.vercel.app', 'https://rozvia.vercel.app'],
  ['talentmatch-ai-khaki.vercel.app', 'https://talentmatch-ai-khaki.vercel.app'],
  ['localhost:5000', 'http://localhost:5000'],
  ['127.0.0.1:5000', 'http://127.0.0.1:5000'],
]);

const BUILT_IN_ORIGINS = [
  'https://rozvia.vercel.app',
  'https://talentmatch-ai-khaki.vercel.app',
  'http://localhost:5000',
  'http://localhost:5173',
];

function envOrigins() {
  return (process.env.CLIENT_URL || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

/** All origins allowed for CORS: built-ins + CLIENT_URL list. */
function allowedOrigins() {
  return [...new Set([...BUILT_IN_ORIGINS, ...envOrigins()])];
}

/** Primary site origin for email links: first CLIENT_URL entry, else primary domain. */
function primaryClientUrl() {
  const [first] = envOrigins();
  if (first) return first;
  return process.env.VERCEL || process.env.NODE_ENV === 'production'
    ? 'https://rozvia.vercel.app'
    : 'http://localhost:5173';
}

/**
 * Origin of the current request IF its host is on the strict allowlist,
 * otherwise null. Never trusts an arbitrary Host header.
 */
function requestOrigin(req) {
  const forwarded = req.headers?.['x-forwarded-host'];
  const host = String(
    (Array.isArray(forwarded) ? forwarded[0] : forwarded) || req.headers?.host || ''
  )
    .split(',')[0]
    .trim()
    .toLowerCase();
  return HOST_TO_ORIGIN.get(host) || null;
}

/** Where to send the browser after OAuth: same allowlisted domain it started on. */
function clientUrlForRequest(req) {
  return requestOrigin(req) || primaryClientUrl();
}

/**
 * Google OAuth redirect_uri for this request. Derived from the
 * allowlisted request host so both production domains work; falls back
 * to GOOGLE_REDIRECT_URI env, then the primary domain callback.
 * Every value returned must be registered in Google Cloud Console.
 */
function googleRedirectUri(req) {
  const origin = requestOrigin(req);
  if (origin) return `${origin}/api/auth/google/callback`;
  if (process.env.GOOGLE_REDIRECT_URI) return process.env.GOOGLE_REDIRECT_URI;
  return 'https://rozvia.vercel.app/api/auth/google/callback';
}

module.exports = {
  allowedOrigins,
  primaryClientUrl,
  requestOrigin,
  clientUrlForRequest,
  googleRedirectUri,
};

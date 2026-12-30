import { AlertTriangle, RotateCcw } from 'lucide-react';
import Button from '../../components/ui/Button';

/** Shared building blocks for the public marketing pages. */

export function PageHero({ eyebrow, title, subtitle, children }) {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full opacity-50"
        style={{ background: 'radial-gradient(circle, #f5d0a8 0%, transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 top-10 h-56 w-56 rounded-full opacity-40"
        style={{ background: 'radial-gradient(circle, #d4e4d4 0%, transparent 70%)' }}
      />
      <div className="relative mx-auto w-full max-w-6xl px-4 pb-8 pt-12 sm:px-6 sm:pt-16">
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rust-500">{eyebrow}</p>
        )}
        <h1 className="mt-2 max-w-2xl font-display text-3xl font-bold leading-tight text-ink-900 sm:text-4xl">
          {title}
        </h1>
        {subtitle && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-500 sm:text-base">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}

export function PageBody({ children, className = '' }) {
  return <div className={`mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 ${className}`}>{children}</div>;
}

export function ErrorPanel({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div className="surface flex flex-col items-center px-6 py-14 text-center" role="alert">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-3xl bg-rust-50 text-rust-500">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h2 className="text-lg font-semibold text-ink-900">{title}</h2>
      {message && <p className="mt-1.5 max-w-md text-sm text-ink-500">{message}</p>}
      {onRetry && (
        <Button className="mt-5" variant="secondary" icon={RotateCcw} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Normalise a value that may be an array, a comma/newline string, or missing. */
export function toList(value) {
  if (Array.isArray(value)) return value.map((v) => (typeof v === 'string' ? v : v?.name)).filter(Boolean);
  if (typeof value === 'string') {
    return value.split(/[\n,;•·]/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

/** Split a plain-text body into paragraphs. */
export function toParagraphs(body) {
  if (!body || typeof body !== 'string') return [];
  return body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

export function companyLogo(company) {
  return company?.logo || company?.logoUrl || null;
}

export function companyLocation(company) {
  const loc = company?.headquarters || company?.location;
  if (!loc) return null;
  if (typeof loc === 'string') return loc;
  return [loc.city, loc.state, loc.country].filter(Boolean).join(', ') || null;
}

export function companyOpenJobs(company) {
  if (typeof company?.openJobs === 'number') return company.openJobs;
  if (Array.isArray(company?.openJobsList)) return company.openJobsList.length;
  if (typeof company?._count?.jobs === 'number') return company._count.jobs;
  return null;
}

export function categoryOpenJobs(category) {
  if (typeof category?.openJobs === 'number') return category.openJobs;
  if (typeof category?.jobCount === 'number') return category.jobCount;
  if (typeof category?._count?.jobs === 'number') return category._count.jobs;
  return 0;
}

/** Only render website links that are plain http(s) URLs. */
export function safeExternalUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const candidate = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

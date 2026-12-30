import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, Briefcase, Building2, CalendarDays, CheckCircle2, Clock,
  ExternalLink, Flag, Gift, Heart, MapPin, Users, Wrench,
} from 'lucide-react';
import { publicService } from '../../services/publicService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { formatLocation, formatRelativeTime, formatSalaryRange } from '../../utils/formatters';
import { JOB_TYPE_LABELS, WORK_MODE_LABELS } from '../../utils/constants';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonCard } from '../../components/ui/Skeleton';
import {
  PageBody, ErrorPanel, toList, toParagraphs,
  companyLogo, companyLocation, safeExternalUrl,
} from './_shared';

function Section({ icon: Icon, title, children }) {
  return (
    <section className="surface p-6">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          <Icon className="h-4 w-4" />
        </span>
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function ChipList({ items }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li key={item}>
          <Badge variant="brand">{item}</Badge>
        </li>
      ))}
    </ul>
  );
}

export default function CompanyProfilePage() {
  const { slug } = useParams();
  const [company, setCompany] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);

  const fetchCompany = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const data = await publicService.getCompanyBySlug(slug);
      setCompany(data?.company || null);
      if (!data?.company) setNotFound(true);
    } catch (err) {
      if (err?.response?.status === 404) setNotFound(true);
      else setError(getErrorMessage(err, 'We could not load this company right now.'));
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    fetchCompany();
  }, [fetchCompany]);

  if (isLoading) {
    return (
      <PageBody className="pt-12">
        <div className="space-y-4" aria-busy="true">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </PageBody>
    );
  }

  if (notFound) {
    return (
      <PageBody className="pt-12">
        <div className="surface">
          <EmptyState
            icon={Building2}
            title="Company not found"
            description="This company may not be listed publicly, or the link may be out of date."
            action={
              <Link to="/companies">
                <Button variant="secondary" icon={ArrowLeft}>Browse all companies</Button>
              </Link>
            }
          />
        </div>
      </PageBody>
    );
  }

  if (error || !company) {
    return (
      <PageBody className="pt-12">
        <ErrorPanel message={error || 'We could not load this company right now.'} onRetry={fetchCompany} />
      </PageBody>
    );
  }

  const website = safeExternalUrl(company.website);
  const location = companyLocation(company);
  const openJobs = Array.isArray(company.openJobsList) ? company.openJobsList : [];
  const socialLinks = (() => {
    try {
      const parsed = typeof company.socialLinks === 'string'
        ? JSON.parse(company.socialLinks)
        : company.socialLinks;
      if (!parsed || typeof parsed !== 'object') return [];
      return Object.entries(parsed)
        .map(([label, url]) => ({ label, url: safeExternalUrl(url) }))
        .filter((link) => link.url);
    } catch {
      return [];
    }
  })();
  const culture = toParagraphs(typeof company.culture === 'string' ? company.culture : '');
  const techStack = toList(company.techStack || company.technologies || company.tech);
  const perks = toList(company.perks || company.benefits);
  const about = toParagraphs(company.description || '');

  const facts = [
    company.industry && { icon: Building2, label: 'Industry', value: company.industry },
    company.size && { icon: Users, label: 'Company size', value: `${company.size} people` },
    location && { icon: MapPin, label: 'Headquarters', value: location },
    company.foundedYear && { icon: CalendarDays, label: 'Founded', value: String(company.foundedYear) },
    { icon: Briefcase, label: 'Open roles', value: String(openJobs.length) },
  ].filter(Boolean);

  return (
    <PageBody className="pt-8 sm:pt-12">
      <Link to="/companies" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> All companies
      </Link>

      {/* Header */}
      <header className="surface relative mt-4 overflow-hidden p-6 sm:p-8">
        {company.banner && (
          <img
            src={company.banner}
            alt=""
            className="absolute inset-x-0 top-0 h-24 w-full object-cover opacity-90 sm:h-28"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-50"
          style={{ background: 'radial-gradient(circle, #f5d0a8 0%, transparent 70%)' }}
        />
        <div className={`relative flex flex-col gap-5 sm:flex-row sm:items-start ${company.banner ? 'pt-20 sm:pt-24' : ''}`}>
          <Avatar src={companyLogo(company)} name={company.name} size="xl" className="rounded-3xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-bold text-ink-900">{company.name}</h1>
              {company.verifiedByAdmin && (
                <Badge variant="emerald">
                  <CheckCircle2 className="h-3 w-3" /> Verified employer
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-ink-500">
              {[company.industry, location].filter(Boolean).join(' · ') || 'Employer on TalentMatch AI'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href="#open-roles">
                <Button size="sm" icon={Briefcase}>
                  {openJobs.length} open {openJobs.length === 1 ? 'role' : 'roles'}
                </Button>
              </a>
              {website && (
                <a href={website} target="_blank" rel="noopener noreferrer">
                  <Button size="sm" variant="secondary" icon={ExternalLink}>Visit website</Button>
                </a>
              )}
              <Link to={`/contact?subject=${encodeURIComponent(`About ${company.name}`)}`}>
                <Button size="sm" variant="ghost" icon={Flag}>Report or ask about this company</Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <Section icon={Building2} title={`About ${company.name}`}>
            {about.length > 0 ? (
              about.map((paragraph) => (
                <p key={paragraph.slice(0, 40)} className="mb-3 text-sm leading-relaxed text-ink-600 last:mb-0">
                  {paragraph}
                </p>
              ))
            ) : (
              <p className="text-sm text-ink-500">
                {company.name} hasn&apos;t added a company description yet. Check their open roles below to see
                what they are hiring for.
              </p>
            )}
          </Section>

          {culture.length > 0 && (
            <Section icon={Heart} title="Culture & values">
              {culture.map((paragraph) => (
                <p key={paragraph.slice(0, 40)} className="mb-3 text-sm leading-relaxed text-ink-600 last:mb-0">
                  {paragraph}
                </p>
              ))}
            </Section>
          )}

          {techStack.length > 0 && (
            <Section icon={Wrench} title="Tech stack">
              <ChipList items={techStack} />
            </Section>
          )}

          {perks.length > 0 && (
            <Section icon={Gift} title="Perks & benefits">
              <ul className="grid gap-2 sm:grid-cols-2">
                {perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2 text-sm text-ink-600">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" /> {perk}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <section id="open-roles" className="scroll-mt-24">
            <h2 className="font-display text-xl font-bold text-ink-900">
              Open roles at {company.name}
            </h2>
            {openJobs.length === 0 ? (
              <div className="surface mt-3">
                <EmptyState
                  icon={Briefcase}
                  title="No open roles right now"
                  description={`${company.name} isn't hiring through TalentMatch AI at the moment. Explore similar roles from other employers.`}
                  action={
                    <Link to="/jobs">
                      <Button variant="secondary">Browse all jobs</Button>
                    </Link>
                  }
                />
              </div>
            ) : (
              <ul className="mt-3 space-y-3">
                {openJobs.map((job) => (
                  <li key={job.id || job.slug}>
                    <Link
                      to={`/jobs/${job.slug}`}
                      className="surface group flex flex-col gap-2 p-5 transition-transform hover:-translate-y-0.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <h3 className="font-semibold text-ink-900 group-hover:text-brand-600">{job.title}</h3>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {typeof job.location === 'string' ? job.location : formatLocation(job.location)}
                          </span>
                          {job.createdAt && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" /> {formatRelativeTime(job.createdAt)}
                            </span>
                          )}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {job.jobType && <Badge variant="brand">{JOB_TYPE_LABELS[job.jobType] || job.jobType}</Badge>}
                          {job.workMode && <Badge>{WORK_MODE_LABELS[job.workMode] || job.workMode}</Badge>}
                          {job.category?.name && <Badge>{job.category.name}</Badge>}
                        </div>
                      </div>
                      <p className="shrink-0 text-sm font-medium text-ink-800">
                        {formatSalaryRange(job.salaryMin, job.salaryMax, job.currency)}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="surface p-6">
            <h2 className="font-display text-base font-bold text-ink-900">Company facts</h2>
            <dl className="mt-4 space-y-3">
              {facts.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cream-100 text-ink-500">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-xs text-ink-400">{label}</dt>
                    <dd className="truncate text-sm font-medium text-ink-800">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
            {website && (
              <a
                href={website}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline"
              >
                {website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {socialLinks.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {socialLinks.map(({ label, url }) => (
                  <li key={label}>
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      <Badge className="capitalize hover:border-brand-300 hover:text-brand-700">
                        {label} <ExternalLink className="h-3 w-3" />
                      </Badge>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-3xl border border-brand-200 bg-brand-50 p-6">
            <h2 className="font-display text-base font-bold text-brand-800">Want a role like these?</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-brand-700">
              Create a free profile and TalentMatch AI will score every open role against your skills.
            </p>
            <Link to="/register" className="mt-4 block">
              <Button className="w-full">Create free account</Button>
            </Link>
          </section>
        </aside>
      </div>
    </PageBody>
  );
}

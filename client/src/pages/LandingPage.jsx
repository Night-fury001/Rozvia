import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, LayoutDashboard, UserRound, Bookmark, Briefcase, Building2,
  Shapes, Wallet, ChevronRight, Sparkles, CalendarClock, Info, MapPin, UserSearch, Building,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { jobService } from '../services/jobService';
import { publicService } from '../services/publicService';
import JobCard from '../components/JobCard';
import Avatar from '../components/ui/Avatar';
import RozviaLogo from '../components/TalentMatchLogo';
import { formatSalaryRange, getInitials } from '../utils/formatters';
import { categoryOpenJobs, companyLogo, companyLocation, companyOpenJobs } from './public/_shared';

/**
 * Landing page as a professional-network home feed:
 * left identity card · centre search + featured jobs feed · right sidebar
 * (top companies, salary insights, explore links). Every section loads
 * independently and degrades gracefully — the page renders even if an
 * API call fails. No invented platform statistics.
 */

const ROLE_LABELS = { CLIENT: 'Job seeker', RECRUITER: 'Recruiter', ADMIN: 'Admin' };

function dashboardPath(role) {
  if (role === 'RECRUITER') return '/recruiter/dashboard';
  if (role === 'ADMIN') return '/admin/dashboard';
  return '/candidate/dashboard';
}

function IdentityCard() {
  const { user, isAuthenticated, role } = useAuth();
  const profile = user?.jobSeekerProfile || user?.recruiterProfile || null;
  const name = profile?.fullName || user?.fullName || user?.email || '';
  const headline = profile?.headline || ROLE_LABELS[role] || '';

  const quickLinks = isAuthenticated
    ? [
        { to: dashboardPath(role), label: 'Your dashboard', icon: LayoutDashboard },
        ...(role === 'CLIENT'
          ? [
              { to: '/candidate/profile', label: 'Your profile', icon: UserRound },
              { to: '/candidate/saved-jobs', label: 'Saved jobs', icon: Bookmark },
              { to: '/candidate/applications', label: 'Your applications', icon: Briefcase },
            ]
          : role === 'RECRUITER'
            ? [{ to: '/recruiter/company-profile', label: 'Company profile', icon: Building2 }]
            : []),
      ]
    : [
        { to: '/jobs', label: 'Browse open jobs', icon: Briefcase },
        { to: '/companies', label: 'Explore companies', icon: Building2 },
        { to: '/categories', label: 'Job categories', icon: Shapes },
        { to: '/salaries', label: 'Salary insights', icon: Wallet },
      ];

  return (
    <section className="surface overflow-hidden rounded-2xl" aria-label={isAuthenticated ? 'Your profile' : 'Join Rozvia'}>
      {/* Cover strip with overlapping avatar */}
      <div className="h-14 bg-gradient-to-r from-brand-800 via-brand-600 to-brand-500" aria-hidden="true" />
      <div className="px-4 pb-4">
        <div className="-mt-8 mb-2 flex justify-center">
          {isAuthenticated ? (
            <Avatar src={profile?.avatarUrl} name={name} size="lg" className="ring-4 ring-white" />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#fffaf0] ring-4 ring-white">
              <RozviaLogo className="h-10 w-10" />
            </span>
          )}
        </div>

        {isAuthenticated ? (
          <div className="text-center">
            <h2 className="truncate text-base font-bold text-ink-900">{name}</h2>
            {headline && <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-500">{headline}</p>}
          </div>
        ) : (
          <div className="text-center">
            <h2 className="text-base font-bold text-ink-900">Welcome to Rozvia</h2>
            <p className="mt-0.5 text-xs font-semibold text-brand-700">Find work that fits you.</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-500">
              Build a profile once and see how well every open role matches your skills.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <Link
                to="/register"
                className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-ring"
              >
                Join now
              </Link>
              <Link
                to="/login"
                className="rounded-full border border-brand-600 px-4 py-2 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-ring"
              >
                Sign in
              </Link>
            </div>
          </div>
        )}

        <nav className="mt-4 border-t border-ink-100 pt-2" aria-label="Quick links">
          <ul>
            {quickLinks.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="flex items-center gap-2.5 rounded-md px-2 py-2 text-sm font-medium text-ink-700 transition-colors hover:bg-cream-50 hover:text-brand-700"
                >
                  <Icon className="h-4 w-4 shrink-0 text-ink-400" />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-300" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}

function SearchHeroCard({ categories }) {
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuth();
  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('');
  const [categoryId, setCategoryId] = useState('');

  const onSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('keyword', keyword.trim());
    if (location.trim()) params.set('location', location.trim());
    if (categoryId) params.set('categoryId', categoryId);
    navigate(`/jobs${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const hiringTo = !isAuthenticated
    ? '/register?role=RECRUITER'
    : role === 'RECRUITER'
      ? '/recruiter/jobs/new'
      : '/register?role=RECRUITER';

  return (
    <section className="surface relative overflow-hidden rounded-3xl p-5 sm:p-7" aria-label="Search jobs">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-peach-200/60 blur-2xl" />
      <p className="relative text-xs font-bold uppercase tracking-[0.14em] text-rust-500">Rozvia · Human connections</p>
      <h1 className="relative mt-2 font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
        Your journey to the perfect fit starts here.
      </h1>
      <p className="relative mt-2 text-sm leading-relaxed text-ink-500 sm:text-base">
        Where human connections meet intelligent insights. Search by role and city, compare verified companies, and see an honest match score for every job against your profile.
      </p>
      <form onSubmit={onSubmit} className="relative mt-5 flex flex-col gap-2.5 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Job title, company, or keyword"
            aria-label="Search by job title, company, or keyword"
            className="min-h-[48px] w-full rounded-full border border-ink-200 bg-[#fffaf0] py-3 pl-10 pr-4 text-base text-ink-900 placeholder:text-ink-400 hover:border-ink-300 focus-ring sm:text-sm"
          />
        </div>
        <div className="relative min-w-0 flex-1 sm:max-w-[190px]">
          <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="City or location"
            aria-label="Search by city or location"
            className="min-h-[48px] w-full rounded-full border border-ink-200 bg-[#fffaf0] py-3 pl-10 pr-4 text-base text-ink-900 placeholder:text-ink-400 hover:border-ink-300 focus-ring sm:text-sm"
          />
        </div>
        {categories.length > 0 && (
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Job category"
            className="min-h-[48px] w-full rounded-full border border-ink-200 bg-[#fffaf0] px-4 py-3 text-sm text-ink-700 hover:border-ink-300 focus-ring sm:w-44"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}
        <button
          type="submit"
          className="min-h-[48px] shrink-0 rounded-full bg-brand-600 px-7 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-ring"
        >
          Search jobs
        </button>
      </form>
      <div aria-hidden="true" className="relative mt-5 flex items-center">
        {['AR','SK','MP','JT','NS'].map((ini,i)=>(
          <span key={ini} className={`flex h-10 w-10 items-center justify-center rounded-full text-[11px] font-bold ring-4 ring-[#fffaf0] ${i%2?'bg-rust-200 text-rust-600':'bg-brand-200 text-brand-800'} ${i?'-ml-2.5':''}`}>{ini}</span>
        ))}
        <span className="ml-3 h-px flex-1 bg-ink-300/50" />
        <span className="ml-3 hidden rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700 sm:inline">Match cards, honest scores</span>
      </div>
      <div className="relative mt-4 grid gap-3 sm:grid-cols-2">
        <Link
          to="/jobs"
          className="group flex min-h-[64px] items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-left transition-colors hover:border-brand-300 hover:bg-brand-100 focus-ring"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
            <UserSearch className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold text-ink-900">I&apos;m looking for a job</span>
            <span className="block text-xs text-ink-500">Browse open roles and see your match</span>
          </span>
          <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-brand-600" />
        </Link>
        <Link
          to={hiringTo}
          className="group flex min-h-[64px] items-center gap-3 rounded-2xl border border-rust-200 bg-rust-50 px-4 py-3 text-left transition-colors hover:border-rust-300 hover:bg-rust-100 focus-ring"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rust-500 text-white">
            <Building className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold text-ink-900">I&apos;m hiring</span>
            <span className="block text-xs text-ink-500">Post a role and review matched candidates</span>
          </span>
          <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-rust-500" />
        </Link>
      </div>
    </section>
  );
}

function FeaturedJobs({ jobs, isLoading, error }) {
  return (
    <section aria-label="Featured jobs">
      <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-base font-bold text-ink-900">Featured jobs</h2>
        <Link to="/jobs" className="shrink-0 text-sm font-semibold text-brand-600 hover:underline">
          See all jobs
        </Link>
      </div>
      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="surface rounded-2xl p-5">
              <div className="skeleton h-4 w-2/3" />
              <div className="skeleton mt-2.5 h-3.5 w-1/3" />
              <div className="skeleton mt-4 h-3.5 w-1/2" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="surface rounded-2xl p-5 text-sm text-ink-500">
          We couldn&apos;t load featured jobs right now.{' '}
          <Link to="/jobs" className="font-semibold text-brand-600 hover:underline">Browse all open jobs</Link>{' '}
          instead.
        </div>
      ) : jobs.length === 0 ? (
        <div className="surface rounded-2xl p-5 text-sm text-ink-500">
          No open roles are listed yet. Check back soon, or{' '}
          <Link to="/companies" className="font-semibold text-brand-600 hover:underline">explore companies</Link>{' '}
          hiring on Rozvia.
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job, i) => (
            <JobCard key={job.id || job.slug} job={job} index={i} showMatchHint={false} />
          ))}
        </div>
      )}
    </section>
  );
}

function CategoriesCard({ categories }) {
  if (categories.length === 0) return null;
  return (
    <section className="surface rounded-2xl p-5" aria-label="Browse by category">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-bold text-ink-900">Browse by category</h2>
        <Link to="/categories" className="shrink-0 text-sm font-semibold text-brand-600 hover:underline">
          All categories
        </Link>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {categories.slice(0, 12).map((category) => {
          const open = categoryOpenJobs(category);
          return (
            <Link
              key={category.id}
              to={`/jobs?categoryId=${encodeURIComponent(category.id)}`}
              className="rounded-full border border-ink-200 bg-[#fffaf0] px-3.5 py-1.5 text-sm font-medium text-ink-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
            >
              {category.name}
              {open > 0 && <span className="ml-1.5 text-xs text-ink-400">{open}</span>}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function TopCompaniesCard({ companies, isLoading }) {
  return (
    <section className="surface rounded-2xl p-5" aria-label="Companies hiring">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-bold text-ink-900">Companies hiring</h2>
        <Link to="/companies" className="shrink-0 text-sm font-semibold text-brand-600 hover:underline">
          See all
        </Link>
      </div>
      {isLoading ? (
        <div className="mt-4 space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="skeleton h-10 w-10 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1">
                <div className="skeleton h-3.5 w-2/3" />
                <div className="skeleton mt-1.5 h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : companies.length === 0 ? (
        <p className="mt-3 text-sm leading-relaxed text-ink-500">
          Verified employers will appear here as they start hiring.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-ink-100">
          {companies.map((company) => {
            const openJobs = companyOpenJobs(company);
            const location = companyLocation(company);
            const logo = companyLogo(company);
            return (
              <li key={company.id || company.slug}>
                <Link to={`/companies/${company.slug}`} className="group flex items-center gap-3 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-ink-200 bg-brand-50 text-xs font-bold text-brand-700">
                    {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : getInitials(company.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink-900 group-hover:text-brand-600 group-hover:underline">
                      {company.name}
                    </span>
                    <span className="block truncate text-xs text-ink-500">
                      {[company.industry, location].filter(Boolean).join(' · ') || 'Employer on Rozvia'}
                    </span>
                  </span>
                  {openJobs !== null && openJobs > 0 && (
                    <span className="shrink-0 text-xs font-medium text-ink-500">
                      {openJobs} open {openJobs === 1 ? 'job' : 'jobs'}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function SalaryInsightsCard({ salaries, isLoading }) {
  const rows = salaries
    .map((row) => ({
      name: typeof row.category === 'string' ? row.category : row.category?.name || row.categoryName,
      min: row.avgMin ?? row.min,
      max: row.avgMax ?? row.max,
      currency: row.currency,
    }))
    .filter((row) => row.name && (row.min || row.max))
    .slice(0, 4);

  if (!isLoading && rows.length === 0) return null;

  return (
    <section className="surface rounded-2xl p-5" aria-label="Salary insights">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-bold text-ink-900">Salary insights</h2>
        <Link to="/salaries" className="shrink-0 text-sm font-semibold text-brand-600 hover:underline">
          Explore
        </Link>
      </div>
      {isLoading ? (
        <div className="mt-4 space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-3.5 w-full" />
          ))}
        </div>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-ink-100">
            {rows.map((row) => (
              <li key={row.name} className="flex items-baseline justify-between gap-3 py-2.5">
                <span className="min-w-0 truncate text-sm text-ink-700">{row.name}</span>
                <span className="shrink-0 text-sm font-semibold text-ink-900">
                  {formatSalaryRange(row.min, row.max, row.currency)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs leading-relaxed text-ink-400">
            Typical bands from open listings that disclose pay.
          </p>
        </>
      )}
    </section>
  );
}

function ExploreCard() {
  const links = [
    { to: '/jobs', label: 'Open jobs', icon: Briefcase },
    { to: '/companies', label: 'Companies', icon: Building2 },
    { to: '/categories', label: 'Categories', icon: Shapes },
    { to: '/salaries', label: 'Salary explorer', icon: Wallet },
    { to: '/about', label: 'About Rozvia', icon: Info },
  ];
  return (
    <section className="surface rounded-2xl p-5" aria-label="Explore Rozvia">
      <h2 className="text-base font-bold text-ink-900">Explore</h2>
      <ul className="mt-2">
        {links.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <Link
              to={to}
              className="flex items-center gap-2.5 rounded-md px-2 py-2 text-sm font-medium text-ink-700 transition-colors hover:bg-cream-50 hover:text-brand-700"
            >
              <Icon className="h-4 w-4 shrink-0 text-ink-400" />
              <span className="min-w-0 flex-1 truncate">{label}</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-300" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function LandingPage() {
  const [jobs, setJobs] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [companiesLoading, setCompaniesLoading] = useState(true);
  const [categories, setCategories] = useState([]);
  const [salaries, setSalaries] = useState([]);
  const [salariesLoading, setSalariesLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    jobService
      .searchJobs({ limit: 6 })
      .then((data) => {
        if (!cancelled) setJobs(Array.isArray(data?.jobs) ? data.jobs : []);
      })
      .catch(() => {
        if (!cancelled) setJobsError(true);
      })
      .finally(() => {
        if (!cancelled) setJobsLoading(false);
      });

    publicService
      .getCompanies({ limit: 5 })
      .then((data) => {
        if (!cancelled) setCompanies(Array.isArray(data?.companies) ? data.companies : []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCompaniesLoading(false);
      });

    publicService
      .getCategories()
      .then((data) => {
        if (!cancelled) setCategories(Array.isArray(data?.categories) ? data.categories : []);
      })
      .catch(() => {});

    publicService
      .getSalaries()
      .then((data) => {
        if (!cancelled) setSalaries(Array.isArray(data?.salaries) ? data.salaries : []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSalariesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="bg-cream-50">
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        <div className="grid items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)_300px]">
          {/* Left identity column */}
          <div className="min-w-0 lg:sticky lg:top-20">
            <IdentityCard />
          </div>

          {/* Centre feed */}
          <div className="min-w-0 space-y-5">
            <SearchHeroCard categories={categories} />
            <FeaturedJobs jobs={jobs} isLoading={jobsLoading} error={jobsError} />
            <CategoriesCard categories={categories} />
          </div>

          {/* Right sidebar */}
          <div className="min-w-0 space-y-5 lg:sticky lg:top-20">
            <TopCompaniesCard companies={companies} isLoading={companiesLoading} />
            <SalaryInsightsCard salaries={salaries} isLoading={salariesLoading} />
            <ExploreCard />
          </div>
        </div>

        {/* How it works */}
        <section id="how-it-works" className="mt-10 scroll-mt-24" aria-label="How Rozvia works">
          <h2 className="px-1 text-lg font-bold text-ink-900">How Rozvia works</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: UserRound,
                title: '1. Build your profile',
                body: 'Add your skills, experience and resume — we extract what matters for matching.',
              },
              {
                icon: Sparkles,
                title: '2. Get AI-matched',
                body: 'Every role is scored 0–100 against your profile, with strengths and skill gaps explained.',
              },
              {
                icon: CalendarClock,
                title: '3. Apply and interview',
                body: 'Track applications, save jobs, and get notified when recruiters schedule interviews.',
              },
            ].map(({ icon: Icon, title, body }) => (
              <div key={title} className="surface rounded-2xl p-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-base font-semibold text-ink-900">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{body}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

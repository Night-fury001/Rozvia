import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Search, SlidersHorizontal, Briefcase, ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react';
import { jobService } from '../../services/jobService';
import { taxonomyService } from '../../services/taxonomyService';
import { profileService } from '../../services/profileService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import { useCurrency, CurrencySelector } from '../../context/CurrencyContext';
import JobCard from '../../components/JobCard';
import Drawer from '../../components/ui/Drawer';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import {
  EMPLOYMENT_TYPE_OPTIONS,
  WORK_MODE_OPTIONS,
  EXPERIENCE_LEVEL_OPTIONS,
  JOB_FIELDS,
  JOB_DEGREES,
} from '../../utils/constants';

export default function JobExplorerPage() {
  const { isAuthenticated, role } = useAuth();
  const { meta, rates } = useCurrency();
  const [searchParams] = useSearchParams();
  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const [locations, setLocations] = useState([]);
  const [savingId, setSavingId] = useState(null);
  const [postedWithinDays, setPostedWithinDays] = useState(searchParams.get('postedWithinDays') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sortBy') || 'newest');
  const [verifiedOnly, setVerifiedOnly] = useState(searchParams.get('verifiedOnly') !== 'false');
  const [userSkills, setUserSkills] = useState([]);
  const [hasResume, setHasResume] = useState(false);

  const [keyword, setKeyword] = useState(searchParams.get('keyword') || '');
  const [locationText, setLocationText] = useState(searchParams.get('location') || '');
  const [filters, setFilters] = useState({
    categoryId: searchParams.get('categoryId') || '',
    locationId: searchParams.get('locationId') || '',
    jobType: searchParams.get('jobType') || '',
    workMode: searchParams.get('workMode') || '',
    experienceLevel: searchParams.get('experienceLevel') || '',
    salaryMin: searchParams.get('salaryMin') || '',
    field: searchParams.get('field') || '',
    degree: searchParams.get('degree') || '',
  });
  const [fieldCounts, setFieldCounts] = useState({});

  // Load taxonomy dropdowns once
  useEffect(() => {
    Promise.all([taxonomyService.getCategories(), taxonomyService.getLocations()])
      .then(([catData, locData]) => {
        setCategories(catData.categories);
        setLocations(locData.locations);
      })
      .catch(() => {});
  }, []);

  // Load user's profile skills once (CLIENT only) for local match scoring
  useEffect(() => {
    if (!isAuthenticated || role !== 'CLIENT') return;
    profileService.getProfile()
      .then(({ profile }) => {
        const skillNames = (profile.skills || []).map(us => us.skill?.name || '').filter(Boolean);
        setUserSkills(skillNames);
        setHasResume(Boolean(profile.resumeUrl));
      })
      .catch(() => {});
  }, [isAuthenticated, role]);

  const fetchJobs = useCallback(
    async (page = 1) => {
      setIsLoading(true);
      try {
        const params = { page, limit: 12, sortBy };
        if (postedWithinDays) params.postedWithinDays = postedWithinDays;
        if (verifiedOnly) params.verifiedOnly = 'true';
        if (keyword) params.keyword = keyword;
        if (locationText.trim()) params.location = locationText.trim();
        Object.entries(filters).forEach(([key, value]) => {
          if (!value) return;
          // Salary filter is typed in the selected currency; API compares USD-ish values.
          params[key] = key === 'salaryMin'
            ? Math.round(Number(value) / (rates[meta.currency] || 1))
            : value;
        });
        const data = await jobService.searchJobs(params);
        setJobs(data.jobs);
        if (data.fieldCounts) setFieldCounts(data.fieldCounts);
        setPagination(data.pagination);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Could not load jobs.'));
      } finally {
        setIsLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [keyword, locationText, JSON.stringify(filters), postedWithinDays, sortBy, verifiedOnly]
  );

  useEffect(() => {
    fetchJobs(1);
  }, [fetchJobs]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchJobs(1);
  };

  const applyFilters = () => {
    setFiltersOpen(false);
    fetchJobs(1);
  };

  const clearFilters = () => {
    setFilters({ categoryId: '', locationId: '', jobType: '', workMode: '', experienceLevel: '', salaryMin: '', field: '', degree: '' });
    setLocationText('');
    setKeyword('');
    setPostedWithinDays('');
    setSortBy('newest');
  };

  const handleToggleSave = async (jobId, isSaved) => {
    if (!isAuthenticated) {
      toast.error('Log in as a job seeker to save jobs.');
      return;
    }
    setSavingId(jobId);
    try {
      if (isSaved) {
        await jobService.unsaveJob(jobId);
        toast.success('Removed from saved jobs.');
      } else {
        await jobService.saveJob(jobId);
        toast.success('Job saved.');
      }
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, isSaved: !isSaved } : j)));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  // The same filter controls render in the desktop sidebar card and in the
  // mobile drawer; both are bound to the identical filter state.
  const filterFields = (
    <div className="space-y-4">
      <Select
        label="Category"
        placeholder="Any category"
        options={categories.map((c) => ({ value: c.id, label: c.name }))}
        value={filters.categoryId}
        onChange={(e) => setFilters((f) => ({ ...f, categoryId: e.target.value }))}
      />
      <Select
        label="Location"
        placeholder="Any location"
        options={locations.map((l) => ({ value: l.id, label: [l.city, l.country].filter(Boolean).join(', ') }))}
        value={filters.locationId}
        onChange={(e) => setFilters((f) => ({ ...f, locationId: e.target.value }))}
      />
      <Select
        label="Job type"
        placeholder="Any type"
        options={EMPLOYMENT_TYPE_OPTIONS}
        value={filters.jobType}
        onChange={(e) => setFilters((f) => ({ ...f, jobType: e.target.value }))}
      />
      <Select
        label="Work mode"
        placeholder="Any mode"
        options={WORK_MODE_OPTIONS}
        value={filters.workMode}
        onChange={(e) => setFilters((f) => ({ ...f, workMode: e.target.value }))}
      />
      <Select
        label="Experience level"
        placeholder="Any level"
        options={EXPERIENCE_LEVEL_OPTIONS}
        value={filters.experienceLevel}
        onChange={(e) => setFilters((f) => ({ ...f, experienceLevel: e.target.value }))}
      />
      <Select
        label="Field (all fields, not only tech)"
        placeholder="Any field"
        options={JOB_FIELDS.map((f) => ({ value: f, label: fieldCounts[f] ? `${f} (${fieldCounts[f]})` : f }))}
        value={filters.field}
        onChange={(e) => setFilters((x) => ({ ...x, field: e.target.value }))}
      />
      <Select
        label="My degree"
        placeholder="Any degree"
        options={JOB_DEGREES.map((d) => ({ value: d, label: d }))}
        value={filters.degree}
        onChange={(e) => setFilters((x) => ({ ...x, degree: e.target.value }))}
      />
      <Input
        label={`Minimum salary (${meta.currency})`}
        type="number"
        placeholder="e.g. 80000"
        value={filters.salaryMin}
        onChange={(e) => setFilters((f) => ({ ...f, salaryMin: e.target.value }))}
      />
      <div className="flex gap-3 pt-1">
        <button
          type="button"
          onClick={clearFilters}
          className="flex-1 rounded-full border border-ink-300 bg-[#fffaf0] px-4 py-2 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-50 focus-ring"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={applyFilters}
          className="flex-1 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-ring"
        >
          Apply filters
        </button>
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <div className="surface rounded-2xl px-5 py-5 sm:px-6">
        <h1 className="text-xl font-bold text-ink-900 sm:text-2xl">Explore open roles</h1>
        <p className="mt-1 text-sm text-ink-500">
          {pagination.total} open position{pagination.total === 1 ? '' : 's'} waiting to be found.
        </p>
      </div>

      {/* Profile completion nudge — shown only to authenticated job seekers with incomplete profiles */}
      {isAuthenticated && role === 'CLIENT' && (userSkills.length === 0 || !hasResume) && (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-5 py-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink-900">
              {userSkills.length === 0 && !hasResume
                ? 'Add skills and upload your resume to see accurate match scores'
                : userSkills.length === 0
                ? 'Add skills to your profile to see skill-match scores on each job'
                : 'Upload your resume to unlock AI-powered semantic match scoring'}
            </p>
            <p className="mt-0.5 text-xs text-ink-600">
              Match scores show how well your background fits each role.{' '}
              <Link to="/client/profile" className="font-semibold text-brand-700 underline">Complete your profile →</Link>
            </p>
          </div>
        </div>
      )}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* Left filters card (desktop) */}
        <aside className="surface sticky top-20 hidden rounded-2xl p-5 lg:block" aria-label="Filter jobs">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-ink-900">
            <SlidersHorizontal className="h-4 w-4 text-ink-500" />
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                {activeFilterCount} active
              </span>
            )}
          </h2>
          {filterFields}
        </aside>

        {/* Centre job list */}
        <div className="min-w-0">
          <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-2.5">
            <div className="relative min-w-0 flex-1 basis-56">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Search by title, company, or keyword…"
                aria-label="Search jobs"
                className="min-h-[48px] w-full rounded-full border border-ink-200 bg-[#fffaf0] py-3 pl-10 pr-4 text-base text-ink-900 placeholder:text-ink-400 hover:border-ink-300 focus-ring sm:text-sm"
              />
            </div>
            <input
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              placeholder="City or location"
              aria-label="Search by city or location"
              className="min-h-[48px] w-full min-w-0 flex-1 basis-40 rounded-full border border-ink-200 bg-[#fffaf0] px-4 py-3 text-base text-ink-900 placeholder:text-ink-400 hover:border-ink-300 focus-ring sm:text-sm"
            />
            <button
              type="submit"
              className="min-h-[48px] shrink-0 rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-ring"
            >
              Search
            </button>
            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-full border border-ink-300 bg-[#fffaf0] px-5 py-3 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-50 focus-ring lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters{activeFilterCount > 0 && ` (${activeFilterCount})`}
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Posted date filter">
            {[['', 'All'], ['3', 'Last 3 days'], ['7', 'Last 7 days'], ['14', 'Last 14 days']].map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={postedWithinDays === value}
                onClick={() => setPostedWithinDays(value)}
                className={`min-h-[40px] rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-ring ${postedWithinDays === value ? 'bg-brand-600 text-white' : 'border border-ink-300 bg-[#fffaf0] text-ink-700 hover:bg-ink-50'}`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={verifiedOnly}
              onClick={() => setVerifiedOnly((v) => !v)}
              title="Only jobs from approved sources with a checked apply link and no scam flags. Not a guarantee."
              className={`min-h-[40px] rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-ring ${verifiedOnly ? 'bg-emerald-600 text-white' : 'border border-ink-300 bg-[#fffaf0] text-ink-700 hover:bg-ink-50'}`}
            >
              ✓ Verified only
            </button>
            <CurrencySelector />
            <label className="ml-auto flex items-center gap-2 text-sm text-ink-600">
              Sort
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort jobs"
                className="min-h-[40px] rounded-full border border-ink-300 bg-[#fffaf0] px-3 py-2 text-sm font-semibold text-ink-700 focus-ring"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="salary_high">Salary: high to low</option>
                <option value="salary_low">Salary: low to high</option>
              </select>
            </label>
          </div>

          <div className="mt-5">
            {isLoading ? (
              <SkeletonList count={4} />
            ) : jobs.length === 0 ? (
              <div className="surface rounded-2xl">
                <EmptyState
                  icon={Briefcase}
                  title="No jobs found"
                  description="Try a different role or city, or clear your filters to see every open role."
                  action={(
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="min-h-[44px] rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-ring"
                    >
                      Clear search &amp; filters
                    </button>
                  )}
                />
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {jobs.map((job, i) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      index={i}
                      isSaved={job.isSaved}
                      onToggleSave={isAuthenticated ? handleToggleSave : undefined}
                      saving={savingId === job.id}
                      profileSkills={userSkills}
                    />
                  ))}
                </div>

                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-4 pt-6">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={ChevronLeft}
                      disabled={pagination.page <= 1}
                      onClick={() => fetchJobs(pagination.page - 1)}
                    >
                      Prev
                    </Button>
                    <span className="text-sm text-ink-500">
                      Page {pagination.page} of {pagination.totalPages}
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => fetchJobs(pagination.page + 1)}
                    >
                      Next
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile filters drawer */}
      <Drawer isOpen={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filter jobs">
        {filterFields}
      </Drawer>
    </div>
  );
}

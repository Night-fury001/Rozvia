import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, ChevronLeft, ChevronRight, MapPin, Search, Users, X } from 'lucide-react';
import { publicService } from '../../services/publicService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { truncate } from '../../utils/formatters';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { PageHero, PageBody, ErrorPanel, companyLogo, companyLocation, companyOpenJobs } from './_shared';

const PAGE_SIZE = 12;

export default function CompaniesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [companies, setCompanies] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const debounceRef = useRef(null);
  const requestRef = useRef(0);

  const fetchCompanies = useCallback(async (term, page = 1) => {
    const requestId = ++requestRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const data = await publicService.getCompanies({ search: term || undefined, page, limit: PAGE_SIZE });
      if (requestRef.current !== requestId) return;
      setCompanies(Array.isArray(data?.companies) ? data.companies : []);
      setPagination(data?.pagination || { page, totalPages: 1, total: data?.companies?.length || 0 });
    } catch (err) {
      if (requestRef.current !== requestId) return;
      setCompanies([]);
      setError(getErrorMessage(err, 'We could not load companies right now.'));
    } finally {
      if (requestRef.current === requestId) setIsLoading(false);
    }
  }, []);

  // Initial load + debounced search (also keeps ?search= shareable).
  useEffect(() => {
    const term = search.trim();
    setSearchParams(term ? { search: term } : {}, { replace: true });
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchCompanies(term, 1), term ? 350 : 0);
    return () => clearTimeout(debounceRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, fetchCompanies]);

  const goToPage = (page) => {
    fetchCompanies(search.trim(), page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <PageHero
        eyebrow="Companies"
        title="Meet the teams that are hiring"
        subtitle="Browse verified employers on TalentMatch AI, see what they build, and jump straight to their open roles."
      >
        <div className="relative mt-6 max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by company name or industry…"
            aria-label="Search companies"
            className="w-full rounded-2xl border border-ink-200 bg-white py-3 pl-11 pr-11 text-sm text-ink-900 shadow-soft placeholder:text-ink-400 focus-ring hover:border-ink-300"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </PageHero>

      <PageBody>
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : error ? (
          <ErrorPanel message={error} onRetry={() => fetchCompanies(search.trim(), pagination.page || 1)} />
        ) : companies.length === 0 ? (
          <div className="surface">
            <EmptyState
              icon={Building2}
              title={search.trim() ? `No companies match “${search.trim()}”` : 'No companies listed yet'}
              description={
                search.trim()
                  ? 'Try a shorter name or a different industry keyword.'
                  : 'Verified employers will appear here as soon as they start hiring on TalentMatch AI.'
              }
              action={
                search.trim() ? (
                  <Button variant="secondary" onClick={() => setSearch('')}>
                    Clear search
                  </Button>
                ) : (
                  <Link to="/jobs">
                    <Button variant="secondary">Browse open jobs instead</Button>
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-ink-500" aria-live="polite">
              {pagination.total} {pagination.total === 1 ? 'company' : 'companies'}
              {search.trim() ? ` matching “${search.trim()}”` : ''}
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {companies.map((company) => {
                const openJobs = companyOpenJobs(company);
                const location = companyLocation(company);
                return (
                  <Link
                    key={company.id || company.slug}
                    to={`/companies/${company.slug}`}
                    className="surface group flex flex-col p-5 transition-transform hover:-translate-y-0.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Avatar src={companyLogo(company)} name={company.name} size="lg" className="rounded-2xl" />
                      {openJobs !== null && (
                        <Badge variant={openJobs > 0 ? 'brand' : 'default'}>
                          {openJobs} open {openJobs === 1 ? 'role' : 'roles'}
                        </Badge>
                      )}
                    </div>
                    <h2 className="mt-3 font-semibold text-ink-900 group-hover:text-brand-600">{company.name}</h2>
                    {company.industry && <p className="mt-0.5 text-sm text-ink-500">{company.industry}</p>}
                    {company.description && (
                      <p className="mt-2 text-sm leading-relaxed text-ink-500">{truncate(company.description, 120)}</p>
                    )}
                    <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-xs text-ink-400">
                      {location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" /> {location}
                        </span>
                      )}
                      {company.size && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" /> {company.size} people
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>

            {pagination.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={ChevronLeft}
                  disabled={pagination.page <= 1}
                  onClick={() => goToPage(pagination.page - 1)}
                >
                  Previous
                </Button>
                <span className="text-sm text-ink-500">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => goToPage(pagination.page + 1)}
                >
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </>
        )}
      </PageBody>
    </>
  );
}

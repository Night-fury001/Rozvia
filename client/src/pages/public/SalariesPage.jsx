import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Briefcase, Info, Search, Wallet, X } from 'lucide-react';
import { publicService } from '../../services/publicService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { formatCurrency } from '../../utils/formatters';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { PageHero, PageBody, ErrorPanel } from './_shared';

function categoryName(row) {
  if (typeof row.category === 'string') return row.category;
  return row.category?.name || row.categoryName || 'Uncategorised';
}

function categoryId(row) {
  return typeof row.category === 'object' ? row.category?.id : row.categoryId;
}

export default function SalariesPage() {
  const [salaries, setSalaries] = useState([]);
  const [search, setSearch] = useState('');
  const [sortDesc, setSortDesc] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchSalaries = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await publicService.getSalaries();
      setSalaries(Array.isArray(data?.salaries) ? data.salaries : []);
    } catch (err) {
      setError(getErrorMessage(err, 'We could not load salary data right now.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSalaries();
  }, [fetchSalaries]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = term
      ? salaries.filter((row) => categoryName(row).toLowerCase().includes(term))
      : [...salaries];
    const midpoint = (row) => ((row.avgMin ?? row.min ?? 0) + (row.avgMax ?? row.max ?? 0)) / 2;
    filtered.sort((a, b) => (sortDesc ? midpoint(b) - midpoint(a) : midpoint(a) - midpoint(b)));
    return filtered;
  }, [salaries, search, sortDesc]);

  // Widest observed band, used to scale the range bars. Compared per row as
  // raw numbers only for visual length — amounts are labelled with currency.
  const scaleMax = useMemo(
    () => Math.max(1, ...visible.map((row) => row.max ?? row.avgMax ?? 0)),
    [visible]
  );

  const totalJobs = salaries.reduce((sum, row) => sum + (row.jobCount || 0), 0);

  return (
    <>
      <PageHero
        eyebrow="Salary explorer"
        title="What roles are paying right now"
        subtitle="Live salary bands from open listings on TalentMatch AI that disclose pay, grouped by category. Use them as a negotiation starting point, not a promise."
      >
        <div className="mt-6 flex max-w-2xl flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by category…"
              aria-label="Filter salary categories"
              className="w-full rounded-2xl border border-ink-200 bg-white py-3 pl-11 pr-11 text-sm text-ink-900 shadow-soft placeholder:text-ink-400 focus-ring hover:border-ink-300"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear filter"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Button
            variant="secondary"
            icon={sortDesc ? ArrowDownWideNarrow : ArrowUpNarrowWide}
            onClick={() => setSortDesc((v) => !v)}
            aria-label={`Sort by typical pay, currently ${sortDesc ? 'highest first' : 'lowest first'}`}
          >
            {sortDesc ? 'Highest first' : 'Lowest first'}
          </Button>
        </div>
      </PageHero>

      <PageBody>
        {isLoading ? (
          <div className="space-y-4" aria-busy="true">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : error ? (
          <ErrorPanel message={error} onRetry={fetchSalaries} />
        ) : visible.length === 0 ? (
          <div className="surface">
            <EmptyState
              icon={Wallet}
              title={search.trim() ? `No salary data for “${search.trim()}”` : 'No salary data yet'}
              description={
                search.trim()
                  ? 'Try another category, or clear the filter to see every band we have.'
                  : 'No open listings are disclosing salary ranges yet, so we have nothing honest to show. Check back as more roles are posted.'
              }
              action={
                search.trim() ? (
                  <Button variant="secondary" onClick={() => setSearch('')}>Clear filter</Button>
                ) : (
                  <Link to="/jobs">
                    <Button variant="secondary" icon={Briefcase}>Browse open jobs</Button>
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <>
            <div className="surface overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-ink-100 bg-cream-50 text-xs uppercase tracking-wide text-ink-400">
                      <th scope="col" className="px-5 py-3 font-semibold">Category</th>
                      <th scope="col" className="px-5 py-3 font-semibold">Typical range</th>
                      <th scope="col" className="px-5 py-3 font-semibold">Full spread</th>
                      <th scope="col" className="px-5 py-3 text-right font-semibold">Listings</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((row, i) => {
                      const name = categoryName(row);
                      const id = categoryId(row);
                      const currency = row.currency || 'USD';
                      const avgMin = row.avgMin ?? row.min;
                      const avgMax = row.avgMax ?? row.max;
                      const left = Math.min(100, ((row.min ?? avgMin ?? 0) / scaleMax) * 100);
                      const width = Math.max(2, Math.min(100 - left, (((row.max ?? avgMax ?? 0) - (row.min ?? avgMin ?? 0)) / scaleMax) * 100));
                      return (
                        <tr key={`${name}-${row.location || ''}-${currency}-${i}`} className="border-b border-ink-50 last:border-0 hover:bg-cream-50/60">
                          <td className="px-5 py-4">
                            {id ? (
                              <Link to={`/jobs?categoryId=${encodeURIComponent(id)}`} className="font-semibold text-ink-900 hover:text-brand-600">
                                {name}
                              </Link>
                            ) : (
                              <span className="font-semibold text-ink-900">{name}</span>
                            )}
                            <span className="block text-xs text-ink-400">
                              {[row.location, `${currency} · per year as listed`].filter(Boolean).join(' · ')}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span className="font-medium text-brand-700">
                              {formatCurrency(avgMin, currency)} – {formatCurrency(avgMax, currency)}
                            </span>
                            <span className="relative mt-2 block h-1.5 w-40 max-w-full rounded-full bg-ink-100" aria-hidden="true">
                              <span
                                className="absolute top-0 h-full rounded-full bg-brand-400"
                                style={{ left: `${left}%`, width: `${width}%` }}
                              />
                            </span>
                          </td>
                          <td className="px-5 py-4 text-ink-600">
                            {formatCurrency(row.min, currency)} – {formatCurrency(row.max, currency)}
                          </td>
                          <td className="px-5 py-4 text-right text-ink-600">{row.jobCount ?? '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink-400">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Based on {totalJobs} open {totalJobs === 1 ? 'listing' : 'listings'} that disclose a salary
                range. “Typical range” averages the low and high ends employers posted; the full spread shows
                the lowest and highest figures seen. Amounts are shown in each listing&apos;s own currency and
                are not converted, so compare rows in different currencies with care.
              </span>
            </p>
          </>
        )}
      </PageBody>
    </>
  );
}

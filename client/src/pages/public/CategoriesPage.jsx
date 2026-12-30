import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BarChart3, Briefcase, Code2, Cpu, Database, Headphones,
  Layers, Megaphone, Palette, Search, ShieldCheck, ShoppingBag, Wrench, X,
} from 'lucide-react';
import { publicService } from '../../services/publicService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { truncate } from '../../utils/formatters';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { PageHero, PageBody, ErrorPanel, categoryOpenJobs } from './_shared';

/** Pick a sensible icon from the category name; falls back to a generic one. */
function categoryIcon(name = '') {
  const n = name.toLowerCase();
  if (/(engineer|develop|software|frontend|backend|full.?stack|web|mobile)/.test(n)) return Code2;
  if (/(data|analytics|machine|ai|ml)/.test(n)) return BarChart3;
  if (/(design|ui|ux|creative|graphic)/.test(n)) return Palette;
  if (/(market|seo|content|growth|brand)/.test(n)) return Megaphone;
  if (/(sales|business development|account)/.test(n)) return ShoppingBag;
  if (/(support|customer|success|service)/.test(n)) return Headphones;
  if (/(security|cyber|compliance)/.test(n)) return ShieldCheck;
  if (/(devops|cloud|infrastructure|platform|sre)/.test(n)) return Cpu;
  if (/(database|dba|sql)/.test(n)) return Database;
  if (/(qa|test|quality|operations|ops)/.test(n)) return Wrench;
  if (/(product|project|program)/.test(n)) return Layers;
  return Briefcase;
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchCategories = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await publicService.getCategories();
      const list = Array.isArray(data?.categories) ? data.categories : [];
      setCategories([...list].sort((a, b) => categoryOpenJobs(b) - categoryOpenJobs(a)));
    } catch (err) {
      setError(getErrorMessage(err, 'We could not load job categories right now.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return categories;
    return categories.filter(
      (c) => c.name?.toLowerCase().includes(term) || c.description?.toLowerCase().includes(term)
    );
  }, [categories, search]);

  const totalOpen = categories.reduce((sum, c) => sum + categoryOpenJobs(c), 0);

  return (
    <>
      <PageHero
        eyebrow="Categories"
        title="Find work in your field"
        subtitle={
          totalOpen > 0
            ? `${totalOpen} open ${totalOpen === 1 ? 'role' : 'roles'} across ${categories.length} categories. Pick one to see matching jobs.`
            : 'Pick a field to see the roles employers are hiring for right now.'
        }
      >
        <div className="relative mt-6 max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter categories…"
            aria-label="Filter categories"
            className="w-full rounded-2xl border border-ink-200 bg-[#fffaf0] py-3 pl-11 pr-11 text-sm text-ink-900 shadow-soft placeholder:text-ink-400 focus-ring hover:border-ink-300"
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
          <ErrorPanel message={error} onRetry={fetchCategories} />
        ) : visible.length === 0 ? (
          <div className="surface">
            <EmptyState
              icon={Layers}
              title={search.trim() ? `No categories match “${search.trim()}”` : 'No categories yet'}
              description={
                search.trim()
                  ? 'Try a different keyword, or browse every open role instead.'
                  : 'Job categories will appear here once employers start posting roles.'
              }
              action={
                search.trim() ? (
                  <Button variant="secondary" onClick={() => setSearch('')}>Clear filter</Button>
                ) : (
                  <Link to="/jobs">
                    <Button variant="secondary">Browse all jobs</Button>
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((category) => {
              const Icon = categoryIcon(category.name);
              const openJobs = categoryOpenJobs(category);
              return (
                <Link
                  key={category.id || category.slug || category.name}
                  to={`/jobs?categoryId=${encodeURIComponent(category.id)}`}
                  className="surface group flex flex-col p-5 transition-transform hover:-translate-y-0.5"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                    <Icon className="h-6 w-6" />
                  </span>
                  <h2 className="mt-3 font-semibold text-ink-900 group-hover:text-brand-600">{category.name}</h2>
                  {category.description && (
                    <p className="mt-1 text-sm leading-relaxed text-ink-500">
                      {truncate(category.description, 110)}
                    </p>
                  )}
                  <p className="mt-auto flex items-center justify-between pt-4 text-sm">
                    <span className={openJobs > 0 ? 'font-medium text-brand-700' : 'text-ink-400'}>
                      {openJobs > 0 ? `${openJobs} open ${openJobs === 1 ? 'role' : 'roles'}` : 'No open roles yet'}
                    </span>
                    <ArrowRight className="h-4 w-4 text-ink-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-500" />
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </PageBody>
    </>
  );
}

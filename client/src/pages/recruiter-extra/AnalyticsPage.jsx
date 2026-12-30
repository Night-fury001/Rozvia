import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Eye, FileText, Briefcase, Clock, AlertCircle } from 'lucide-react';
import { recruiterExtraService } from '../../services/recruiterExtraService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import ProgressBar from '../../components/ui/ProgressBar';
import { SkeletonList } from '../../components/ui/Skeleton';

const FUNNEL_LABELS = {
  PENDING: 'Applied', APPLIED: 'Applied', SHORTLISTED: 'Shortlisted',
  INTERVIEWING: 'Interviewing', INTERVIEW: 'Interviewing',
  OFFERED: 'Offered', OFFER: 'Offered', ACCEPTED: 'Hired / accepted',
  HIRED: 'Hired', REJECTED: 'Rejected',
};
const num = (v) => (typeof v === 'number' ? v : Number(v) || 0);

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try { setData(await recruiterExtraService.getAnalytics()); }
    catch (err) { setError(getErrorMessage(err, 'Could not load analytics.')); }
    finally { setIsLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (isLoading) return <SkeletonList count={4} />;
  if (error) return <EmptyState icon={AlertCircle} title="Could not load analytics" description={error} action={<Button onClick={load}>Try again</Button>} />;

  const totals = data?.totals || {};
  const funnelRaw = data?.funnel || {};
  const funnel = Array.isArray(funnelRaw)
    ? funnelRaw.map((f) => ({ stage: f.stage || f.status, count: num(f.count) }))
    : Object.entries(funnelRaw).map(([stage, count]) => ({ stage, count: num(count) }));
  const jobs = data?.jobs || [];
  const timeToHire = data?.timeToHireDays;

  const cards = [
    { icon: Briefcase, label: 'Jobs', value: totals.jobs ?? totals.totalJobs ?? jobs.length },
    { icon: Eye, label: 'Job views', value: totals.views ?? totals.jobViews ?? totals.totalViews ?? 0 },
    { icon: FileText, label: 'Applications', value: totals.applications ?? totals.totalApplications ?? 0 },
    { icon: Clock, label: 'Avg. time to hire', value: timeToHire != null ? `${Math.round(num(timeToHire))} days` : '—' },
  ];
  const funnelMax = Math.max(1, ...funnel.map((f) => f.count));
  const hasData = jobs.length > 0 || funnel.some((f) => f.count > 0) || num(totals.applications ?? totals.totalApplications) > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Analytics</h1>
        <p className="text-sm text-ink-500 mt-1">How your jobs are performing, from views to hires.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ icon: Icon, label, value }) => (
          <div key={label} className="surface p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-forest-50 text-forest-600 mb-3">
              <Icon className="w-5 h-5" />
            </div>
            <p className="text-2xl font-display font-bold text-ink-900">{value}</p>
            <p className="text-sm text-ink-500">{label}</p>
          </div>
        ))}
      </div>

      {!hasData ? (
        <EmptyState icon={BarChart3} title="No analytics yet"
          description="Once your jobs start getting views and applications, your funnel and per-job numbers will appear here."
          action={<Link to="/recruiter/jobs/new"><Button>Post a job</Button></Link>} />
      ) : (
        <>
          {funnel.length > 0 && (
            <section className="surface p-6">
              <h2 className="font-display font-semibold text-lg text-ink-900 mb-4">Hiring funnel</h2>
              <div className="space-y-3">
                {funnel.map((f) => (
                  <div key={f.stage} className="grid grid-cols-[130px_1fr_48px] items-center gap-3">
                    <span className="text-sm text-ink-600">{FUNNEL_LABELS[f.stage] || f.stage}</span>
                    <ProgressBar value={(f.count / funnelMax) * 100} />
                    <span className="text-sm font-semibold text-ink-900 text-right">{f.count}</span>
                  </div>
                ))}
              </div>
              {timeToHire != null && (
                <p className="text-sm text-ink-500 mt-4">Average time to hire: <strong className="text-ink-900">{Math.round(num(timeToHire))} days</strong></p>
              )}
            </section>
          )}

          {jobs.length > 0 && (
            <section className="surface overflow-x-auto">
              <h2 className="font-display font-semibold text-lg text-ink-900 px-6 pt-6 pb-3">Per-job performance</h2>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-cream-100 text-left text-xs font-medium text-ink-400 uppercase tracking-wide">
                    <th className="px-6 py-3">Job</th>
                    <th className="px-6 py-3 text-right">Views</th>
                    <th className="px-6 py-3 text-right">Applications</th>
                    <th className="px-6 py-3 text-right">Conversion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-100">
                  {jobs.map((j) => {
                    const views = num(j.views ?? j.viewCount);
                    const apps = num(j.applications ?? j.applicationCount ?? j._count?.applications);
                    const conv = j.conversionRate ?? j.conversion ?? (views ? (apps / views) * 100 : null);
                    return (
                      <tr key={j.id || j.jobId || j.title} className="hover:bg-cream-50">
                        <td className="px-6 py-3.5 font-medium text-ink-900">
                          {j.id || j.jobId
                            ? <Link to={`/recruiter/jobs/${j.id || j.jobId}/pipeline`} className="hover:text-forest-700 hover:underline">{j.title || 'Untitled job'}</Link>
                            : (j.title || 'Untitled job')}
                          {j.status && <span className="text-xs text-ink-400 ml-2">{j.status}</span>}
                        </td>
                        <td className="px-6 py-3.5 text-right">{views}</td>
                        <td className="px-6 py-3.5 text-right">{apps}</td>
                        <td className="px-6 py-3.5 text-right">{conv != null ? `${Number(conv).toFixed(1)}%` : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}
        </>
      )}
    </div>
  );
}

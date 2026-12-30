import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Receipt, AlertCircle } from 'lucide-react';
import { recruiterExtraService } from '../../services/recruiterExtraService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function BillingPage() {
  const [billing, setBilling] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try { setBilling(await recruiterExtraService.getBilling()); }
    catch (err) { setError(getErrorMessage(err, 'Could not load billing.')); }
    finally { setIsLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (isLoading) return <SkeletonList count={2} />;
  if (error) return <EmptyState icon={AlertCircle} title="Could not load billing" description={error} action={<Button onClick={load}>Try again</Button>} />;

  const plan = billing?.plan || 'FREE';
  const planName = typeof plan === 'string' ? plan : plan.name || 'Free';
  const status = billing?.status || 'ACTIVE';
  const invoices = billing?.invoices || [];

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Billing</h1>
        <p className="text-sm text-ink-500 mt-1">Your plan and invoices.</p>
      </div>

      <section className="surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-50 text-forest-600">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-semibold text-xl text-ink-900 capitalize">
                  {String(planName).toLowerCase()} plan
                </h2>
                <Badge variant={status === 'ACTIVE' ? 'emerald' : 'amber'}>{status}</Badge>
              </div>
              <p className="text-sm text-ink-500 mt-1 max-w-md">
                {String(planName).toUpperCase() === 'FREE'
                  ? 'You are on the free plan. Post jobs, review applications and message candidates at no cost.'
                  : 'Your current subscription plan.'}
                {billing?.currentPeriodEnd ? ` Current period ends ${formatDate(billing.currentPeriodEnd)}.` : ''}
              </p>
            </div>
          </div>
          <Link to="/pricing"><Button variant="secondary">Compare plans</Button></Link>
        </div>
      </section>

      <section>
        <h2 className="font-display font-semibold text-lg text-ink-900 mb-3">Invoices</h2>
        {invoices.length === 0 ? (
          <EmptyState icon={Receipt} title="No invoices yet"
            description="You have not been charged for anything. Invoices will appear here if you move to a paid plan." />
        ) : (
          <div className="surface overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-cream-100 text-left text-xs font-medium text-ink-400 uppercase tracking-wide">
                  <th className="px-6 py-3">Invoice</th>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-cream-50">
                    <td className="px-6 py-3.5 font-medium text-ink-900">
                      {inv.number || inv.id}
                      {inv.url && (
                        <a href={inv.url} target="_blank" rel="noreferrer" className="ml-2 text-forest-700 hover:underline">View</a>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-ink-500">{formatDate(inv.createdAt || inv.date)}</td>
                    <td className="px-6 py-3.5 text-right">{formatCurrency(inv.amount, inv.currency || 'USD') ?? '—'}</td>
                    <td className="px-6 py-3.5"><Badge variant={inv.status === 'PAID' ? 'emerald' : 'amber'}>{inv.status || '—'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

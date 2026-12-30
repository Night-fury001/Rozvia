import { useCallback, useEffect, useState } from 'react';
import { CreditCard, Receipt, AlertCircle } from 'lucide-react';
import { adminExtraService } from '../../services/adminExtraService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

export default function PaymentsPage() {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try { setData(await adminExtraService.getPayments()); }
    catch (err) { setError(getErrorMessage(err, 'Could not load payments.')); }
    finally { setIsLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (isLoading) return <SkeletonList count={3} />;
  if (error) return <EmptyState icon={AlertCircle} title="Could not load payments" description={error} action={<Button onClick={load}>Try again</Button>} />;

  const transactions = data?.transactions || data?.payments || (Array.isArray(data) ? data : []);
  const currency = data?.currency || transactions[0]?.currency || 'USD';
  const totalRevenue = data?.totalRevenue ?? transactions.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Payments</h1>
        <p className="text-sm text-ink-500 mt-1">Revenue and transactions across the platform.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 max-w-xl">
        <div className="surface p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-forest-50 text-forest-600 mb-3">
            <CreditCard className="w-5 h-5" />
          </div>
          <p className="text-2xl font-display font-bold text-ink-900">{formatCurrency(totalRevenue, currency) ?? `${currency} 0`}</p>
          <p className="text-sm text-ink-500">Total revenue</p>
        </div>
        <div className="surface p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-peach-50 text-peach-600 mb-3">
            <Receipt className="w-5 h-5" />
          </div>
          <p className="text-2xl font-display font-bold text-ink-900">{transactions.length}</p>
          <p className="text-sm text-ink-500">Transactions</p>
        </div>
      </div>

      {transactions.length === 0 ? (
        <EmptyState icon={Receipt} title="No transactions yet"
          description="No payments have been taken yet. When recruiters buy a paid plan, transactions and revenue will appear here." />
      ) : (
        <div className="surface overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-cream-100 text-left text-xs font-medium text-ink-400 uppercase tracking-wide">
                <th className="px-6 py-3">Transaction</th>
                <th className="px-6 py-3">Customer</th>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3 text-right">Amount</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {transactions.map((t) => (
                <tr key={t.id} className="hover:bg-cream-50">
                  <td className="px-6 py-3.5 font-medium text-ink-900">{t.description || t.plan || t.id}</td>
                  <td className="px-6 py-3.5 text-ink-500">{t.user?.email || t.customerEmail || t.email || '—'}</td>
                  <td className="px-6 py-3.5 text-ink-500">{formatDateTime(t.createdAt || t.date)}</td>
                  <td className="px-6 py-3.5 text-right font-medium">{formatCurrency(t.amount, t.currency || currency) ?? '—'}</td>
                  <td className="px-6 py-3.5">
                    <Badge variant={['PAID', 'SUCCEEDED', 'COMPLETED'].includes(t.status) ? 'emerald' : t.status === 'FAILED' ? 'rose' : 'amber'}>
                      {t.status || '—'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

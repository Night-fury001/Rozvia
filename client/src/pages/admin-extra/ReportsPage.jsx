import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Flag, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { adminExtraService } from '../../services/adminExtraService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatDateTime } from '../../utils/formatters';

const STATUS_OPTIONS = [
  { value: 'OPEN', label: 'Open' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'DISMISSED', label: 'Dismissed' },
];
const STATUS_VARIANT = { OPEN: 'amber', PENDING: 'amber', RESOLVED: 'emerald', DISMISSED: 'default', REVIEWED: 'brand' };

export default function ReportsPage() {
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try {
      const d = await adminExtraService.getReports(status ? { status } : undefined);
      setReports(d?.reports || (Array.isArray(d) ? d : []));
    } catch (err) { setError(getErrorMessage(err, 'Could not load reports.')); }
    finally { setIsLoading(false); }
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const act = async (report, nextStatus) => {
    setBusyId(report.id);
    try {
      await adminExtraService.updateReport(report.id, { status: nextStatus });
      toast.success(nextStatus === 'RESOLVED' ? 'Report resolved.' : 'Report dismissed.');
      setReports((p) => (status && status !== nextStatus
        ? p.filter((x) => x.id !== report.id)
        : p.map((x) => (x.id === report.id ? { ...x, status: nextStatus } : x))));
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-ink-900">Reports</h1>
          <p className="text-sm text-ink-500 mt-1">Issues reported by candidates and recruiters.</p>
        </div>
        <Select placeholder="All statuses" containerClassName="w-44" value={status}
          onChange={(e) => setStatus(e.target.value)} options={STATUS_OPTIONS} />
      </div>

      {isLoading ? <SkeletonList count={4} />
        : error ? <EmptyState icon={AlertCircle} title="Could not load reports" description={error} action={<Button onClick={load}>Try again</Button>} />
        : reports.length === 0 ? (
          <EmptyState icon={Flag} title="No reports"
            description={status ? 'No reports with this status right now.' : 'Nothing has been reported yet. Good sign.'} />
        ) : (
          <div className="space-y-3">
            {reports.map((r) => {
              const open = !['RESOLVED', 'DISMISSED'].includes(r.status);
              const reporter = r.reporter?.email || r.reportedBy?.email || r.user?.email || r.reporterEmail;
              return (
                <div key={r.id} className="surface p-5">
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink-900">{r.title || 'Report'}</p>
                        {r.type && <Badge variant="brand">{r.type}</Badge>}
                        <Badge variant={STATUS_VARIANT[r.status] || 'default'}>{r.status || 'OPEN'}</Badge>
                      </div>
                      {r.description && <p className="text-sm text-ink-500 mt-1.5 whitespace-pre-wrap">{r.description}</p>}
                      <p className="text-xs text-ink-400 mt-2">
                        {[reporter && `By ${reporter}`, r.createdAt && formatDateTime(r.createdAt),
                          r.entityType && `About ${r.entityType}${r.entityId ? ` ${r.entityId}` : ''}`].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    {open && (
                      <div className="flex shrink-0 gap-2">
                        <Button size="sm" variant="emerald" icon={CheckCircle2} isLoading={busyId === r.id}
                          onClick={() => act(r, 'RESOLVED')}>Resolve</Button>
                        <Button size="sm" variant="secondary" icon={XCircle} isLoading={busyId === r.id}
                          onClick={() => act(r, 'DISMISSED')}>Dismiss</Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </div>
  );
}

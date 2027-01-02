import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { ShieldAlert, Flag, CheckCircle2, XCircle, Search } from 'lucide-react';
import { adminJobService } from '../../services/adminJobService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { flagJobSchema } from '../../utils/schemas';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import TextArea from '../../components/ui/TextArea';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { JOB_STATUS_LABELS, JOB_STATUS_COLORS, JOB_REVIEW_LABELS, JOB_REVIEW_COLORS } from '../../utils/constants';
import { formatRelativeTime } from '../../utils/formatters';

const STATUS_OPTIONS = Object.entries(JOB_STATUS_LABELS).map(([value, label]) => ({ value, label }));

export default function JobsModerationPage() {
  const [jobs, setJobs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [importing, setImporting] = useState(false);
  const [flagTarget, setFlagTarget] = useState(null);
  const [reviewStatus, setReviewStatus] = useState('PENDING');
  const [pendingCount, setPendingCount] = useState(0);
  const [preview, setPreview] = useState(null);
  const [reviewNote, setReviewNote] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(flagJobSchema) });

  const fetchJobs = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = { limit: 50 };
      if (status) params.status = status;
      if (reviewStatus === 'FEATURED_PENDING') params.featuredRequestStatus = 'PENDING';
      else if (reviewStatus) params.reviewStatus = reviewStatus;
      if (search) params.search = search;
      const data = await adminJobService.listJobs(params);
      setJobs(data.jobs);
      setPendingCount(data.pendingReviewCount || 0);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load jobs.'));
    } finally {
      setIsLoading(false);
    }
  }, [status, search, reviewStatus]);

  useEffect(() => {
    const timeout = setTimeout(fetchJobs, 300);
    return () => clearTimeout(timeout);
  }, [fetchJobs]);

  const openFlag = (job) => {
    setFlagTarget(job);
    reset({ flagReason: '' });
  };

  const onFlagSubmit = async (data) => {
    setBusyId(flagTarget.id);
    try {
      await adminJobService.flagJob(flagTarget.id, data.flagReason);
      toast.success('Job flagged for review.');
      setJobs((prev) => prev.map((j) => (j.id === flagTarget.id ? { ...j, status: 'FLAG_REVIEW' } : j)));
      setFlagTarget(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not flag this job.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleReview = async (job, decision) => {
    if (decision === 'REJECTED' && !reviewNote.trim()) { toast.error('Write a rejection reason first.'); return; }
    setBusyId(job.id);
    try {
      if (decision === 'APPROVED') await adminJobService.approveJob(job.id, reviewNote.trim() || undefined);
      else await adminJobService.rejectJob(job.id, reviewNote.trim());
      toast.success(decision === 'APPROVED' ? 'Job approved — now public.' : 'Job rejected.');
      setPreview(null); setReviewNote('');
      fetchJobs();
    } catch (err) { toast.error(getErrorMessage(err, 'Could not review this job.')); }
    finally { setBusyId(null); }
  };

  const handleResolve = async (job, action) => {
    setBusyId(job.id);
    try {
      await adminJobService.resolveJobFlag(job.id, action);
      toast.success(action === 'APPROVE' ? 'Job restored.' : 'Job removed.');
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: action === 'APPROVE' ? 'OPEN' : 'CLOSED' } : j)));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not resolve this flag.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Job Review {pendingCount > 0 && <span className="ml-1 rounded-full bg-amber-500 text-white text-xs font-bold px-2.5 py-1 align-middle">{pendingCount} pending</span>}</h1>
        <p className="text-sm text-ink-500 mt-1">Employer jobs stay hidden until you approve them. Imported real jobs are auto-approved.</p>
        <button type="button" disabled={importing}
          onClick={async () => { setImporting(true); try { const r = await adminJobService.importJobs(); toast.success(`Imported. ${r.totalOpenImported} external jobs live.`); fetchJobs(); } catch (e) { toast.error(getErrorMessage(e, 'Import failed.')); } finally { setImporting(false); } }}
          className="mt-3 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {importing ? 'Importing real jobs…' : 'Import real jobs (Remotive · Remote OK · Jobicy)'}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[['PENDING', `Pending (${pendingCount})`], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected'], ['FEATURED_PENDING', '★ Featured requests'], ['', 'All']].map(([v, label]) => (
          <button key={v || 'all'} onClick={() => setReviewStatus(v)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${reviewStatus === v ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600'}`}>{label}</button>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative w-64">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by job title…"
            className="w-full rounded-2xl border border-ink-200 bg-[#fffaf0] py-2.5 pl-10 pr-4 text-sm focus-ring"
          />
        </div>
        <Select placeholder="All statuses" options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} containerClassName="w-44" />
      </div>

      {isLoading ? (
        <SkeletonList count={4} />
      ) : jobs.length === 0 ? (
        <EmptyState icon={ShieldAlert} title="No jobs found" description="Try adjusting your search or filters." />
      ) : (
        <div className="surface overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-100 text-left text-xs font-medium text-ink-400 uppercase tracking-wide">
                <th className="px-5 py-3">Job</th>
                <th className="px-5 py-3">Company</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Review</th>
                <th className="px-5 py-3">Applicants</th>
                <th className="px-5 py-3">Posted</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {jobs.map((job) => (
                <tr key={job.id}>
                  <td className="px-5 py-3.5 font-medium text-ink-900">{job.title}</td>
                  <td className="px-5 py-3.5 text-ink-500">{job.company?.name}</td>
                  <td className="px-5 py-3.5">
                    <Badge className={JOB_STATUS_COLORS[job.status]}>{JOB_STATUS_LABELS[job.status]}</Badge>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge className={JOB_REVIEW_COLORS[job.reviewStatus]}>{job.sourceName ? `Auto · ${job.sourceName}` : JOB_REVIEW_LABELS[job.reviewStatus]}</Badge>
                    {job.isFeatured && <Badge variant="amber">★ Featured until {job.featuredUntil ? new Date(job.featuredUntil).toLocaleDateString() : ''}</Badge>}
                    {job.featuredRequestStatus === 'PENDING' && <Badge variant="amber">Featured requested</Badge>}
                  </td>
                  <td className="px-5 py-3.5 text-ink-500">{job._count?.applications || 0}</td>
                  <td className="px-5 py-3.5 text-ink-500">{formatRelativeTime(job.createdAt)}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      {!job.sourceName && (
                        <button onClick={() => { setPreview(job); setReviewNote(job.reviewNote || ''); }}
                          className="rounded-full px-3 py-1.5 text-xs font-semibold bg-brand-100 text-brand-700">Review</button>
                      )}
                      {job.status === 'FLAG_REVIEW' ? (
                        <>
                          <button
                            onClick={() => handleResolve(job, 'APPROVE')}
                            disabled={busyId === job.id}
                            className="rounded-full p-2 text-ink-400 hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                            aria-label="Restore job"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleResolve(job, 'REMOVE')}
                            disabled={busyId === job.id}
                            className="rounded-full p-2 text-ink-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                            aria-label="Remove job"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        job.status === 'OPEN' && (
                          <button
                            onClick={() => openFlag(job)}
                            className="rounded-full p-2 text-ink-400 hover:bg-amber-50 hover:text-amber-600"
                            aria-label="Flag job"
                          >
                            <Flag className="w-4 h-4" />
                          </button>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal isOpen={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.title || 'Job review'}>
        {preview && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge className={JOB_REVIEW_COLORS[preview.reviewStatus]}>{JOB_REVIEW_LABELS[preview.reviewStatus]}</Badge>
              <Badge className={JOB_STATUS_COLORS[preview.status]}>{JOB_STATUS_LABELS[preview.status]}</Badge>
            </div>
            <div className="rounded-2xl bg-ink-50 p-4 space-y-1">
              <p className="font-semibold text-ink-900">{preview.company?.name}</p>
              <p>Company verified: {preview.company?.verifiedByAdmin ? '✅ Yes' : '❌ No — job stays hidden until company approved'}</p>
              <p>Email domain matches website: {preview.company?.domainMatch ? '✅' : '❌'} · Free email: {preview.company?.freeEmail ? '⚠️ Yes' : 'No'} · Website reachable: {preview.company?.websiteReachable ? '✅' : '❌'}</p>
              {preview.company?.website && <p className="break-all">{preview.company.website}</p>}
              {Array.isArray(preview.company?.impersonationFlags) && preview.company.impersonationFlags.length > 0 && (
                <p className="text-rose-600">Flags: {preview.company.impersonationFlags.join(', ')}</p>
              )}
            </div>
            <div className="max-h-56 overflow-y-auto whitespace-pre-wrap text-ink-600">{preview.description}</div>
            {preview.requirements && <div className="max-h-32 overflow-y-auto whitespace-pre-wrap text-ink-600"><b>Requirements:</b> {preview.requirements}</div>}
            <TextArea label="Review note (required to reject)" rows={2} value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)} placeholder="Reason / feedback for employer" />
            <div className="flex gap-2">
              <Button className="flex-1" isLoading={busyId === preview.id} onClick={() => handleReview(preview, 'APPROVED')}>Approve</Button>
              {(preview.featuredRequestStatus === 'PENDING' || preview.reviewStatus === 'APPROVED') && !preview.sourceName && (
                <div className="flex gap-2 w-full">
                  <Button variant="secondary" className="flex-1" onClick={async () => { try { await adminJobService.featureJob(preview.id, 7); toast.success('Featured for 7 days.'); setPreview(null); fetchJobs(); } catch (e) { toast.error(getErrorMessage(e)); } }}>★ Feature 7 days</Button>
                  <Button variant="secondary" className="flex-1" onClick={async () => { try { await adminJobService.featureJob(preview.id, 30); toast.success('Featured for 30 days.'); setPreview(null); fetchJobs(); } catch (e) { toast.error(getErrorMessage(e)); } }}>★ Feature 30 days</Button>
                  {preview.featuredRequestStatus === 'PENDING' && <Button variant="danger" className="flex-1" onClick={async () => { try { await adminJobService.rejectFeatured(preview.id, reviewNote); toast.success('Featured request rejected.'); setPreview(null); fetchJobs(); } catch (e) { toast.error(getErrorMessage(e)); } }}>Reject featured</Button>}
                </div>
              )}
              <Button variant="danger" className="flex-1" isLoading={busyId === preview.id} onClick={() => handleReview(preview, 'REJECTED')}>Reject</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={Boolean(flagTarget)} onClose={() => setFlagTarget(null)} title={`Flag "${flagTarget?.title || ''}"`}>
        <form onSubmit={handleSubmit(onFlagSubmit)} className="space-y-4">
          <TextArea
            label="Reason for review"
            rows={3}
            placeholder="Why is this job being flagged?"
            error={errors.flagReason?.message}
            {...register('flagReason')}
          />
          <Button type="submit" variant="danger" className="w-full" isLoading={busyId === flagTarget?.id}>
            Flag for review
          </Button>
        </form>
      </Modal>
    </div>
  );
}

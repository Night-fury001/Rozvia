import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Video, Phone, MapPin, ExternalLink, AlertCircle } from 'lucide-react';
import { candidateExtraService } from '../../services/candidateExtraService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatDateTime, formatRelativeTime } from '../../utils/formatters';
import { INTERVIEW_MODE_LABELS, INTERVIEW_STATUS_LABELS } from '../../utils/constants';

const MODE_ICON = { VIDEO: Video, PHONE: Phone, ONSITE: MapPin };
const STATUS_VARIANT = { SCHEDULED: 'emerald', COMPLETED: 'default', CANCELLED: 'rose', RESCHEDULED: 'amber' };

export default function CandidateInterviewsPage() {
  const [interviews, setInterviews] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try {
      const d = await candidateExtraService.getInterviews();
      const list = d?.interviews || (Array.isArray(d) ? d : []);
      setInterviews([...list].sort((a, b) => new Date(a.scheduledAt || 0) - new Date(b.scheduledAt || 0)));
    } catch (err) { setError(getErrorMessage(err, 'Could not load your interviews.')); }
    finally { setIsLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">My interviews</h1>
        <p className="text-sm text-ink-500 mt-1">Scheduled interviews from your applications, with joining details.</p>
      </div>

      {isLoading ? <SkeletonList count={3} />
        : error ? <EmptyState icon={AlertCircle} title="Could not load interviews" description={error} action={<Button onClick={load}>Try again</Button>} />
        : interviews.length === 0 ? (
          <EmptyState icon={CalendarClock} title="No interviews scheduled yet"
            description="When a recruiter schedules an interview for one of your applications, it will appear here."
            action={<Link to="/client/applications"><Button>View my applications</Button></Link>} />
        ) : (
          <div className="space-y-3">
            {interviews.map((iv) => {
              const Icon = MODE_ICON[iv.mode] || Video;
              const job = iv.job || iv.application?.job || {};
              const link = iv.meetingLink || iv.meetingUrl || iv.link;
              const upcoming = iv.scheduledAt && new Date(iv.scheduledAt) > new Date() && iv.status !== 'CANCELLED';
              return (
                <div key={iv.id} className="surface p-5 flex flex-wrap items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-forest-50 text-forest-600">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink-900">{job.title || iv.title || 'Interview'}</p>
                      <Badge variant={STATUS_VARIANT[iv.status] || 'default'}>
                        {INTERVIEW_STATUS_LABELS[iv.status] || iv.status || 'Scheduled'}
                      </Badge>
                    </div>
                    <p className="text-sm text-ink-500 mt-1">
                      {[job.company?.name || iv.company?.name, INTERVIEW_MODE_LABELS[iv.mode] || iv.mode,
                        iv.durationMinutes ? `${iv.durationMinutes} min` : null,
                        iv.location].filter(Boolean).join(' · ')}
                    </p>
                    {iv.scheduledAt && (
                      <p className="text-sm text-ink-700 mt-1">
                        {formatDateTime(iv.scheduledAt)}
                        <span className="text-ink-400"> ({formatRelativeTime(iv.scheduledAt)})</span>
                      </p>
                    )}
                    {iv.notes && <p className="text-sm text-ink-500 mt-2">{iv.notes}</p>}
                  </div>
                  {link && upcoming && (
                    <a href={link} target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-forest-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-forest-700">
                      <ExternalLink className="w-4 h-4" /> Join meeting
                    </a>
                  )}
                  {link && !upcoming && (
                    <a href={link} target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-2xl border border-ink-200 px-4 py-2.5 text-sm font-medium text-ink-700 hover:bg-cream-50">
                      <ExternalLink className="w-4 h-4" /> Meeting link
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
    </div>
  );
}

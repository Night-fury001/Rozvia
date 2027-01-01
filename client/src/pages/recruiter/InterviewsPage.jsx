import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import {
  CalendarClock, Video, Phone, MapPin, ChevronDown,
  ChevronUp, ExternalLink, Clock, Users,
} from 'lucide-react';
import { interviewService } from '../../services/interviewService';
import { recruiterDashboardService } from '../../services/recruiterDashboardService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Avatar from '../../components/ui/Avatar';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatDateTime, formatRelativeTime } from '../../utils/formatters';

const MODE_ICON = { VIDEO: Video, PHONE: Phone, ONSITE: MapPin };
const MODE_LABEL = { VIDEO: 'Video call', PHONE: 'Phone call', ONSITE: 'On-site' };

const STATUS_STYLE = {
  SCHEDULED:   { background: '#eef4ec', color: '#2f5d33' },
  COMPLETED:   { background: '#f3f4f6', color: '#374151' },
  CANCELLED:   { background: '#fee2e2', color: '#b91c1c' },
  RESCHEDULED: { background: '#fef3c7', color: '#92400e' },
};

function InterviewCard({ app, index }) {
  const [expanded, setExpanded] = useState(false);
  const [interviews, setInterviews] = useState(null);
  const [loadingIv, setLoadingIv] = useState(false);

  const toggle = async () => {
    if (!expanded && interviews === null) {
      setLoadingIv(true);
      try {
        const data = await interviewService.getApplicationInterviews(app.id);
        setInterviews(data.interviews || []);
      } catch {
        setInterviews([]);
      } finally {
        setLoadingIv(false);
      }
    }
    setExpanded(v => !v);
  };

  const applicant = app.applicant || {};
  const job = app.job || {};

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="bg-[#fffaf0] border border-cream-200 rounded-2xl shadow-soft overflow-hidden"
    >
      {/* Header row */}
      <div className="flex items-center gap-4 p-5">
        {/* Avatar */}
        <Avatar src={applicant.avatarUrl} name={applicant.fullName} size="md" />

        {/* Name + role */}
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink-900">{applicant.fullName || 'Candidate'}</p>
          <p className="text-sm text-ink-500 truncate">{job.title || 'Position'}</p>
          {job.company?.name && (
            <p className="text-xs text-ink-400">{job.company.name}</p>
          )}
        </div>

        {/* Match score */}
        {app.matchScore != null && (
          <div className="shrink-0 text-center">
            <p className="text-lg font-bold" style={{ color: '#2f5d33' }}>
              {Math.round(app.matchScore)}%
            </p>
            <p className="text-[10px] text-ink-400">match</p>
          </div>
        )}

        {/* Application status */}
        <span className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
          style={{ background: '#fef3c7', color: '#92400e' }}>
          Interviewing
        </span>

        {/* Expand toggle */}
        <button onClick={toggle}
          className="shrink-0 rounded-full p-2 text-ink-400 hover:bg-cream-100 transition-colors">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Applicant skills */}
      {applicant.skills && applicant.skills.length > 0 && (
        <div className="px-5 pb-3 flex flex-wrap gap-1.5">
          {applicant.skills.slice(0, 6).map(us => (
            <span key={us.skill?.id || us.skillId}
              className="rounded-full border border-cream-200 bg-cream-50 px-2.5 py-0.5 text-[11px] text-ink-600">
              {us.skill?.name}{us.verifiedScore != null ? ` ✓ Verified · ${us.verifiedLevel} · ${us.verifiedScore}%` : ' · Unverified'}
            </span>
          ))}
          {applicant.skills.length > 6 && (
            <span className="text-[11px] text-ink-400 self-center">+{applicant.skills.length - 6} more</span>
          )}
        </div>
      )}

      {/* Action links */}
      <div className="px-5 pb-4 flex gap-2 border-t border-cream-100 pt-3">
        <Link to="/recruiter/applications"
          className="rounded-2xl border border-cream-300 px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-cream-50 transition-colors inline-flex items-center gap-1">
          <ExternalLink className="w-3 h-3" />
          View Application
        </Link>
        <button onClick={toggle}
          className="rounded-2xl border border-cream-300 px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-cream-50 transition-colors inline-flex items-center gap-1">
          <CalendarClock className="w-3 h-3" />
          {expanded ? 'Hide interviews' : 'View interviews'}
        </button>
      </div>

      {/* Expanded interviews list */}
      {expanded && (
        <div className="border-t border-cream-100 bg-cream-50/50 px-5 py-4">
          <p className="text-xs font-semibold text-ink-700 mb-3">Scheduled Interviews</p>
          {loadingIv ? (
            <p className="text-xs text-ink-400">Loading…</p>
          ) : !interviews || interviews.length === 0 ? (
            <p className="text-xs text-ink-400">No interviews scheduled yet for this application.</p>
          ) : (
            <div className="space-y-3">
              {interviews.map(iv => {
                const Icon = MODE_ICON[iv.mode] || Video;
                const statusStyle = STATUS_STYLE[iv.status] || STATUS_STYLE.SCHEDULED;
                const isPast = new Date(iv.scheduledAt) < new Date();
                return (
                  <div key={iv.id}
                    className="flex items-start gap-3 bg-[#fffaf0] border border-cream-200 rounded-xl p-3">
                    <div className="shrink-0 flex h-9 w-9 items-center justify-center rounded-xl bg-forest-50">
                      <Icon className="w-4 h-4 text-forest-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-ink-900">
                          {MODE_LABEL[iv.mode] || iv.mode}
                        </p>
                        <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={statusStyle}>
                          {iv.status}
                        </span>
                        {isPast && iv.status === 'SCHEDULED' && (
                          <span className="text-[10px] text-amber-600 font-medium">Past due</span>
                        )}
                      </div>
                      <p className="text-xs text-ink-600 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDateTime(iv.scheduledAt)} · {iv.durationMinutes} min
                      </p>
                      {iv.interviewerName && (
                        <p className="text-xs text-ink-500 mt-0.5">
                          Interviewer: {iv.interviewerName}
                        </p>
                      )}
                      {iv.meetingLink && (
                        <a href={iv.meetingLink} target="_blank" rel="noopener noreferrer"
                          className="text-xs font-medium mt-0.5 inline-flex items-center gap-1"
                          style={{ color: '#2f5d33' }}>
                          <ExternalLink className="w-3 h-3" />
                          Join meeting
                        </a>
                      )}
                      {iv.location && (
                        <p className="text-xs text-ink-500 mt-0.5 flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {iv.location}
                        </p>
                      )}
                      {iv.notes && (
                        <p className="text-xs text-ink-400 mt-1 italic">"{iv.notes}"</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}

export default function InterviewsPage() {
  const [applications, setApplications] = useState(null);
  const [upcoming,     setUpcoming]     = useState([]);
  const [isLoading,    setIsLoading]    = useState(true);
  const [filter,       setFilter]       = useState('all'); // 'all' | 'upcoming' | 'completed'

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        // Load all INTERVIEWING applications + upcoming interviews from dashboard
        const [appData, dashData] = await Promise.all([
          interviewService.getInterviewingApplications({ limit: 50, page: 1 }),
          recruiterDashboardService.getRecruiterDashboard(),
        ]);
        if (!cancelled) {
          setApplications(appData.applications || []);
          setUpcoming(dashData.upcomingInterviews || []);
        }
      } catch (err) {
        if (!cancelled) toast.error(getErrorMessage(err, 'Could not load interviews.'));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  if (isLoading) return <SkeletonList count={3} />;

  const apps = applications || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-ink-900">Interviews &amp; Events</h1>
          <p className="text-sm text-ink-500 mt-1">
            All candidates currently in the interview stage.
          </p>
        </div>
        {apps.length > 0 && (
          <div className="flex items-center gap-1 rounded-full bg-cream-100 p-1 shrink-0">
            {[
              { key: 'all',      label: 'All' },
              { key: 'upcoming', label: 'Upcoming' },
            ].map(tab => (
              <button key={tab.key} onClick={() => setFilter(tab.key)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  filter === tab.key ? 'bg-[#fffaf0] text-ink-900 shadow-soft' : 'text-ink-500 hover:text-ink-700'
                }`}>
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Upcoming interviews summary bar */}
      {upcoming.length > 0 && (
        <div className="bg-[#fffaf0] border border-cream-200 rounded-2xl p-4 shadow-soft">
          <div className="flex items-center gap-2 mb-3">
            <CalendarClock className="w-4 h-4 text-forest-600" />
            <p className="text-sm font-semibold text-ink-800">
              {upcoming.length} upcoming interview{upcoming.length > 1 ? 's' : ''} this week
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {upcoming.slice(0, 4).map(iv => (
              <div key={iv.id}
                className="flex items-center gap-3 rounded-xl bg-cream-50 border border-cream-200 px-3 py-2">
                <Avatar
                  src={iv.application?.applicant?.avatarUrl}
                  name={iv.application?.applicant?.fullName}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-900 truncate">
                    {iv.application?.applicant?.fullName || 'Candidate'}
                  </p>
                  <p className="text-[10px] text-ink-500 truncate">
                    {iv.application?.job?.title}
                  </p>
                </div>
                <p className="text-[10px] text-ink-400 shrink-0 ml-auto">
                  {new Date(iv.scheduledAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Candidate list */}
      {apps.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No candidates in interview stage"
          description="When you move applicants to 'Interviewing', they will appear here."
          action={
            <Link to="/recruiter/applications"
              className="inline-block rounded-full px-5 py-2 text-sm font-semibold text-white"
              style={{ background: '#2f5d33' }}>
              View Applications
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-ink-500">
            {apps.length} candidate{apps.length > 1 ? 's' : ''} in interview stage
          </p>
          {apps.map((app, i) => (
            <InterviewCard key={app.id} app={app} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}

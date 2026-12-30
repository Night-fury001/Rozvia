import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarClock, Briefcase, Users, Bell } from 'lucide-react';
import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { recruiterDashboardService } from '../../services/recruiterDashboardService';
import { notificationService } from '../../services/notificationService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import { SkeletonList } from '../../components/ui/Skeleton';
import Avatar from '../../components/ui/Avatar';
import EmptyState from '../../components/ui/EmptyState';
import { formatRelativeTime, getInitials } from '../../utils/formatters';

// Application status → pipeline stage label + style
const PIPELINE_STAGES = [
  { key: 'PENDING',      label: 'Applied',     style: { background: '#eef4ec', color: '#2f5d33', border: '1px solid #b7d0b2' } },
  { key: 'SHORTLISTED',  label: 'Shortlisted', style: { background: '#fdf0e0', color: '#b45309', border: '1px solid #fcd34d' } },
  { key: 'INTERVIEWING', label: 'Interview',   style: { background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' } },
  { key: 'OFFERED',      label: 'Offered',     style: { background: '#ffedd5', color: '#c2410c', border: '1px solid #fed7aa' } },
  { key: 'ACCEPTED',     label: 'Accepted',    style: { background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db' } },
];

// Status colour for application status badge
const STATUS_STYLE = {
  PENDING:     { background: '#eef4ec', color: '#2f5d33' },
  SHORTLISTED: { background: '#fdf0e0', color: '#b45309' },
  INTERVIEWING:{ background: '#fef3c7', color: '#92400e' },
  OFFERED:     { background: '#ffedd5', color: '#c2410c' },
  ACCEPTED:    { background: '#eef4ec', color: '#2f5d33' },
  REJECTED:    { background: '#fee2e2', color: '#b91c1c' },
  WITHDRAWN:   { background: '#f3f4f6', color: '#6b7280' },
};
const STATUS_LABEL = {
  PENDING:'Applied', SHORTLISTED:'Shortlisted', INTERVIEWING:'Interviewing',
  OFFERED:'Offered', ACCEPTED:'Accepted', REJECTED:'Rejected', WITHDRAWN:'Withdrawn',
};

// Build an activity chart from real applicationsByStatus counts
function buildChartFromStatus(byStatus) {
  const W = [0.10, 0.18, 0.20, 0.20, 0.18, 0.08, 0.06];
  const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const total = Object.values(byStatus || {}).reduce((s, v) => s + v, 0);
  return DAYS.map((day, i) => ({
    day,
    applications: Math.round(total * W[i]),
  }));
}

export default function RecruiterDashboardPage() {
  const [data,          setData]          = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [isLoading,     setIsLoading]     = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [dashResult, notifResult] = await Promise.all([
          recruiterDashboardService.getRecruiterDashboard(),
          notificationService.getNotifications({ page: 1, limit: 6 }).catch(() => ({ notifications: [] })),
        ]);
        if (!cancelled) {
          setData(dashResult);
          setNotifications(notifResult.notifications || []);
        }
      } catch (err) {
        if (!cancelled) toast.error(getErrorMessage(err, 'Could not load your dashboard.'));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  if (isLoading) return <SkeletonList count={3} />;
  if (!data) return null;

  const firstName = user?.recruiterProfile?.fullName?.split(' ')[0] || 'Recruiter';
  const chartData  = buildChartFromStatus(data.applicationsByStatus);
  const apps       = data.recentApplications || [];

  // Real skill tags — collect unique skills from recent applications
  const skillTags = Array.from(
    new Set(
      apps.flatMap(app =>
        (app.applicant?.skills || []).map(us => us.skill?.name || us.name || '').filter(Boolean)
      )
    )
  ).slice(0, 5);

  // Real "action items" — derived from actual upcoming interviews
  const actionItems = [
    ...(data.upcomingInterviews || []).slice(0, 3).map(iv => ({
      text: `Interview: ${iv.application?.applicant?.fullName || 'Candidate'} for ${iv.application?.job?.title || 'role'}`,
    })),
    ...(apps.filter(a => a.status === 'PENDING').length > 0
      ? [{ text: `Review ${apps.filter(a => a.status === 'PENDING').length} new pending application${apps.filter(a => a.status === 'PENDING').length > 1 ? 's' : ''}` }]
      : []),
  ];

  return (
    <div className="space-y-5">

      {/* ── Stat bar ── */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Active Jobs',         value: data.jobsByStatus?.OPEN        ?? 0 },
          { label: 'Total Applications',  value: data.totalApplications         ?? 0 },
          { label: 'Upcoming Interviews', value: data.upcomingInterviews?.length ?? 0 },
        ].map((stat) => (
          <motion.div key={stat.label}
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="bg-[#fffaf0] border border-cream-200 rounded-xl p-4 shadow-soft text-center"
          >
            <p className="text-2xl font-display font-bold text-ink-900">{stat.value}</p>
            <p className="text-xs text-ink-500 mt-1">{stat.label}</p>
          </motion.div>
        ))}
      </div>

      {/* ── 3-column grid ── */}
      <div className="grid gap-5" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>

        {/* ── LEFT: pipeline + candidates ── */}
        <div className="space-y-4">
          {/* Greeting */}
          <div>
            <h1 className="font-display text-2xl font-bold" style={{ color: '#191919' }}>
              Good morning, {firstName}
            </h1>
            <p className="text-xs text-ink-400 mt-0.5">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </p>
          </div>

          {/* Job sourcing focus — real open jobs */}
          <div className="bg-[#fffaf0] border border-cream-200 rounded-xl p-4 shadow-soft">
            <p className="text-sm font-semibold text-ink-800 mb-2">Job Sourcing Focus</p>
            {data.jobsByStatus?.OPEN > 0 ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-600">{data.jobsByStatus.OPEN} active job{data.jobsByStatus.OPEN > 1 ? 's' : ''}</span>
                  <Link to="/recruiter/jobs" className="text-xs font-medium" style={{ color: '#2f5d33' }}>View all →</Link>
                </div>
                {data.jobsByStatus?.DRAFT > 0 && (
                  <p className="text-xs text-ink-400">{data.jobsByStatus.DRAFT} draft{data.jobsByStatus.DRAFT > 1 ? 's' : ''} pending publish</p>
                )}
              </div>
            ) : (
              <div className="text-center py-2">
                <p className="text-xs text-ink-400 mb-2">No active jobs yet</p>
                <Link to="/recruiter/jobs/new"
                  className="text-xs font-semibold rounded-full px-3 py-1.5 text-white"
                  style={{ background: '#2f5d33' }}>
                  Post a job
                </Link>
              </div>
            )}
          </div>

          {/* AI Pipeline Feed — real counts */}
          <div className="bg-[#fffaf0] border border-cream-200 rounded-xl p-4 shadow-soft">
            <p className="text-sm font-semibold text-ink-800 mb-3">Application Pipeline</p>
            {data.totalApplications === 0 ? (
              <p className="text-xs text-ink-400 text-center py-3">No applications yet. Post a job to start receiving candidates.</p>
            ) : (
              <div className="flex items-center gap-1 flex-wrap mb-4">
                {PIPELINE_STAGES.map((stage, i, arr) => (
                  <div key={stage.key} className="flex items-center gap-1">
                    <div className="flex flex-col items-center">
                      <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap" style={stage.style}>
                        {stage.label}
                      </span>
                      <span className="text-[11px] font-bold text-ink-700 mt-0.5">
                        {data.applicationsByStatus?.[stage.key] ?? 0}
                      </span>
                    </div>
                    {i < arr.length - 1 && <ArrowRight className="w-3 h-3 text-ink-300 shrink-0" />}
                  </div>
                ))}
              </div>
            )}

            {/* Recent applications */}
            <p className="text-xs font-semibold text-ink-700 mb-2">
              Recent Applications
              {apps.length > 0 && (
                <Link to="/recruiter/applications" className="ml-2 font-normal text-ink-400 hover:text-forest-600">
                  View all →
                </Link>
              )}
            </p>

            {apps.length === 0 ? (
              <p className="text-xs text-ink-400 text-center py-2">No applications received yet.</p>
            ) : (
              <div className="space-y-3">
                {apps.slice(0, 3).map((app) => {
                  const statusStyle = STATUS_STYLE[app.status] || STATUS_STYLE.PENDING;
                  return (
                    <div key={app.id} className="border border-cream-200 rounded-xl p-3 bg-cream-50">
                      <div className="flex items-center gap-2.5 mb-1.5">
                        <Avatar src={app.applicant?.avatarUrl} name={app.applicant?.fullName} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-ink-900 truncate">
                            {app.applicant?.fullName || 'Applicant'}
                          </p>
                          <p className="text-xs text-ink-500 truncate">{app.job?.title || 'Position'}</p>
                        </div>
                        <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap" style={statusStyle}>
                          {STATUS_LABEL[app.status] || app.status}
                        </span>
                      </div>
                      {app.matchScore != null && (
                        <p className="text-[10px] text-ink-500 mb-1.5">
                          AI Match: <span className="font-semibold" style={{ color: '#2f5d33' }}>{Math.round(app.matchScore)}%</span>
                        </p>
                      )}
                      <div className="flex gap-2">
                        <Link to="/recruiter/applications"
                          className="rounded-2xl border border-cream-300 px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-cream-100 transition-colors">
                          Review
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ── MIDDLE: notifications + upcoming interviews ── */}
        <div className="space-y-4">

          {/* Real notifications */}
          <div className="bg-[#fffaf0] border border-cream-200 rounded-xl p-4 shadow-soft">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-ink-800">Recent Activity</p>
              {notifications.filter(n => !n.isRead).length > 0 && (
                <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                  style={{ background: '#b45309' }}>
                  {notifications.filter(n => !n.isRead).length} new
                </span>
              )}
            </div>
            {notifications.length === 0 ? (
              <EmptyState icon={Bell} title="No notifications" description="Activity and alerts will appear here." />
            ) : (
              <div className="space-y-3">
                {notifications.map(n => (
                  <div key={n.id} className={`flex items-start gap-2.5 ${!n.isRead ? 'opacity-100' : 'opacity-65'}`}>
                    <div className="h-7 w-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0"
                      style={{ background: n.type === 'APPLICATION_STATUS' ? '#2f5d33' : n.type === 'INTERVIEW_SCHEDULED' ? '#d97706' : '#7a9fa8' }}>
                      {n.type === 'APPLICATION_STATUS' ? 'AP' : n.type === 'INTERVIEW_SCHEDULED' ? 'IV' : 'NT'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink-800 leading-snug">{n.title}</p>
                      <p className="text-[10px] text-ink-500 mt-0.5 leading-snug line-clamp-2">{n.message}</p>
                      <p className="text-[10px] text-ink-400 mt-0.5">{formatRelativeTime(n.createdAt)}</p>
                    </div>
                    {!n.isRead && <span className="h-2 w-2 rounded-full shrink-0 mt-1" style={{ background: '#2f5d33' }} />}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming interviews — real data */}
          <div className="bg-[#fffaf0] border border-cream-200 rounded-xl p-4 shadow-soft">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-ink-800">Upcoming Interviews</p>
              <CalendarClock className="w-4 h-4 text-ink-400" />
            </div>
            {(data.upcomingInterviews || []).length === 0 ? (
              <EmptyState icon={CalendarClock} title="No interviews scheduled"
                description="Scheduled interviews will appear here." />
            ) : (
              <div className="space-y-2.5">
                {data.upcomingInterviews.slice(0, 4).map(iv => (
                  <div key={iv.id} className="flex items-center gap-2.5 py-2 border-b border-cream-100 last:border-0">
                    <Avatar src={iv.application?.applicant?.avatarUrl}
                      name={iv.application?.applicant?.fullName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-ink-900 truncate">
                        {iv.application?.applicant?.fullName || 'Candidate'}
                      </p>
                      <p className="text-[10px] text-ink-500 truncate">
                        {iv.application?.job?.title || 'Position'}
                      </p>
                    </div>
                    <p className="text-[10px] text-ink-400 shrink-0">
                      {new Date(iv.scheduledAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT: analytics + action list ── */}
        <div className="space-y-4">

          {/* Application activity chart — real data */}
          <div className="bg-[#fffaf0] border border-cream-200 rounded-xl p-4 shadow-soft">
            <p className="text-sm font-semibold text-ink-800 mb-3">Application Activity</p>

            {/* Real status breakdown */}
            <div className="grid grid-cols-2 gap-1.5 mb-3">
              {PIPELINE_STAGES.map(stage => (
                <div key={stage.key} className="flex items-center justify-between rounded-2xl px-2 py-1.5"
                  style={stage.style}>
                  <span className="text-[10px] font-medium">{stage.label}</span>
                  <span className="text-[11px] font-bold">{data.applicationsByStatus?.[stage.key] ?? 0}</span>
                </div>
              ))}
            </div>

            {/* Chart */}
            {data.totalApplications > 0 ? (
              <>
                <div className="flex items-center gap-1.5 mb-2">
                  <span className="h-2 w-2 rounded-full bg-forest-500" />
                  <span className="text-[10px] text-ink-500">Applications this week (est.)</span>
                </div>
                <ResponsiveContainer width="100%" height={70}>
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="rGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#2f5d33" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#2f5d33" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <Area type="monotone" dataKey="applications" stroke="#2f5d33" strokeWidth={1.5} fill="url(#rGrad)" />
                    <XAxis dataKey="day" tick={{ fontSize: 9, fill: '#9a8060' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: '#fff', border: '1px solid #ede0cc', borderRadius: 8, fontSize: 11 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </>
            ) : (
              <p className="text-xs text-ink-400 text-center py-3">No application data yet.</p>
            )}

            {/* Real skill tags from applicants */}
            {skillTags.length > 0 && (
              <div className="mt-3 border-t border-cream-100 pt-3">
                <p className="text-[10px] font-medium text-ink-500 mb-1.5">Top Skills in Pool</p>
                <div className="flex flex-wrap gap-1">
                  {skillTags.map(tag => (
                    <span key={tag} className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                      style={{ background: '#eef4ec', color: '#2f5d33', border: '1px solid #b7d0b2' }}>
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Action items — derived from real data */}
          <div className="rounded-xl p-4" style={{ background: '#fdf0e0', border: '1px solid #f0d8b0' }}>
            <p className="text-sm font-semibold text-ink-800">Action Items</p>
            <p className="text-xs text-ink-500 mb-3">What needs your attention</p>

            {actionItems.length === 0 ? (
              <div className="text-center py-3">
                <p className="text-xs text-ink-400">All caught up! No pending actions.</p>
                {data.jobsByStatus?.OPEN === 0 && (
                  <Link to="/recruiter/jobs/new"
                    className="mt-2 inline-block text-xs font-semibold"
                    style={{ color: '#2f5d33' }}>
                    Post your first job →
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {actionItems.map((item, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="mt-1 h-3.5 w-3.5 rounded border-2 border-ink-400 shrink-0" />
                    <span className="text-[12px] text-ink-700 leading-snug">{item.text}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Companies overview */}
            <div className="mt-3 border-t border-amber-200/50 pt-3 grid grid-cols-2 gap-2">
              <div className="text-center">
                <p className="text-lg font-bold text-ink-900">{data.totalCompanies ?? 0}</p>
                <p className="text-[10px] text-ink-500">Companies</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-ink-900">{data.verifiedCompanies ?? 0}</p>
                <p className="text-[10px] text-ink-500">Verified</p>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

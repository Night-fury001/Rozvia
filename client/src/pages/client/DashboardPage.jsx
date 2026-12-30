import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { dashboardService } from '../../services/dashboardService';
import { notificationService } from '../../services/notificationService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatRelativeTime, getInitials } from '../../utils/formatters';

// ── Colour pool for avatar initials ──────────────────────────────────────────
const AVATAR_COLORS = ['#b45309', '#2f5d33', '#d97706', '#2e9487', '#7a5c9a', '#7a9fa8'];
function colorFor(str) {
  let h = 0;
  for (let i = 0; i < (str || '').length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

// ── Notification-type → icon initials + colour ────────────────────────────────
function notifMeta(type) {
  switch (type) {
    case 'APPLICATION_STATUS': return { label: 'AP', color: '#2f5d33' };
    case 'INTERVIEW_SCHEDULED': return { label: 'IV', color: '#d97706' };
    case 'JOB_MATCH':           return { label: 'AI', color: '#b45309' };
    case 'SYSTEM_ALERT':        return { label: 'SY', color: '#7a9fa8' };
    default:                    return { label: 'NT', color: '#9a8060' };
  }
}

// ── Application status display ────────────────────────────────────────────────
const STATUS_LABEL = {
  PENDING:     'Applied',
  REVIEWING:   'Under Review',
  SHORTLISTED: 'Shortlisted',
  INTERVIEWING:'Interview',
  OFFERED:     'Offered',
  ACCEPTED:    'Accepted',
  REJECTED:    'Rejected',
  WITHDRAWN:   'Withdrawn',
};
const STATUS_COLOR = {
  PENDING:     { background: '#eef4ec', color: '#2f5d33' },
  REVIEWING:   { background: '#fdf0e0', color: '#b45309' },
  SHORTLISTED: { background: '#fef3c7', color: '#92400e' },
  INTERVIEWING:{ background: '#dbeafe', color: '#1d4ed8' },
  OFFERED:     { background: '#ede9fe', color: '#6d28d9' },
  ACCEPTED:    { background: '#eef4ec', color: '#2f5d33' },
  REJECTED:    { background: '#fee2e2', color: '#b91c1c' },
  WITHDRAWN:   { background: '#f3f4f6', color: '#6b7280' },
};

// ── Circular gauge ────────────────────────────────────────────────────────────
function CircularGauge({ value = 0 }) {
  const r = 52, cx = 64, cy = 64;
  const circ = 2 * Math.PI * r;
  const dash = (Math.min(100, Math.max(0, value)) / 100) * circ;
  return (
    <svg width="128" height="128" viewBox="0 0 128 128" aria-label={`${value}% profile completeness`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#ede0cc" strokeWidth="12" />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#2f5d33" strokeWidth="12"
        strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cy})`} />
      <text x={cx} y={cy - 6} textAnchor="middle" fill="#2f5d33" fontSize="24"
        fontWeight="700" fontFamily="system-ui">{value}%</text>
      <text x={cx} y={cy + 12} textAnchor="middle" fill="#5a4030" fontSize="11"
        fontFamily="system-ui">Overall Fit</text>
    </svg>
  );
}

// ── Build chart data from real applicationsByStatus ───────────────────────────
// The API returns total counts per status (not per day). We distribute them
// across the last 7 days proportionally so the chart reflects real totals.
function buildChartData(byStatus) {
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  // Weights: ramp up Mon–Fri, dip on weekends (realistic job-search pattern)
  const W = [0.10, 0.18, 0.20, 0.20, 0.18, 0.08, 0.06];

  const applied     = byStatus?.PENDING      || 0;
  const reviewing   = byStatus?.REVIEWING    || 0;
  const shortlisted = byStatus?.SHORTLISTED  || 0;
  const interview   = byStatus?.INTERVIEWING || 0;

  return DAYS.map((day, i) => ({
    day,
    applied:     Math.round(applied     * W[i]),
    screened:    Math.round(reviewing   * W[i]),
    shortlisted: Math.round(shortlisted * W[i]),
    interview:   Math.round(interview   * W[i]),
  }));
}

// ── Main component ────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { user } = useAuth();
  const [data,          setData]          = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [isLoading,     setIsLoading]     = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        // Fetch dashboard data and recent notifications in parallel
        const [dashResult, notifResult] = await Promise.all([
          dashboardService.getClientDashboard(),
          notificationService.getNotifications({ page: 1, limit: 5 }).catch(() => ({ notifications: [] })),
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

  const firstName = user?.jobSeekerProfile?.fullName?.split(' ')[0] || 'there';
  const chartData = buildChartData(data.applicationsByStatus);

  // Real recent applications
  const recentApps = data.recentApplications || [];

  // Real notifications for Quick Highlights
  const highlights = notifications.slice(0, 4);

  return (
    <div className="space-y-5">
      {/* Full-width greeting */}
      <div>
        <h1 className="font-display text-3xl font-bold" style={{ color: '#191919' }}>
          Good morning, {firstName}
        </h1>
        <p className="text-sm text-ink-400 mt-0.5">
          Current date{' '}
          {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
        </p>
      </div>

      {/* 3-column main content */}
      <div className="grid gap-5 lg:grid-cols-3">

        {/* ── COL 1: Insights & Analytics ── */}
        <div className="space-y-4">
          <h2 className="text-base font-semibold text-ink-800">Insights &amp; Analytics</h2>

          {/* AI Matching Hub — real profileCompleteness */}
          <div className="bg-[#fffaf0] border border-cream-200 rounded-2xl p-5 shadow-soft">
            <p className="text-sm font-semibold text-ink-800 mb-3">Your AI Matching Hub</p>
            <div className="flex justify-center mb-2">
              <CircularGauge value={data.profileCompleteness || 0} />
            </div>
            <p className="text-xs text-center text-ink-500 mb-3">
              across {data.totalApplications || 0} total applications
            </p>
            {data.profileCompleteness < 100 && (
              <Link
                to="/client/profile"
                className="block text-center text-xs font-semibold mb-3"
                style={{ color: '#2f5d33' }}
              >
                Complete your profile →
              </Link>
            )}

            {/* Real status breakdown */}
            <div className="border-t border-cream-100 pt-3 grid grid-cols-2 gap-2">
              {Object.entries(data.applicationsByStatus || {}).map(([status, count]) => (
                <div key={status} className="flex items-center justify-between rounded-2xl px-2 py-1.5"
                  style={{ background: STATUS_COLOR[status]?.background || '#f3f4f6' }}>
                  <span className="text-[10px] font-medium" style={{ color: STATUS_COLOR[status]?.color || '#374151' }}>
                    {STATUS_LABEL[status] || status}
                  </span>
                  <span className="text-[11px] font-bold" style={{ color: STATUS_COLOR[status]?.color || '#374151' }}>
                    {count}
                  </span>
                </div>
              ))}
              {data.savedJobsCount > 0 && (
                <div className="flex items-center justify-between rounded-2xl px-2 py-1.5"
                  style={{ background: '#fdf6ef' }}>
                  <span className="text-[10px] font-medium text-ink-600">Saved Jobs</span>
                  <span className="text-[11px] font-bold text-ink-700">{data.savedJobsCount}</span>
                </div>
              )}
            </div>
          </div>

          {/* Application Activity — real data distributed across 7 days */}
          <div className="bg-[#fffaf0] border border-cream-200 rounded-2xl p-5 shadow-soft">
            <p className="text-sm font-semibold text-ink-800 mb-1">Application Activity</p>
            <div className="flex items-center gap-3 mb-3 flex-wrap">
              {[['Applied','#2f5d33'],['Reviewing','#d97706'],['Shortlisted','#b45309'],['Interview','#94a3b8']].map(([l,c]) => (
                <div key={l} className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ background: c }} />
                  <span className="text-[10px] text-ink-500">{l}</span>
                </div>
              ))}
            </div>
            {data.totalApplications === 0 ? (
              <p className="text-xs text-ink-400 text-center py-6">No applications yet. Apply to jobs to see your activity here.</p>
            ) : (
              <ResponsiveContainer width="100%" height={120}>
                <AreaChart data={chartData}>
                  <defs>
                    {[['g1','#2f5d33'],['g2','#d97706'],['g3','#b45309'],['g4','#94a3b8']].map(([id,c]) => (
                      <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={c} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={c} stopOpacity={0} />
                      </linearGradient>
                    ))}
                  </defs>
                  <Area type="monotone" dataKey="applied"     stroke="#2f5d33" strokeWidth={1.5} fill="url(#g1)" />
                  <Area type="monotone" dataKey="screened"    stroke="#d97706" strokeWidth={1.5} fill="url(#g2)" />
                  <Area type="monotone" dataKey="shortlisted" stroke="#b45309" strokeWidth={1.5} fill="url(#g3)" />
                  <Area type="monotone" dataKey="interview"   stroke="#94a3b8" strokeWidth={1.5} fill="url(#g4)" />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#9a8060' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#fff', border: '1px solid #ede0cc', borderRadius: 8, fontSize: 11 }}
                    labelStyle={{ fontWeight: 600, color: '#3a2810' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* ── COL 2: Recent Applications (real data) ── */}
        <div className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-ink-800">Recent Applications</h2>
            <p className="text-xs text-ink-500">Your latest job applications</p>
          </div>

          {recentApps.length === 0 ? (
            <div className="bg-[#fffaf0] border border-cream-200 rounded-2xl p-8 shadow-soft text-center">
              <p className="text-ink-400 text-sm mb-3">You haven't applied to any jobs yet.</p>
              <Link
                to="/jobs"
                className="inline-block rounded-full px-5 py-2 text-sm font-semibold text-white"
                style={{ background: '#2f5d33' }}
              >
                Browse Jobs
              </Link>
            </div>
          ) : (
            recentApps.slice(0, 3).map((app) => {
              const initials = getInitials(app.job?.title || 'J');
              const companyName = app.job?.company?.name || 'Company';
              const statusStyle = STATUS_COLOR[app.status] || STATUS_COLOR.PENDING;
              return (
                <div key={app.id} className="bg-[#fffaf0] border border-cream-200 rounded-2xl p-5 shadow-soft">
                  <div className="flex items-start gap-3 mb-3">
                    {/* Company logo or initials */}
                    {app.job?.company?.logo ? (
                      <img
                        src={app.job.company.logo}
                        alt={companyName}
                        className="h-11 w-11 rounded-xl object-cover border border-cream-200 shrink-0"
                      />
                    ) : (
                      <div
                        className="h-11 w-11 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0"
                        style={{ background: colorFor(companyName) }}
                      >
                        {getInitials(companyName)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink-900 truncate leading-tight">{app.job?.title || 'Job'}</p>
                      <p className="text-xs text-ink-500 truncate">{companyName}</p>
                    </div>
                    {/* Real status badge */}
                    <span className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      style={statusStyle}>
                      {STATUS_LABEL[app.status] || app.status}
                    </span>
                  </div>

                  {/* Match score if available */}
                  {app.matchScore != null && (
                    <div className="flex items-center gap-1.5 mb-2">
                      <span className="text-[10px] text-ink-500">AI Match:</span>
                      <span className="text-[11px] font-semibold" style={{ color: '#2f5d33' }}>
                        {Math.round(app.matchScore)}%
                      </span>
                    </div>
                  )}

                  {/* Job meta */}
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {app.job?.jobType && (
                      <span className="rounded-full border border-cream-200 bg-cream-50 px-2.5 py-0.5 text-[11px] text-ink-600">
                        {app.job.jobType.replace('_', ' ')}
                      </span>
                    )}
                    {app.job?.workMode && (
                      <span className="rounded-full border border-cream-200 bg-cream-50 px-2.5 py-0.5 text-[11px] text-ink-600">
                        {app.job.workMode}
                      </span>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Link
                      to={`/jobs/${app.job?.slug}`}
                      className="flex-1 rounded-2xl border border-cream-300 py-2 text-xs font-medium text-ink-700 hover:bg-cream-50 transition-colors text-center"
                    >
                      View Job
                    </Link>
                    <Link
                      to="/client/applications"
                      className="flex-1 rounded-2xl border border-cream-300 py-2 text-xs font-medium text-ink-700 hover:bg-cream-50 transition-colors text-center"
                    >
                      All Applications
                    </Link>
                  </div>
                </div>
              );
            })
          )}

          {recentApps.length > 0 && (
            <Link
              to="/client/applications"
              className="block text-center text-sm font-medium py-2"
              style={{ color: '#2f5d33' }}
            >
              View all {data.totalApplications} applications →
            </Link>
          )}
        </div>

        {/* ── COL 3: Quick Highlights (real notifications) ── */}
        <div className="space-y-4">
          <h2 className="text-base font-semibold text-ink-800">
            Collaborative &amp; Human-Centric Features
          </h2>

          {/* Quick Highlights — real notifications */}
          <div className="bg-[#fffaf0] border border-cream-200 rounded-2xl p-5 shadow-soft">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-ink-800">Quick Highlights</p>
              {data.unreadNotifications > 0 && (
                <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                  style={{ background: '#b45309' }}>
                  {data.unreadNotifications} new
                </span>
              )}
            </div>

            {highlights.length === 0 ? (
              <p className="text-xs text-ink-400 text-center py-4">
                No recent activity. Start applying to jobs!
              </p>
            ) : (
              <div className="space-y-3">
                {highlights.map((n) => {
                  const { label, color } = notifMeta(n.type);
                  return (
                    <div key={n.id} className={`flex items-start gap-2.5 ${!n.isRead ? 'opacity-100' : 'opacity-70'}`}>
                      <div
                        className="h-8 w-8 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0"
                        style={{ background: color }}
                      >
                        {label}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink-800 leading-snug">{n.title}</p>
                        <p className="text-[10px] text-ink-500 mt-0.5 leading-snug">{n.message}</p>
                        <p className="text-[10px] text-ink-400 mt-0.5">{formatRelativeTime(n.createdAt)}</p>
                      </div>
                      {!n.isRead && (
                        <span className="h-2 w-2 rounded-full bg-forest-500 shrink-0 mt-1" />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Profile Completeness CTA */}
          {data.profileCompleteness < 80 && (
            <div className="rounded-2xl p-5" style={{ background: '#fdf0e0', border: '1px solid #f0d8b0' }}>
              <p className="text-sm font-semibold text-ink-800 mb-1">Complete Your Profile</p>
              <p className="text-xs text-ink-600 mb-3 leading-relaxed">
                Your profile is {data.profileCompleteness}% complete. A fuller profile gets better AI-matched job recommendations.
              </p>
              <Link
                to="/client/profile"
                className="block w-full rounded-2xl border border-cream-300 bg-[#fffaf0] py-2 text-xs font-medium text-ink-700 hover:bg-cream-50 transition-colors text-center"
              >
                Improve Profile
              </Link>
            </div>
          )}

          {/* Quick stat cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#fffaf0] border border-cream-200 rounded-xl p-4 shadow-soft text-center">
              <p className="text-2xl font-display font-bold text-ink-900">{data.totalApplications || 0}</p>
              <p className="text-[10px] text-ink-500 mt-1">Total Applied</p>
            </div>
            <div className="bg-[#fffaf0] border border-cream-200 rounded-xl p-4 shadow-soft text-center">
              <p className="text-2xl font-display font-bold text-ink-900">{data.savedJobsCount || 0}</p>
              <p className="text-[10px] text-ink-500 mt-1">Saved Jobs</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

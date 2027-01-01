import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Sparkles, AlertCircle, Users } from 'lucide-react';
import Badge from './ui/Badge';
import ProgressBar from './ui/ProgressBar';
import { formatLocation, formatRelativeTime, getInitials } from '../utils/formatters';
import { useCurrency } from '../context/CurrencyContext';
import { JOB_TYPE_LABELS, WORK_MODE_LABELS, matchScoreColor, matchScoreBg } from '../utils/constants';

/**
 * Professional-network style list card: square company logo block, title,
 * company, location · posted · applicants meta line, salary and match badge,
 * with the save bookmark pinned top-right.
 *
 * matchScore — the AI-computed score from the backend (0-100 or null/undefined)
 * profileSkills — array of skill name strings from the logged-in user's profile
 * jobSkills — array of required skill name strings from the job (job.requiredSkills)
 */
export default function JobCard({ job, index = 0, isSaved, onToggleSave, matchScore, saving, profileSkills = [], showMatchHint = true }) {
  const { formatSalary } = useCurrency();

  // Compute instant local skill overlap so users see meaningful data
  // even before the async AI score loads or when score is 0.
  const jobRequiredSkills = (job.requiredSkills || []).map(rs => rs.skill?.name || rs.name || '');
  const profileSkillsLower = profileSkills.map(s => s.toLowerCase());
  const matchedSkills = jobRequiredSkills.filter(s => profileSkillsLower.includes(s.toLowerCase()));
  const missingSkills = jobRequiredSkills.filter(s => !profileSkillsLower.includes(s.toLowerCase()));
  const localSkillPct = jobRequiredSkills.length > 0
    ? Math.round((matchedSkills.length / jobRequiredSkills.length) * 100)
    : null;

  // Use AI score if available and > 0, otherwise fall back to local skill pct
  const displayScore = (typeof matchScore === 'number' && matchScore > 0)
    ? matchScore
    : localSkillPct;

  const applicants =
    typeof job._count?.applications === 'number'
      ? job._count.applications
      : typeof job.applicationsCount === 'number'
        ? job.applicationsCount
        : typeof job.applicationCount === 'number'
          ? job.applicationCount
          : null;

  const postedDate = job.postedAt || job.createdAt;
  const isNew = postedDate && Date.now() - new Date(postedDate).getTime() <= 3 * 24 * 3600 * 1000;
  const meta = [
    formatLocation(job.location),
    postedDate ? `Posted ${formatRelativeTime(postedDate)}` : '',
  ].filter(Boolean);

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.05, 0.4), ease: [0.16, 1, 0.3, 1] }}
      className="surface relative rounded-3xl p-4 transition-shadow hover:shadow-glow sm:p-5"
    >
      {onToggleSave && (
        <button
          onClick={() => onToggleSave(job.id, isSaved)}
          disabled={saving}
          className="absolute right-2 top-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full p-2 text-ink-400 hover:bg-ink-100 hover:text-brand-600 focus-ring disabled:opacity-50"
          aria-label={isSaved ? 'Unsave job' : 'Save job'}
        >
          {isSaved ? <BookmarkCheck className="w-5 h-5 text-brand-600" /> : <Bookmark className="w-5 h-5" />}
        </button>
      )}

      <div className="flex items-start gap-3.5">
        {/* Square-ish company logo block */}
        <Link
          to={`/jobs/${job.slug}`}
          aria-hidden="true"
          tabIndex={-1}
          className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-ink-200 bg-brand-100 text-sm font-bold text-brand-700"
        >
          {job.company?.logo ? (
            <img src={job.company.logo} alt="" className="h-full w-full object-cover" />
          ) : (
            getInitials(job.company?.name)
          )}
        </Link>

        <div className="min-w-0 flex-1 pr-8">
          <h3 className="text-[15px] font-semibold leading-snug text-ink-900">
            <Link to={`/jobs/${job.slug}`} className="hover:text-brand-600 hover:underline">
              {job.title}
            </Link>
          </h3>
          {job.company?.name && (
            <p className="mt-0.5 truncate text-sm text-ink-700">{job.company.name}</p>
          )}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-ink-500">
            <span>{meta.join(' · ')}</span>
            {applicants !== null && (
              <span className="inline-flex items-center gap-1">
                <span aria-hidden="true">·</span>
                <Users className="h-3.5 w-3.5" />
                {applicants} applicant{applicants === 1 ? '' : 's'}
              </span>
            )}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {JOB_TYPE_LABELS[job.jobType] && <Badge variant="brand">{JOB_TYPE_LABELS[job.jobType]}</Badge>}
            {WORK_MODE_LABELS[job.workMode] && <Badge>{WORK_MODE_LABELS[job.workMode]}</Badge>}
            {job.verificationStatus === 'VERIFIED' && (
              <span title={`${job.verificationNote || 'Verified source'}${job.verifiedAt ? ` · checked ${new Date(job.verifiedAt).toLocaleDateString()}` : ''}. Source + link + scam checks only — not a guarantee.`}>
                <Badge variant="emerald">✓ Verified</Badge>
              </span>
            )}
            {job.isFeatured && (!job.featuredUntil || new Date(job.featuredUntil) > new Date()) && <Badge variant="amber">★ Featured</Badge>}
            {isNew && <Badge variant="emerald">New</Badge>}
            {job.jobField && <Badge>{job.jobField}</Badge>}
            {(job.eligibleDegrees || []).slice(0, 3).map((d) => <Badge key={d} variant="brand">{d}</Badge>)}
            {job.sourceName && <Badge variant="amber">via {job.sourceName}</Badge>}
          </div>

          {/* Required skills with matched/missing colouring */}
          {jobRequiredSkills.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {matchedSkills.map(skill => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-medium text-brand-700"
                >
                  ✓ {skill}
                </span>
              ))}
              {missingSkills.slice(0, 4).map(skill => (
                <span
                  key={skill}
                  className="rounded-full border border-peach-200 bg-peach-100 px-2.5 py-0.5 text-[11px] font-medium text-ink-600"
                >
                  {skill}
                </span>
              ))}
              {missingSkills.length > 4 && (
                <span className="rounded-full px-2.5 py-0.5 text-[11px] text-ink-400">
                  +{missingSkills.length - 4} more
                </span>
              )}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-ink-100 pt-3">
            <span className="text-sm font-semibold text-ink-800">
              {formatSalary(job.salaryMin, job.salaryMax, job.currency)}
            </span>

            {/* Match score badge */}
            {displayScore !== null && (profileSkills.length > 0 || typeof matchScore === 'number') ? (
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span className={matchScoreColor(displayScore)}>{displayScore}% match</span>
                </span>
                <span className="hidden w-16 sm:block">
                  <ProgressBar value={displayScore} colorClassName={matchScoreBg(displayScore)} heightClassName="h-1.5" />
                </span>
              </div>
            ) : profileSkills.length === 0 && showMatchHint ? (
              <Link
                to="/client/profile"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
              >
                <AlertCircle className="w-3.5 h-3.5" />
                Add skills to see match
              </Link>
            ) : null}
          </div>

          {/* Nudge when has skills but no resume uploaded (score might be low) */}
          {profileSkills.length > 0 && typeof matchScore === 'number' && matchScore < 20 && matchedSkills.length === 0 && (
            <p className="mt-2 border-t border-ink-100 pt-2 text-[11px] text-ink-400">
              No required skills match your profile yet.{' '}
              <Link to="/client/profile" className="font-medium text-brand-600 underline">Update your skills</Link>
              {' '}to improve this score.
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {job.sourceUrl ? (
              <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-ring sm:flex-none">
                Apply on {job.sourceName || 'original site'}
              </a>
            ) : (
              <Link to={`/jobs/${job.slug}`}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-ring sm:flex-none">
                Apply now
              </Link>
            )}
            {onToggleSave && (
              <button
                type="button"
                onClick={() => onToggleSave(job.id, isSaved)}
                disabled={saving}
                aria-pressed={Boolean(isSaved)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-brand-600 px-5 py-2.5 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-ring disabled:opacity-50"
              >
                {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                {isSaved ? 'Saved' : 'Save'}
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.article>
  );
}

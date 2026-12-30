import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, MapPin, Briefcase, Clock, Sparkles, AlertCircle } from 'lucide-react';
import Badge from './ui/Badge';
import ProgressBar from './ui/ProgressBar';
import { formatSalaryRange, formatLocation, formatRelativeTime } from '../utils/formatters';
import { JOB_TYPE_LABELS, WORK_MODE_LABELS, matchScoreColor, matchScoreBg } from '../utils/constants';

/**
 * matchScore — the AI-computed score from the backend (0-100 or null/undefined)
 * profileSkills — array of skill name strings from the logged-in user's profile
 * jobSkills — array of required skill name strings from the job (job.requiredSkills)
 */
export default function JobCard({ job, index = 0, isSaved, onToggleSave, matchScore, saving, profileSkills = [] }) {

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

  const hasNoSkills = profileSkills.length === 0;
  const isZeroMatch = displayScore === 0 || displayScore === null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.05, 0.4), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3 }}
      className="surface p-5 flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-3">
        <Link to={`/jobs/${job.slug}`} className="flex items-start gap-3 min-w-0 group">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-ink-100 border border-ink-200">
            {job.company?.logo ? (
              <img src={job.company.logo} alt={job.company.name} className="h-full w-full object-cover" />
            ) : (
              <Briefcase className="w-5 h-5 text-ink-400" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-ink-900 group-hover:text-brand-600 transition-colors truncate">
              {job.title}
            </h3>
            <p className="text-sm text-ink-500 truncate">{job.company?.name}</p>
          </div>
        </Link>

        {onToggleSave && (
          <button
            onClick={() => onToggleSave(job.id, isSaved)}
            disabled={saving}
            className="shrink-0 rounded-full p-2 text-ink-400 hover:bg-ink-100 hover:text-brand-600 focus-ring disabled:opacity-50"
            aria-label={isSaved ? 'Unsave job' : 'Save job'}
          >
            {isSaved ? <BookmarkCheck className="w-5 h-5 text-brand-500" /> : <Bookmark className="w-5 h-5" />}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
        <span className="inline-flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5" />
          {formatLocation(job.location)}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" />
          {formatRelativeTime(job.createdAt)}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Badge variant="brand">{JOB_TYPE_LABELS[job.jobType]}</Badge>
        <Badge>{WORK_MODE_LABELS[job.workMode]}</Badge>
      </div>

      {/* Required skills with matched/missing colouring */}
      {jobRequiredSkills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {matchedSkills.map(skill => (
            <span key={skill}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
              style={{ background: '#d4e8d4', color: '#2d6b30', border: '1px solid #a9c9aa' }}>
              ✓ {skill}
            </span>
          ))}
          {missingSkills.slice(0, 4).map(skill => (
            <span key={skill}
              className="rounded-full px-2.5 py-0.5 text-[11px] font-medium border border-cream-200 bg-cream-50 text-ink-500">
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

      <div className="flex items-center justify-between pt-1">
        <span className="text-sm font-medium text-ink-800">
          {formatSalaryRange(job.salaryMin, job.salaryMax, job.currency)}
        </span>

        {/* Match score section */}
        {profileSkills.length > 0 && displayScore !== null ? (
          <div className="flex flex-col items-end gap-1 min-w-[80px]">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" style={{ color: displayScore >= 60 ? '#2d6b30' : '#9a8060' }} />
              <span className={`text-sm font-semibold ${matchScoreColor(displayScore)}`}>
                {displayScore}%
              </span>
              <span className="text-xs text-ink-400">match</span>
            </div>
            <div className="w-20">
              <ProgressBar value={displayScore} colorClassName={matchScoreBg(displayScore)} heightClassName="h-1.5" />
            </div>
          </div>
        ) : profileSkills.length === 0 ? (
          <Link to="/client/profile"
            className="flex items-center gap-1 text-xs font-medium"
            style={{ color: '#c04a18' }}>
            <AlertCircle className="w-3.5 h-3.5" />
            Add skills to see match
          </Link>
        ) : null}
      </div>

      {/* Nudge when has skills but no resume uploaded (score might be low) */}
      {profileSkills.length > 0 && typeof matchScore === 'number' && matchScore < 20 && matchedSkills.length === 0 && (
        <p className="text-[11px] text-ink-400 border-t border-cream-100 pt-2">
          No required skills match your profile yet.{' '}
          <Link to="/client/profile" className="underline" style={{ color: '#2d6b30' }}>Update your skills</Link>
          {' '}to improve this score.
        </p>
      )}
    </motion.div>
  );
}

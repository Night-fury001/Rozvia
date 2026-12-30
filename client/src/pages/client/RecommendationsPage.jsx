import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { Sparkles, MapPin, AlertCircle, CheckCircle, XCircle, Upload } from 'lucide-react';
import { aiService } from '../../services/aiService';
import { profileService } from '../../services/profileService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Badge from '../../components/ui/Badge';
import ProgressBar from '../../components/ui/ProgressBar';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { matchScoreColor, matchScoreBg } from '../../utils/constants';
import { formatSalaryRange, formatLocation } from '../../utils/formatters';

export default function RecommendationsPage() {
  const [recommendations, setRecommendations] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [recData, profileData] = await Promise.all([
          aiService.getRecommendations({ limit: 10 }),
          profileService.getProfile(),
        ]);
        if (!cancelled) {
          setRecommendations(recData.recommendations);
          setProfile(profileData.profile);
        }
      } catch (err) {
        toast.error(getErrorMessage(err, 'Could not load your recommendations.'));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  const userSkillNames = (profile?.skills || []).map(us => us.skill?.name || '').filter(Boolean);
  const hasSkills = userSkillNames.length > 0;
  const hasResume = Boolean(profile?.resumeUrl);
  const allZero = recommendations?.every(r => r.matchScore === 0);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-brand-500" />
          <h1 className="text-2xl font-display font-bold text-ink-900">Your AI matches</h1>
        </div>
        <p className="text-sm text-ink-500 mt-1">
          Ranked by how well your profile fits each open role — updated as you build out your profile.
        </p>
      </div>

      {/* Profile completeness guidance — shown when profile is incomplete */}
      {!isLoading && profile && (!hasSkills || !hasResume) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 space-y-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-800">
                Your match scores are {allZero ? '0%' : 'low'} because your profile needs more information
              </p>
              <p className="text-xs text-amber-700 mt-1">
                The match engine uses two signals: your skills list (40%) and your resume text (60%).
                Both must be filled in to get accurate scores.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {/* Skills status */}
            <div className={`flex items-start gap-3 rounded-xl p-3 ${hasSkills ? 'bg-green-50 border border-green-200' : 'bg-[#fffaf0] border border-amber-200'}`}>
              {hasSkills
                ? <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                : <XCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />}
              <div>
                <p className={`text-sm font-medium ${hasSkills ? 'text-green-800' : 'text-ink-800'}`}>
                  Skills — {hasSkills ? `${userSkillNames.length} added ✓` : 'None added'}
                </p>
                {!hasSkills && (
                  <>
                    <p className="text-xs text-ink-500 mt-0.5">Add the skills you know to enable skill-match scoring (40% of total score).</p>
                    <Link to="/client/profile" className="text-xs font-semibold mt-1 inline-block" style={{ color: '#2f5d33' }}>
                      Add skills →
                    </Link>
                  </>
                )}
                {hasSkills && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {userSkillNames.slice(0, 5).map(s => (
                      <span key={s} className="text-[10px] rounded-full bg-green-100 text-green-700 px-2 py-0.5">{s}</span>
                    ))}
                    {userSkillNames.length > 5 && <span className="text-[10px] text-ink-400">+{userSkillNames.length - 5}</span>}
                  </div>
                )}
              </div>
            </div>

            {/* Resume status */}
            <div className={`flex items-start gap-3 rounded-xl p-3 ${hasResume ? 'bg-green-50 border border-green-200' : 'bg-[#fffaf0] border border-amber-200'}`}>
              {hasResume
                ? <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                : <Upload className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />}
              <div>
                <p className={`text-sm font-medium ${hasResume ? 'text-green-800' : 'text-ink-800'}`}>
                  Resume — {hasResume ? 'Uploaded ✓' : 'Not uploaded'}
                </p>
                {!hasResume && (
                  <>
                    <p className="text-xs text-ink-500 mt-0.5">Upload your resume (PDF/DOCX) to enable semantic AI matching (60% of total score).</p>
                    <Link to="/client/profile" className="text-xs font-semibold mt-1 inline-block" style={{ color: '#2f5d33' }}>
                      Upload resume →
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <SkeletonList count={4} />
      ) : !recommendations || recommendations.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No matches yet"
          description="Complete your profile with skills and experience to get personalized recommendations."
        />
      ) : (
        <div className="space-y-4">
          {recommendations.map((rec, i) => {
            // requiredSkills now included in job response from server
            const jobSkills = (rec.job.requiredSkills || []).map(rs => rs.skill?.name || '').filter(Boolean);
            const userSkillsLower = userSkillNames.map(s => s.toLowerCase());
            const matchedSkills = jobSkills.filter(s => userSkillsLower.includes(s.toLowerCase()));
            const missingSkills = jobSkills.filter(s => !userSkillsLower.includes(s.toLowerCase()));

            // Local skill overlap as fallback when server score is 0 and
            // we have skills data to compute it from
            const localPct = jobSkills.length > 0
              ? Math.round((matchedSkills.length / jobSkills.length) * 100)
              : null;

            // Use server AI score if it's > 0 (fresh after server fix),
            // otherwise fall back to local skill overlap
            const displayScore = rec.matchScore > 0
              ? rec.matchScore
              : (localPct !== null ? localPct : 0);

            return (
              <motion.div
                key={rec.job.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: Math.min(i * 0.06, 0.4), ease: [0.16, 1, 0.3, 1] }}
                className="surface p-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <Link to={`/jobs/${rec.job.slug}`} className="font-semibold text-ink-900 hover:text-brand-600">
                      {rec.job.title}
                    </Link>
                    <p className="text-sm text-ink-500">{rec.job.company?.name}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-ink-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {formatLocation(rec.job.location)}
                      </span>
                      <span>{formatSalaryRange(rec.job.salaryMin, rec.job.salaryMax, rec.job.currency)}</span>
                    </div>

                    {/* Matched skills — green */}
                    {matchedSkills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {matchedSkills.map(skill => (
                          <span key={skill}
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                            style={{ background: '#eef4ec', color: '#2f5d33', border: '1px solid #b7d0b2' }}>
                            ✓ {skill}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Missing skills — amber */}
                    {missingSkills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {missingSkills.slice(0, 4).map(skill => (
                          <Badge key={skill} variant="amber">{skill}</Badge>
                        ))}
                        {missingSkills.length > 4 && (
                          <span className="text-xs text-ink-400 self-center">+{missingSkills.length - 4} more missing</span>
                        )}
                      </div>
                    )}

                    {/* Recommendations from AI */}
                    {rec.matchScore > 0 && rec.skillGaps && rec.skillGaps.length === 0 && (
                      <p className="text-xs text-green-700 mt-2 font-medium">✓ Strong match — your skills align well with this role.</p>
                    )}
                  </div>

                  {/* Score column */}
                  <div className="sm:w-44 shrink-0">
                    <div className="flex items-baseline justify-between mb-1.5">
                      <span className={`text-2xl font-display font-bold ${matchScoreColor(displayScore)}`}>
                        {displayScore}%
                      </span>
                      <span className="text-xs text-ink-400">match</span>
                    </div>
                    <ProgressBar value={displayScore} colorClassName={matchScoreBg(displayScore)} />

                    {/* Score explanation */}
                    <div className="mt-2 space-y-1">
                      {jobSkills.length > 0 && (
                        <p className="text-[10px] text-ink-500">
                          Skills: {matchedSkills.length}/{jobSkills.length} matched
                        </p>
                      )}
                      {rec.matchScore > 0 && hasResume && (
                        <p className="text-[10px] text-ink-400">AI + skills score</p>
                      )}
                      {rec.matchScore > 0 && !hasResume && (
                        <p className="text-[10px] text-amber-600">Skills-only score · upload resume to improve</p>
                      )}
                      {rec.matchScore === 0 && localPct !== null && localPct > 0 && (
                        <p className="text-[10px] text-amber-600">Skill overlap only · upload resume for full AI score</p>
                      )}
                      {rec.matchScore === 0 && (localPct === null || localPct === 0) && (
                        <p className="text-[10px] text-amber-600">Add matching skills to your profile</p>
                      )}
                    </div>

                    <Link
                      to={`/jobs/${rec.job.slug}`}
                      className="mt-3 block text-center rounded-2xl border border-cream-300 py-1.5 text-xs font-medium text-ink-700 hover:bg-cream-50 transition-colors"
                    >
                      View & Apply
                    </Link>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

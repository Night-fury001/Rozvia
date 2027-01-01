import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import {
  MapPin,
  Briefcase,
  Bookmark,
  BookmarkCheck,
  Building2,
  Sparkles,
  CheckCircle2,
  Clock,
  Users,
} from 'lucide-react';
import { jobService } from '../../services/jobService';
import { aiService } from '../../services/aiService';
import api, { unwrap, getErrorMessage } from '../../utils/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import { applySchema } from '../../utils/schemas';
import Badge from '../../components/ui/Badge';
import ReportImpersonationButton from '../../components/ReportImpersonationButton';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import TextArea from '../../components/ui/TextArea';
import ProgressBar from '../../components/ui/ProgressBar';
import { SkeletonCard } from '../../components/ui/Skeleton';
import {
  JOB_TYPE_LABELS,
  WORK_MODE_LABELS,
  EXPERIENCE_LEVEL_LABELS,
  matchScoreColor,
  matchScoreBg,
} from '../../utils/constants';
import { formatSalaryRange, formatLocation, formatDate, formatRelativeTime, getInitials } from '../../utils/formatters';
import { useCurrency, CurrencySelector } from '../../context/CurrencyContext';

export default function JobDetailPage() {
  const { formatSalary, meta, ratesDate } = useCurrency();
  const { slug } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuth();

  const [job, setJob] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [applyOpen, setApplyOpen] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [match, setMatch] = useState(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [applied, setApplied] = useState(false);
  const [similarJobs, setSimilarJobs] = useState([]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({ resolver: zodResolver(applySchema) });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      try {
        const { job: fetched } = await jobService.getJobBySlug(slug);
        if (!cancelled) setJob(fetched);
      } catch (err) {
        toast.error(getErrorMessage(err, 'This job posting could not be found.'));
        navigate('/jobs');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, navigate]);

  useEffect(() => {
    if (!job || !isAuthenticated || role !== 'CLIENT') return;
    let cancelled = false;
    setMatchLoading(true);
    aiService
      .getJobMatch(job.id)
      .then(({ analysis }) => {
        if (!cancelled) setMatch(analysis);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setMatchLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [job, isAuthenticated, role]);


  useEffect(() => {
    const categoryId = job?.categoryId || job?.category?.id;
    if (!job || !categoryId) return;
    let cancelled = false;
    jobService
      .searchJobs({ categoryId, limit: 5 })
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data?.jobs) ? data.jobs : [];
        setSimilarJobs(list.filter((j) => j.id !== job.id && j.slug !== job.slug).slice(0, 4));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [job]);

  const handleToggleSave = async () => {
    if (!isAuthenticated) {
      toast.error('Log in as a job seeker to save jobs.');
      return;
    }
    setIsSaving(true);
    try {
      if (job.isSaved) {
        await jobService.unsaveJob(job.id);
        toast.success('Removed from saved jobs.');
      } else {
        await jobService.saveJob(job.id);
        toast.success('Job saved.');
      }
      setJob((prev) => ({ ...prev, isSaved: !prev.isSaved }));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const copyProfileLink = async () => {
    const link = `${window.location.origin}/candidate/profile`;
    try { await navigator.clipboard.writeText(link); toast.success('Rozvia profile link copied. Note: it opens your profile after login — Rozvia has no public profile page yet.'); }
    catch { toast.error(`Copy this link: ${link}`); }
  };
  const downloadResume = async () => {
    if (!isAuthenticated) { toast.error('Login first, then download your resume.'); navigate('/login'); return; }
    try {
      const d = await unwrap(api.get('/client/resumes'));
      const r = (d.resumes || [])[0];
      if (!r) { toast.error('No resume uploaded yet. Upload it from your profile first.'); navigate('/candidate/profile'); return; }
      const url = r.url || r.fileUrl || r.resumeUrl;
      const res = await api.get(url, { responseType: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(res.data);
      a.download = r.fileName || r.name || 'resume.pdf';
      a.click(); URL.revokeObjectURL(a.href);
      toast.success('Resume downloaded — upload it on the other site.');
    } catch (err) { toast.error(getErrorMessage(err, 'Could not download resume.')); }
  };
  const handleExternalApply = () => {
    if (!isAuthenticated || role !== 'CLIENT') return;
    unwrap(api.post('/client/tracker', { title: job.title, company: job.company?.name || job.sourceName || 'External', link: job.sourceUrl, status: 'APPLIED', notes: `Applied via ${job.sourceName || 'original site'} from Rozvia` }))
      .then(() => toast.success('Saved to your Application Tracker.'))
      .catch(() => toast.error('Could not save to tracker — apply page still opened.'));
  };

  const openApply = () => {
    if (!isAuthenticated) {
      toast.error('Log in as a job seeker to apply.');
      navigate('/login');
      return;
    }
    if (role !== 'CLIENT') {
      toast.error('Only job seeker accounts can apply to jobs.');
      return;
    }
    setApplyOpen(true);
  };

  const onApply = async (data) => {
    setIsApplying(true);
    try {
      await jobService.applyToJob(job.id, data);
      toast.success('Application submitted!');
      setApplied(true);
      setApplyOpen(false);
      reset();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not submit your application.'));
    } finally {
      setIsApplying(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        <SkeletonCard />
      </div>
    );
  }
  if (!job) return null;

  const applicants =
    typeof job._count?.applications === 'number'
      ? job._count.applications
      : typeof job.applicationsCount === 'number'
        ? job.applicationsCount
        : typeof job.applicationCount === 'number'
          ? job.applicationCount
          : null;

  const facts = [
    JOB_TYPE_LABELS[job.jobType] && { label: 'Job type', value: JOB_TYPE_LABELS[job.jobType] },
    WORK_MODE_LABELS[job.workMode] && { label: 'Work mode', value: WORK_MODE_LABELS[job.workMode] },
    EXPERIENCE_LEVEL_LABELS[job.experienceLevel] && {
      label: 'Experience',
      value: EXPERIENCE_LEVEL_LABELS[job.experienceLevel],
    },
    { label: 'Location', value: formatLocation(job.location) },
    { label: 'Posted', value: formatDate(job.postedAt || job.createdAt) },
    applicants !== null && { label: 'Applicants', value: String(applicants) },
  ].filter(Boolean);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      {/* Cover header card */}
      <motion.header
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface overflow-hidden rounded-2xl"
      >
        <div className="h-20 bg-gradient-to-r from-brand-800 via-brand-600 to-brand-500 sm:h-24" aria-hidden="true" />
        <div className="px-5 pb-6 sm:px-7">
          <div className="-mt-10 mb-3 flex h-20 w-20 items-center justify-center overflow-hidden rounded-md border border-ink-200 bg-[#fffaf0] text-xl font-bold text-brand-700 shadow-soft">
            {job.company?.logo ? (
              <img src={job.company.logo} alt={job.company.name || ''} className="h-full w-full object-cover" />
            ) : job.company?.name ? (
              getInitials(job.company.name)
            ) : (
              <Building2 className="h-8 w-8 text-ink-400" />
            )}
          </div>
          <h1 className="text-2xl font-bold leading-tight text-ink-900">{job.title}</h1>
          {job.company?.name && (
            <p className="mt-1 text-[15px] text-ink-700">
              {job.company.slug ? (
                <Link to={`/companies/${job.company.slug}`} className="font-medium hover:text-brand-600 hover:underline">
                  {job.company.name}
                </Link>
              ) : (
                job.company.name
              )}
            </p>
          )}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {formatLocation(job.location)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-4 w-4" />
              Posted {formatRelativeTime(job.postedAt || job.createdAt) || formatDate(job.postedAt || job.createdAt)}
            </span>
            {applicants !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  {applicants} applicant{applicants === 1 ? '' : 's'}
                </span>
              </>
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {job.verificationStatus === 'VERIFIED' && (
              <span title={`${job.verificationNote || 'Verified source'}${job.verifiedAt ? ` · checked ${new Date(job.verifiedAt).toLocaleDateString()}` : ''}. Source + link + scam checks only — not a guarantee.`}>
                <Badge variant="emerald">✓ Verified</Badge>
              </span>
            )}
            {(job.postedAt || job.createdAt) && Date.now() - new Date(job.postedAt || job.createdAt).getTime() <= 3 * 24 * 3600 * 1000 && <Badge variant="emerald">New</Badge>}
            {JOB_TYPE_LABELS[job.jobType] && <Badge variant="brand">{JOB_TYPE_LABELS[job.jobType]}</Badge>}
            {WORK_MODE_LABELS[job.workMode] && <Badge>{WORK_MODE_LABELS[job.workMode]}</Badge>}
            {EXPERIENCE_LEVEL_LABELS[job.experienceLevel] && (
              <Badge>{EXPERIENCE_LEVEL_LABELS[job.experienceLevel]}</Badge>
            )}
          </div>
        </div>
      </motion.header>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Main column */}
        <div className="order-2 min-w-0 space-y-5 lg:order-1">
          {isAuthenticated && role === 'CLIENT' && (
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="surface rounded-2xl p-5 sm:p-6"
              aria-label="Your AI match"
            >
              <div className="mb-4 flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-brand-600" />
                <h2 className="text-base font-bold text-ink-900">Your AI match</h2>
              </div>
              {matchLoading ? (
                <div className="skeleton h-16 w-full" />
              ) : match ? (
                <>
                  <div className="mb-2 flex items-center justify-between">
                    <span className={`text-3xl font-bold ${matchScoreColor(match.matchScore)}`}>
                      {match.matchScore}%
                    </span>
                    <span className="text-sm text-ink-500">match with your profile</span>
                  </div>
                  <ProgressBar value={match.matchScore} colorClassName={matchScoreBg(match.matchScore)} heightClassName="h-2.5" />

                  {match.skillGaps?.length > 0 && (
                    <div className="mt-5">
                      <p className="mb-2 text-sm font-medium text-ink-700">Skill gaps to close</p>
                      <div className="flex flex-wrap gap-1.5">
                        {match.skillGaps.map((skill) => (
                          <Badge key={skill} variant="amber">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {match.strengths?.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-2 text-sm font-medium text-ink-700">Your strengths for this role</p>
                      <div className="flex flex-wrap gap-1.5">
                        {match.strengths.map((skill) => (
                          <Badge key={skill} variant="emerald">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-ink-500">Match analysis is not available for this job right now.</p>
              )}
            </motion.section>
          )}

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="surface space-y-6 rounded-2xl p-5 sm:p-6"
            aria-label="Job description"
          >
            <section>
              <h2 className="mb-2 text-base font-bold text-ink-900">About the role</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-ink-600">{job.description}</p>
            </section>
            <section>
              <h2 className="mb-2 text-base font-bold text-ink-900">Requirements</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-ink-600">{job.requirements}</p>
            </section>
            {job.responsibilities && (
              <section>
                <h2 className="mb-2 text-base font-bold text-ink-900">Responsibilities</h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-ink-600">{job.responsibilities}</p>
              </section>
            )}
            {job.benefits && (
              <section>
                <h2 className="mb-2 text-base font-bold text-ink-900">Benefits</h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-ink-600">{job.benefits}</p>
              </section>
            )}
            {job.requiredSkills?.length > 0 && (
              <section>
                <h2 className="mb-2 text-base font-bold text-ink-900">Required skills</h2>
                <div className="flex flex-wrap gap-1.5">
                  {job.requiredSkills.map((rs) => (
                    <Badge key={rs.skill.id} variant="brand">
                      {rs.skill.name}
                    </Badge>
                  ))}
                </div>
              </section>
            )}
          </motion.section>

          {similarJobs.length > 0 && (
            <section className="surface rounded-2xl p-5 sm:p-6" aria-label="Similar jobs">
              <h2 className="text-base font-bold text-ink-900">Similar jobs</h2>
              <ul className="mt-2 divide-y divide-ink-100">
                {similarJobs.map((similar) => (
                  <li key={similar.id || similar.slug}>
                    <Link to={`/jobs/${similar.slug}`} className="group flex items-center gap-3 py-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-ink-200 bg-brand-50 text-xs font-bold text-brand-700">
                        {similar.company?.logo ? (
                          <img src={similar.company.logo} alt="" className="h-full w-full object-cover" />
                        ) : (
                          getInitials(similar.company?.name)
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink-900 group-hover:text-brand-600 group-hover:underline">
                          {similar.title}
                        </span>
                        <span className="block truncate text-xs text-ink-500">
                          {[similar.company?.name, formatLocation(similar.location)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs font-medium text-ink-600">
                        {formatSalary(similar.salaryMin, similar.salaryMax, similar.currency)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="pb-2 text-center">
            <Link to="/jobs" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline">
              <Briefcase className="h-4 w-4" /> Browse more roles
            </Link>
          </div>
        </div>

        {/* Sticky action card */}
        <aside className="order-1 min-w-0 lg:order-2 lg:sticky lg:top-20" aria-label="Apply for this job">
          <div className="surface rounded-2xl p-5">
            <p className="text-lg font-bold text-ink-900">
              {formatSalary(job.salaryMin, job.salaryMax, job.currency)}
            </p>
            <p className="mt-0.5 text-xs text-ink-500">
              Salary range · original {formatSalaryRange(job.salaryMin, job.salaryMax, job.currency)}
              {job.currency !== meta.currency && ratesDate ? ` · rates updated ${ratesDate}` : ''}
            </p>
            <CurrencySelector className="mt-2" />

            <div className="mt-4 flex flex-col gap-2.5">
              <ReportImpersonationButton entityType="JOB" entityId={job.id} label={`${job.title} at ${job.company?.name || ''}`} />
              {job.sourceUrl ? (
                <>
                <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer" onClick={handleExternalApply}
                  className="inline-flex items-center justify-center rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-ring">
                  Apply on {job.sourceName || 'original site'}
                </a>
                <p className="text-center text-xs text-ink-500">External job: that site may ask its own login. We auto-save it to your Application Tracker.</p>
                <button type="button" onClick={copyProfileLink}
                  className="rounded-full border border-brand-600 bg-[#fffaf0] px-5 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50 focus-ring">
                  Copy my Rozvia profile link
                </button>
                <button type="button" onClick={downloadResume}
                  className="rounded-full border border-brand-600 bg-[#fffaf0] px-5 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50 focus-ring">
                  Download my resume
                </button>
                </>
              ) : applied ? (
                <span className="inline-flex items-center justify-center gap-1.5 rounded-full bg-brand-50 px-5 py-2.5 text-sm font-semibold text-brand-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Applied
                </span>
              ) : (
                <button
                  type="button"
                  onClick={openApply}
                  className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-ring"
                >
                  Apply now
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleSave}
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-brand-600 bg-[#fffaf0] px-5 py-2.5 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-ring disabled:opacity-50"
              >
                {job.isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                {job.isSaved ? 'Saved' : 'Save job'}
              </button>
            </div>

            <dl className="mt-5 space-y-2.5 border-t border-ink-100 pt-4">
              {facts.map(({ label, value }) => (
                <div key={label} className="flex items-baseline justify-between gap-3 text-sm">
                  <dt className="shrink-0 text-ink-500">{label}</dt>
                  <dd className="min-w-0 truncate text-right font-medium text-ink-800">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </aside>
      </div>

      <Modal isOpen={applyOpen} onClose={() => setApplyOpen(false)} title={`Apply to ${job.title}`}>
        <form onSubmit={handleSubmit(onApply)} className="space-y-4">
          <p className="text-sm text-ink-500">
            We&apos;ll submit the resume already on your profile. Add a short note if you&apos;d like.
          </p>
          <TextArea
            label="Cover letter (optional)"
            rows={5}
            placeholder="Tell them why you're a great fit…"
            error={errors.coverLetter?.message}
            {...register('coverLetter')}
          />
          <Button type="submit" className="w-full" isLoading={isApplying}>
            Submit application
          </Button>
        </form>
      </Modal>
    </div>
  );
}

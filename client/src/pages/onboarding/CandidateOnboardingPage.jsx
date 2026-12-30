import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, ArrowRight, Check, FileText, Loader2, Plus, Search,
  SkipForward, Trash2, Upload, X,
} from 'lucide-react';
import { onboardingService } from '../../services/onboardingService';
import { getErrorMessage, getFieldErrors } from '../../utils/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Badge from '../../components/ui/Badge';
import ProgressBar from '../../components/ui/ProgressBar';

const STEPS = ['Resume & headline', 'Your skills', 'Job preferences', 'Review'];
const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const RESUME_TYPES = ['application/pdf', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

function Chip({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 py-1 pl-3 pr-1.5 text-sm font-medium text-brand-700">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label}`}
        className="rounded-full p-0.5 text-brand-500 hover:bg-brand-100 hover:text-brand-800"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

export default function CandidateOnboardingPage() {
  const navigate = useNavigate();
  const { user, refreshCurrentUser } = useAuth();
  const fileInputRef = useRef(null);

  const [step, setStep] = useState(0);
  const [headline, setHeadline] = useState(user?.profile?.headline || '');
  const [resumeName, setResumeName] = useState(null);
  const [uploadState, setUploadState] = useState('idle'); // idle | uploading | done | error
  const [uploadProgress, setUploadProgress] = useState(0);

  const [skillCatalog, setSkillCatalog] = useState([]);
  const [catalogState, setCatalogState] = useState('loading'); // loading | ready | error
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [skillSearch, setSkillSearch] = useState('');
  const [customSkill, setCustomSkill] = useState('');

  const [roleSuggestions, setRoleSuggestions] = useState([]);
  const [preferredRoles, setPreferredRoles] = useState([]);
  const [roleInput, setRoleInput] = useState('');
  const [expectedSalaryMin, setExpectedSalaryMin] = useState('');
  const [expectedSalaryMax, setExpectedSalaryMax] = useState('');
  const [noticePeriodDays, setNoticePeriodDays] = useState('');
  const [openToRemote, setOpenToRemote] = useState(true);

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    onboardingService
      .getSkills()
      .then((data) => {
        if (cancelled) return;
        setSkillCatalog(Array.isArray(data?.skills) ? data.skills : []);
        setCatalogState('ready');
      })
      .catch(() => {
        if (!cancelled) setCatalogState('error');
      });
    onboardingService
      .getCategories()
      .then((data) => {
        if (!cancelled) {
          setRoleSuggestions((data?.categories || []).map((c) => c.name).filter(Boolean));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleCatalog = useMemo(() => {
    const term = skillSearch.trim().toLowerCase();
    return skillCatalog
      .filter((s) => !selectedSkills.some((sel) => sel.toLowerCase() === s.name.toLowerCase()))
      .filter((s) => !term || s.name.toLowerCase().includes(term))
      .slice(0, 40);
  }, [skillCatalog, skillSearch, selectedSkills]);

  const addSkill = (name) => {
    const clean = name.trim();
    if (!clean) return;
    if (selectedSkills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      toast.error(`“${clean}” is already added.`);
      return;
    }
    if (selectedSkills.length >= 30) {
      toast.error('You can add up to 30 skills — keep the most relevant ones.');
      return;
    }
    setSelectedSkills((prev) => [...prev, clean]);
    setErrors((prev) => ({ ...prev, skills: undefined }));
  };

  const addRole = (name) => {
    const clean = name.trim();
    if (!clean) return;
    if (preferredRoles.some((r) => r.toLowerCase() === clean.toLowerCase())) return;
    if (preferredRoles.length >= 10) {
      toast.error('You can add up to 10 preferred roles.');
      return;
    }
    setPreferredRoles((prev) => [...prev, clean]);
  };

  const handleResumeSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!RESUME_TYPES.includes(file.type) && !/\.(pdf|doc|docx)$/i.test(file.name)) {
      toast.error('Please choose a PDF or DOC/DOCX resume.');
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      toast.error('Resume must be 5MB or smaller.');
      return;
    }
    setResumeName(file.name);
    setUploadState('uploading');
    setUploadProgress(0);
    try {
      await onboardingService.uploadResume(file, (event) => {
        if (event.total) setUploadProgress(Math.round((event.loaded / event.total) * 100));
      });
      setUploadState('done');
      toast.success('Resume uploaded.');
    } catch (err) {
      setUploadState('error');
      toast.error(getErrorMessage(err, 'Resume upload failed. You can retry or skip this step.'));
    }
  };

  const removeResume = () => {
    setResumeName(null);
    setUploadState('idle');
    setUploadProgress(0);
  };

  const validateStep = (target) => {
    const next = {};
    if (target === 0) {
      if (headline.trim().length < 3) next.headline = 'Add a short headline, e.g. “Frontend developer · React & TypeScript”.';
      if (headline.length > 150) next.headline = 'Keep your headline under 150 characters.';
      if (uploadState === 'uploading') next.resume = 'Your resume is still uploading — give it a second.';
    }
    if (target === 1 && selectedSkills.length === 0) {
      next.skills = 'Add at least one skill so we can score jobs for you.';
    }
    if (target === 2) {
      const min = expectedSalaryMin === '' ? null : Number(expectedSalaryMin);
      const max = expectedSalaryMax === '' ? null : Number(expectedSalaryMax);
      if (min !== null && (!Number.isFinite(min) || min < 0)) next.expectedSalaryMin = 'Enter a valid amount.';
      if (max !== null && (!Number.isFinite(max) || max < 0)) next.expectedSalaryMax = 'Enter a valid amount.';
      if (min !== null && min > 10000000) next.expectedSalaryMin = 'That looks too high — enter your yearly expectation.';
      if (max !== null && max > 10000000) next.expectedSalaryMax = 'That looks too high — enter your yearly expectation.';
      if (min !== null && max !== null && max < min) next.expectedSalaryMax = 'Maximum should be at least the minimum.';
      if (noticePeriodDays !== '') {
        const days = Number(noticePeriodDays);
        if (!Number.isInteger(days) || days < 0 || days > 365) {
          next.noticePeriodDays = 'Enter a whole number of days between 0 and 365.';
        }
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    setErrors({});
    setStep((s) => Math.max(s - 1, 0));
  };

  const handleSubmit = async () => {
    if (!validateStep(0) || !validateStep(1) || !validateStep(2)) return;
    setIsSubmitting(true);
    try {
      await onboardingService.completeCandidateOnboarding({
        headline: headline.trim(),
        skills: selectedSkills,
        preferredRoles,
        expectedSalaryMin: expectedSalaryMin === '' ? undefined : Number(expectedSalaryMin),
        expectedSalaryMax: expectedSalaryMax === '' ? undefined : Number(expectedSalaryMax),
        noticePeriodDays: noticePeriodDays === '' ? undefined : Number(noticePeriodDays),
        openToRemote,
      });
      toast.success('Profile set up — welcome to Rozvia!');
      await refreshCurrentUser().catch(() => {});
      navigate('/candidate/dashboard', { replace: true });
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      if (Object.keys(fieldErrors).length > 0) setErrors(fieldErrors);
      toast.error(getErrorMessage(err, 'We could not save your profile. Please check the steps and try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rust-500">Set up your profile</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-ink-900">
        {user?.fullName ? `Welcome, ${user.fullName.split(' ')[0]}` : 'Welcome to Rozvia'}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-500">
        A few quick steps and every open role will show a match score based on your skills.
        You can change all of this later from your profile.
      </p>

      {/* Stepper */}
      <ol className="mt-8 flex flex-wrap gap-2" aria-label="Onboarding progress">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button
              type="button"
              disabled={i >= step}
              onClick={() => i < step && setStep(i)}
              aria-current={i === step ? 'step' : undefined}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                i === step
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : i < step
                    ? 'border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100'
                    : 'border-ink-200 bg-[#fffaf0] text-ink-400'
              }`}
            >
              {i < step ? <Check className="h-3.5 w-3.5" /> : <span>{i + 1}</span>}
              {label}
            </button>
          </li>
        ))}
      </ol>
      <ProgressBar value={((step + 1) / STEPS.length) * 100} className="mt-4" />

      <section className="surface mt-6 p-6 sm:p-8">
        {step === 0 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-ink-900">Resume &amp; headline</h2>
              <p className="mt-1 text-sm text-ink-500">
                Your resume is used for one-click applications and AI matching. It is optional here —
                you can add it later from your profile.
              </p>
            </div>

            <div>
              {resumeName ? (
                <div className="flex items-center gap-3 rounded-2xl border border-ink-200 bg-cream-50 px-4 py-3">
                  <FileText className="h-5 w-5 shrink-0 text-brand-600" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-800">{resumeName}</p>
                    <p className="text-xs text-ink-400" aria-live="polite">
                      {uploadState === 'uploading' && `Uploading… ${uploadProgress}%`}
                      {uploadState === 'done' && 'Uploaded successfully'}
                      {uploadState === 'error' && 'Upload failed — retry or skip for now'}
                    </p>
                    {uploadState === 'uploading' && (
                      <ProgressBar value={uploadProgress} className="mt-2" heightClassName="h-1.5" />
                    )}
                  </div>
                  {uploadState === 'uploading' ? (
                    <Loader2 className="h-5 w-5 shrink-0 animate-spin text-brand-500" />
                  ) : (
                    <button
                      type="button"
                      onClick={removeResume}
                      aria-label="Remove selected resume"
                      className="shrink-0 rounded-full p-1.5 text-ink-400 hover:bg-ink-100 hover:text-rust-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center rounded-2xl border-2 border-dashed border-cream-300 bg-cream-50 px-6 py-8 text-center transition-colors hover:border-brand-300 hover:bg-brand-50 focus-ring"
                >
                  <Upload className="h-7 w-7 text-brand-500" />
                  <span className="mt-2 text-sm font-medium text-ink-800">Upload your resume</span>
                  <span className="mt-0.5 text-xs text-ink-400">PDF or DOC/DOCX · up to 5MB · optional</span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx"
                className="hidden"
                onChange={handleResumeSelect}
              />
              {errors.resume && <p className="mt-1.5 text-xs text-rose-600">{errors.resume}</p>}
            </div>

            <Input
              id="onboarding-headline"
              label="Professional headline"
              placeholder="e.g. Frontend developer · React, TypeScript, 2 yrs"
              maxLength={150}
              value={headline}
              onChange={(e) => {
                setHeadline(e.target.value);
                setErrors((prev) => ({ ...prev, headline: undefined }));
              }}
              error={errors.headline}
              hint="One line employers see first. Keep it specific."
            />
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-ink-900">Your skills</h2>
              <p className="mt-1 text-sm text-ink-500">
                Pick the skills you actually have — match scores are calculated from these.
                Add at least one; 5–10 works best.
              </p>
            </div>

            {selectedSkills.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedSkills.map((skill) => (
                  <Chip
                    key={skill}
                    label={skill}
                    onRemove={() => setSelectedSkills((prev) => prev.filter((s) => s !== skill))}
                  />
                ))}
              </div>
            )}
            {errors.skills && <p className="text-xs text-rose-600" role="alert">{errors.skills}</p>}

            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                type="search"
                value={skillSearch}
                onChange={(e) => setSkillSearch(e.target.value)}
                placeholder="Search skills…"
                aria-label="Search skills"
                className="w-full rounded-2xl border border-ink-200 bg-[#fffaf0] py-2.5 pl-11 pr-4 text-sm text-ink-900 placeholder:text-ink-400 focus-ring hover:border-ink-300"
              />
            </div>

            {catalogState === 'loading' ? (
              <p className="flex items-center gap-2 text-sm text-ink-400" aria-busy="true">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading skills…
              </p>
            ) : catalogState === 'error' ? (
              <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                We could not load the skill list. You can still type your skills below and add them manually.
              </p>
            ) : visibleCatalog.length === 0 ? (
              <p className="text-sm text-ink-400">
                No matching skills in the list — add yours manually below.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {visibleCatalog.map((skill) => (
                  <button
                    key={skill.id || skill.name}
                    type="button"
                    onClick={() => addSkill(skill.name)}
                    className="inline-flex items-center gap-1 rounded-full border border-ink-200 bg-[#fffaf0] px-3 py-1.5 text-sm text-ink-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-ring"
                  >
                    <Plus className="h-3.5 w-3.5" /> {skill.name}
                  </button>
                ))}
              </div>
            )}

            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                addSkill(customSkill);
                setCustomSkill('');
              }}
            >
              <Input
                id="onboarding-custom-skill"
                placeholder="Skill not listed? Type it here"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                containerClassName="flex-1"
              />
              <Button type="submit" variant="secondary" icon={Plus} disabled={!customSkill.trim()}>
                Add
              </Button>
            </form>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-ink-900">Job preferences</h2>
              <p className="mt-1 text-sm text-ink-500">
                Help employers understand what you are looking for. Everything here is optional
                except where noted, and you can update it anytime.
              </p>
            </div>

            <div>
              <p className="mb-1.5 text-sm font-medium text-ink-700">Preferred roles</p>
              {preferredRoles.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {preferredRoles.map((role) => (
                    <Chip
                      key={role}
                      label={role}
                      onRemove={() => setPreferredRoles((prev) => prev.filter((r) => r !== role))}
                    />
                  ))}
                </div>
              )}
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  addRole(roleInput);
                  setRoleInput('');
                }}
              >
                <Input
                  id="onboarding-role"
                  placeholder="e.g. Frontend Developer"
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value)}
                  containerClassName="flex-1"
                />
                <Button type="submit" variant="secondary" icon={Plus} disabled={!roleInput.trim()}>
                  Add
                </Button>
              </form>
              {roleSuggestions.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {roleSuggestions
                    .filter((name) => !preferredRoles.some((r) => r.toLowerCase() === name.toLowerCase()))
                    .slice(0, 10)
                    .map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => addRole(name)}
                        className="rounded-full border border-ink-200 bg-[#fffaf0] px-2.5 py-1 text-xs text-ink-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-ring"
                      >
                        + {name}
                      </button>
                    ))}
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="onboarding-ctc-min"
                label="Expected salary — minimum (per year)"
                type="number"
                min="0"
                inputMode="numeric"
                placeholder="e.g. 600000"
                value={expectedSalaryMin}
                onChange={(e) => setExpectedSalaryMin(e.target.value)}
                error={errors.expectedSalaryMin}
                hint="In the currency of the roles you apply to."
              />
              <Input
                id="onboarding-ctc-max"
                label="Expected salary — maximum (per year)"
                type="number"
                min="0"
                inputMode="numeric"
                placeholder="e.g. 900000"
                value={expectedSalaryMax}
                onChange={(e) => setExpectedSalaryMax(e.target.value)}
                error={errors.expectedSalaryMax}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="onboarding-notice"
                label="Notice period (days)"
                type="number"
                min="0"
                max="365"
                inputMode="numeric"
                placeholder="e.g. 30 — 0 if you can join immediately"
                value={noticePeriodDays}
                onChange={(e) => setNoticePeriodDays(e.target.value)}
                error={errors.noticePeriodDays}
              />
              <div>
                <p className="mb-1.5 text-sm font-medium text-ink-700">Open to remote work?</p>
                <button
                  type="button"
                  role="switch"
                  aria-checked={openToRemote}
                  onClick={() => setOpenToRemote((v) => !v)}
                  className="flex w-full items-center justify-between rounded-2xl border border-ink-200 bg-[#fffaf0] px-4 py-2.5 text-sm focus-ring hover:border-ink-300"
                >
                  <span className="text-ink-700">{openToRemote ? 'Yes, remote is fine' : 'No, on-site / hybrid only'}</span>
                  <span
                    aria-hidden="true"
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${openToRemote ? 'bg-brand-500' : 'bg-ink-200'}`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#fffaf0] shadow transition-all ${openToRemote ? 'left-[22px]' : 'left-0.5'}`}
                    />
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-ink-900">Review &amp; finish</h2>
              <p className="mt-1 text-sm text-ink-500">Check everything looks right, then head to your dashboard.</p>
            </div>
            <dl className="divide-y divide-ink-50 rounded-2xl border border-ink-100">
              {[
                ['Headline', headline.trim() || '—'],
                ['Resume', uploadState === 'done' ? resumeName : 'Not uploaded (add it later from your profile)'],
                ['Skills', selectedSkills.join(', ') || '—'],
                ['Preferred roles', preferredRoles.join(', ') || 'Not specified'],
                [
                  'Expected salary',
                  expectedSalaryMin || expectedSalaryMax
                    ? `${expectedSalaryMin || '—'} – ${expectedSalaryMax || '—'} per year`
                    : 'Not specified',
                ],
                ['Notice period', noticePeriodDays === '' ? 'Not specified' : `${noticePeriodDays} days`],
                ['Open to remote', openToRemote ? 'Yes' : 'No'],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:gap-4">
                  <dt className="w-40 shrink-0 text-sm font-medium text-ink-500">{label}</dt>
                  <dd className="text-sm text-ink-800">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs leading-relaxed text-ink-400">
              By finishing, your headline, skills, and preferences become part of your candidate profile
              and are visible to employers you apply to.
            </p>
          </div>
        )}

        {/* Footer actions */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-ink-50 pt-5">
          <div>
            {step > 0 ? (
              <Button variant="ghost" icon={ArrowLeft} onClick={goBack} disabled={isSubmitting}>
                Back
              </Button>
            ) : (
              <Link to="/jobs" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-brand-600">
                <SkipForward className="h-4 w-4" /> Skip for now, browse jobs
              </Link>
            )}
          </div>
          {step < STEPS.length - 1 ? (
            <Button icon={ArrowRight} onClick={goNext}>
              Continue
            </Button>
          ) : (
            <Button icon={Check} isLoading={isSubmitting} onClick={handleSubmit}>
              {isSubmitting ? 'Saving…' : 'Finish & go to dashboard'}
            </Button>
          )}
        </div>
      </section>

      {selectedSkills.length > 0 && step !== 1 && (
        <p className="mt-4 flex flex-wrap items-center gap-1.5 text-xs text-ink-400">
          Skills so far:
          {selectedSkills.slice(0, 6).map((skill) => (
            <Badge key={skill} variant="brand">{skill}</Badge>
          ))}
          {selectedSkills.length > 6 && <span>+{selectedSkills.length - 6} more</span>}
        </p>
      )}
    </div>
  );
}

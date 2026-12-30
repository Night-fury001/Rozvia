import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Check, Info, ShieldCheck, SkipForward } from 'lucide-react';
import { onboardingService } from '../../services/onboardingService';
import { getErrorMessage, getFieldErrors } from '../../utils/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import TextArea from '../../components/ui/TextArea';
import ProgressBar from '../../components/ui/ProgressBar';

const STEPS = ['About you', 'Your company', 'Review'];

const TEAM_SIZE_OPTIONS = [
  { value: '1', label: 'Just me' },
  { value: '2-10', label: '2–10 people' },
  { value: '11-50', label: '11–50 people' },
  { value: '51-200', label: '51–200 people' },
  { value: '201-1000', label: '201–1,000 people' },
  { value: '1000+', label: '1,000+ people' },
];

const COMPANY_SIZE_OPTIONS = [
  { value: '1-10', label: '1–10 employees' },
  { value: '11-50', label: '11–50 employees' },
  { value: '51-200', label: '51–200 employees' },
  { value: '201-500', label: '201–500 employees' },
  { value: '501-1000', label: '501–1,000 employees' },
  { value: '1000+', label: '1,000+ employees' },
];

function isValidWebsite(value) {
  if (!value.trim()) return true;
  const candidate = /^https?:\/\//i.test(value.trim()) ? value.trim() : `https://${value.trim()}`;
  try {
    const url = new URL(candidate);
    return url.hostname.includes('.');
  } catch {
    return false;
  }
}

export default function RecruiterOnboardingPage() {
  const navigate = useNavigate();
  const { user, refreshCurrentUser } = useAuth();

  const [step, setStep] = useState(0);
  const [values, setValues] = useState({
    fullName: user?.fullName || user?.name || '',
    jobTitle: '',
    teamSize: '',
    companyName: '',
    industry: '',
    size: '',
    website: '',
    description: '',
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const setField = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validateStep = (target) => {
    const next = {};
    if (target === 0) {
      if (values.fullName.trim().length < 2) next.fullName = 'Please enter your full name.';
      if (values.jobTitle.trim().length < 2) next.jobTitle = 'Please enter your job title, e.g. “Talent Acquisition Lead”.';
      if (!values.teamSize) next.teamSize = 'Please choose your hiring team size.';
    }
    if (target === 1) {
      if (values.companyName.trim().length < 2) next.companyName = 'Please enter your company name.';
      if (values.industry.trim().length < 2) next.industry = 'Please enter your industry, e.g. “Fintech” or “Healthcare”.';
      if (!values.size) next.size = 'Please choose your company size.';
      if (!isValidWebsite(values.website)) next.website = 'Please enter a valid website, e.g. https://yourcompany.com';
      if (values.description.trim() && values.description.trim().length < 30) {
        next.description = 'A little more detail helps candidates — at least 30 characters, or leave it blank for now.';
      }
      if (values.description.length > 3000) next.description = 'Please keep the description under 3,000 characters.';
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
    if (!validateStep(0)) {
      setStep(0);
      return;
    }
    if (!validateStep(1)) {
      setStep(1);
      return;
    }
    setIsSubmitting(true);
    try {
      await onboardingService.completeRecruiterOnboarding({
        fullName: values.fullName.trim(),
        jobTitle: values.jobTitle.trim(),
        teamSize: values.teamSize,
        company: {
          name: values.companyName.trim(),
          industry: values.industry.trim(),
          size: values.size,
          website: values.website.trim() || undefined,
          description: values.description.trim() || undefined,
        },
      });
      toast.success('Company submitted for verification — welcome aboard!');
      await refreshCurrentUser().catch(() => {});
      navigate('/recruiter/dashboard', { replace: true });
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      if (Object.keys(fieldErrors).length > 0) {
        // Backend may key company fields as "company.name" etc.
        const mapped = {};
        Object.entries(fieldErrors).forEach(([key, message]) => {
          const local = key.replace(/^company\./, '').replace(/^name$/, 'companyName');
          mapped[local === 'name' ? 'companyName' : local] = message;
        });
        setErrors(mapped);
      }
      toast.error(getErrorMessage(err, 'We could not save your company. Please check the steps and try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rust-500">Set up hiring</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-ink-900">
        {user?.fullName ? `Welcome, ${user.fullName.split(' ')[0]}` : 'Welcome to TalentMatch AI'}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-500">
        Tell us about you and your company. Once our admin team verifies the company, you can
        post jobs and start receiving matched applicants.
      </p>

      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-5 py-4" role="note">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p className="text-sm leading-relaxed text-brand-800">
          <strong>Company verification:</strong> every employer is reviewed by our admin team before
          jobs go public. This keeps listings trustworthy for candidates and protects your brand
          from impersonators. You can explore your dashboard while verification is pending.
        </p>
      </div>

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
                    : 'border-ink-200 bg-white text-ink-400'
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
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-ink-900">About you</h2>
              <p className="mt-1 text-sm text-ink-500">Candidates see who is hiring — a real name and title builds trust.</p>
            </div>
            <Input
              id="recruiter-full-name"
              label="Your full name"
              autoComplete="name"
              placeholder="e.g. Arjun Mehta"
              value={values.fullName}
              onChange={setField('fullName')}
              error={errors.fullName}
            />
            <Input
              id="recruiter-job-title"
              label="Your job title"
              autoComplete="organization-title"
              placeholder="e.g. Talent Acquisition Lead"
              value={values.jobTitle}
              onChange={setField('jobTitle')}
              error={errors.jobTitle}
            />
            <Select
              id="recruiter-team-size"
              label="Hiring team size"
              placeholder="How many people hire with you?"
              options={TEAM_SIZE_OPTIONS}
              value={values.teamSize}
              onChange={setField('teamSize')}
              error={errors.teamSize}
              hint="Helps us tailor your workspace. You can change this later."
            />
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-ink-900">Your company</h2>
              <p className="mt-1 text-sm text-ink-500">
                This becomes your public company profile once verified. You can add a logo,
                culture, and perks later.
              </p>
            </div>
            <Input
              id="recruiter-company-name"
              label="Company name"
              autoComplete="organization"
              placeholder="e.g. Northwind Labs"
              value={values.companyName}
              onChange={setField('companyName')}
              error={errors.companyName}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="recruiter-industry"
                label="Industry"
                placeholder="e.g. Fintech"
                value={values.industry}
                onChange={setField('industry')}
                error={errors.industry}
              />
              <Select
                id="recruiter-company-size"
                label="Company size"
                placeholder="Choose a size"
                options={COMPANY_SIZE_OPTIONS}
                value={values.size}
                onChange={setField('size')}
                error={errors.size}
              />
            </div>
            <Input
              id="recruiter-website"
              label="Company website (optional)"
              type="url"
              inputMode="url"
              placeholder="https://yourcompany.com"
              value={values.website}
              onChange={setField('website')}
              error={errors.website}
              hint="A real company website speeds up verification."
            />
            <TextArea
              id="recruiter-description"
              label="About the company (optional)"
              rows={5}
              placeholder="What does your company build, who does it serve, and what is it like to work there?"
              value={values.description}
              onChange={setField('description')}
              error={errors.description}
              hint={`${values.description.length}/3,000 characters`}
            />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-ink-900">Review &amp; submit</h2>
              <p className="mt-1 text-sm text-ink-500">
                Submitting creates your company profile and sends it to our admin team for verification.
              </p>
            </div>
            <dl className="divide-y divide-ink-50 rounded-2xl border border-ink-100">
              {[
                ['Your name', values.fullName.trim() || '—'],
                ['Job title', values.jobTitle.trim() || '—'],
                ['Hiring team', TEAM_SIZE_OPTIONS.find((o) => o.value === values.teamSize)?.label || '—'],
                ['Company', values.companyName.trim() || '—'],
                ['Industry', values.industry.trim() || '—'],
                ['Company size', COMPANY_SIZE_OPTIONS.find((o) => o.value === values.size)?.label || '—'],
                ['Website', values.website.trim() || 'Not provided'],
                ['Description', values.description.trim() || 'Not provided yet'],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:gap-4">
                  <dt className="w-36 shrink-0 text-sm font-medium text-ink-500">{label}</dt>
                  <dd className="text-sm text-ink-800">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-400">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Your company will show as “Pending verification” until an admin approves it. Job
                posting unlocks after approval; until then you can still explore the recruiter dashboard.
              </span>
            </p>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-ink-50 pt-5">
          <div>
            {step > 0 ? (
              <Button variant="ghost" icon={ArrowLeft} onClick={goBack} disabled={isSubmitting}>
                Back
              </Button>
            ) : (
              <Link to="/recruiter/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-brand-600">
                <SkipForward className="h-4 w-4" /> Skip for now, go to dashboard
              </Link>
            )}
          </div>
          {step < STEPS.length - 1 ? (
            <Button icon={ArrowRight} onClick={goNext}>
              Continue
            </Button>
          ) : (
            <Button icon={Check} isLoading={isSubmitting} onClick={handleSubmit}>
              {isSubmitting ? 'Submitting…' : 'Submit for verification'}
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}

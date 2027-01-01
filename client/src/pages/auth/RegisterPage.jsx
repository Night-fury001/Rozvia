import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { User, Briefcase, Check, Loader2 } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../context/AuthContext';
import { registerSchema } from '../../utils/schemas';
import { getErrorMessage } from '../../utils/axiosInstance';
import Input from '../../components/ui/Input';
import AuthShell from '../../components/auth/AuthShell';
import GoogleSignInButton from '../../components/GoogleSignInButton';

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'RECRUITER' ? 'RECRUITER' : 'CLIENT';
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [role, setRole] = useState(initialRole);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({ resolver: zodResolver(registerSchema), defaultValues: { role: initialRole } });

  const watchedPassword = watch('password');
  const passwordStrength = !watchedPassword
    ? null
    : watchedPassword.length >= 10
      ? 'Strong'
      : watchedPassword.length >= 6
        ? 'Good'
        : 'Weak';

  const chooseRole = (value) => {
    setRole(value);
    setValue('role', value);
  };

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      const user = await registerUser({ ...data, referralCode: searchParams.get('ref') || undefined });
      toast.success('Account created! Check your email to verify your address.');
      navigate(user.role === 'RECRUITER' ? '/onboarding/recruiter' : '/onboarding/candidate', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create your account.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const roleOptions = [
    {
      value: 'CLIENT',
      icon: User,
      title: 'Candidate',
      text: 'Find jobs & get matched',
    },
    {
      value: 'RECRUITER',
      icon: Briefcase,
      title: 'Employer',
      text: 'Post jobs & hire talent',
    },
  ];

  return (
    <AuthShell
      eyebrow="Join Rozvia"
      title="Create your account"
      subtitle="Get matched with roles and talent that fit you."
      footer={
        <p className="text-center text-sm text-ink-500">
          Already have an account?{' '}
          <Link to="/login" className="inline-flex min-h-[44px] items-center font-semibold text-brand-700 hover:underline focus-ring">
            Sign in
          </Link>
        </p>
      }
    >
      {/* Role toggle */}
      <fieldset>
        <legend className="text-sm font-semibold text-ink-800">I am joining as</legend>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {roleOptions.map(({ value, icon: Icon, title, text: optionText }) => {
            const selected = role === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => chooseRole(value)}
                aria-pressed={selected}
                className={clsx(
                  'relative min-h-[104px] rounded-[16px] border p-3.5 text-left transition focus-ring active:scale-[0.99]',
                  selected
                    ? 'border-brand-700 bg-brand-50 ring-1 ring-brand-700'
                    : 'border-ink-300 bg-[#fffaf0] hover:border-brand-600 hover:bg-brand-50/50'
                )}
              >
                {selected && (
                  <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-700 text-white">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                )}
                <span
                  className={clsx(
                    'flex h-9 w-9 items-center justify-center rounded-full',
                    selected ? 'bg-brand-700 text-white' : 'bg-peach-50 text-brand-700'
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="mt-2.5 block text-sm font-bold text-ink-900">{title}</span>
                <span className="mt-0.5 block text-xs leading-snug text-ink-500">{optionText}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
        <input type="hidden" {...register('role')} />
        <Input
          id="register-full-name"
          label="Full name"
          autoComplete="name"
          placeholder="Your full name"
          error={errors.fullName?.message}
          {...register('fullName')}
        />
        <Input
          id="register-email"
          label="Email address"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <div>
          <Input
            id="register-password"
            label="Password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a password"
            error={errors.password?.message}
            {...register('password')}
          />
          <div className="mt-2 flex items-center gap-2" aria-live="polite">
            <div className="flex flex-1 gap-1" aria-hidden="true">
              <div className={clsx('h-1.5 flex-1 rounded-full transition-colors', watchedPassword && watchedPassword.length >= 1 ? 'bg-rust-400' : 'bg-ink-200')} />
              <div className={clsx('h-1.5 flex-1 rounded-full transition-colors', watchedPassword && watchedPassword.length >= 6 ? 'bg-brand-500' : 'bg-ink-200')} />
              <div className={clsx('h-1.5 flex-1 rounded-full transition-colors', watchedPassword && watchedPassword.length >= 10 ? 'bg-brand-700' : 'bg-ink-200')} />
            </div>
            <span className="min-w-[44px] text-right text-xs font-medium text-ink-500">
              {passwordStrength || '8+ chars · A-Z · 0-9'}
            </span>
          </div>
        </div>
        <Input
          id="register-confirm-password"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          placeholder="Repeat your password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-[12px] px-1 py-2 text-xs leading-relaxed text-ink-500">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 rounded border-ink-300 accent-brand-700" />
          <span>
            I agree to the{' '}
            <Link to="/terms" className="font-semibold text-brand-700 hover:underline focus-ring">Terms of Service</Link>
            {' '}and{' '}
            <Link to="/privacy-policy" className="font-semibold text-brand-700 hover:underline focus-ring">Privacy Policy</Link>
          </span>
        </label>

        <button
          type="submit"
          disabled={isSubmitting}
          aria-live="polite"
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-brand-700 px-5 py-3 text-base font-semibold text-white shadow-lift transition hover:bg-brand-800 active:scale-[0.99] focus-ring disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <GoogleSignInButton
        dividerLabel="or sign up with"
        className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full border border-ink-300 bg-[#fffaf0] px-5 py-3 text-base font-semibold text-ink-800 shadow-soft transition hover:border-brand-600 hover:bg-brand-50 active:scale-[0.99] focus-ring disabled:opacity-60 sm:text-sm"
      />
    </AuthShell>
  );
}

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { loginSchema } from '../../utils/schemas';
import { getErrorMessage } from '../../utils/axiosInstance';
import AuthShell from '../../components/auth/AuthShell';
import Input from '../../components/ui/Input';
import GoogleSignInButton from '../../components/GoogleSignInButton';

const OAUTH_ERROR_MESSAGES = {
  oauth_state_mismatch: 'Sign-in failed: security check did not pass. Please try again.',
  oauth_missing_code: 'Google sign-in was cancelled or incomplete. Please try again.',
  oauth_denied: 'Google sign-in was cancelled. You can continue with email/password instead.',
  oauth_token_invalid: 'Could not verify your Google account. Please try again.',
  oauth_no_email: 'Your Google account did not provide an email address. Please use email/password registration.',
  oauth_account_conflict: 'This Google account is linked to a different Rozvia account. Please sign in with the original account.',
  oauth_no_token: 'Sign-in could not be completed. Please try again.',
  default: 'An unexpected sign-in error occurred. Please try again.',
};

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(loginSchema) });

  // Surface Google OAuth failures redirected back as /login?error=...
  useEffect(() => {
    const errorCode = new URLSearchParams(location.search).get('error');
    if (errorCode) {
      toast.error(OAUTH_ERROR_MESSAGES[errorCode] ?? OAUTH_ERROR_MESSAGES.default);
      window.history.replaceState({}, '', '/login');
    }
  }, [location.search]);

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      const user = await login(data);
      toast.success('Welcome back!');
      const nextParam = new URLSearchParams(location.search).get('next');
      const safeNext = nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : null;
      const redirectTo =
        safeNext ||
        location.state?.from?.pathname ||
        (user.role === 'RECRUITER' ? '/recruiter/dashboard' : user.role === 'ADMIN' ? '/admin/dashboard' : '/client/dashboard');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not log you in.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Welcome to Rozvia"
      title="Welcome back"
      subtitle="Sign in to continue connecting talent & opportunity."
      footer={
        <>
          <p className="text-center text-sm text-ink-500">
            New to Rozvia?{' '}
            <Link to="/register" className="inline-flex min-h-[44px] items-center font-semibold text-brand-700 hover:underline focus-ring">
              Join now
            </Link>
          </p>
          <p className="flex items-center justify-center gap-1 text-center text-xs text-ink-400">
            <Link to="/terms" className="inline-flex min-h-[44px] items-center px-1 hover:underline focus-ring">Terms of Service</Link>
            <span aria-hidden="true">·</span>
            <Link to="/privacy-policy" className="inline-flex min-h-[44px] items-center px-1 hover:underline focus-ring">Privacy Policy</Link>
          </p>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          id="login-email"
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
            id="login-password"
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            error={errors.password?.message}
            {...register('password')}
          />
          <div className="mt-1 flex justify-end">
            <Link
              to="/forgot-password"
              className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-700 hover:underline focus-ring"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[12px] px-1 text-sm text-ink-600">
          <input type="checkbox" className="h-5 w-5 shrink-0 rounded border-ink-300 accent-brand-700" />
          <span>Keep me signed in</span>
        </label>

        <button
          type="submit"
          disabled={isSubmitting}
          aria-live="polite"
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-brand-700 px-5 py-3 text-base font-semibold text-white shadow-lift transition hover:bg-brand-800 active:scale-[0.99] focus-ring disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <GoogleSignInButton
        dividerLabel="or continue with"
        className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full border border-ink-300 bg-[#fffaf0] px-5 py-3 text-base font-semibold text-ink-800 shadow-soft transition hover:border-brand-600 hover:bg-brand-50 active:scale-[0.99] focus-ring disabled:opacity-60 sm:text-sm"
      />

      <p className="mt-5 flex items-start justify-center gap-1.5 text-center text-xs leading-relaxed text-ink-400">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
        <span>Use the same email you registered with, or continue securely with Google.</span>
      </p>
    </AuthShell>
  );
}

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { loginSchema } from '../../utils/schemas';
import { getErrorMessage } from '../../utils/axiosInstance';
import TalentMatchLogo from '../../components/TalentMatchLogo';
import GoogleSignInButton from '../../components/GoogleSignInButton';

const OAUTH_ERROR_MESSAGES = {
  oauth_state_mismatch: 'Sign-in failed: security check did not pass. Please try again.',
  oauth_missing_code: 'Google sign-in was cancelled or incomplete. Please try again.',
  oauth_denied: 'Google sign-in was cancelled. You can continue with email/password instead.',
  oauth_token_invalid: 'Could not verify your Google account. Please try again.',
  oauth_no_email: 'Your Google account did not provide an email address. Please use email/password registration.',
  oauth_account_conflict: 'This Google account is linked to a different TalentMatch AI account. Please sign in with the original account.',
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
      const redirectTo =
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
    <div className="flex justify-center bg-cream-50 px-4 py-10 sm:py-14">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="surface w-full max-w-md rounded-lg px-6 py-8 sm:px-8"
      >
        <div className="flex flex-col items-center text-center">
          <TalentMatchLogo className="h-11 w-11" />
          <span className="mt-2 text-lg font-bold text-ink-900">TalentMatch AI</span>
        </div>

        <h1 className="mt-6 text-2xl font-bold text-ink-900">Welcome back</h1>
        <p className="mt-1 text-sm text-ink-500">
          Sign in to continue connecting talent &amp; opportunity.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-ink-700">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              placeholder="your@company.com"
              {...register('email')}
              className="w-full rounded-lg border border-ink-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 hover:border-ink-400 focus-ring"
            />
            {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="login-password" className="block text-sm font-medium text-ink-700">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs font-semibold text-brand-600 hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              placeholder="••••••••••"
              {...register('password')}
              className="w-full rounded-lg border border-ink-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 hover:border-ink-400 focus-ring"
            />
            {errors.password && <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>}
          </div>

          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" className="h-4 w-4 rounded border-ink-300 accent-brand-600" />
            <span className="text-sm text-ink-600">Keep me signed in</span>
          </label>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-brand-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-ring disabled:opacity-60"
          >
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3" aria-hidden="true">
          <div className="flex-1 border-t border-ink-200" />
          <span className="text-xs text-ink-400">or continue with</span>
          <div className="flex-1 border-t border-ink-200" />
        </div>

        <GoogleSignInButton className="flex w-full items-center justify-center gap-2.5 rounded-full border border-ink-300 bg-white py-2.5 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-50 disabled:opacity-60" />

        <p className="mt-6 text-center text-sm text-ink-500">
          New to TalentMatch AI?{' '}
          <Link to="/register" className="font-semibold text-brand-600 hover:underline">
            Join now
          </Link>
        </p>
        <p className="mt-3 text-center text-xs text-ink-400">
          <Link to="/terms" className="hover:underline">Terms of Service</Link>
          {' · '}
          <Link to="/privacy-policy" className="hover:underline">Privacy Policy</Link>
        </p>
      </motion.div>
    </div>
  );
}

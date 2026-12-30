import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { User, Briefcase } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../context/AuthContext';
import { registerSchema } from '../../utils/schemas';
import { getErrorMessage } from '../../utils/axiosInstance';
import Input from '../../components/ui/Input';
import TalentMatchLogo from '../../components/TalentMatchLogo';
import GoogleSignInButton from '../../components/GoogleSignInButton';

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [role, setRole] = useState('CLIENT');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({ resolver: zodResolver(registerSchema), defaultValues: { role: 'CLIENT' } });

  const watchedPassword = watch('password');

  const chooseRole = (value) => {
    setRole(value);
    setValue('role', value);
  };

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      const user = await registerUser(data);
      toast.success('Account created! Check your email to verify your address.');
      navigate(user.role === 'RECRUITER' ? '/onboarding/recruiter' : '/onboarding/candidate', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create your account.'));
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

        <h1 className="mt-6 text-2xl font-bold text-ink-900">Join TalentMatch AI</h1>
        <p className="mt-1 text-sm text-ink-500">Create your account to get matched with roles and talent.</p>

        {/* Role toggle */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => chooseRole('CLIENT')}
            aria-pressed={role === 'CLIENT'}
            className={clsx(
              'flex items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors focus-ring',
              role === 'CLIENT'
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-ink-300 bg-white text-ink-700 hover:bg-ink-50'
            )}
          >
            <User className="h-4 w-4" />
            I am a Candidate
          </button>
          <button
            type="button"
            onClick={() => chooseRole('RECRUITER')}
            aria-pressed={role === 'RECRUITER'}
            className={clsx(
              'flex items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors focus-ring',
              role === 'RECRUITER'
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-ink-300 bg-white text-ink-700 hover:bg-ink-50'
            )}
          >
            <Briefcase className="h-4 w-4" />
            I am an Employer
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-3">
          <input type="hidden" {...register('role')} />
          <Input label="Full name" placeholder="Jamie Rivera" error={errors.fullName?.message} {...register('fullName')} />
          <Input label="Email address" type="email" placeholder="you@example.com" error={errors.email?.message} {...register('email')} />
          <Input label="Password" type="password" placeholder="••••••••" error={errors.password?.message} {...register('password')} />
          {/* Visual password strength bar */}
          <div className="flex gap-1" aria-hidden="true">
            <div className={clsx('h-1 flex-1 rounded-full transition-colors', watchedPassword && watchedPassword.length >= 1 ? 'bg-brand-300' : 'bg-ink-200')} />
            <div className={clsx('h-1 flex-1 rounded-full transition-colors', watchedPassword && watchedPassword.length >= 6 ? 'bg-brand-500' : 'bg-ink-200')} />
            <div className={clsx('h-1 flex-1 rounded-full transition-colors', watchedPassword && watchedPassword.length >= 10 ? 'bg-brand-700' : 'bg-ink-200')} />
          </div>
          <Input label="Confirm password" type="password" placeholder="••••••••" error={errors.confirmPassword?.message} {...register('confirmPassword')} />

          <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-500">
            <input type="checkbox" className="rounded border-ink-300 accent-brand-600" />
            <span>
              I agree to the{' '}
              <Link to="/terms" className="font-medium text-brand-600 hover:underline">Terms of Service</Link>
              {' '}and{' '}
              <Link to="/privacy-policy" className="font-medium text-brand-600 hover:underline">Privacy Policy</Link>
            </span>
          </label>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-brand-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-ring disabled:opacity-60"
          >
            {isSubmitting ? 'Creating account...' : 'Join now'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3" aria-hidden="true">
          <div className="flex-1 border-t border-ink-200" />
          <span className="text-xs text-ink-400">or sign up with</span>
          <div className="flex-1 border-t border-ink-200" />
        </div>

        <GoogleSignInButton className="flex w-full items-center justify-center gap-2.5 rounded-full border border-ink-300 bg-white py-2.5 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-50 disabled:opacity-60" />

        <p className="mt-6 text-center text-sm text-ink-500">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:underline">
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

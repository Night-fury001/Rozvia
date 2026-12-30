import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { User, Briefcase } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { getErrorMessage } from '../../utils/axiosInstance';
import TalentMatchLogo from '../../components/TalentMatchLogo';

/**
 * First-time Google users land here to pick a role before any session is
 * issued. The server identifies them via the signed pending_oauth cookie.
 */
export default function CompleteProfilePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { applySession } = useAuth();
  const [role, setRole] = useState('CLIENT');
  const [fullName, setFullName] = useState(searchParams.get('name') || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error('Please enter your full name.');
      return;
    }
    setIsSubmitting(true);
    try {
      const { user, accessToken } = await authService.completeGoogleProfile({
        role,
        fullName: fullName.trim(),
      });
      applySession(user, accessToken);
      toast.success('Welcome to TalentMatch AI!');
      navigate(role === 'RECRUITER' ? '/recruiter/dashboard' : '/client/dashboard', {
        replace: true,
      });
    } catch (err) {
      if (err?.response?.status === 401) {
        toast.error('Your Google sign-in session expired. Please sign in again.');
        navigate('/login', { replace: true });
      } else {
        toast.error(getErrorMessage(err, 'Could not complete your profile.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12"
      style={{ backgroundColor: '#fdf6ef' }}
    >
      <form
        onSubmit={onSubmit}
        className="relative w-full max-w-md rounded-3xl border border-cream-200 bg-white p-8 shadow-soft"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <TalentMatchLogo className="h-12 w-12" />
          <h1 className="mt-4 font-display text-2xl font-bold text-ink-900">Almost there</h1>
          <p className="mt-1 text-sm text-ink-500">
            Tell us how you will use TalentMatch AI.
          </p>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Account type">
          <button
            type="button"
            role="radio"
            aria-checked={role === 'CLIENT'}
            onClick={() => setRole('CLIENT')}
            className={clsx(
              'flex items-center justify-center gap-2 rounded-full border py-2.5 text-sm font-medium transition-colors',
              role === 'CLIENT'
                ? 'border-forest-500 bg-forest-50 text-forest-700'
                : 'border-cream-300 text-ink-600 hover:bg-cream-50'
            )}
          >
            <User className="h-4 w-4" /> I am a Candidate
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={role === 'RECRUITER'}
            onClick={() => setRole('RECRUITER')}
            className={clsx(
              'flex items-center justify-center gap-2 rounded-full border py-2.5 text-sm font-medium transition-colors',
              role === 'RECRUITER'
                ? 'border-forest-500 bg-forest-50 text-forest-700'
                : 'border-cream-300 text-ink-600 hover:bg-cream-50'
            )}
          >
            <Briefcase className="h-4 w-4" /> I am an Employer/Recruiter
          </button>
        </div>

        <label className="mb-1.5 block text-sm font-medium text-ink-700" htmlFor="fullName">
          Full Name
        </label>
        <input
          id="fullName"
          type="text"
          required
          maxLength={100}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Your full name"
          className="w-full rounded-lg border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-forest-500"
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-6 w-full rounded-full bg-forest-500 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-forest-600 disabled:opacity-60"
        >
          {isSubmitting ? 'Creating your profile…' : 'Continue'}
        </button>
      </form>
    </div>
  );
}

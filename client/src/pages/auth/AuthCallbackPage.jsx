import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';

/**
 * Landing page after a successful Google sign-in for a returning user.
 * The server redirects here with a short-lived access token; we store it,
 * strip it from the URL immediately, load the user, and go to the dashboard.
 */
export default function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { loginWithAccessToken } = useAuth();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const token = new URLSearchParams(window.location.hash.slice(1)).get('token') || searchParams.get('token');
    window.history.replaceState({}, '', '/auth/callback');

    if (!token) {
      navigate('/login?error=oauth_no_token', { replace: true });
      return;
    }

    loginWithAccessToken(token)
      .then((user) => {
        toast.success('Welcome back!');
        const dashboardPath =
          user.role === 'RECRUITER'
            ? '/recruiter/dashboard'
            : user.role === 'ADMIN'
              ? '/admin/dashboard'
              : '/client/dashboard';
        navigate(dashboardPath, { replace: true });
      })
      .catch(() => {
        navigate('/login?error=oauth_no_token', { replace: true });
      });
  }, [searchParams, navigate, loginWithAccessToken]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <p className="text-sm text-ink-500">Signing you in…</p>
    </div>
  );
}

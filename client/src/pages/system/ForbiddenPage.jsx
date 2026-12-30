import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Briefcase, Home, LayoutDashboard, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/ui/Button';

function dashboardPath(role) {
  if (role === 'RECRUITER') return '/recruiter/dashboard';
  if (role === 'ADMIN') return '/admin/dashboard';
  return '/client/dashboard';
}

export default function ForbiddenPage() {
  const { isAuthenticated, role } = useAuth();

  return (
    <div className="flex min-h-[calc(100vh-73px)] items-center justify-center px-6 py-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="max-w-md text-center"
      >
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-rust-50 text-rust-500">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rust-500">403 · Forbidden</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-ink-900">This area isn&apos;t for your account</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-500">
          {isAuthenticated
            ? 'You are signed in, but your account role does not have access to this page. If you believe this is a mistake, contact us and we will check.'
            : 'You need to sign in with an account that has access to this page.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {isAuthenticated ? (
            <Link to={dashboardPath(role)}>
              <Button icon={LayoutDashboard}>Go to my dashboard</Button>
            </Link>
          ) : (
            <Link to="/login">
              <Button icon={LayoutDashboard}>Sign in</Button>
            </Link>
          )}
          <Link to="/">
            <Button variant="secondary" icon={Home}>Back home</Button>
          </Link>
          <Link to="/jobs">
            <Button variant="ghost" icon={Briefcase}>Browse jobs</Button>
          </Link>
        </div>
        <p className="mt-6 text-sm text-ink-500">
          Think this is wrong?{' '}
          <Link to="/contact?subject=Account%20help" className="font-medium text-brand-600 hover:underline">
            Contact support
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

import { NavLink } from 'react-router-dom';
import { Briefcase, Building2, Home, MessageSquareText, UserRound } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';

// Mobile-only bottom navigation (hidden on md+ where the top bar has room).
// PublicLayout adds bottom padding so this bar never covers page content.
export default function MobileBottomNav() {
  const { isAuthenticated, role } = useAuth();
  const isRecruiter = role === 'RECRUITER';
  const isAdmin = role === 'ADMIN';

  const messagesPath = !isAuthenticated
    ? '/login'
    : isRecruiter
      ? '/recruiter/messages'
      : '/candidate/messages';
  const mePath = !isAuthenticated
    ? '/login'
    : isRecruiter
      ? '/recruiter/dashboard'
      : isAdmin
        ? '/admin/dashboard'
        : '/candidate/dashboard';

  const items = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/jobs', label: 'Jobs', icon: Briefcase },
    { to: '/companies', label: 'Companies', icon: Building2 },
    ...(!isAdmin ? [{ to: messagesPath, label: 'Messages', icon: MessageSquareText }] : []),
    { to: mePath, label: isAuthenticated ? 'Me' : 'Sign in', icon: UserRound },
  ];

  return (
    <nav
      aria-label="Mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch">
        {items.map(({ to, label, icon: Icon, end }) => (
          <li key={label} className="flex-1">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                clsx(
                  'flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors',
                  isActive ? 'text-brand-700' : 'text-ink-500 hover:text-ink-900'
                )
              }
            >
              <Icon className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

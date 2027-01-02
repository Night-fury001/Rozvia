import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Briefcase, Building2, ChevronDown, Home, MessageSquareText, Search } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import RozviaLogo from './TalentMatchLogo';
import NotificationBell from './NotificationBell';
import { CurrencySelector } from '../context/CurrencyContext';
import Avatar from './ui/Avatar';
import RoleTags from './RoleTags';

// Compact professional-network style top bar: white, sticky, icon+label
// nav with an underline for the active route. On mobile the top bar is
// just the logo + "Rozvia" name on the left and Sign in (or the account
// menu when logged in) at the top-right; the icon nav shows from md up,
// and the bottom mobile nav handles navigation on small screens.
function NavItem({ to, icon: Icon, label, end = false, forceInactive = false }) {
  return (
    <NavLink
      to={to}
      end={end}
      aria-label={label}
      className={({ isActive: routeActive }) => {
        const isActive = forceInactive ? false : routeActive;
        return clsx(
          'flex min-w-[40px] flex-col items-center justify-center gap-0.5 self-stretch border-b-2 px-1 transition-colors sm:min-w-[56px] sm:px-2',
          isActive
            ? 'border-ink-900 text-ink-900'
            : 'border-transparent text-ink-500 hover:text-ink-900'
        );
      }}
    >
      <Icon className="h-[22px] w-[22px] sm:h-6 sm:w-6" strokeWidth={1.8} />
      <span className="hidden text-xs leading-tight md:block">{label}</span>
    </NavLink>
  );
}

export default function Navbar() {
  const { user, isAuthenticated, role, logout } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isRecruiter = role === 'RECRUITER';
  const isAdmin = role === 'ADMIN';
  const dashboardPath = isRecruiter
    ? '/recruiter/dashboard'
    : isAdmin
      ? '/admin/dashboard'
      : '/candidate/dashboard';
  const messagesPath = !isAuthenticated
    ? '/login?next=/candidate/messages'
    : isRecruiter
      ? '/recruiter/messages'
      : '/candidate/messages';
  const profile = user?.jobSeekerProfile || user?.recruiterProfile;
  const displayName = profile?.fullName || user?.fullName || user?.email || 'Me';
  const avatarSrc = user?.avatarUrl || profile?.avatarUrl;

  const handleSearch = (e) => {
    e.preventDefault();
    const keyword = query.trim();
    navigate(keyword ? `/jobs?keyword=${encodeURIComponent(keyword)}` : '/jobs');
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/');
  };

  const menuLinkClass =
    'block rounded-md px-3 py-2 text-sm text-ink-700 hover:bg-ink-100 hover:text-ink-900';

  return (
    <header className="sticky top-0 z-40 border-b border-ink-200/70 bg-cream-50/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-stretch gap-1 px-3 sm:gap-2 sm:px-4">
        {/* Logo + search */}
        <div className="flex min-w-0 items-center gap-2 py-2">
          <Link to="/" aria-label="Rozvia home" className="flex shrink-0 items-center gap-2">
            <RozviaLogo className="h-9 w-9" />
            <span className="font-display text-[19px] min-[400px]:text-[22px] font-semibold leading-none tracking-tight text-brand-700">
              Rozvia
            </span>
          </Link>
          {isAuthenticated && <RoleTags user={user} small className="min-w-0 shrink" />}
          <form onSubmit={handleSearch} role="search" className="relative hidden md:block">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search jobs"
              aria-label="Search jobs"
              className="h-9 w-40 rounded-full border border-ink-200 bg-[#fffaf0] pl-8 pr-3 text-sm text-ink-900 placeholder:text-ink-500 transition-all focus:w-56 focus:border-ink-300 focus:bg-white focus:outline-none lg:w-52 lg:focus:w-64"
            />
          </form>
        </div>

        {/* Icon nav */}
        <div className="ml-auto hidden lg:flex items-center pr-1"><CurrencySelector /></div>
        <nav className="ml-auto flex items-stretch lg:ml-0" aria-label="Primary">
          <div className="hidden items-stretch md:flex">
            <NavItem to="/" icon={Home} label="Home" end />
            <NavItem to="/jobs" icon={Briefcase} label="Jobs" />
            <NavItem to="/companies" icon={Building2} label="Companies" />
            {isAuthenticated && !isAdmin && <NavItem to={messagesPath} icon={MessageSquareText} label="Messages" forceInactive={!isAuthenticated} />}
            {isAuthenticated && !isAdmin && (
              <div className="flex items-stretch">
                <NotificationBell variant="nav" />
              </div>
            )}
          </div>

          {isAuthenticated ? (
            <div className="relative flex items-stretch" ref={menuRef}>
              <div className="flex items-center">
                <Link to="/account/profile" aria-label="My profile" title="My profile"
                  className="flex min-w-[40px] flex-col items-center justify-center gap-0.5 px-1 text-ink-500 transition-colors hover:text-ink-900 sm:min-w-[48px] sm:px-2">
                  <Avatar src={avatarSrc} name={displayName} size="sm" className="h-8 w-8 text-[10px]" />
                  <span className="hidden text-xs leading-tight md:block">Me</span>
                </Link>
                <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-haspopup="menu" aria-expanded={menuOpen} aria-label="Account menu"
                  className="p-1 text-ink-500 hover:text-ink-900"><ChevronDown className="h-4 w-4" /></button>
              </div>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.98 }}
                    transition={{ duration: 0.16 }}
                    role="menu"
                    className="absolute right-0 top-full mt-1 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-ink-200 bg-[#fffaf0] p-1.5 shadow-lg"
                  >
                    <div className="flex items-center gap-3 border-b border-ink-100 px-3 py-2.5">
                      <Link to="/account/profile" onClick={() => setMenuOpen(false)} aria-label="My profile"><Avatar src={avatarSrc} name={displayName} size="md" /></Link>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink-900">{displayName}</p>
                        <p className="truncate text-xs text-ink-500">{user?.email}</p>
                      </div>
                    </div>
                    <div className="py-1">
                      <Link to="/account/profile" onClick={() => setMenuOpen(false)} className={menuLinkClass}>
                        My profile
                      </Link>
                      <Link to={dashboardPath} onClick={() => setMenuOpen(false)} className={menuLinkClass}>
                        Dashboard
                      </Link>
                      {!isAdmin && (
                        <Link
                          to={isRecruiter ? '/recruiter/company-profile' : '/candidate/profile'}
                          onClick={() => setMenuOpen(false)}
                          className={menuLinkClass}
                        >
                          {isRecruiter ? 'Company profile' : 'Profile'}
                        </Link>
                      )}
                      {!isAdmin && (
                        <Link
                          to={isRecruiter ? '/recruiter/settings' : '/candidate/settings'}
                          onClick={() => setMenuOpen(false)}
                          className={menuLinkClass}
                        >
                          Settings
                        </Link>
                      )}
                    </div>
                    <div className="border-t border-ink-100 pt-1">
                      <button type="button" onClick={handleLogout} className={clsx(menuLinkClass, 'w-full text-left')}>
                        Sign out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex items-center gap-1 pl-1 sm:gap-2 sm:pl-2">
              <Link
                to="/register"
                className="hidden rounded-full px-3 py-2 text-sm font-semibold text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900 md:block"
              >
                Join now
              </Link>
              <Link
                to="/login"
                className="whitespace-nowrap rounded-full border border-brand-600 px-3 py-1.5 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 hover:shadow-[inset_0_0_0_1px_#2f5d33] sm:px-4"
              >
                Sign in
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}

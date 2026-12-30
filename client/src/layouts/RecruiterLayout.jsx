import { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard, Briefcase, Users, Menu, X, LogOut, ChevronDown,
  CalendarClock, Search, Building2, MessageSquare, UserSearch,
  BarChart3, CreditCard, Settings, Flag,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import { recruiterDashboardService } from '../services/recruiterDashboardService';
import { notificationService } from '../services/notificationService';
import NotificationBell from '../components/NotificationBell';
import Avatar from '../components/ui/Avatar';
import TalentMatchLogo from '../components/TalentMatchLogo';

// Nav items — badges are now driven by real data passed as props
const NAV_ITEM_DEFS = [
  { to: '/recruiter/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/recruiter/jobs', label: 'Job Postings', icon: Briefcase, badgeKey: 'openJobs' },
  { to: '/recruiter/jobs/new', label: 'Post a Job', icon: Search },
  { to: '/recruiter/applications', label: 'Applications', icon: Users, badgeKey: 'pendingApps' },
  { to: '/recruiter/candidates', label: 'Talent Pool', icon: UserSearch },
  { to: '/recruiter/interviews', label: 'Interviews & Events', icon: CalendarClock, badgeKey: 'upcomingInterviews' },
  { to: '/recruiter/messages', label: 'Messages', icon: MessageSquare },
  { to: '/recruiter/company-profile', label: 'Company Profile', icon: Building2 },
  { to: '/recruiter/companies', label: 'Companies', icon: Building2 },
  { to: '/recruiter/team', label: 'Team & Roles', icon: Users },
  { to: '/recruiter/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/recruiter/billing', label: 'Billing', icon: CreditCard },
  { to: '/recruiter/settings', label: 'Settings', icon: Settings },
  { to: '/recruiter/report', label: 'Report an Issue', icon: Flag },
];

function SidebarContent({ onNavigate, badges = {} }) {
  return (
    <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
      {NAV_ITEM_DEFS.map((item, idx) => {
        const badgeValue = item.badgeKey ? badges[item.badgeKey] : null;
        const showBadge = badgeValue && badgeValue > 0;
        return (
          <NavLink
            key={`${item.to}-${idx}`}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              clsx(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-brand-50 text-brand-700 shadow-[inset_3px_0_0_#0b5cad]'
                  : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900'
              )
            }
          >
            {({ isActive }) => (
              <>
                <item.icon className="w-[18px] h-[18px] shrink-0" />
                <span className="flex-1 truncate">{item.label}</span>
                {isActive ? (
                  <span className="ml-auto text-[10px] font-medium bg-brand-100 text-brand-700 px-1.5 py-0.5 rounded-full">
                    Active
                  </span>
                ) : showBadge ? (
                  <span className="ml-auto text-[10px] font-medium bg-ink-100 text-ink-700 px-1.5 py-0.5 rounded-full">
                    {badgeValue}
                  </span>
                ) : null}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}

export default function RecruiterLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen,   setMenuOpen]   = useState(false);
  const [badges,     setBadges]     = useState({});
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const menuRef  = useRef(null);

  // Fetch real badge counts once on mount
  useEffect(() => {
    async function loadBadges() {
      try {
        const [dash, notif] = await Promise.all([
          recruiterDashboardService.getRecruiterDashboard().catch(() => null),
          notificationService.getUnreadCount().catch(() => ({ unreadCount: 0 })),
        ]);
        if (dash) {
          setBadges({
            openJobs:           dash.jobsByStatus?.OPEN         ?? 0,
            pendingApps:        dash.applicationsByStatus?.PENDING ?? 0,
            upcomingInterviews: dash.upcomingInterviews?.length  ?? 0,
            unreadNotifications:notif.unreadCount                ?? 0,
          });
        }
      } catch (_) {
        // badges stay empty — no crash
      }
    }
    loadBadges();
  }, []);

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const profile = user?.recruiterProfile;

  return (
    <div className="min-h-screen bg-cream-50">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-ink-200 bg-white">
        <div className="flex items-center gap-2 px-5 py-5 text-lg font-bold tracking-tight text-ink-900">
          <TalentMatchLogo className="h-8 w-8" />
          TalentMatch AI
          <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-brand-700 bg-brand-50 px-2 py-0.5 rounded-full">
            Recruiter
          </span>
        </div>
        <SidebarContent badges={badges} />
      </aside>

      {/* Mobile sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-ink-950/50"
            />
            <motion.aside
              initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="relative flex h-full w-64 flex-col bg-white"
            >
              <div className="flex items-center justify-between px-5 py-5">
                <span className="text-lg font-bold tracking-tight text-ink-900">TalentMatch AI</span>
                <button onClick={() => setMobileOpen(false)} className="p-1.5 text-ink-500">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <SidebarContent badges={badges} onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="lg:pl-64">
        {/* Header */}
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-ink-200 bg-white px-5 py-3">
          <button onClick={() => setMobileOpen(true)}
            className="rounded-full p-2 text-ink-500 hover:bg-ink-100 lg:hidden">
            <Menu className="w-5 h-5" />
          </button>

          <h1 className="text-lg font-semibold text-ink-900 hidden lg:block shrink-0">Dashboard</h1>

          {/* Tab pills — visual only */}
          <div className="hidden lg:flex items-center gap-0.5 ml-4">
            {['Jobs', 'Talent Pool', 'Analytics', 'Settings'].map((tab, i) => (
              <button key={tab}
                className={clsx('rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
                  i === 0 ? 'bg-ink-100 text-ink-900' : 'text-ink-500 hover:bg-ink-100 hover:text-ink-900'
                )}>
                {tab}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="ml-auto hidden lg:flex items-center gap-2 rounded-md border border-transparent bg-cream-100 px-3 py-1.5 focus-within:border-ink-300 focus-within:bg-white">
            <Search className="w-3.5 h-3.5 text-ink-400 shrink-0" />
            <input className="bg-transparent text-sm outline-none placeholder:text-ink-400 w-28"
              placeholder="Search..." />
          </div>

          <div className="flex items-center gap-2 lg:ml-2">
            <NotificationBell />

            <div className="relative" ref={menuRef}>
              <button onClick={() => setMenuOpen(v => !v)}
                className="flex items-center gap-2 rounded-full p-1 pr-2 hover:bg-ink-100 focus-ring">
                <Avatar src={profile?.avatarUrl} name={profile?.fullName} size="sm" />
                <ChevronDown className="w-3.5 h-3.5 text-ink-400" />
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 mt-2 w-52 rounded-lg border border-ink-200 bg-white p-1.5 shadow-lg"
                  >
                    <div className="px-3 py-2 border-b border-ink-200 mb-1">
                      <p className="text-sm font-medium text-ink-900 truncate">{profile?.fullName}</p>
                      <p className="text-xs text-ink-400 truncate">{user?.email}</p>
                    </div>
                    <button onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-rose-600 hover:bg-rose-50">
                      <LogOut className="w-4 h-4" />
                      Log out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main className="px-5 py-6 lg:px-8 lg:py-8 max-w-7xl mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

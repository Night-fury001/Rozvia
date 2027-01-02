import { useState, useRef, useEffect } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard, Users, Building2, ShieldAlert, Tags, ScrollText,
  Menu, X, LogOut, ChevronDown, Flag, FileText, CreditCard, Mail, KeyRound, Trophy, MessageSquarePlus,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import NotificationBell from '../components/NotificationBell';
import Avatar from '../components/ui/Avatar';
import RoleTags from '../components/RoleTags';
import RozviaLogo from '../components/TalentMatchLogo';
import { adminJobService } from '../services/adminJobService';
import { hasPerm } from '../utils/constants';

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Users', icon: Users, perm: 'USER_MANAGE' },
  { to: '/admin/companies', label: 'Companies', icon: Building2, perm: 'COMPANY_VERIFY' },
  { to: '/admin/jobs', label: 'Job Review', icon: ShieldAlert, badge: 'pendingJobs', perm: 'JOB_REVIEW' },
  { to: '/admin/reports', label: 'Reports & Tickets', icon: Flag, perm: 'REPORTS' },
  { to: '/admin/achievements', label: 'Achievements', icon: Trophy, perm: 'ACHIEVEMENT_VERIFY' },
  { to: '/admin/password-reset', label: 'Password Reset', icon: KeyRound, perm: 'SUPPORT' },
  { to: '/admin/gov-exams', label: 'Govt Exams', icon: Trophy, perm: 'CONTENT' },
  { to: '/admin/contact-messages', label: 'Contact Messages', icon: Mail, perm: 'CONTENT' },
  { to: '/admin/feedback', label: 'Feedback', icon: MessageSquarePlus, perm: 'CONTENT' },
  { to: '/admin/taxonomy', label: 'Taxonomy', icon: Tags, perm: 'CONTENT' },
  { to: '/admin/cms', label: 'CMS Content', icon: FileText, perm: 'CONTENT' },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard, perm: 'GENERAL_ADMIN' },
  { to: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText, perm: 'GENERAL_ADMIN' },
];
export const adminLevelOf = (u) => (u?.isSuperAdmin ? 'SUPER_ADMIN' : u?.adminLevel || 'ADMIN');
export const ADMIN_LEVEL_LABELS = { SUPER_ADMIN: 'Super Admin', ADMIN: 'Admin', MODERATOR: 'Moderator', SUPPORT: 'Support Admin' };

function SidebarContent({ onNavigate, user, pendingJobs }) {
  const items = NAV_ITEMS.filter((i) => !i.perm || hasPerm(user, i.perm));
  return (
    <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          className={({ isActive }) =>
            clsx(
              'flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-medium transition-colors',
              isActive ? 'bg-brand-100 text-brand-700 ' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900'
            )
          }
        >
          <item.icon className="w-[18px] h-[18px] shrink-0" />
          {item.label}
          {item.badge === 'pendingJobs' && pendingJobs > 0 && (
            <span className="ml-auto rounded-full bg-amber-500 text-white text-[11px] font-bold px-2 py-0.5">{pendingJobs}</span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export default function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const menuRef = useRef(null);
  const [pendingJobs, setPendingJobs] = useState(0);
  useEffect(() => {
    if (!hasPerm(user, 'JOB_REVIEW')) return;
    adminJobService.listJobs({ reviewStatus: 'PENDING', limit: 1 })
      .then((d) => setPendingJobs(d.pendingReviewCount || 0)).catch(() => {});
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

  return (
    <div className="min-h-screen bg-cream-50">
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-ink-200 bg-[#fffaf0]">
        <div className="flex items-center gap-2 px-5 py-5 text-lg font-bold tracking-tight text-ink-900">
          <RozviaLogo className="h-8 w-8" />
          Rozvia
          <RoleTags user={user} small />
        </div>
        <SidebarContent user={user} pendingJobs={pendingJobs} />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-ink-950/50"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="relative flex h-full w-64 flex-col bg-[#fffaf0]"
            >
              <div className="flex items-center justify-between px-5 py-5">
                <span className="flex min-w-0 items-center gap-2"><RozviaLogo className="h-7 w-7 shrink-0" /><span className="text-lg font-bold tracking-tight text-ink-900">Rozvia</span><RoleTags user={user} small /></span>
                <button onClick={() => setMobileOpen(false)} className="p-1.5 text-ink-500">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <SidebarContent onNavigate={() => setMobileOpen(false)} user={user} pendingJobs={pendingJobs} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-ink-200 bg-[#fffaf0] px-5 py-3.5">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-full p-2 text-ink-500 hover:bg-ink-100 lg:hidden"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="flex min-w-0 items-center gap-1.5 lg:hidden">
            <RozviaLogo className="h-7 w-7 shrink-0" />
            <span className="text-base font-bold tracking-tight text-ink-900">Rozvia</span>
            <RoleTags user={user} small className="min-w-0 shrink" />
          </span>

          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />

            <div className="relative" ref={menuRef}>
              <div className="flex items-center">
                <Link to="/account/profile" aria-label="My profile" title="My profile" className="rounded-full p-1 hover:bg-ink-100 focus-ring">
                  <Avatar src={user?.avatarUrl} name={user?.fullName || user?.email} size="sm" />
                </Link>
                <button onClick={() => setMenuOpen((v) => !v)} aria-label="Account menu" className="p-1 text-ink-400 hover:text-ink-900 focus-ring">
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 mt-2 w-52 rounded-2xl border border-ink-200 bg-[#fffaf0] p-1.5 shadow-lg"
                  >
                    <div className="px-3 py-2 border-b border-ink-200 mb-1">
                      <p className="text-sm font-medium text-ink-900 truncate">{user?.fullName || 'My profile'}</p>
                      <p className="text-xs text-ink-400 truncate">{user?.email}</p>
                    </div>
                    <Link to="/account/profile" onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-full px-3.5 py-2.5 text-sm text-ink-700 hover:bg-ink-100">
                      My profile
                    </Link>
                    <Link to="/admin/dashboard" onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-full px-3.5 py-2.5 text-sm text-ink-700 hover:bg-ink-100">
                      Dashboard
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-full px-3.5 py-2.5 text-sm text-rose-600 hover:bg-rose-50"
                    >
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

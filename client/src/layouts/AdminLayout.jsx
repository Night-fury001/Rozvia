import { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard, Users, Building2, ShieldAlert, Tags, ScrollText,
  Menu, X, LogOut, ChevronDown, Flag, FileText, CreditCard, Mail,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import NotificationBell from '../components/NotificationBell';
import Avatar from '../components/ui/Avatar';
import RozviaLogo from '../components/TalentMatchLogo';

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/companies', label: 'Companies', icon: Building2 },
  { to: '/admin/jobs', label: 'Job moderation', icon: ShieldAlert },
  { to: '/admin/reports', label: 'Reports & Tickets', icon: Flag },
  { to: '/admin/contact-messages', label: 'Contact Messages', icon: Mail },
  { to: '/admin/taxonomy', label: 'Taxonomy', icon: Tags },
  { to: '/admin/cms', label: 'CMS Content', icon: FileText },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText },
];

function SidebarContent({ onNavigate }) {
  return (
    <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
      {NAV_ITEMS.map((item) => (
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
          <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-ink-500 bg-ink-100 px-2 py-0.5 rounded-full">
            {user?.isSuperAdmin ? 'Super Admin' : 'Admin'}
          </span>
        </div>
        <SidebarContent />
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
                <span className="text-lg font-bold tracking-tight text-ink-900">Rozvia</span>
                <button onClick={() => setMobileOpen(false)} className="p-1.5 text-ink-500">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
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

          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />

            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full p-1 pr-2 hover:bg-ink-100 focus-ring"
              >
                <Avatar name={user?.email} size="sm" />
                <ChevronDown className="w-3.5 h-3.5 text-ink-400" />
              </button>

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
                      <p className="text-xs text-ink-400 truncate">{user?.email}</p>
                    </div>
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

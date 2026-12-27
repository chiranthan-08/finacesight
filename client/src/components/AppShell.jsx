import { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Send,
  Wallet,
  ArrowLeftRight,
  Receipt,
  CreditCard,
  PieChart,
  Sparkles,
  Bell,
  UserCheck,
  ShieldAlert,
  LogOut,
  Menu,
  X,
  FlaskConical,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { formatCurrency, getInitials, timeAgo } from '../lib/format';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transfer', label: 'Send Money', icon: Send },
  { to: '/wallet', label: 'Add & Withdraw', icon: Wallet },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/payments', label: 'Bills & Payments', icon: Receipt },
  { to: '/cards', label: 'Cards & Accounts', icon: CreditCard },
  { to: '/budgets', label: 'Budgets', icon: PieChart },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/notifications', label: 'Notifications', icon: Bell, badge: true },
  { to: '/profile', label: 'Profile & Settings', icon: UserCheck },
];

export default function AppShell({ children }) {
  const { user, logout, totalBalance, unreadCount, setUnreadCount } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState([]);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setSidebarOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  const loadQuickNotifs = async () => {
    try {
      const { data } = await api.get('/notifications');
      setRecentNotifs((data.notifications || []).slice(0, 5));
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // silent
    }
  };

  const toggleNotif = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) loadQuickNotifs();
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    setUnreadCount(0);
    setRecentNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = user?.role === 'admin'
    ? [...NAV_ITEMS, { to: '/admin', label: 'Admin Console', icon: ShieldAlert }]
    : NAV_ITEMS;

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy-950/60 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Dark Navy Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-navy-900 text-slate-300 transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-sky-400 font-extrabold text-white shadow-glow">
              F
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-white leading-none">Finova</div>
              <div className="text-[10px] font-medium text-sky-300/90 mt-0.5">Smart Digital Banking</div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Balance Pill inside Sidebar */}
        <div className="mx-3 mt-4 rounded-2xl bg-gradient-to-br from-navy-800 to-navy-700/80 p-3.5 ring-1 ring-white/10">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Total Balance
          </div>
          <div className="money-num mt-1 text-lg font-bold text-white">
            {formatCurrency(totalBalance)}
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Simulated Banking Active
          </div>
        </div>

        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {navItems.map(({ to, label, icon: Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-[18px] w-[18px] shrink-0" />
                {label}
              </span>
              {badge && unreadCount > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{ backgroundColor: user?.avatarColor || '#2563EB' }}
            >
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">{user?.name}</div>
              <div className="truncate text-[11px] text-slate-400 capitalize">{user?.role} account</div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-rose-500/20 hover:text-rose-200"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-navy-800 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800 sm:inline-flex">
              <FlaskConical className="h-3.5 w-3.5 text-amber-600" />
              Simulated Banking Mode • Virtual Funds Only
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!user?.isEmailVerified && (
              <button
                onClick={() => navigate('/profile')}
                className="hidden rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100 md:inline-flex"
              >
                Verify Email
              </button>
            )}

            {/* Quick Notifications Dropdown */}
            <div className="relative">
              <button
                onClick={toggleNotif}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-navy-700 transition hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="h-[18px] w-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated animate-fadeIn">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <span className="text-sm font-bold text-navy-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                    {recentNotifs.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">No notifications yet.</div>
                    ) : (
                      recentNotifs.map((n) => (
                        <div
                          key={n._id}
                          className={`px-4 py-3 text-xs ${n.isRead ? 'bg-white' : 'bg-brand-50/40'}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-navy-900">{n.title}</p>
                            <span className="shrink-0 text-[10px] text-slate-400">{timeAgo(n.createdAt)}</span>
                          </div>
                          <p className="mt-0.5 text-slate-600 leading-relaxed">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <button
                    onClick={() => navigate('/notifications')}
                    className="flex w-full items-center justify-center gap-1 border-t border-slate-100 py-2.5 text-xs font-semibold text-brand-600 hover:bg-slate-50"
                  >
                    View all notifications <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-3 transition hover:bg-slate-50"
            >
              <div
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[11px] font-bold text-white"
                style={{ backgroundColor: user?.avatarColor || '#2563EB' }}
              >
                {getInitials(user?.name)}
              </div>
              <span className="hidden text-xs font-semibold text-navy-900 sm:block">
                {user?.name?.split(' ')[0]}
              </span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

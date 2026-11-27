import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  Bell,
  Building2,
  CalendarClock,
  Check,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareWarning,
  PackageSearch,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../types/campus';
import { StatusText } from './StatusText';

interface PortalLayoutProps {
  title: string;
  subtitle?: string;
  primaryAction?: {
    label: string;
    to: string;
  };
  children: React.ReactNode;
}

export function PortalLayout({ title, subtitle, primaryAction, children }: PortalLayoutProps) {
  const {
    profile,
    firebaseUser,
    effectiveRole,
    isAdmin,
    isStaff,
    isDepartment,
    logout,
    notifications,
    unreadCount,
    liveAlerts,
    dismissLiveAlert,
    markNotificationRead,
    markAllNotificationsRead,
    screenReaderOptimized,
  } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [notifOpen]);

  const studentNav = [
    { to: '/dashboard', label: 'Student Dashboard', icon: LayoutDashboard },
    { to: '/report-problem', label: 'Report Campus Problem', icon: AlertOctagon },
    { to: '/submit-complaint', label: 'Submit Complaint', icon: MessageSquareWarning },
    { to: '/complaints', label: 'My Complaints & Tracking', icon: ClipboardCheck },
    { to: '/clearance/request', label: 'Clearance Request', icon: FileText },
    { to: '/clearance/progress', label: 'Clearance Progress', icon: UserCheck },
    { to: '/clearance/appointments', label: 'Clearance Sessions', icon: CalendarClock },
    { to: '/documents', label: 'Document Request', icon: FileText },
    { to: '/lost-found', label: 'Lost & Found', icon: PackageSearch },
    { to: '/announcements', label: 'Announcements', icon: Megaphone },
  ];

  const operationsNav = [
    ...(isStaff ? [{ to: '/staff', label: 'Staff Dashboard', icon: Users }] : []),
    ...(isDepartment ? [{ to: '/department', label: 'Department Dashboard', icon: Building2 }] : []),
    ...(isAdmin ? [{ to: '/admin', label: 'Admin Dashboard', icon: ShieldCheck }] : []),
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const renderSidebarLinks = () => (
    <div className="flex flex-col h-full justify-between py-5 px-3">
      <div className="space-y-6 overflow-y-auto">
        <div className="px-3">
          <Link
            to="/"
            className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap block"
          >
            Smart Campus Care System
          </Link>
        </div>

        <div>
          <p className="px-3 mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Campus Services
          </p>
          <nav className="space-y-0.5" aria-label="Student services navigation">
            {studentNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {operationsNav.length > 0 && (
          <div>
            <p className="px-3 mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Operations Portals
            </p>
            <nav className="space-y-0.5" aria-label="Operations navigation">
              {operationsNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-blue-800 text-white dark:bg-blue-600 dark:text-white'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1">
        <NavLink
          to="/settings"
          onClick={() => setMobileMenuOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              isActive
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
            }`
          }
        >
          <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Profile & Settings</span>
        </NavLink>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-red-700 dark:hover:text-red-400 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  const roleLabel =
    effectiveRole === 'admin'
      ? 'Administrator'
      : effectiveRole === 'department'
        ? 'Department Officer'
        : effectiveRole === 'staff'
          ? 'Campus Staff'
          : 'Student';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Screen-Reader Live Route Announcement */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {`Page: ${title}. ${subtitle || ''}`}
      </div>

      {/* Skip Navigation Links (always keyboard-accessible, permanently visible in Screen-Reader Optimized mode) */}
      <a
        href="#main-content"
        className={
          screenReaderOptimized
            ? 'fixed top-2 left-2 z-50 px-3 py-1.5 rounded-md text-xs font-semibold bg-blue-800 text-white dark:bg-yellow-300 dark:text-slate-950 shadow-md focus:outline-none'
            : 'sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:text-xs focus:font-semibold focus:bg-slate-900 focus:text-white dark:focus:bg-white dark:focus:text-slate-900 focus:shadow-lg'
        }
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        id="portal-navigation"
        aria-label="Campus portal sidebar navigation"
        className="hidden lg:block w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen"
      >
        {renderSidebarLinks()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 z-10">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-4 right-3 p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarLinks()}
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 py-4 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Link to="/dashboard" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
                  Campus Portal
                </Link>
                <span aria-hidden="true">/</span>
                <span className="text-slate-900 dark:text-slate-200 font-medium truncate">{title}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span className="font-medium text-slate-900 dark:text-white truncate max-w-[160px]">
                {profile?.fullName || firebaseUser?.displayName || firebaseUser?.email}
              </span>
              <span aria-hidden="true">·</span>
              <span>{roleLabel}</span>
            </div>

            {/* Real-Time Notifications Inbox Trigger */}
            <div className="relative" ref={notifContainerRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Open status notifications"
                aria-expanded={notifOpen}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Alerts</span>
                {unreadCount > 0 && (
                  <span className="font-mono font-semibold text-blue-800 dark:text-blue-400 tabular-nums">
                    ({unreadCount})
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Status Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 dark:text-blue-400 hover:underline whitespace-nowrap"
                      >
                        <Check className="w-3 h-3" />
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        No status updates yet. Updates to your complaints, clearances, and document requests appear here in real time.
                      </div>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <div
                          key={n.id}
                          className={`p-4 transition-colors ${
                            !n.read ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                            <span className="capitalize font-mono">
                              {n.category} · {n.referenceCode}
                            </span>
                            <StatusText status={n.status} />
                          </div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {n.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {n.message}
                          </p>
                          <div className="mt-2.5 flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">{formatDateTime(n.createdAt)}</span>
                            <div className="flex items-center gap-3">
                              {!n.read && (
                                <button
                                  type="button"
                                  onClick={() => void markNotificationRead(n.id)}
                                  className="text-slate-600 dark:text-slate-300 hover:underline"
                                >
                                  Mark read
                                </button>
                              )}
                              <Link
                                to={n.linkPath}
                                onClick={() => {
                                  if (!n.read) void markNotificationRead(n.id);
                                  setNotifOpen(false);
                                }}
                                className="font-semibold text-blue-800 dark:text-blue-400 hover:underline"
                              >
                                View
                              </Link>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {primaryAction && (
              <Link
                to={primaryAction.to}
                className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                {primaryAction.label}
              </Link>
            )}
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          aria-label={`${title} main content`}
          className="flex-1 px-4 sm:px-8 py-8 max-w-6xl w-full mx-auto focus:outline-none"
        >
          {screenReaderOptimized && (
            <nav
              aria-label="Screen-reader quick landmark links"
              className="mb-6 p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-wrap items-center gap-4 text-xs font-semibold"
            >
              <a href="#portal-navigation" className="text-blue-800 dark:text-blue-400 underline">
                Jump to Portal Menu
              </a>
              <Link to="/settings" className="text-blue-800 dark:text-blue-400 underline">
                Accessibility &amp; Profile Settings
              </Link>
              <Link to="/dashboard" className="text-blue-800 dark:text-blue-400 underline">
                Student Dashboard
              </Link>
            </nav>
          )}
          <div className="mb-8">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              {title}
            </h1>
            {subtitle && (
              <div className="space-y-3">
                <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-3xl">
                  {subtitle}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1" aria-label="Quick actions navigation">
                  <Link
                    to="/submit-complaint"
                    className="px-3.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    Submit New Ticket
                  </Link>
                  <Link
                    to="/complaints"
                    className="px-3.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    View Status
                  </Link>
                  <Link
                    to="/dashboard"
                    className="px-3.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    Help Center
                  </Link>
                </div>
              </div>
            )}
          </div>
          {children}
        </main>
      </div>

      {/* Live Real-Time Toast Alerts */}
      {liveAlerts.length > 0 && (
        <div
          className="fixed bottom-5 right-5 z-50 w-80 sm:w-96 space-y-2.5 pointer-events-none"
          role="status"
          aria-live="polite"
        >
          {liveAlerts.map((alert) => (
            <div
              key={alert.id}
              className="pointer-events-auto bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-4 shadow-lg"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                <span className="capitalize font-mono">
                  {alert.category} · {alert.referenceCode}
                </span>
                <button
                  type="button"
                  onClick={() => dismissLiveAlert(alert.id)}
                  aria-label="Dismiss status alert"
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                {alert.title}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {alert.message}
              </p>
              <div className="mt-2.5 flex items-center justify-between">
                <StatusText status={alert.status} />
                <Link
                  to={alert.linkPath}
                  onClick={() => dismissLiveAlert(alert.id)}
                  className="text-xs font-semibold text-blue-800 dark:text-blue-400 hover:underline"
                >
                  Open Details
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

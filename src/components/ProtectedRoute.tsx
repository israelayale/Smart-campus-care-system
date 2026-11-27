import React from 'react';
import { Navigate, Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PortalLayout } from './PortalLayout';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'admin' | 'staff' | 'department';
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const { firebaseUser, profile, authReady, profileLoaded, isAdmin, isStaff, isDepartment } = useAuth();

  if (!authReady || !profileLoaded) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-3">
          <div className="h-6 w-48 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          <div className="h-24 w-full bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  if (!profile) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRole === 'admin' && !isAdmin) {
    return (
      <PortalLayout title="Restricted Access">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 max-w-xl">
          <div className="flex items-center gap-3 text-amber-700 dark:text-amber-400 mb-3">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <h2 className="text-lg font-semibold">Administrator Access Required</h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
            Your account is registered as a {profile.role}. Only verified campus administrators can access system-wide governance controls.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/dashboard"
              className="inline-flex px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg"
            >
              Return to Student Dashboard
            </Link>
            <Link
              to="/admin/login"
              className="inline-flex px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Admin Sign In & Sign Up
            </Link>
          </div>
        </div>
      </PortalLayout>
    );
  }

  if (requiredRole === 'staff' && !isStaff) {
    return (
      <PortalLayout title="Restricted Access">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 max-w-xl">
          <div className="flex items-center gap-3 text-amber-700 dark:text-amber-400 mb-3">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <h2 className="text-lg font-semibold">Campus Staff Access Required</h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
            This portal is reserved for assigned Campus Maintenance & Operations Staff. Ask a campus administrator to assign your staff role.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg"
          >
            Return to Student Dashboard
          </Link>
        </div>
      </PortalLayout>
    );
  }

  if (requiredRole === 'department' && !isDepartment) {
    return (
      <PortalLayout title="Restricted Access">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 max-w-xl">
          <div className="flex items-center gap-3 text-amber-700 dark:text-amber-400 mb-3">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <h2 className="text-lg font-semibold">Department Officer Access Required</h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
            Only authorized Department Officers and Administrators can review departmental clearance sign-offs and complaints.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg"
          >
            Return to Student Dashboard
          </Link>
        </div>
      </PortalLayout>
    );
  }

  return <>{children}</>;
}

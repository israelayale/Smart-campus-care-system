import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { AdminInvite, CAMPUS_DEPARTMENTS, FIELD_LIMITS } from '../types/campus';
import { CampusImage } from '../components/CampusImage';

type PortalType = 'student' | 'admin';
type AdminAuthAction = 'signin' | 'signup';

interface LoginRegisterPageProps {
  initialPortal?: PortalType;
}

export function LoginRegisterPage({ initialPortal = 'student' }: LoginRegisterPageProps) {
  const {
    firebaseUser,
    profile,
    authReady,
    profileLoaded,
    isAdmin,
    isBootstrapAdmin,
    signInWithGoogle,
    logout,
    registerProfile,
    registerAdminAccount,
  } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [portal, setPortal] = useState<PortalType>(() =>
    searchParams.get('portal') === 'admin' ? 'admin' : initialPortal
  );
  const [adminAction, setAdminAction] = useState<AdminAuthAction>(() =>
    searchParams.get('action') === 'signup' ? 'signup' : 'signin'
  );

  // Student registration fields
  const [fullName, setFullName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [department, setDepartment] = useState<string>(CAMPUS_DEPARTMENTS[0]);
  const [program, setProgram] = useState('');
  const [phone, setPhone] = useState('');
  const [residence, setResidence] = useState('');

  // Admin registration fields
  const [adminFullName, setAdminFullName] = useState('');
  const [adminStaffId, setAdminStaffId] = useState('');
  const [adminDepartment, setAdminDepartment] = useState<string>('Registrar & Academic Records');
  const [adminOffice, setAdminOffice] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [matchingInvite, setMatchingInvite] = useState<AdminInvite | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (searchParams.get('portal') === 'admin') {
      setPortal('admin');
    } else if (initialPortal === 'admin') {
      setPortal('admin');
    }
    if (searchParams.get('action') === 'signup') {
      setAdminAction('signup');
    }
  }, [initialPortal, searchParams]);

  useEffect(() => {
    if (firebaseUser?.displayName) {
      if (!fullName) setFullName(firebaseUser.displayName);
      if (!adminFullName) setAdminFullName(firebaseUser.displayName);
    }
  }, [firebaseUser, fullName, adminFullName]);

  // Pre-fill profile details if upgrading an existing user to admin via invite
  useEffect(() => {
    if (profile) {
      if (!adminFullName) setAdminFullName(profile.fullName);
      if (!adminStaffId) setAdminStaffId(profile.studentId);
      if (profile.department) setAdminDepartment(profile.department);
      if (profile.residence && !adminOffice) setAdminOffice(profile.residence);
      if (profile.phone && !adminPhone) setAdminPhone(profile.phone);
    }
  }, [profile, adminFullName, adminStaffId, adminOffice, adminPhone]);

  // Listen for any pending admin invite tied to the signed-in email
  useEffect(() => {
    if (!authReady || !firebaseUser?.email || !firebaseUser.emailVerified) {
      setMatchingInvite(null);
      return;
    }

    const normalizedEmail = firebaseUser.email.toLowerCase();
    const unsub = onSnapshot(
      query(collection(db, 'adminInvites'), where('email', '==', normalizedEmail)),
      (snap) => {
        const pending = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as AdminInvite)
          .find((inv) => inv.status === 'pending');
        setMatchingInvite(pending || null);
        if (pending && !inviteCode) {
          setInviteCode(pending.inviteCode);
          setAdminDepartment(pending.department);
        }
      },
      () => {
        setMatchingInvite(null);
      }
    );

    return () => unsub();
  }, [authReady, firebaseUser, inviteCode]);

  // Auto-redirect when auth & profile are already satisfied for the active portal
  useEffect(() => {
    if (!authReady || !profileLoaded || !firebaseUser) return;

    if (portal === 'admin') {
      if (isAdmin && profile) {
        navigate('/admin', { replace: true });
      }
      return;
    }

    if (profile) {
      if (isAdmin) {
        navigate('/admin', { replace: true });
      } else if (profile.role === 'staff') {
        navigate('/staff', { replace: true });
      } else if (profile.role === 'department') {
        navigate('/department', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    }
  }, [authReady, profileLoaded, firebaseUser, profile, isAdmin, portal, navigate]);

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete Google sign-in.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = fullName.trim();
    const trimmedId = studentId.trim();
    if (trimmedName.length < FIELD_LIMITS.fullName.min || trimmedName.length > FIELD_LIMITS.fullName.max) {
      setErrorMsg(`Full name must be between ${FIELD_LIMITS.fullName.min} and ${FIELD_LIMITS.fullName.max} characters.`);
      return;
    }
    if (trimmedId.length < FIELD_LIMITS.studentId.min || trimmedId.length > FIELD_LIMITS.studentId.max) {
      setErrorMsg(`University ID must be between ${FIELD_LIMITS.studentId.min} and ${FIELD_LIMITS.studentId.max} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      await registerProfile({
        fullName: trimmedName,
        studentId: trimmedId,
        department,
        program,
        phone,
        residence,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not complete campus registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = adminFullName.trim();
    const trimmedId = adminStaffId.trim();
    if (trimmedName.length < FIELD_LIMITS.fullName.min || trimmedName.length > FIELD_LIMITS.fullName.max) {
      setErrorMsg(`Full name must be between ${FIELD_LIMITS.fullName.min} and ${FIELD_LIMITS.fullName.max} characters.`);
      return;
    }
    if (trimmedId.length < FIELD_LIMITS.studentId.min || trimmedId.length > FIELD_LIMITS.studentId.max) {
      setErrorMsg(`Administrator ID must be between ${FIELD_LIMITS.studentId.min} and ${FIELD_LIMITS.studentId.max} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      await registerAdminAccount({
        fullName: trimmedName,
        staffId: trimmedId,
        department: adminDepartment,
        phone: adminPhone,
        officeLocation: adminOffice,
        inviteCode,
      });
      navigate('/admin', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not complete administrator registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderAdminPanel = () => {
    if (!authReady || !profileLoaded) {
      return (
        <div className="space-y-4 py-8">
          <div className="h-6 w-44 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          <div className="h-12 w-full bg-slate-200 dark:bg-slate-800 rounded-lg animate-pulse" />
        </div>
      );
    }

    return (
      <div className="space-y-6">
        {/* Admin Sign In / Sign Up Switcher */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setAdminAction('signin');
                setErrorMsg('');
              }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                adminAction === 'signin'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Admin Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminAction('signup');
                setErrorMsg('');
              }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                adminAction === 'signup'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Admin Sign Up
            </button>
          </div>

          {firebaseUser && (
            <button
              type="button"
              onClick={logout}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline whitespace-nowrap shrink-0"
            >
              Switch Account
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        {adminAction === 'signin' ? (
          !firebaseUser ? (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Administrator Sign In
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  Sign in with your verified university administrator Google account to open the Governance Dashboard.
                </p>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 transition-colors"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Sign In as Administrator with Google</span>
              </button>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Received an administrator invitation code? Switch to{' '}
                <button
                  type="button"
                  onClick={() => setAdminAction('signup')}
                  className="font-semibold text-blue-800 dark:text-blue-400 hover:underline"
                >
                  Admin Sign Up
                </button>{' '}
                to activate your administrator profile.
              </p>
            </div>
          ) : isAdmin ? (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                Complete Administrator Profile
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Signed in as verified administrator <span className="font-medium text-slate-900 dark:text-white">{firebaseUser.email}</span>. Finish your profile setup to enter the Admin Dashboard.
              </p>
              <button
                type="button"
                onClick={() => setAdminAction('signup')}
                className="px-4 py-2.5 text-xs font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg"
              >
                Continue to Admin Registration
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Administrator Privileges Not Active
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  You are signed in as <span className="font-medium text-slate-900 dark:text-white">{firebaseUser.email}</span>, which does not currently hold administrator access.
                </p>
              </div>

              {matchingInvite && (
                <div className="p-4 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200 space-y-2">
                  <p className="font-semibold">
                    Pending Administrator Invitation Detected (<span className="font-mono">{matchingInvite.inviteCode}</span>)
                  </p>
                  <p>
                    Invited by {matchingInvite.invitedByName} for {matchingInvite.department}.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAdminAction('signup')}
                  className="px-4 py-2.5 text-xs font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 whitespace-nowrap"
                >
                  {matchingInvite ? 'Accept Invite & Sign Up as Admin' : 'Activate Admin Invite Code'}
                </button>
                {profile && (
                  <Link
                    to="/dashboard"
                    className="px-4 py-2.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    Return to Student Dashboard
                  </Link>
                )}
              </div>
            </div>
          )
        ) : !firebaseUser ? (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                Administrator Sign Up
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Authenticate with your verified university Google email first, then enter your Admin Invite Code to register your administrator account.
              </p>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg hover:opacity-90 transition-opacity"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>Continue with Google to Register</span>
            </button>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Only invited university personnel (with a code issued from an active Admin Dashboard) or the primary bootstrap administrator can complete administrator registration.
            </p>
          </div>
        ) : (
          <form onSubmit={handleAdminRegisterSubmit} className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                Register Administrator Account
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Signed in as {firebaseUser.email}
              </p>
            </div>

            {isBootstrapAdmin ? (
              <div className="p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200">
                Verified campus bootstrap administrator account detected. No invite code is required.
              </div>
            ) : (
              <div>
                <label htmlFor="admin-invite-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Admin Invite Code
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-invite-code"
                    type="text"
                    required
                    minLength={6}
                    maxLength={40}
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="ADM-XXXXXX"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
                {matchingInvite && (
                  <p className="mt-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                    Pending invitation from {matchingInvite.invitedByName} automatically loaded.
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="admin-fullname" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Full Legal Name
                </label>
                <input
                  id="admin-fullname"
                  type="text"
                  required
                  minLength={FIELD_LIMITS.fullName.min}
                  maxLength={FIELD_LIMITS.fullName.max}
                  value={adminFullName}
                  onChange={(e) => setAdminFullName(e.target.value)}
                  placeholder="Dr. Elena Vance"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>

              <div>
                <label htmlFor="admin-staffid" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Administrator / Employee ID
                </label>
                <input
                  id="admin-staffid"
                  type="text"
                  required
                  minLength={FIELD_LIMITS.studentId.min}
                  maxLength={FIELD_LIMITS.studentId.max}
                  value={adminStaffId}
                  onChange={(e) => setAdminStaffId(e.target.value)}
                  placeholder="ADM-2026-001"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="admin-dept" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Administrative Unit
                </label>
                <select
                  id="admin-dept"
                  value={adminDepartment}
                  onChange={(e) => setAdminDepartment(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {CAMPUS_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="admin-office" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Campus Office Room (Optional)
                </label>
                <input
                  id="admin-office"
                  type="text"
                  maxLength={FIELD_LIMITS.residence.max}
                  value={adminOffice}
                  onChange={(e) => setAdminOffice(e.target.value)}
                  placeholder="Admin Building, Suite 204"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Direct Extension / Phone (Optional)
              </label>
              <input
                id="admin-phone"
                type="tel"
                maxLength={FIELD_LIMITS.phone.max}
                value={adminPhone}
                onChange={(e) => setAdminPhone(e.target.value)}
                placeholder="+1 (555) 234-8000"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-5 text-sm font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Activating Administrator Account...' : 'Complete Administrator Sign Up'}
              </button>
            </div>
          </form>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
        <Link
          to="/"
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          Smart Campus Care System
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Overview
        </Link>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs font-semibold text-blue-800 dark:text-blue-400 mb-2">
              {portal === 'admin' ? 'Governance & Operations Access' : 'Single Sign-On & Enrollment'}
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              {portal === 'admin'
                ? 'Administrator Sign In & Registration'
                : 'Student Login & Campus Registration'}
            </h1>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {portal === 'admin'
                ? 'Sign in to oversee campus complaints, maintenance dispatches, registrar document queues, and role invitations.'
                : 'Sign in with your verified Google account to access complaints, maintenance reporting, five-office clearance, and registrar documents.'}
            </p>
          </div>

          <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 h-52 bg-slate-100 dark:bg-slate-900">
            <CampusImage
              src="/src/assets/images/campus_library_hall_1795759644412.jpg"
              alt="Northgate University library study hall"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>Real-time case tracking with unique reference numbers</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-800 dark:text-blue-400 shrink-0" />
              <span>Role-scoped access for Students, Staff, Departments, and Admins</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
          {/* Portal Switcher: Student & Staff vs Administrator */}
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Access Portal
            </span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setPortal('student');
                  setErrorMsg('');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  portal === 'student'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Student & Staff
              </button>
              <button
                type="button"
                onClick={() => {
                  setPortal('admin');
                  setErrorMsg('');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  portal === 'admin'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Administrator
              </button>
            </div>
          </div>

          {portal === 'admin' ? (
            renderAdminPanel()
          ) : !authReady || !profileLoaded ? (
            <div className="space-y-4 py-8">
              <div className="h-6 w-44 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
              <div className="h-12 w-full bg-slate-200 dark:bg-slate-800 rounded-lg animate-pulse" />
            </div>
          ) : !firebaseUser ? (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Sign in to your account
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  New students will complete a brief one-time campus registration right after signing in.
                </p>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg hover:opacity-90 transition-opacity"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Your verified Google email is used solely for campus identity verification and official service notifications.
              </p>
            </div>
          ) : !profile ? (
            <form onSubmit={handleRegisterSubmit} className="space-y-5">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                    Complete Campus Registration
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Signed in as {firebaseUser.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline whitespace-nowrap shrink-0"
                >
                  Switch Account
                </button>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-fullname" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Full Legal Name
                  </label>
                  <input
                    id="reg-fullname"
                    type="text"
                    required
                    minLength={FIELD_LIMITS.fullName.min}
                    maxLength={FIELD_LIMITS.fullName.max}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jordan Alvarez"
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>

                <div>
                  <label htmlFor="reg-studentid" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Student or Staff ID
                  </label>
                  <input
                    id="reg-studentid"
                    type="text"
                    required
                    minLength={FIELD_LIMITS.studentId.min}
                    maxLength={FIELD_LIMITS.studentId.max}
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="NGU-2026-0418"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-dept" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Academic Department / Unit
                  </label>
                  <select
                    id="reg-dept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  >
                    {CAMPUS_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-program" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Program & Year (Optional)
                  </label>
                  <input
                    id="reg-program"
                    type="text"
                    maxLength={FIELD_LIMITS.program.max}
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                    placeholder="B.S. Computer Science · Year 3"
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Contact Phone (Optional)
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    maxLength={FIELD_LIMITS.phone.max}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 234-8910"
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>

                <div>
                  <label htmlFor="reg-residence" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Residence Hall / Campus Office
                  </label>
                  <input
                    id="reg-residence"
                    type="text"
                    maxLength={FIELD_LIMITS.residence.max}
                    value={residence}
                    onChange={(e) => setResidence(e.target.value)}
                    placeholder="Oakwood Hall, Room 312"
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-5 text-sm font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Creating Campus Profile...' : 'Complete Registration'}
                </button>
              </div>
            </form>
          ) : (
            <div className="py-8 text-center text-sm text-slate-600 dark:text-slate-300">
              Redirecting to your dashboard...
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

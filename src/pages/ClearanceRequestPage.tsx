import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { collection, doc, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  CLEARANCE_OFFICES,
  ClearanceRequest,
  FIELD_LIMITS,
  generateReferenceCode,
} from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';

export function ClearanceRequestPage() {
  const { firebaseUser, profile, authReady } = useAuth();
  const navigate = useNavigate();

  const [existingActive, setExistingActive] = useState<ClearanceRequest | null>(null);
  const [graduationTerm, setGraduationTerm] = useState('Spring 2027');
  const [reason, setReason] = useState('Degree Completion / Graduation');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const unsub = onSnapshot(
      query(collection(db, 'clearanceRequests'), where('uid', '==', firebaseUser.uid)),
      (snap) => {
        const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ClearanceRequest);
        const active = docs.find((d) => d.status !== 'rejected') || null;
        setExistingActive(active);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clearanceRequests')
    );
    return () => unsub();
  }, [authReady, firebaseUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) return;
    setErrorMsg('');

    setSubmitting(true);
    const id = `clr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const referenceCode = generateReferenceCode('CLR');

    try {
      await setDoc(doc(db, 'clearanceRequests', id), {
        uid: firebaseUser.uid,
        referenceCode,
        studentName: profile.fullName.slice(0, FIELD_LIMITS.fullName.max),
        studentId: profile.studentId.slice(0, FIELD_LIMITS.studentId.max),
        department: profile.department.slice(0, FIELD_LIMITS.department.max),
        graduationTerm: graduationTerm.slice(0, 60),
        reason: reason.slice(0, 120),
        status: 'pending',
        libraryStatus: 'pending',
        libraryNote: '',
        financeStatus: 'pending',
        financeNote: '',
        housingStatus: 'pending',
        housingNote: '',
        academicStatus: 'pending',
        academicNote: '',
        labStatus: 'pending',
        labNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      navigate('/clearance/progress');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start clearance request.');
      handleFirestoreError(err, OperationType.CREATE, `clearanceRequests/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout
      title="Clearance Request"
      subtitle="Initiate official university clearance across all five mandatory campus offices."
      primaryAction={{ label: 'Clearance Progress', to: '/clearance/progress' }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
          {existingActive ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    Active Clearance Request Already On File
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Reference <span className="font-mono font-semibold">{existingActive.referenceCode}</span> for {existingActive.graduationTerm} ({existingActive.reason}) is currently being tracked.
                  </p>
                </div>
              </div>
              <Link
                to="/clearance/progress"
                className="inline-flex px-5 py-2.5 text-sm font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg"
              >
                Open Clearance Progress Ledger
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {errorMsg && (
                <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Student Name</span>
                  <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">{profile?.fullName}</p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Student ID · Department</span>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white">
                    {profile?.studentId} · {profile?.department}
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="clr-term" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Target Academic Term
                </label>
                <select
                  id="clr-term"
                  value={graduationTerm}
                  onChange={(e) => setGraduationTerm(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  <option value="Fall 2026">Fall 2026</option>
                  <option value="Spring 2027">Spring 2027</option>
                  <option value="Summer 2027">Summer 2027</option>
                  <option value="Fall 2027">Fall 2027</option>
                </select>
              </div>

              <div>
                <label htmlFor="clr-reason" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Clearance Reason
                </label>
                <select
                  id="clr-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  <option value="Degree Completion / Graduation">Degree Completion / Graduation</option>
                  <option value="University Transfer">University Transfer</option>
                  <option value="Leave of Absence">Leave of Absence</option>
                  <option value="Program Withdrawal">Program Withdrawal</option>
                </select>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-5 text-sm font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Submitting Clearance Request...' : 'Initiate 5-Office Clearance'}
                </button>
              </div>
            </form>
          )}
        </div>

        <aside className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Signatory Offices Included
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {CLEARANCE_OFFICES.map((office, idx) => (
              <div key={office.key} className="py-3 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-900 dark:text-white">
                  0{idx + 1}. {office.label}
                </span>
                <span className="text-slate-500 dark:text-slate-400">Digital Sign-off</span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </PortalLayout>
  );
}

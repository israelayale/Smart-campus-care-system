import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Printer, Star } from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  CLEARANCE_OFFICES,
  ClearanceOfficeStatus,
  ClearanceRequest,
  formatDateTime,
  sortByCreatedDesc,
} from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';
import { StatusText } from '../components/StatusText';
import { ServiceFeedbackModal } from '../components/ServiceFeedbackModal';

export function ClearanceProgressPage() {
  const { firebaseUser, authReady } = useAuth();
  const [requests, setRequests] = useState<ClearanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [ratedNotice, setRatedNotice] = useState('');

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const unsub = onSnapshot(
      query(
        collection(db, 'clearanceRequests'),
        where('uid', '==', firebaseUser.uid)
      ),
      (snap) => {
        setRequests(sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ClearanceRequest)));
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clearanceRequests')
    );
    return () => unsub();
  }, [authReady, firebaseUser]);

  const active = requests[0] || null;
  const approvedCount = active
    ? CLEARANCE_OFFICES.filter((o) => active[o.statusField] === 'approved').length
    : 0;

  return (
    <PortalLayout
      title="Clearance Progress"
      subtitle="Live departmental sign-off ledger across all five university clearance offices."
      primaryAction={{ label: 'Request Documents', to: '/documents' }}
    >
      {loading ? (
        <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
      ) : !active ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No clearance workflow started yet
          </p>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Initiate a clearance request to route your student record to Library, Finance, Housing, Academic Department, and Labs.
          </p>
          <Link
            to="/clearance/request"
            className="mt-6 inline-flex px-5 py-2.5 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg"
          >
            Start Clearance Request
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary Header */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {active.referenceCode}
                </span>
                <span aria-hidden="true">·</span>
                <span>{active.graduationTerm}</span>
                <span aria-hidden="true">·</span>
                <span>{active.reason}</span>
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {approvedCount} of 5 Offices Approved
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Last updated {formatDateTime(active.updatedAt)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <StatusText status={active.status} />
              <Link
                to="/clearance/appointments"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 whitespace-nowrap shrink-0 print:hidden"
              >
                <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Book Clearance Session</span>
              </Link>
              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 print:hidden"
              >
                <Star className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                <span>Rate Clearance Service</span>
              </button>
              {approvedCount === 5 && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors print:hidden whitespace-nowrap shrink-0"
                >
                  <Printer className="w-4 h-4" />
                  Print Clearance Certificate
                </button>
              )}
            </div>
          </div>

          {ratedNotice && (
            <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
              <span>{ratedNotice}</span>
              <button type="button" onClick={() => setRatedNotice('')} className="underline shrink-0">
                Dismiss
              </button>
            </div>
          )}

          {/* Progress Bar */}
          <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all"
              style={{ width: `${(approvedCount / 5) * 100}%` }}
            />
          </div>

          {/* 5-Office Ledger Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-slate-950/40">
                  <th className="py-3.5 px-6">Department / Office</th>
                  <th className="py-3.5 px-6">Sign-Off Status</th>
                  <th className="py-3.5 px-6">Officer Remarks</th>
                  <th className="py-3.5 px-6 text-right print:hidden">Session</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {CLEARANCE_OFFICES.map((office, idx) => {
                  const statusVal = active[office.statusField] as ClearanceOfficeStatus;
                  const noteVal = (active[office.noteField] as string | undefined) || '';
                  return (
                    <tr key={office.key}>
                      <td className="py-4 px-6 font-medium text-slate-900 dark:text-white">
                        0{idx + 1}. {office.label}
                      </td>
                      <td className="py-4 px-6">
                        <StatusText status={statusVal} />
                      </td>
                      <td className="py-4 px-6 text-xs text-slate-600 dark:text-slate-300">
                        {noteVal || (statusVal === 'pending' ? 'Awaiting office verification' : 'Cleared with no holds')}
                      </td>
                      <td className="py-4 px-6 text-right print:hidden">
                        {statusVal !== 'approved' ? (
                          <Link
                            to={`/clearance/appointments?office=${office.key}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800 dark:text-blue-400 hover:underline whitespace-nowrap"
                          >
                            <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Book Session</span>
                          </Link>
                        ) : (
                          <span className="text-xs text-slate-400">Cleared</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ServiceFeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        defaultServiceType="clearance"
        defaultReferenceCode={active?.referenceCode || ''}
        onSubmitted={(val) =>
          setRatedNotice(`Thank you — your ${val}/5 rating for Clearance Workflow was recorded.`)
        }
      />
    </PortalLayout>
  );
}

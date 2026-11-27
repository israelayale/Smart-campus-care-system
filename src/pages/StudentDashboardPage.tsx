import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  ArrowRight,
  Bell,
  ClipboardCheck,
  FileText,
  Megaphone,
  MessageSquareWarning,
  Star,
  UserCheck,
} from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  Announcement,
  CampusProblem,
  ClearanceRequest,
  Complaint,
  DocumentRequest,
  formatDateTime,
  formatTimestamp,
  sortByCreatedDesc,
} from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';
import { StatusText } from '../components/StatusText';
import { DashboardGlobalSearch } from '../components/DashboardGlobalSearch';
import { CampusFaqSection } from '../components/CampusFaqSection';
import { FeedbackReferenceOption, ServiceFeedbackModal } from '../components/ServiceFeedbackModal';

export function StudentDashboardPage() {
  const {
    firebaseUser,
    profile,
    authReady,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [problems, setProblems] = useState<CampusProblem[]>([]);
  const [clearances, setClearances] = useState<ClearanceRequest[]>([]);
  const [documents, setDocuments] = useState<DocumentRequest[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState('');

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;

    const unsubComplaints = onSnapshot(
      query(collection(db, 'complaints'), where('uid', '==', uid)),
      (snap) => {
        setComplaints(sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Complaint)));
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'complaints')
    );

    const unsubProblems = onSnapshot(
      query(collection(db, 'campusProblems'), where('uid', '==', uid)),
      (snap) => setProblems(sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as CampusProblem))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'campusProblems')
    );

    const unsubClearance = onSnapshot(
      query(collection(db, 'clearanceRequests'), where('uid', '==', uid)),
      (snap) => setClearances(sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ClearanceRequest))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'clearanceRequests')
    );

    const unsubDocs = onSnapshot(
      query(collection(db, 'documentRequests'), where('uid', '==', uid)),
      (snap) => setDocuments(sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DocumentRequest))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'documentRequests')
    );

    const unsubAnnouncements = onSnapshot(
      query(collection(db, 'announcements'), where('published', '==', true)),
      (snap) =>
        setAnnouncements(
          sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Announcement))
        ),
      (err) => handleFirestoreError(err, OperationType.LIST, 'announcements')
    );

    return () => {
      unsubComplaints();
      unsubProblems();
      unsubClearance();
      unsubDocs();
      unsubAnnouncements();
    };
  }, [authReady, firebaseUser]);

  const activeComplaintsCount = complaints.filter((c) => c.status !== 'closed' && c.status !== 'resolved').length;
  const openProblemsCount = problems.filter((p) => p.status !== 'closed' && p.status !== 'fixed').length;
  const latestClearance = clearances[0];
  const clearedOffices = latestClearance
    ? [
        latestClearance.libraryStatus,
        latestClearance.financeStatus,
        latestClearance.housingStatus,
        latestClearance.academicStatus,
        latestClearance.labStatus,
      ].filter((s) => s === 'approved').length
    : 0;
  const activeDocsCount = documents.filter((d) => d.status !== 'collected' && d.status !== 'rejected').length;

  return (
    <PortalLayout
      title={`Welcome, ${profile?.fullName || 'Student'}`}
      subtitle={`${profile?.studentId || ''} · ${profile?.department || 'Northgate University'}`}
      primaryAction={{ label: 'Submit Complaint', to: '/submit-complaint' }}
    >
      {/* Global Portal Search */}
      <DashboardGlobalSearch
        complaints={complaints}
        problems={problems}
        clearances={clearances}
        documents={documents}
        announcements={announcements}
      />

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 mb-8">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Complaints</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {activeComplaintsCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Campus Problems</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {openProblemsCount}
          </p>
        </div>
        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Clearance Progress</p>
            <Link
              to="/clearance/appointments"
              className="text-[11px] font-semibold text-blue-800 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Book Session
            </Link>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {latestClearance ? `${clearedOffices} / 5` : 'Not Started'}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Documents</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {activeDocsCount}
          </p>
        </div>
      </div>

      {/* Quick Service Actions */}
      <section className="mb-10">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Quick Service Actions
          </h2>
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Star className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
            <span>Rate Portal Service</span>
          </button>
        </div>
        {feedbackBanner && (
          <div className="mb-4 px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
            <span>{feedbackBanner}</span>
            <button type="button" onClick={() => setFeedbackBanner('')} className="underline shrink-0">
              Dismiss
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/report-problem"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-slate-400 dark:hover:border-slate-600 transition-colors flex flex-col justify-between"
          >
            <AlertOctagon className="w-5 h-5 text-blue-800 dark:text-blue-400 mb-3" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Report Campus Problem</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Log maintenance, Wi-Fi, or safety issues</p>
            </div>
          </Link>

          <Link
            to="/submit-complaint"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-slate-400 dark:hover:border-slate-600 transition-colors flex flex-col justify-between"
          >
            <MessageSquareWarning className="w-5 h-5 text-blue-800 dark:text-blue-400 mb-3" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Submit Formal Complaint</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Route academic or service grievances</p>
            </div>
          </Link>

          <Link
            to="/clearance/request"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-slate-400 dark:hover:border-slate-600 transition-colors flex flex-col justify-between"
          >
            <UserCheck className="w-5 h-5 text-blue-800 dark:text-blue-400 mb-3" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Clearance Request</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Initiate five-office sign-off workflow</p>
            </div>
          </Link>

          <Link
            to="/documents"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-slate-400 dark:hover:border-slate-600 transition-colors flex flex-col justify-between"
          >
            <FileText className="w-5 h-5 text-blue-800 dark:text-blue-400 mb-3" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Request Document</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Order transcripts & enrollment letters</p>
            </div>
          </Link>
        </div>
      </section>

      {/* Main Split: Recent Cases & Clearance + Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-slate-500" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Recent Submissions
              </h2>
            </div>
            <Link
              to="/complaints"
              className="text-xs font-semibold text-blue-800 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="py-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : complaints.length === 0 && problems.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No complaints or campus problems logged yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                When you report a facility problem or file a complaint, its live progress will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {[
                ...complaints.map((c) => ({
                  id: c.id,
                  code: c.referenceCode,
                  title: c.subject,
                  meta: `${c.department} · ${formatTimestamp(c.createdAt)}`,
                  status: c.status,
                  type: 'Complaint',
                })),
                ...problems.map((p) => ({
                  id: p.id,
                  code: p.referenceCode,
                  title: p.title,
                  meta: `${p.building} · ${formatTimestamp(p.createdAt)}`,
                  status: p.status,
                  type: 'Facility Problem',
                })),
              ]
                .slice(0, 6)
                .map((row) => (
                  <div key={row.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {row.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        <span className="font-mono">{row.code}</span> · {row.type} · {row.meta}
                      </p>
                    </div>
                    <StatusText status={row.status} />
                  </div>
                ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Real-Time Status Alerts */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-800 dark:text-blue-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Status Alerts {unreadCount > 0 ? `(${unreadCount})` : ''}
                </h2>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead()}
                  className="text-xs font-semibold text-blue-800 dark:text-blue-400 hover:underline"
                >
                  Mark All Read
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                Live alerts appear here whenever your clearance, document, or complaint status changes.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-1">
                {notifications.slice(0, 4).map((n) => (
                  <div key={n.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="capitalize font-mono">
                        {n.category} · {n.referenceCode}
                      </span>
                      <StatusText status={n.status} />
                    </div>
                    <Link
                      to={n.linkPath}
                      onClick={() => {
                        if (!n.read) void markNotificationRead(n.id);
                      }}
                      className={`block text-xs hover:underline ${
                        !n.read
                          ? 'font-semibold text-slate-900 dark:text-white'
                          : 'font-medium text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {n.message}
                    </Link>
                    <p className="text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Clearance Snapshot */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Clearance Status
              </h2>
              <Link
                to="/clearance/progress"
                className="text-xs font-semibold text-blue-800 dark:text-blue-400 hover:underline"
              >
                Track Progress
              </Link>
            </div>

            {latestClearance ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-600 dark:text-slate-400">{latestClearance.referenceCode}</span>
                  <StatusText status={latestClearance.status} />
                </div>
                <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all"
                    style={{ width: `${(clearedOffices / 5) * 100}%` }}
                  />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                  {clearedOffices} of 5 campus offices approved for {latestClearance.graduationTerm}.
                </p>
              </div>
            ) : (
              <div className="mt-4">
                <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
                  You have not started a graduation or transfer clearance request yet.
                </p>
                <Link
                  to="/clearance/request"
                  className="inline-flex px-3.5 py-2 text-xs font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg"
                >
                  Start Clearance Request
                </Link>
              </div>
            )}
          </div>

          {/* Campus Announcements Snapshot */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-slate-500" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Campus Notices
                </h2>
              </div>
              <Link
                to="/announcements"
                className="text-xs font-semibold text-blue-800 dark:text-blue-400 hover:underline"
              >
                All Notices
              </Link>
            </div>

            {announcements.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                No active notices published at this time.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-1">
                {announcements.slice(0, 3).map((a) => (
                  <div key={a.id} className="py-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="capitalize">{a.category}</span>
                      <StatusText status={a.priority} />
                    </div>
                    <Link
                      to={`/announcements?notice=${encodeURIComponent(a.id)}`}
                      className="mt-1 block text-sm font-medium text-slate-900 dark:text-white hover:underline"
                    >
                      {a.title}
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Dynamic Campus FAQ Section */}
      <CampusFaqSection />

      {/* Service Experience Feedback Modal */}
      <ServiceFeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        defaultServiceType="clearance"
        referenceOptions={[
          ...clearances.map(
            (c): FeedbackReferenceOption => ({
              code: c.referenceCode,
              label: c.graduationTerm,
              serviceType: 'clearance',
            })
          ),
          ...documents.map(
            (d): FeedbackReferenceOption => ({
              code: d.referenceCode,
              label: d.documentType,
              serviceType: 'document_request',
            })
          ),
          ...complaints.map(
            (cmp): FeedbackReferenceOption => ({
              code: cmp.referenceCode,
              label: cmp.subject,
              serviceType: 'complaint_resolution',
            })
          ),
          ...problems.map(
            (p): FeedbackReferenceOption => ({
              code: p.referenceCode,
              label: p.title,
              serviceType: 'campus_problem',
            })
          ),
        ]}
        onSubmitted={(ratingVal) =>
          setFeedbackBanner(`Thank you — your ${ratingVal}/5 service rating has been saved.`)
        }
      />
    </PortalLayout>
  );
}

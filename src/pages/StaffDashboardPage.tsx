import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  CampusProblem,
  DocumentRequest,
  DocumentRequestStatus,
  FIELD_LIMITS,
  LostFoundItem,
  ProblemStatus,
} from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';
import { StatusText } from '../components/StatusText';
import { CampusImage } from '../components/CampusImage';

type StaffTab = 'problems' | 'claims' | 'documents';

export function StaffDashboardPage() {
  const { firebaseUser, authReady, isStaff, sendStudentNotification } = useAuth();
  const [tab, setTab] = useState<StaffTab>('problems');
  const [problems, setProblems] = useState<CampusProblem[]>([]);
  const [lostFound, setLostFound] = useState<LostFoundItem[]>([]);
  const [documents, setDocuments] = useState<DocumentRequest[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isStaff) return;

    const u1 = onSnapshot(
      query(collection(db, 'campusProblems'), orderBy('createdAt', 'desc')),
      (s) => setProblems(s.docs.map((d) => ({ id: d.id, ...d.data() }) as CampusProblem)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'campusProblems')
    );
    const u2 = onSnapshot(
      query(collection(db, 'lostFoundItems'), orderBy('createdAt', 'desc')),
      (s) => setLostFound(s.docs.map((d) => ({ id: d.id, ...d.data() }) as LostFoundItem)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'lostFoundItems')
    );
    const u3 = onSnapshot(
      query(collection(db, 'documentRequests'), orderBy('createdAt', 'desc')),
      (s) => setDocuments(s.docs.map((d) => ({ id: d.id, ...d.data() }) as DocumentRequest)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'documentRequests')
    );

    return () => {
      u1();
      u2();
      u3();
    };
  }, [authReady, firebaseUser, isStaff]);

  const updateProblem = async (id: string, status: ProblemStatus, assignedStaff: string, staffNote: string) => {
    setSavingId(id);
    try {
      await updateDoc(doc(db, 'campusProblems', id), {
        status,
        assignedStaff: assignedStaff.slice(0, 120),
        staffNote: staffNote.slice(0, FIELD_LIMITS.staffNote.max),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `campusProblems/${id}`);
    } finally {
      setSavingId(null);
    }
  };

  const resolveClaim = async (id: string, nextStatus: 'claimed' | 'open') => {
    setSavingId(id);
    try {
      await updateDoc(doc(db, 'lostFoundItems', id), {
        status: nextStatus,
        ...(nextStatus === 'open' ? { claimedByUid: '', claimedByName: '', claimNote: '' } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `lostFoundItems/${id}`);
    } finally {
      setSavingId(null);
    }
  };

  const updateDocument = async (id: string, status: DocumentRequestStatus, staffNote: string) => {
    setSavingId(id);
    const target = documents.find((d) => d.id === id);
    try {
      await updateDoc(doc(db, 'documentRequests', id), {
        status,
        staffNote: staffNote.slice(0, FIELD_LIMITS.note.max),
        updatedAt: serverTimestamp(),
      });
      if (target) {
        await sendStudentNotification({
          recipientUid: target.uid,
          category: 'document',
          entityId: target.id,
          referenceCode: target.referenceCode,
          title: `${target.documentType} (${target.referenceCode})`,
          message: `Order status changed to ${status.replace(/_/g, ' ')}.${staffNote ? ` Note: ${staffNote}` : ''}`,
          status,
          linkPath: '/documents',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `documentRequests/${id}`);
    } finally {
      setSavingId(null);
    }
  };

  const activeProblems = problems.filter((p) => p.status !== 'closed');
  const pendingClaims = lostFound.filter((l) => l.status === 'claim_pending');
  const activeDocs = documents.filter((d) => !['collected', 'rejected'].includes(d.status));

  return (
    <PortalLayout
      title="Staff Operations Dashboard"
      subtitle="Manage campus maintenance dispatches, verify Lost & Found ownership claims, and fulfill registrar pickups."
      primaryAction={{ label: 'Post Announcement', to: '/announcements' }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 mb-6">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Maintenance Reports</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{activeProblems.length}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Lost & Found Claims</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{pendingClaims.length}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Open Document Orders</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{activeDocs.length}</p>
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit mb-6">
        <button
          type="button"
          onClick={() => setTab('problems')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md whitespace-nowrap ${
            tab === 'problems' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Maintenance Queue ({activeProblems.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('claims')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md whitespace-nowrap ${
            tab === 'claims' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Lost & Found Claims ({pendingClaims.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('documents')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md whitespace-nowrap ${
            tab === 'documents' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Document Counter ({activeDocs.length})
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
        {tab === 'problems' &&
          (activeProblems.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">All campus maintenance tickets are resolved.</p>
          ) : (
            activeProblems.map((p) => (
              <StaffProblemRow
                key={p.id}
                problem={p}
                busy={savingId === p.id}
                onSave={updateProblem}
              />
            ))
          ))}

        {tab === 'claims' &&
          (pendingClaims.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No pending ownership claims awaiting verification.</p>
          ) : (
            pendingClaims.map((item) => (
              <div key={item.id} className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  {item.imageUrl && (
                    <CampusImage
                      src={item.imageUrl}
                      alt={item.title}
                      fallbackTitle={item.title}
                      className="w-20 h-20 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Claimant: {item.claimedByName} · Location: {item.location}
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-300 mt-1.5">
                      Claim Verification: {item.claimNote}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={savingId === item.id}
                    onClick={() => resolveClaim(item.id, 'claimed')}
                    className="px-3.5 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg"
                  >
                    Approve Handover
                  </button>
                  <button
                    type="button"
                    disabled={savingId === item.id}
                    onClick={() => resolveClaim(item.id, 'open')}
                    className="px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg"
                  >
                    Reject & Reopen
                  </button>
                </div>
              </div>
            ))
          ))}

        {tab === 'documents' &&
          (activeDocs.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No pending document orders.</p>
          ) : (
            activeDocs.map((d) => (
              <StaffDocRow
                key={d.id}
                docRequest={d}
                busy={savingId === d.id}
                onSave={updateDocument}
              />
            ))
          ))}
      </div>
    </PortalLayout>
  );
}

function StaffProblemRow({
  problem,
  busy,
  onSave,
}: {
  problem: CampusProblem;
  busy: boolean;
  onSave: (id: string, status: ProblemStatus, staff: string, note: string) => Promise<void>;
}) {
  const [status, setStatus] = useState<ProblemStatus>(problem.status);
  const [staff, setStaff] = useState(problem.assignedStaff || '');
  const [note, setNote] = useState(problem.staffNote || '');

  return (
    <div className="p-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-semibold">{problem.referenceCode}</span> · {problem.building} · {problem.locationDetail} · Urgency: {problem.urgency}
          </p>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{problem.title}</h3>
        </div>
        <StatusText status={problem.status} />
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-300">{problem.description}</p>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as ProblemStatus)}
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          <option value="reported">Reported</option>
          <option value="dispatched">Dispatched</option>
          <option value="in_progress">In Progress</option>
          <option value="fixed">Fixed</option>
          <option value="closed">Closed</option>
        </select>
        <input
          type="text"
          value={staff}
          onChange={(e) => setStaff(e.target.value)}
          placeholder="Technician assigned"
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Work log note"
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => onSave(problem.id, status, staff, note)}
          className="px-4 py-2 text-xs font-semibold bg-blue-800 text-white rounded-lg disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Save Work Log'}
        </button>
      </div>
    </div>
  );
}

function StaffDocRow({
  docRequest,
  busy,
  onSave,
}: {
  docRequest: DocumentRequest;
  busy: boolean;
  onSave: (id: string, status: DocumentRequestStatus, note: string) => Promise<void>;
}) {
  const [status, setStatus] = useState<DocumentRequestStatus>(docRequest.status);
  const [note, setNote] = useState(docRequest.staffNote || '');

  return (
    <div className="p-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-semibold">{docRequest.referenceCode}</span> · {docRequest.studentName} · {docRequest.copies} copies ({docRequest.deliveryMethod})
          </p>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{docRequest.documentType}</h3>
        </div>
        <StatusText status={docRequest.status} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as DocumentRequestStatus)}
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          <option value="requested">Requested</option>
          <option value="processing">Processing</option>
          <option value="ready">Ready</option>
          <option value="collected">Collected</option>
          <option value="rejected">Rejected</option>
        </select>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Pickup window or verification note"
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => onSave(docRequest.id, status, note)}
          className="px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Update Status'}
        </button>
      </div>
    </div>
  );
}

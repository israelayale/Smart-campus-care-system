import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Star, XCircle } from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  CampusProblem,
  Complaint,
  FIELD_LIMITS,
  formatDateTime,
  sortByCreatedDesc,
} from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';
import { StatusText } from '../components/StatusText';
import { ServiceFeedbackModal } from '../components/ServiceFeedbackModal';

type CaseTab = 'all' | 'complaints' | 'problems';
type FilterState = 'all' | 'active' | 'resolved';

export function MyComplaintsPage() {
  const { firebaseUser, authReady } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [problems, setProblems] = useState<CampusProblem[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<CaseTab>('all');
  const [filterState, setFilterState] = useState<FilterState>('all');
  const [search, setSearch] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(() => searchParams.get('case'));

  useEffect(() => {
    const caseParam = searchParams.get('case');
    if (caseParam) {
      setTab('all');
      setFilterState('all');
      setSelectedKey(caseParam);
    }
  }, [searchParams]);
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [ratedNotice, setRatedNotice] = useState('');

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;

    const unsubC = onSnapshot(
      query(collection(db, 'complaints'), where('uid', '==', uid)),
      (snap) => {
        setComplaints(sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Complaint)));
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'complaints')
    );

    const unsubP = onSnapshot(
      query(collection(db, 'campusProblems'), where('uid', '==', uid)),
      (snap) => {
        setProblems(sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as CampusProblem)));
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'campusProblems')
    );

    return () => {
      unsubC();
      unsubP();
    };
  }, [authReady, firebaseUser]);

  const combined = useMemo(() => {
    const cRows = complaints.map((c) => ({
      key: `complaint:${c.id}`,
      kind: 'complaint' as const,
      id: c.id,
      referenceCode: c.referenceCode,
      title: c.subject,
      subtitle: `${c.department} · ${c.category}`,
      description: c.description,
      extraNote: c.resolutionNote || c.desiredResolution || '',
      assignedLabel: c.assignedTo || '',
      priorityOrUrgency: c.priority,
      status: c.status,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      raw: c,
    }));

    const pRows = problems.map((p) => ({
      key: `problem:${p.id}`,
      kind: 'problem' as const,
      id: p.id,
      referenceCode: p.referenceCode,
      title: p.title,
      subtitle: `${p.building} (${p.locationDetail}) · ${p.category}`,
      description: p.description,
      extraNote: p.staffNote || '',
      assignedLabel: p.assignedStaff || '',
      priorityOrUrgency: p.urgency,
      status: p.status,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      raw: p,
    }));

    let merged = tab === 'complaints' ? cRows : tab === 'problems' ? pRows : [...cRows, ...pRows];

    if (filterState === 'active') {
      merged = merged.filter((r) => !['resolved', 'fixed', 'closed'].includes(r.status));
    } else if (filterState === 'resolved') {
      merged = merged.filter((r) => ['resolved', 'fixed', 'closed'].includes(r.status));
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      merged = merged.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.referenceCode.toLowerCase().includes(q) ||
          r.subtitle.toLowerCase().includes(q)
      );
    }

    return merged;
  }, [complaints, problems, tab, filterState, search]);

  const selectedItem = combined.find((c) => c.key === selectedKey) || combined[0] || null;

  const handleWithdraw = async (item: NonNullable<typeof selectedItem>) => {
    setSaving(true);
    try {
      const col = item.kind === 'complaint' ? 'complaints' : 'campusProblems';
      await updateDoc(doc(db, col, item.id), {
        status: 'closed',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${item.kind}/${item.id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleAppendDetail = async (item: NonNullable<typeof selectedItem>) => {
    if (!editNote.trim()) return;
    setSaving(true);
    try {
      if (item.kind === 'complaint') {
        const nextDesc = `${item.description}\n\n[Student Follow-up]: ${editNote.trim()}`.slice(
          0,
          FIELD_LIMITS.complaintDesc.max
        );
        await updateDoc(doc(db, 'complaints', item.id), {
          description: nextDesc,
          updatedAt: serverTimestamp(),
        });
      } else {
        const nextDesc = `${item.description}\n\n[Reporter Follow-up]: ${editNote.trim()}`.slice(
          0,
          FIELD_LIMITS.problemDesc.max
        );
        await updateDoc(doc(db, 'campusProblems', item.id), {
          description: nextDesc,
          updatedAt: serverTimestamp(),
        });
      }
      setEditNote('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${item.kind}/${item.id}`);
    } finally {
      setSaving(false);
    }
  };

  const complaintSteps = ['submitted', 'in_review', 'assigned', 'resolved', 'closed'];
  const problemSteps = ['reported', 'dispatched', 'in_progress', 'fixed', 'closed'];

  return (
    <PortalLayout
      title="My Complaints & Tracking"
      subtitle="Follow real-time progress across your formal complaints and campus facility problem reports."
      primaryAction={{ label: 'New Complaint', to: '/submit-complaint' }}
    >
      {/* Controls Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['all', 'complaints', 'problems'] as CaseTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === t
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t === 'all' ? 'All Cases' : t === 'complaints' ? 'Complaints' : 'Campus Problems'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['all', 'active', 'resolved'] as FilterState[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilterState(s)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filterState === s
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {s === 'all' ? 'Any Status' : s === 'active' ? 'Open' : 'Resolved / Closed'}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference or title..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : combined.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No matching submissions found
          </p>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            File a formal complaint or report a physical campus problem to track its resolution timeline here.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              to="/submit-complaint"
              className="px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg"
            >
              Submit Complaint
            </Link>
            <Link
              to="/report-problem"
              className="px-4 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              Report Campus Problem
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Case List */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
            {combined.map((item) => {
              const isSelected = selectedItem?.key === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedKey(item.key)}
                  className={`w-full text-left p-5 transition-colors ${
                    isSelected
                      ? 'bg-slate-50 dark:bg-slate-800/70'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                    <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                      {item.referenceCode} · {item.kind === 'complaint' ? 'Complaint' : 'Facility'}
                    </span>
                    <StatusText status={item.status} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                    {item.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Detail Timeline Panel */}
          {selectedItem && (
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
              <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 mb-2">
                  <span className="font-mono">{selectedItem.referenceCode}</span>
                  <StatusText status={selectedItem.status} />
                </div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {selectedItem.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {selectedItem.subtitle} · Updated {formatDateTime(selectedItem.updatedAt)}
                </p>
              </div>

              {/* Timeline Steps */}
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
                  Stage Progression
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {(selectedItem.kind === 'complaint' ? complaintSteps : problemSteps).map((step, idx) => {
                    const steps = selectedItem.kind === 'complaint' ? complaintSteps : problemSteps;
                    const currentIdx = steps.indexOf(selectedItem.status);
                    const reached = idx <= currentIdx;
                    return (
                      <div key={step} className="space-y-1.5">
                        <div
                          className={`h-1.5 rounded-full ${
                            reached ? 'bg-blue-700 dark:bg-blue-500' : 'bg-slate-200 dark:bg-slate-800'
                          }`}
                        />
                        <p className={`text-[11px] capitalize truncate ${reached ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-400'}`}>
                          {step.replace('_', ' ')}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Submission Details
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                  {selectedItem.description}
                </p>
              </div>

              {(selectedItem.assignedLabel || selectedItem.extraNote) && (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  {selectedItem.assignedLabel && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold">Assigned Officer / Team:</span> {selectedItem.assignedLabel}
                    </p>
                  )}
                  {selectedItem.extraNote && (
                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                      <span className="font-semibold">Notes:</span> {selectedItem.extraNote}
                    </p>
                  )}
                </div>
              )}

              {/* Student actions while still in initial state */}
              {(selectedItem.status === 'submitted' || selectedItem.status === 'reported') && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <label htmlFor="follow-up-note" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Add Follow-Up Note (Available prior to assignment)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="follow-up-note"
                      type="text"
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="Add extra clarification or time window..."
                      className="flex-1 px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={saving || !editNote.trim()}
                      onClick={() => handleAppendDetail(selectedItem)}
                      className="px-3.5 py-2 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg disabled:opacity-50 whitespace-nowrap"
                    >
                      Save Note
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleWithdraw(selectedItem)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:underline pt-1"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Withdraw & Close Submission
                  </button>
                </div>
              )}
              {/* Service Experience Rating */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Share feedback on handling speed and resolution updates.
                </span>
                <button
                  type="button"
                  onClick={() => setFeedbackOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Star className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                  <span>Rate Resolution Experience</span>
                </button>
              </div>
              {ratedNotice && (
                <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
                  <span>{ratedNotice}</span>
                  <button type="button" onClick={() => setRatedNotice('')} className="underline shrink-0">
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <ServiceFeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        defaultServiceType={selectedItem?.kind === 'problem' ? 'campus_problem' : 'complaint_resolution'}
        defaultReferenceCode={selectedItem?.referenceCode || ''}
        onSubmitted={(val, _, refCode) =>
          setRatedNotice(
            `Thank you — your ${val}/5 service rating${refCode ? ` for ${refCode}` : ''} was saved.`
          )
        }
      />
    </PortalLayout>
  );
}

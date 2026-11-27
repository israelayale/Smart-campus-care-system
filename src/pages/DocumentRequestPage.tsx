import React, { useEffect, useState } from 'react';
import { CheckCircle2, Star } from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  DOCUMENT_TYPES,
  DocumentDeliveryMethod,
  DocumentRequest,
  FIELD_LIMITS,
  formatTimestamp,
  generateReferenceCode,
  sortByCreatedDesc,
} from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';
import { StatusText } from '../components/StatusText';
import { ServiceFeedbackModal } from '../components/ServiceFeedbackModal';

export function DocumentRequestPage() {
  const { firebaseUser, profile, authReady } = useAuth();
  const [requests, setRequests] = useState<DocumentRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const [documentType, setDocumentType] = useState<string>(DOCUMENT_TYPES[0]);
  const [copies, setCopies] = useState(1);
  const [deliveryMethod, setDeliveryMethod] = useState<DocumentDeliveryMethod>('digital_pdf');
  const [purpose, setPurpose] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdCode, setCreatedCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackRefCode, setFeedbackRefCode] = useState('');
  const [ratedNotice, setRatedNotice] = useState('');

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const unsub = onSnapshot(
      query(
        collection(db, 'documentRequests'),
        where('uid', '==', firebaseUser.uid)
      ),
      (snap) => {
        setRequests(sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DocumentRequest)));
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'documentRequests')
    );
    return () => unsub();
  }, [authReady, firebaseUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) return;
    setErrorMsg('');

    const cleanPurpose = purpose.trim();
    if (cleanPurpose.length < FIELD_LIMITS.purpose.min) {
      setErrorMsg('Please state the purpose for your document request (at least 3 characters).');
      return;
    }

    setSubmitting(true);
    const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const referenceCode = generateReferenceCode('DOC');

    try {
      await setDoc(doc(db, 'documentRequests', id), {
        uid: firebaseUser.uid,
        referenceCode,
        studentName: profile.fullName.slice(0, FIELD_LIMITS.fullName.max),
        studentId: profile.studentId.slice(0, FIELD_LIMITS.studentId.max),
        documentType: documentType.slice(0, 80),
        copies: Math.min(10, Math.max(1, Math.floor(Number(copies)))),
        deliveryMethod,
        purpose: cleanPurpose.slice(0, FIELD_LIMITS.purpose.max),
        status: 'requested',
        staffNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCreatedCode(referenceCode);
      setPurpose('');
      setCopies(1);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `documentRequests/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout
      title="Official Document Request"
      subtitle="Order sealed academic transcripts, enrollment verification letters, and official fee statements from the Registrar."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
            New Document Order
          </h2>

          {createdCode && (
            <div className="mb-5 p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 flex items-center gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Order logged with reference <strong className="font-mono">{createdCode}</strong>.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="mb-5 p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="doc-type" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Document Type
              </label>
              <select
                id="doc-type"
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {DOCUMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="doc-copies" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Copies (1–10)
                </label>
                <input
                  id="doc-copies"
                  type="number"
                  min={1}
                  max={10}
                  value={copies}
                  onChange={(e) => setCopies(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="doc-delivery" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Delivery Format
                </label>
                <select
                  id="doc-delivery"
                  value={deliveryMethod}
                  onChange={(e) => setDeliveryMethod(e.target.value as DocumentDeliveryMethod)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  <option value="digital_pdf">Digital Verified PDF</option>
                  <option value="registrar_pickup">Registrar Pickup</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="doc-purpose" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Purpose / Recipient
              </label>
              <textarea
                id="doc-purpose"
                rows={3}
                required
                minLength={FIELD_LIMITS.purpose.min}
                maxLength={FIELD_LIMITS.purpose.max}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Graduate school admission, internship verification, or scholarship renewal"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Submitting Request...' : 'Submit Document Request'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              My Document Orders
            </h2>
            <button
              type="button"
              onClick={() => {
                setFeedbackRefCode(requests[0]?.referenceCode || '');
                setFeedbackOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Star className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
              <span>Rate Service</span>
            </button>
          </div>

          {ratedNotice && (
            <div className="mx-6 mt-4 px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
              <span>{ratedNotice}</span>
              <button type="button" onClick={() => setRatedNotice('')} className="underline shrink-0">
                Dismiss
              </button>
            </div>
          )}

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-14 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : requests.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No document orders submitted yet. Use the form on the left to request official records.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {requests.map((req) => (
                <div key={req.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {req.documentType}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="font-mono">{req.referenceCode}</span> · {req.copies} {req.copies === 1 ? 'copy' : 'copies'} · {req.deliveryMethod === 'digital_pdf' ? 'Digital PDF' : 'Registrar Pickup'} · {formatTimestamp(req.createdAt)}
                    </p>
                    {req.staffNote && (
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                        Registrar Note: {req.staffNote}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <StatusText status={req.status} />
                    <button
                      type="button"
                      onClick={() => {
                        setFeedbackRefCode(req.referenceCode);
                        setFeedbackOpen(true);
                      }}
                      className="text-xs font-medium text-blue-800 dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      Rate
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ServiceFeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        defaultServiceType="document_request"
        defaultReferenceCode={feedbackRefCode}
        onSubmitted={(val, _, refCode) =>
          setRatedNotice(
            `Thank you — your ${val}/5 rating for Document Requests${refCode ? ` (${refCode})` : ''} was saved.`
          )
        }
      />
    </PortalLayout>
  );
}

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  CAMPUS_DEPARTMENTS,
  COMPLAINT_CATEGORIES,
  ComplaintPriority,
  FIELD_LIMITS,
  generateReferenceCode,
} from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';

export function SubmitComplaintPage() {
  const { firebaseUser, profile } = useAuth();
  const navigate = useNavigate();

  const [department, setDepartment] = useState<string>(CAMPUS_DEPARTMENTS[0]);
  const [category, setCategory] = useState<string>(COMPLAINT_CATEGORIES[0]);
  const [priority, setPriority] = useState<ComplaintPriority>('medium');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [desiredResolution, setDesiredResolution] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdCode, setCreatedCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) return;
    setErrorMsg('');

    const cleanSubject = subject.trim();
    const cleanDesc = description.trim();
    const cleanRes = desiredResolution.trim();

    if (cleanSubject.length < FIELD_LIMITS.subject.min) {
      setErrorMsg('Subject must be at least 4 characters.');
      return;
    }
    if (cleanDesc.length < FIELD_LIMITS.complaintDesc.min) {
      setErrorMsg('Please provide at least 10 characters explaining your complaint.');
      return;
    }

    setSubmitting(true);
    const id = `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const referenceCode = generateReferenceCode('CMP');

    try {
      await setDoc(doc(db, 'complaints', id), {
        uid: firebaseUser.uid,
        referenceCode,
        studentName: profile.fullName.slice(0, FIELD_LIMITS.fullName.max),
        studentId: profile.studentId.slice(0, FIELD_LIMITS.studentId.max),
        department: department.slice(0, 80),
        category: category.slice(0, 60),
        subject: cleanSubject.slice(0, FIELD_LIMITS.subject.max),
        description: cleanDesc.slice(0, FIELD_LIMITS.complaintDesc.max),
        desiredResolution: cleanRes.slice(0, FIELD_LIMITS.desiredResolution.max),
        priority,
        status: 'submitted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCreatedCode(referenceCode);
      setSubject('');
      setDescription('');
      setDesiredResolution('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `complaints/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout
      title="Submit Formal Complaint"
      subtitle="File a formal academic, administrative, housing, or financial grievance routed directly to the responsible office."
      primaryAction={{ label: 'My Complaints', to: '/complaints' }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
          {createdCode && (
            <div className="mb-6 p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                    Complaint Filed Successfully
                  </p>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                    Tracking Reference: <span className="font-mono font-semibold">{createdCode}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/complaints')}
                className="px-3.5 py-2 text-xs font-semibold bg-emerald-800 text-white rounded-lg whitespace-nowrap shrink-0"
              >
                Track Case
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="mb-6 p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cmp-dept" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Target Department / Office
                </label>
                <select
                  id="cmp-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {CAMPUS_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="cmp-cat" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Complaint Category
                </label>
                <select
                  id="cmp-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {COMPLAINT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="cmp-subject" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Subject Line
                </label>
                <input
                  id="cmp-subject"
                  type="text"
                  required
                  minLength={FIELD_LIMITS.subject.min}
                  maxLength={FIELD_LIMITS.subject.max}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Delayed lab grade posting affecting prerequisite registration"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>

              <div>
                <label htmlFor="cmp-priority" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Priority
                </label>
                <select
                  id="cmp-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="cmp-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Detailed Statement of Facts
              </label>
              <textarea
                id="cmp-desc"
                rows={5}
                required
                minLength={FIELD_LIMITS.complaintDesc.min}
                maxLength={FIELD_LIMITS.complaintDesc.max}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include relevant dates, course codes, office visits, or previous ticket numbers."
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
              <p className="mt-1 text-xs text-slate-400 tabular-nums text-right">
                {description.length} / {FIELD_LIMITS.complaintDesc.max}
              </p>
            </div>

            <div>
              <label htmlFor="cmp-res" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Requested Outcome / Resolution (Optional)
              </label>
              <textarea
                id="cmp-res"
                rows={3}
                maxLength={FIELD_LIMITS.desiredResolution.max}
                value={desiredResolution}
                onChange={(e) => setDesiredResolution(e.target.value)}
                placeholder="State the corrective action or review you are requesting."
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 text-sm font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg hover:opacity-90 disabled:opacity-60 transition-opacity"
              >
                {submitting ? 'Filing Complaint...' : 'Submit Complaint'}
              </button>
            </div>
          </form>
        </div>

        <aside className="lg:col-span-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Review Process
            </h2>
            <ol className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
              <li>
                <span className="font-semibold text-slate-900 dark:text-white">01. Intake Verification:</span>{' '}
                Your submission is logged under your verified student ID and assigned a reference code.
              </li>
              <li>
                <span className="font-semibold text-slate-900 dark:text-white">02. Department Assignment:</span>{' '}
                The target office reviews facts within 2 business days and assigns an officer.
              </li>
              <li>
                <span className="font-semibold text-slate-900 dark:text-white">03. Written Resolution:</span>{' '}
                Official officer findings and resolution notes appear live in My Complaints & Tracking.
              </li>
            </ol>
          </div>
        </aside>
      </div>
    </PortalLayout>
  );
}

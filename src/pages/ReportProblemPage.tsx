import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  CAMPUS_BUILDINGS,
  FIELD_LIMITS,
  generateReferenceCode,
  PROBLEM_CATEGORIES,
  ProblemUrgency,
} from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';

export function ReportProblemPage() {
  const { firebaseUser, profile } = useAuth();
  const navigate = useNavigate();

  const [building, setBuilding] = useState<string>(CAMPUS_BUILDINGS[0]);
  const [locationDetail, setLocationDetail] = useState('');
  const [category, setCategory] = useState<string>(PROBLEM_CATEGORIES[0]);
  const [urgency, setUrgency] = useState<ProblemUrgency>('medium');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdCode, setCreatedCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) return;
    setErrorMsg('');

    const cleanTitle = title.trim();
    const cleanLocation = locationDetail.trim();
    const cleanDesc = description.trim();

    if (cleanLocation.length < FIELD_LIMITS.locationDetail.min) {
      setErrorMsg('Please specify a room, floor, or landmark.');
      return;
    }
    if (cleanTitle.length < FIELD_LIMITS.problemTitle.min) {
      setErrorMsg('Problem summary must be at least 4 characters.');
      return;
    }
    if (cleanDesc.length < FIELD_LIMITS.problemDesc.min) {
      setErrorMsg('Please provide at least 10 characters describing the issue.');
      return;
    }

    setSubmitting(true);
    const id = `prb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const referenceCode = generateReferenceCode('PRB');

    try {
      await setDoc(doc(db, 'campusProblems', id), {
        uid: firebaseUser.uid,
        referenceCode,
        reporterName: profile.fullName.slice(0, FIELD_LIMITS.fullName.max),
        building: building.slice(0, 80),
        locationDetail: cleanLocation.slice(0, FIELD_LIMITS.locationDetail.max),
        category: category.slice(0, 60),
        urgency,
        title: cleanTitle.slice(0, FIELD_LIMITS.problemTitle.max),
        description: cleanDesc.slice(0, FIELD_LIMITS.problemDesc.max),
        status: 'reported',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCreatedCode(referenceCode);
      setTitle('');
      setLocationDetail('');
      setDescription('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `campusProblems/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout
      title="Report Campus Problem"
      subtitle="Notify Campus Facilities and IT Operations about broken infrastructure, utility outages, or safety hazards."
      primaryAction={{ label: 'Track My Reports', to: '/complaints' }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
          {createdCode && (
            <div className="mb-6 p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                    Maintenance Report Logged
                  </p>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                    Reference Code: <span className="font-mono font-semibold">{createdCode}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/complaints')}
                className="px-3.5 py-2 text-xs font-semibold bg-emerald-800 text-white rounded-lg whitespace-nowrap shrink-0"
              >
                View Status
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
                <label htmlFor="prob-building" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Campus Building / Zone
                </label>
                <select
                  id="prob-building"
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {CAMPUS_BUILDINGS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prob-loc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Room, Floor, or Specific Spot
                </label>
                <input
                  id="prob-loc"
                  type="text"
                  required
                  minLength={FIELD_LIMITS.locationDetail.min}
                  maxLength={FIELD_LIMITS.locationDetail.max}
                  value={locationDetail}
                  onChange={(e) => setLocationDetail(e.target.value)}
                  placeholder="Floor 2, Room 214 near East Stairwell"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prob-cat" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Issue Category
                </label>
                <select
                  id="prob-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {PROBLEM_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prob-urgency" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Urgency Level
                </label>
                <select
                  id="prob-urgency"
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as ProblemUrgency)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  <option value="low">Low — Minor cosmetic or non-urgent</option>
                  <option value="medium">Medium — Standard repair needed</option>
                  <option value="high">High — Disrupts classes or housing</option>
                  <option value="critical">Critical — Immediate safety or water/power hazard</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="prob-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Short Problem Summary
              </label>
              <input
                id="prob-title"
                type="text"
                required
                minLength={FIELD_LIMITS.problemTitle.min}
                maxLength={FIELD_LIMITS.problemTitle.max}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Flickering overhead lights and faulty projector port"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label htmlFor="prob-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Detailed Observation
              </label>
              <textarea
                id="prob-desc"
                rows={5}
                required
                minLength={FIELD_LIMITS.problemDesc.min}
                maxLength={FIELD_LIMITS.problemDesc.max}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what happened, how long it has been occurring, and any safety hazards."
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
              <p className="mt-1 text-xs text-slate-400 tabular-nums text-right">
                {description.length} / {FIELD_LIMITS.problemDesc.max}
              </p>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 text-sm font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Submitting Report...' : 'Submit Problem Report'}
              </button>
            </div>
          </form>
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Dispatch Response Windows
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Critical Safety Hazard</span>
                <span className="font-mono font-medium text-red-700 dark:text-red-400">Under 2 Hours</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">High Priority Utility / IT</span>
                <span className="font-mono font-medium text-slate-900 dark:text-white">Same Day</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Standard Maintenance</span>
                <span className="font-mono font-medium text-slate-900 dark:text-white">24–48 Hours</span>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-2">
              For active gas leaks, fire alarms, or medical emergencies, contact Campus Security directly at ext. 4911.
            </p>
          </div>
        </aside>
      </div>
    </PortalLayout>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Star, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  FEEDBACK_SERVICE_LABELS,
  FeedbackServiceType,
  FIELD_LIMITS,
} from '../types/campus';

export interface FeedbackReferenceOption {
  code: string;
  label: string;
  serviceType: FeedbackServiceType;
}

interface ServiceFeedbackModalProps {
  open: boolean;
  onClose: () => void;
  defaultServiceType?: FeedbackServiceType;
  defaultReferenceCode?: string;
  referenceOptions?: FeedbackReferenceOption[];
  onSubmitted?: (rating: number, serviceType: FeedbackServiceType, referenceCode?: string) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Needs significant improvement',
  2: 'Below expectations',
  3: 'Satisfactory experience',
  4: 'Good service & turnaround',
  5: 'Excellent experience',
};

const SERVICE_OPTIONS: FeedbackServiceType[] = [
  'clearance',
  'document_request',
  'complaint_resolution',
  'campus_problem',
  'lost_found',
];

export function ServiceFeedbackModal({
  open,
  onClose,
  defaultServiceType = 'clearance',
  defaultReferenceCode = '',
  referenceOptions = [],
  onSubmitted,
}: ServiceFeedbackModalProps) {
  const { firebaseUser, profile } = useAuth();
  const [serviceType, setServiceType] = useState<FeedbackServiceType>(defaultServiceType);
  const [referenceCode, setReferenceCode] = useState<string>(defaultReferenceCode);
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [wouldRecommend, setWouldRecommend] = useState<boolean>(true);
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submittedState, setSubmittedState] = useState<{
    rating: number;
    serviceType: FeedbackServiceType;
    referenceCode?: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setServiceType(defaultServiceType);
    setReferenceCode(defaultReferenceCode);
    setRating(0);
    setHoverRating(0);
    setWouldRecommend(true);
    setComment('');
    setErrorMsg('');
    setSubmittedState(null);
  }, [open, defaultServiceType, defaultReferenceCode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  const matchingReferences = useMemo(
    () => referenceOptions.filter((opt) => opt.serviceType === serviceType),
    [referenceOptions, serviceType]
  );

  if (!open) return null;

  const activeDisplayRating = hoverRating || rating;

  const handleServiceChange = (nextService: FeedbackServiceType) => {
    setServiceType(nextService);
    const matchesCurrent = referenceOptions.some(
      (opt) => opt.serviceType === nextService && opt.code === referenceCode
    );
    if (!matchesCurrent && referenceCode !== defaultReferenceCode) {
      setReferenceCode('');
    } else if (!matchesCurrent && nextService !== defaultServiceType) {
      setReferenceCode('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) {
      setErrorMsg('Please sign in with your verified campus account to submit feedback.');
      return;
    }
    if (rating < 1 || rating > 5) {
      setErrorMsg('Please select a star rating from 1 to 5 before submitting.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);

    const cleanComment = comment.trim().slice(0, FIELD_LIMITS.feedbackComment.max);
    const cleanRef = referenceCode.trim().slice(0, FIELD_LIMITS.feedbackRefCode.max);
    const safeName = (profile.fullName || firebaseUser.displayName || 'Campus Student')
      .trim()
      .slice(0, FIELD_LIMITS.fullName.max);
    const safeStudentId = (profile.studentId || 'UNASSIGNED')
      .trim()
      .slice(0, FIELD_LIMITS.studentId.max);
    const safeDepartment = (profile.department || 'General Studies')
      .trim()
      .slice(0, FIELD_LIMITS.department.max);

    const feedbackId = `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      await setDoc(doc(db, 'serviceFeedback', feedbackId), {
        uid: firebaseUser.uid,
        studentName: safeName.length >= 2 ? safeName : 'Campus Student',
        studentId: safeStudentId.length >= 2 ? safeStudentId : 'STUDENT',
        department: safeDepartment.length >= 2 ? safeDepartment : 'University Portal',
        serviceType,
        ...(cleanRef ? { referenceCode: cleanRef } : {}),
        rating: Math.round(rating),
        comment: cleanComment,
        wouldRecommend,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSubmittedState({
        rating,
        serviceType,
        referenceCode: cleanRef || undefined,
      });
      onSubmitted?.(rating, serviceType, cleanRef || undefined);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `serviceFeedback/${feedbackId}`);
      setErrorMsg('Could not save your rating right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-feedback-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2
              id="service-feedback-modal-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-white"
            >
              Rate Campus Service Experience
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Share quick feedback to help university offices improve turnaround and clarity.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close feedback modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {submittedState ? (
          <div className="p-6 space-y-5">
            <div className="p-4 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                  Feedback recorded — thank you
                </p>
                <p className="text-xs text-emerald-800 dark:text-emerald-300">
                  Rated <span className="font-mono font-semibold tabular-nums">{submittedState.rating} / 5</span> for{' '}
                  {FEEDBACK_SERVICE_LABELS[submittedState.serviceType]}
                  {submittedState.referenceCode ? ` (${submittedState.referenceCode})` : ''}.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSubmittedState(null);
                  setRating(0);
                  setHoverRating(0);
                  setComment('');
                }}
                className="px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Rate Another Service
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg hover:opacity-90 whitespace-nowrap"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {errorMsg && (
              <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="feedback-service"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Portal Service
                </label>
                <select
                  id="feedback-service"
                  value={serviceType}
                  onChange={(e) => handleServiceChange(e.target.value as FeedbackServiceType)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                >
                  {SERVICE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {FEEDBACK_SERVICE_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="feedback-reference"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Reference Code (Optional)
                </label>
                {matchingReferences.length > 0 && !defaultReferenceCode ? (
                  <select
                    id="feedback-reference"
                    value={referenceCode}
                    onChange={(e) => setReferenceCode(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  >
                    <option value="">General service experience</option>
                    {matchingReferences.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.code} · {opt.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="feedback-reference"
                    type="text"
                    maxLength={FIELD_LIMITS.feedbackRefCode.max}
                    value={referenceCode}
                    onChange={(e) => setReferenceCode(e.target.value)}
                    placeholder="e.g. CLR-8194AB12"
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                )}
              </div>
            </div>

            {/* Interactive 5-Star Rating */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Overall Experience Rating
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeDisplayRating > 0
                    ? `${activeDisplayRating} / 5 · ${RATING_LABELS[activeDisplayRating]}`
                    : 'Select 1 to 5 stars'}
                </span>
              </div>
              <div
                className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50"
                onMouseLeave={() => setHoverRating(0)}
              >
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const filled = starValue <= activeDisplayRating;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      aria-label={`Rate ${starValue} out of 5 stars`}
                      aria-pressed={rating === starValue}
                      onMouseEnter={() => setHoverRating(starValue)}
                      onClick={() => setRating(starValue)}
                      className="p-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 transition-transform hover:scale-105"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          filled
                            ? 'fill-amber-500 text-amber-500'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recommend Toggle */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Was this digital workflow clear and easy to follow?
              </span>
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setWouldRecommend(true)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    wouldRecommend
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Yes, clear & helpful
                </button>
                <button
                  type="button"
                  onClick={() => setWouldRecommend(false)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    !wouldRecommend
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Needs improvement
                </button>
              </div>
            </div>

            {/* Written Comment */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="feedback-comment"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Additional Comments (Optional)
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {comment.length} / {FIELD_LIMITS.feedbackComment.max}
                </span>
              </div>
              <textarea
                id="feedback-comment"
                rows={3}
                maxLength={FIELD_LIMITS.feedbackComment.max}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Tell us what went smoothly or where turnaround times or instructions could improve..."
                className="w-full px-3.5 py-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || rating < 1}
                className="px-4 py-2 text-xs font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {submitting ? 'Saving Rating...' : 'Submit Feedback'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

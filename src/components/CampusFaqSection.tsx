import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, HelpCircle } from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { FaqCategory, FaqTopic } from '../types/campus';
import { DEFAULT_FAQ_TOPICS, FAQ_CATEGORY_LABELS } from '../data/defaultFaqTopics';

type FaqFilter = 'all' | FaqCategory;

export function CampusFaqSection() {
  const { authReady, firebaseUser } = useAuth();
  const [firestoreFaqs, setFirestoreFaqs] = useState<FaqTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [sectionOpen, setSectionOpen] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<FaqFilter>('all');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const unsub = onSnapshot(
      query(collection(db, 'faqTopics'), where('published', '==', true)),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as FaqTopic)
          .sort((a, b) => {
            const orderDiff = (a.displayOrder ?? 999) - (b.displayOrder ?? 999);
            if (orderDiff !== 0) return orderDiff;
            return a.question.localeCompare(b.question);
          });
        setFirestoreFaqs(rows);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'faqTopics');
      }
    );

    return unsub;
  }, [authReady, firebaseUser]);

  const activeFaqs: FaqTopic[] = useMemo(() => {
    if (firestoreFaqs.length > 0) return firestoreFaqs;
    return DEFAULT_FAQ_TOPICS.map((item) => ({
      ...item,
      authorUid: 'campus-default',
      createdAt: null,
      updatedAt: null,
    }));
  }, [firestoreFaqs]);

  const availableCategories = useMemo(() => {
    const present = new Set<FaqCategory>();
    activeFaqs.forEach((f) => present.add(f.category));
    return (Object.keys(FAQ_CATEGORY_LABELS) as FaqCategory[]).filter((cat) => present.has(cat));
  }, [activeFaqs]);

  const filteredFaqs = useMemo(() => {
    if (selectedCategory === 'all') return activeFaqs;
    return activeFaqs.filter((f) => f.category === selectedCategory);
  }, [activeFaqs, selectedCategory]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const allFilteredExpanded =
    filteredFaqs.length > 0 && filteredFaqs.every((f) => Boolean(openIds[f.id]));

  const handleToggleAllFiltered = () => {
    const nextValue = !allFilteredExpanded;
    setOpenIds((prev) => {
      const next = { ...prev };
      filteredFaqs.forEach((f) => {
        next[f.id] = nextValue;
      });
      return next;
    });
  };

  return (
    <section
      aria-labelledby="campus-faq-heading"
      className="mt-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
    >
      {/* Collapsible Section Header */}
      <div className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="mt-0.5 p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
            <HelpCircle className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2
                id="campus-faq-heading"
                className="font-display text-base font-semibold text-slate-900 dark:text-white"
              >
                Frequently Asked Questions
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                · {activeFaqs.length} topics ·{' '}
                {firestoreFaqs.length > 0 ? 'Live campus guide' : 'Campus self-help guide'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Quick answers on clearance holds, document processing, complaints, and campus facilities before opening a ticket.
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-expanded={sectionOpen}
          aria-controls="campus-faq-panel"
          onClick={() => setSectionOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <span>{sectionOpen ? 'Hide FAQs' : 'Show FAQs'}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-200 ${sectionOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {sectionOpen && (
        <div id="campus-faq-panel" className="border-t border-slate-200 dark:border-slate-800">
          {/* Category Filters & Expand All */}
          <div className="px-6 py-3.5 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                All ({activeFaqs.length})
              </button>
              {availableCategories.map((cat) => {
                const count = activeFaqs.filter((f) => f.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      selectedCategory === cat
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {FAQ_CATEGORY_LABELS[cat]} ({count})
                  </button>
                );
              })}
            </div>

            {filteredFaqs.length > 0 && (
              <button
                type="button"
                onClick={handleToggleAllFiltered}
                className="text-xs font-medium text-blue-800 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                {allFilteredExpanded ? 'Collapse all answers' : 'Expand all answers'}
              </button>
            )}
          </div>

          {/* FAQ Accordion Items */}
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : filteredFaqs.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No published FAQ topics match this category right now.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredFaqs.map((faq) => {
                const isOpen = Boolean(openIds[faq.id]);
                const answerPanelId = `faq-answer-${faq.id}`;
                return (
                  <div key={faq.id} className="px-6">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={answerPanelId}
                      onClick={() => toggleItem(faq.id)}
                      className="w-full py-4 flex items-center justify-between gap-4 text-left group"
                    >
                      <div className="min-w-0">
                        <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {FAQ_CATEGORY_LABELS[faq.category] || faq.category}
                        </span>
                        <span className="mt-0.5 block text-sm font-medium text-slate-900 dark:text-white group-hover:text-blue-800 dark:group-hover:text-blue-400 transition-colors">
                          {faq.question}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-slate-700 dark:text-slate-200' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isOpen && (
                      <div
                        id={answerPanelId}
                        className="pb-5 pr-8 space-y-3"
                      >
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {faq.answer}
                        </p>
                        <div className="flex flex-wrap items-center gap-4 pt-1">
                          {faq.actionPath && (
                            <Link
                              to={faq.actionPath}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 dark:text-blue-400 hover:underline whitespace-nowrap"
                            >
                              <span>{faq.actionLabel || 'Open in Portal'}</span>
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </Link>
                          )}
                          <Link
                            to="/submit-complaint"
                            className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:underline whitespace-nowrap"
                          >
                            Still need help? Submit a support request
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

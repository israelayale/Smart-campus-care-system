import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Megaphone,
  Search,
  X,
} from 'lucide-react';
import {
  Announcement,
  CampusProblem,
  ClearanceRequest,
  Complaint,
  DocumentRequest,
  formatTimestamp,
} from '../types/campus';
import { HelpArticle, PORTAL_HELP_ARTICLES } from '../data/helpArticles';
import { StatusText } from './StatusText';

type SearchScope = 'all' | 'requests' | 'announcements' | 'help';

interface SearchResultItem {
  id: string;
  kind: 'request' | 'announcement' | 'help';
  typeLabel: string;
  referenceCode?: string;
  title: string;
  snippet: string;
  meta: string;
  status?: string;
  to?: string;
  helpArticle?: HelpArticle;
  score: number;
}

interface DashboardGlobalSearchProps {
  complaints: Complaint[];
  problems: CampusProblem[];
  clearances: ClearanceRequest[];
  documents: DocumentRequest[];
  announcements: Announcement[];
}

export function DashboardGlobalSearch({
  complaints,
  problems,
  clearances,
  documents,
  announcements,
}: DashboardGlobalSearchProps) {
  const [queryText, setQueryText] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [focused, setFocused] = useState(false);
  const [activeHelpArticle, setActiveHelpArticle] = useState<HelpArticle | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape') {
        if (activeHelpArticle) {
          setActiveHelpArticle(null);
        } else if (focused) {
          setFocused(false);
          inputRef.current?.blur();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeHelpArticle, focused]);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const allItems = useMemo<Omit<SearchResultItem, 'score'>[]>(() => {
    const complaintItems: Omit<SearchResultItem, 'score'>[] = complaints.map((c) => ({
      id: `req-cmp-${c.id}`,
      kind: 'request',
      typeLabel: 'Complaint',
      referenceCode: c.referenceCode,
      title: c.subject,
      snippet: c.resolutionNote || c.description,
      meta: `${c.department} · ${c.category} · ${formatTimestamp(c.createdAt)}`,
      status: c.status,
      to: `/complaints?case=${encodeURIComponent(`complaint:${c.id}`)}`,
    }));

    const problemItems: Omit<SearchResultItem, 'score'>[] = problems.map((p) => ({
      id: `req-prb-${p.id}`,
      kind: 'request',
      typeLabel: 'Campus Problem',
      referenceCode: p.referenceCode,
      title: p.title,
      snippet: p.staffNote || p.description,
      meta: `${p.building} (${p.locationDetail}) · ${formatTimestamp(p.createdAt)}`,
      status: p.status,
      to: `/complaints?case=${encodeURIComponent(`problem:${p.id}`)}`,
    }));

    const clearanceItems: Omit<SearchResultItem, 'score'>[] = clearances.map((cl) => {
      const approvedCount = [
        cl.libraryStatus,
        cl.financeStatus,
        cl.housingStatus,
        cl.academicStatus,
        cl.labStatus,
      ].filter((s) => s === 'approved').length;

      return {
        id: `req-clr-${cl.id}`,
        kind: 'request',
        typeLabel: 'Clearance',
        referenceCode: cl.referenceCode,
        title: `${cl.graduationTerm} Clearance (${cl.reason})`,
        snippet: `${approvedCount} of 5 campus offices approved · Library: ${cl.libraryStatus}, Finance: ${cl.financeStatus}, Housing: ${cl.housingStatus}, Academic: ${cl.academicStatus}, Labs: ${cl.labStatus}`,
        meta: `${cl.department} · ${formatTimestamp(cl.createdAt)}`,
        status: cl.status,
        to: '/clearance/progress',
      };
    });

    const documentItems: Omit<SearchResultItem, 'score'>[] = documents.map((d) => ({
      id: `req-doc-${d.id}`,
      kind: 'request',
      typeLabel: 'Document Request',
      referenceCode: d.referenceCode,
      title: `${d.documentType} (${d.copies} ${d.copies === 1 ? 'copy' : 'copies'})`,
      snippet: d.staffNote || d.purpose,
      meta: `${d.deliveryMethod === 'digital_pdf' ? 'Digital PDF' : 'Registrar Pickup'} · ${formatTimestamp(d.createdAt)}`,
      status: d.status,
      to: '/documents',
    }));

    const announcementItems: Omit<SearchResultItem, 'score'>[] = announcements.map((a) => ({
      id: `ann-${a.id}`,
      kind: 'announcement',
      typeLabel: 'Announcement',
      title: a.title,
      snippet: a.summary,
      meta: `${a.category} · Issued by ${a.authorName} · ${formatTimestamp(a.createdAt)}`,
      status: a.priority,
      to: `/announcements?notice=${encodeURIComponent(a.id)}`,
    }));

    const helpItems: Omit<SearchResultItem, 'score'>[] = PORTAL_HELP_ARTICLES.map((h) => ({
      id: h.id,
      kind: 'help',
      typeLabel: 'Help Guide',
      title: h.title,
      snippet: h.summary,
      meta: `${h.topic} · ${h.contactOffice}`,
      helpArticle: h,
    }));

    return [
      ...clearanceItems,
      ...documentItems,
      ...complaintItems,
      ...problemItems,
      ...announcementItems,
      ...helpItems,
    ];
  }, [complaints, problems, clearances, documents, announcements]);

  const normalizedQuery = queryText.trim().toLowerCase();

  const filteredResults = useMemo<SearchResultItem[]>(() => {
    const scopeMatches = (item: Omit<SearchResultItem, 'score'>) => {
      if (scope === 'requests') return item.kind === 'request';
      if (scope === 'announcements') return item.kind === 'announcement';
      if (scope === 'help') return item.kind === 'help';
      return true;
    };

    if (!normalizedQuery) {
      return allItems
        .filter(scopeMatches)
        .slice(0, 8)
        .map((item) => ({ ...item, score: 1 }));
    }

    const tokens = normalizedQuery.split(/\s+/).filter(Boolean);

    return allItems
      .filter(scopeMatches)
      .map((item) => {
        const ref = (item.referenceCode || '').toLowerCase();
        const title = item.title.toLowerCase();
        const snippet = item.snippet.toLowerCase();
        const meta = item.meta.toLowerCase();
        const typeLabel = item.typeLabel.toLowerCase();
        const status = (item.status || '').replace(/_/g, ' ').toLowerCase();
        const keywords = item.helpArticle ? item.helpArticle.keywords.join(' ').toLowerCase() : '';
        const haystack = `${ref} ${title} ${snippet} ${meta} ${typeLabel} ${status} ${keywords}`;

        const matchesAllTokens = tokens.every((tok) => haystack.includes(tok));
        if (!matchesAllTokens) return null;

        let score = 1;
        if (ref && ref.includes(normalizedQuery)) score += 10;
        if (title.includes(normalizedQuery)) score += 6;
        if (status.includes(normalizedQuery)) score += 4;
        if (keywords.includes(normalizedQuery)) score += 3;

        return { ...item, score };
      })
      .filter((item): item is SearchResultItem => item !== null)
      .sort((a, b) => b.score - a.score);
  }, [allItems, normalizedQuery, scope]);

  const countsByScope = useMemo(() => {
    const base = normalizedQuery
      ? allItems.filter((item) => {
          const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
          const haystack = `${item.referenceCode || ''} ${item.title} ${item.snippet} ${item.meta} ${item.typeLabel} ${(item.status || '').replace(/_/g, ' ')} ${item.helpArticle ? item.helpArticle.keywords.join(' ') : ''}`.toLowerCase();
          return tokens.every((t) => haystack.includes(t));
        })
      : allItems;

    return {
      all: base.length,
      requests: base.filter((i) => i.kind === 'request').length,
      announcements: base.filter((i) => i.kind === 'announcement').length,
      help: base.filter((i) => i.kind === 'help').length,
    };
  }, [allItems, normalizedQuery]);

  const showResultsPanel = focused || normalizedQuery.length > 0 || scope !== 'all';

  const quickQueries = [
    { label: 'Transcript', query: 'transcript' },
    { label: 'Clearance holds', query: 'clearance' },
    { label: 'Pending requests', query: 'pending' },
    { label: 'Wi-Fi & maintenance', query: 'wifi' },
  ];

  const getKindIcon = (kind: SearchResultItem['kind']) => {
    if (kind === 'announcement') return Megaphone;
    if (kind === 'help') return BookOpen;
    return ClipboardCheck;
  };

  return (
    <section ref={containerRef} className="mb-8" aria-label="Portal global search">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1" role="search">
            <label htmlFor="dashboard-global-search" className="sr-only">
              Search announcements, request statuses, or portal help articles
            </label>
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id="dashboard-global-search"
              type="search"
              value={queryText}
              onFocus={() => setFocused(true)}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search announcements, request reference codes, statuses, or help guides..."
              className="w-full pl-10 pr-24 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {queryText ? (
                <button
                  type="button"
                  onClick={() => {
                    setQueryText('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search query"
                  className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  Clear
                </button>
              ) : (
                <kbd className="hidden sm:inline-block px-1.5 py-0.5 font-mono text-[11px] text-slate-400 border border-slate-200 dark:border-slate-700 rounded">
                  Ctrl+K
                </kbd>
              )}
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0"
            role="tablist"
            aria-label="Filter search scope"
          >
            {(
              [
                { key: 'all', label: 'All', count: countsByScope.all },
                { key: 'requests', label: 'My Requests', count: countsByScope.requests },
                { key: 'announcements', label: 'Announcements', count: countsByScope.announcements },
                { key: 'help', label: 'Help Articles', count: countsByScope.help },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={scope === tab.key}
                onClick={() => {
                  setScope(tab.key);
                  setFocused(true);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  scope === tab.key
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </div>

        {/* Suggested Lookups */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span>Quick lookups:</span>
            {quickQueries.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setQueryText(item.query);
                  setFocused(true);
                }}
                className="text-slate-700 dark:text-slate-300 hover:text-blue-800 dark:hover:text-blue-400 hover:underline font-medium"
              >
                {item.label}
              </button>
            ))}
          </div>
          {showResultsPanel && (
            <button
              type="button"
              onClick={() => {
                setFocused(false);
                setScope('all');
                setQueryText('');
              }}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Collapse results
            </button>
          )}
        </div>

        {/* Results List */}
        {showResultsPanel && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3 mb-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                {normalizedQuery
                  ? `${filteredResults.length} matching ${filteredResults.length === 1 ? 'result' : 'results'} for "${queryText.trim()}"`
                  : `Showing top ${filteredResults.length} items across your portal`}
              </p>
            </div>

            {filteredResults.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  No matching announcements, requests, or help articles
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Try searching a reference code (such as CMP, PRB, CLR, or DOC), a status like pending or ready, or switch tabs above.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
                {filteredResults.slice(0, 12).map((item) => {
                  const Icon = getKindIcon(item.kind);
                  const rowInner = (
                    <div className="py-3.5 px-2 flex items-start justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg transition-colors">
                      <div className="flex items-start gap-3 min-w-0">
                        <Icon
                          className="w-4 h-4 text-slate-400 dark:text-slate-500 mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {item.typeLabel}
                            </span>
                            {item.referenceCode && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-slate-700 dark:text-slate-300">
                                  {item.referenceCode}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{item.meta}</span>
                          </div>
                          <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                            {item.snippet}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 pt-0.5">
                        {item.status && <StatusText status={item.status} />}
                        <ArrowRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
                      </div>
                    </div>
                  );

                  if (item.helpArticle) {
                    const article = item.helpArticle;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveHelpArticle(article)}
                        className="w-full text-left block"
                      >
                        {rowInner}
                      </button>
                    );
                  }

                  return (
                    <Link key={item.id} to={item.to || '/dashboard'} className="block">
                      {rowInner}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Help Article Detail Modal */}
      {activeHelpArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-article-title"
          onClick={() => setActiveHelpArticle(null)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 shadow-xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Help Guide · {activeHelpArticle.topic}
                </p>
                <h3
                  id="help-article-title"
                  className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white"
                >
                  {activeHelpArticle.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveHelpArticle(null)}
                aria-label="Close help guide"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeHelpArticle.summary}
            </p>

            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white mb-2.5">
                Step-by-step guide
              </p>
              <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {activeHelpArticle.steps.map((step, index) => (
                  <li key={step} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-semibold text-blue-800 dark:text-blue-400 mt-0.5 tabular-nums">
                      0{index + 1}.
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeHelpArticle.contactOffice}
              </p>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveHelpArticle(null)}
                  className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Close
                </button>
                <Link
                  to={activeHelpArticle.actionPath}
                  onClick={() => setActiveHelpArticle(null)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg hover:opacity-90 whitespace-nowrap"
                >
                  {activeHelpArticle.actionLabel}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

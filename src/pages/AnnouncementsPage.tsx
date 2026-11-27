import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  Announcement,
  AnnouncementAudience,
  AnnouncementCategory,
  AnnouncementPriority,
  FIELD_LIMITS,
  formatTimestamp,
  sortByCreatedDesc,
} from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';
import { StatusText } from '../components/StatusText';

export function AnnouncementsPage() {
  const { firebaseUser, profile, isStaffOrDept } = useAuth();
  const [notices, setNotices] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const [category, setCategory] = useState<'all' | AnnouncementCategory>('all');
  const [selectedId, setSelectedId] = useState<string | null>(() => searchParams.get('notice'));

  useEffect(() => {
    const noticeId = searchParams.get('notice');
    if (noticeId) {
      setCategory('all');
      setSelectedId(noticeId);
    }
  }, [searchParams]);

  const [showCompose, setShowCompose] = useState(false);
  const [title, setTitle] = useState('');
  const [newCategory, setNewCategory] = useState<AnnouncementCategory>('registrar');
  const [priority, setPriority] = useState<AnnouncementPriority>('normal');
  const [audience, setAudience] = useState<AnnouncementAudience>('all');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    const q = isStaffOrDept
      ? query(collection(db, 'announcements'), orderBy('createdAt', 'desc'))
      : query(
          collection(db, 'announcements'),
          where('published', '==', true)
        );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setNotices(sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Announcement)));
        setLoading(false);
      },
      (err) => {
        if (firebaseUser) {
          handleFirestoreError(err, OperationType.LIST, 'announcements');
        } else {
          setLoading(false);
        }
      }
    );
    return () => unsub();
  }, [firebaseUser, isStaffOrDept]);

  const filtered = useMemo(() => {
    if (category === 'all') return notices;
    return notices.filter((n) => n.category === category);
  }, [notices, category]);

  const activeNotice = filtered.find((n) => n.id === selectedId) || filtered[0] || null;

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || !isStaffOrDept) return;
    setPublishing(true);
    const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      await setDoc(doc(db, 'announcements', id), {
        authorUid: firebaseUser.uid,
        authorName: profile.fullName.slice(0, FIELD_LIMITS.fullName.max),
        title: title.trim().slice(0, FIELD_LIMITS.announcementTitle.max),
        category: newCategory,
        priority,
        summary: summary.trim().slice(0, FIELD_LIMITS.announcementSummary.max),
        body: body.trim().slice(0, FIELD_LIMITS.announcementBody.max),
        targetAudience: audience,
        published: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setSummary('');
      setBody('');
      setShowCompose(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `announcements/${id}`);
    } finally {
      setPublishing(false);
    }
  };

  const content = (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
          {(['all', 'academic', 'registrar', 'facilities', 'safety', 'events'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                category === cat
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {isStaffOrDept && (
          <button
            type="button"
            onClick={() => setShowCompose((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {showCompose ? 'Close Editor' : 'Publish Announcement'}
          </button>
        )}
      </div>

      {showCompose && isStaffOrDept && (
        <form
          onSubmit={handlePublish}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Publish Campus Bulletin
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ann-cat" className="block text-xs font-semibold mb-1.5">Category</label>
              <select
                id="ann-cat"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as AnnouncementCategory)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="registrar">Registrar</option>
                <option value="academic">Academic</option>
                <option value="facilities">Facilities</option>
                <option value="safety">Safety</option>
                <option value="events">Events</option>
              </select>
            </div>
            <div>
              <label htmlFor="ann-prio" className="block text-xs font-semibold mb-1.5">Priority</label>
              <select
                id="ann-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="normal">Normal</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label htmlFor="ann-aud" className="block text-xs font-semibold mb-1.5">Audience</label>
              <select
                id="ann-aud"
                value={audience}
                onChange={(e) => setAudience(e.target.value as AnnouncementAudience)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="all">All Campus</option>
                <option value="students">Students Only</option>
                <option value="staff">Staff Only</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ann-title" className="block text-xs font-semibold mb-1.5">Headline</label>
            <input
              id="ann-title"
              type="text"
              required
              minLength={FIELD_LIMITS.announcementTitle.min}
              maxLength={FIELD_LIMITS.announcementTitle.max}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Spring Semester Clearance & Transcript Cutoff Dates"
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="ann-summary" className="block text-xs font-semibold mb-1.5">Summary</label>
            <input
              id="ann-summary"
              type="text"
              required
              minLength={FIELD_LIMITS.announcementSummary.min}
              maxLength={FIELD_LIMITS.announcementSummary.max}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Brief 1-sentence overview shown in notice cards."
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="ann-body" className="block text-xs font-semibold mb-1.5">Full Notice Text</label>
            <textarea
              id="ann-body"
              rows={5}
              required
              minLength={FIELD_LIMITS.announcementBody.min}
              maxLength={FIELD_LIMITS.announcementBody.max}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Provide complete instructions, office hours, and deadlines."
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={publishing}
              className="px-5 py-2.5 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg"
            >
              {publishing ? 'Publishing...' : 'Publish Notice'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            No announcements in this category
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Check back soon for updates from university offices.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full text-left p-5 transition-colors ${
                  activeNotice?.id === item.id
                    ? 'bg-slate-50 dark:bg-slate-800/70'
                    : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                  <span className="capitalize">
                    {item.category} · {formatTimestamp(item.createdAt)}
                  </span>
                  <StatusText status={item.priority} />
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{item.summary}</p>
              </button>
            ))}
          </div>

          {activeNotice && (
            <article className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-4">
              <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 pb-4 border-b border-slate-200 dark:border-slate-800">
                <span className="capitalize">
                  {activeNotice.category} · Audience: {activeNotice.targetAudience} · {formatTimestamp(activeNotice.createdAt)}
                </span>
                <StatusText status={activeNotice.priority} />
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {activeNotice.title}
              </h2>
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {activeNotice.summary}
              </p>
              <div className="pt-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {activeNotice.body}
              </div>
              <p className="pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                Issued by {activeNotice.authorName}
              </p>
            </article>
          )}
        </div>
      )}
    </div>
  );

  if (firebaseUser && profile) {
    return (
      <PortalLayout
        title="Campus Announcements"
        subtitle="Official university notices, academic deadlines, and campus operations updates."
      >
        {content}
      </PortalLayout>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-6">
          <Link to="/" className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            Smart Campus Care System
          </Link>
          <div className="flex items-center gap-4 shrink-0">
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back Home
            </Link>
            <Link to="/login" className="px-4 py-2 text-xs font-semibold bg-blue-800 text-white rounded-lg whitespace-nowrap">
              Student Sign In
            </Link>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-6 py-10">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-bold tracking-tight">Campus Announcements</h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Official university notices, academic deadlines, and campus operations updates.
          </p>
        </div>
        {content}
      </main>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Megaphone } from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { Announcement, formatTimestamp, sortByCreatedDesc } from '../types/campus';
import { CampusImage } from '../components/CampusImage';
import { StatusText } from '../components/StatusText';

export function LandingPage() {
  const { firebaseUser, profile, isAdmin } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loadingNotices, setLoadingNotices] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'announcements'),
      where('published', '==', true)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Announcement);
        setAnnouncements(sortByCreatedDesc(docs).slice(0, 4));
        setLoadingNotices(false);
      },
      () => {
        setAnnouncements([]);
        setLoadingNotices(false);
      }
    );
    return () => unsub();
  }, []);

  const portalLink = firebaseUser && profile ? (isAdmin ? '/admin' : '/dashboard') : '/login';
  const portalLabel = firebaseUser && profile ? 'Open Dashboard' : 'Student Sign In';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* 3-Zone Top Bar */}
      <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Smart Campus Care System
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300" aria-label="Primary navigation">
            <a href="#services" className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Services
            </a>
            <a href="#clearance" className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Clearance
            </a>
            <a href="#notices" className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Announcements
            </a>
            <Link to="/lost-found" className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Lost & Found
            </Link>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to={portalLink}
              className="px-4 py-2 text-xs font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
            >
              {portalLabel}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Split */}
      <section className="max-w-6xl mx-auto px-6 pt-12 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center py-2">
            <p className="text-xs font-semibold text-blue-800 dark:text-blue-400 mb-3">
              Smart Campus Care System · Student & Campus Operations
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-slate-900 dark:text-white text-balance">
              Every campus request tracked from submission to sign-off.
            </h1>
            <p className="mt-5 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Submit formal complaints, report building maintenance issues, complete multi-office graduation clearance, and order verified registrar documents in one unified workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link
                to={portalLink}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <span>{firebaseUser && profile ? 'Go to My Dashboard' : 'Enter Student & Staff Portal'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#notices"
                className="text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Read Campus Notices
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
              <CampusImage
                src="/src/assets/images/hero_campus_quad_1795759642836.jpg"
                alt="Northgate University main quadrangle and student union pavilion"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* 4-Column Service Benchmarks Strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-6">
            <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">5 Offices</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Synchronized clearance ledger across Library, Finance, Housing, Labs & Academic</p>
          </div>
          <div className="p-6">
            <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">24 Hours</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Target dispatch window for campus electrical, plumbing, and network issues</p>
          </div>
          <div className="p-6">
            <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">48 Hours</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Standard turnaround for verified digital PDF academic transcripts</p>
          </div>
          <div className="p-6">
            <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">4 Portals</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Dedicated role workflows for Students, Staff, Departments, and Admins</p>
          </div>
        </div>
      </section>

      {/* Core Services Asymmetric Bento Grid */}
      <section id="services" className="max-w-6xl mx-auto px-6 py-14 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
            Structured campus services without paper forms or office queues
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Every ticket receives a unique reference code and live status updates directly from the assigned university office.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="h-56 sm:h-64 overflow-hidden bg-slate-100 dark:bg-slate-800">
              <CampusImage
                src="/src/assets/images/service_clearance_desk_1795759643246.jpg"
                alt="University student services and registrar counter"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  01. Student Complaints & Academic Case Tracking
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  File formal complaints regarding grading, billing, housing, or administrative delays. Follow every stage from initial intake through department officer review and written resolution.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Direct Routing · Audit Trail</span>
                <Link to="/submit-complaint" className="font-semibold text-blue-800 dark:text-blue-400 hover:underline">
                  Submit a Complaint
                </Link>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="h-56 sm:h-64 overflow-hidden bg-slate-100 dark:bg-slate-800">
              <CampusImage
                src="/src/assets/images/campus_library_hall_1795759644412.jpg"
                alt="Northgate University library study atrium"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  02. Facility & IT Problem Dispatch
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Pinpoint broken fixtures, HVAC outages, Wi-Fi dead zones, or safety hazards by building and room for immediate maintenance dispatch.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">10 Campus Buildings</span>
                <Link to="/report-problem" className="font-semibold text-blue-800 dark:text-blue-400 hover:underline">
                  Report a Problem
                </Link>
              </div>
            </div>
          </div>

          <div id="clearance" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                03. Five-Office Clearance & Official Documents
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Initiate graduation or transfer clearance once and watch Library, Bursar, Housing, Academic, and Lab sign-offs update in real time. Order transcripts and enrollment letters online.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Digital PDF & Counter Pickup</span>
              <Link to="/clearance/request" className="font-semibold text-blue-800 dark:text-blue-400 hover:underline">
                Start Clearance
              </Link>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
            <div className="h-52 md:h-auto overflow-hidden bg-slate-100 dark:bg-slate-800">
              <CampusImage
                src="/src/assets/images/lost_found_campus_items_1795759644039.jpg"
                alt="Campus lost and found cataloged personal belongings"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  04. Campus Lost & Found Registry
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Search items recovered across lecture halls, residences, and the library, report missing belongings, and submit verified ownership claims through Campus Security and Student Union staff.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Verified Claim Handover</span>
                <Link to="/lost-found" className="font-semibold text-blue-800 dark:text-blue-400 hover:underline">
                  Browse Lost & Found
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Public Campus Announcements */}
      <section id="notices" className="max-w-6xl mx-auto px-6 py-14 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Campus Announcements
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Official notices from the Office of the Registrar, Facilities, and Student Affairs.
            </p>
          </div>
          <Link
            to="/announcements"
            className="text-sm font-semibold text-blue-800 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            View All Announcements
          </Link>
        </div>

        {loadingNotices ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-32 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : announcements.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Megaphone className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  No active campus bulletins posted yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Administrators and department staff can publish operational alerts and academic deadlines from the portal.
                </p>
              </div>
            </div>
            <Link
              to={portalLink}
              className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg whitespace-nowrap shrink-0"
            >
              Open Portal
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {announcements.map((notice) => (
              <article
                key={notice.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 mb-2">
                    <span className="capitalize">{notice.category} · {formatTimestamp(notice.createdAt)}</span>
                    <StatusText status={notice.priority} />
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {notice.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                    {notice.summary}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Posted by {notice.authorName}</span>
                  <Link to="/announcements" className="font-semibold text-blue-800 dark:text-blue-400 hover:underline">
                    Read Notice
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Smart Campus Care System
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Student Union Building, Room 104 · Monday–Friday, 8:00 AM – 5:30 PM
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600 dark:text-slate-400">
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-white">Student Login</Link>
            <Link to="/admin/login" className="hover:text-slate-900 dark:hover:text-white">Admin Portal</Link>
            <Link to="/announcements" className="hover:text-slate-900 dark:hover:text-white">Announcements</Link>
            <Link to="/lost-found" className="hover:text-slate-900 dark:hover:text-white">Lost & Found</Link>
            <Link to="/documents" className="hover:text-slate-900 dark:hover:text-white">Registrar Documents</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

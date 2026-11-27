import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  RefreshCw,
  Sparkles,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  AppointmentMeetingMode,
  CLEARANCE_OFFICES,
  ClearanceAppointment,
  ClearanceOfficeKey,
  ClearanceRequest,
  ClearanceSchedule,
  ClearanceSlotLock,
  DEFAULT_CLEARANCE_SCHEDULES,
  FIELD_LIMITS,
  generateReferenceCode,
  sortByCreatedDesc,
} from '../types/campus';
import {
  CalendarAuthError,
  CalendarBusyEvent,
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  fetchGoogleCalendarEvents,
  GeneratedClearanceSlot,
  generateClearanceSlots,
  pickEarliestAvailableSlot,
  TimeWindowPreference,
  updateGoogleCalendarEvent,
} from '../utils/googleCalendar';
import { PortalLayout } from '../components/PortalLayout';
import { StatusText } from '../components/StatusText';

type ConfirmModalState =
  | { type: 'book'; slot: GeneratedClearanceSlot }
  | { type: 'reschedule'; appointment: ClearanceAppointment; newSlot: GeneratedClearanceSlot }
  | { type: 'cancel'; appointment: ClearanceAppointment }
  | { type: 'sync_existing'; appointment: ClearanceAppointment }
  | null;

function GoogleLogoIcon() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="w-4 h-4 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function ClearanceAppointmentsPage() {
  const [searchParams] = useSearchParams();
  const {
    firebaseUser,
    profile,
    authReady,
    calendarConnected,
    calendarAccountEmail,
    connectingCalendar,
    connectGoogleCalendar,
    disconnectCalendarSession,
    getCalendarAccessToken,
  } = useAuth();

  const [schedulesMap, setSchedulesMap] = useState<
    Record<string, Omit<ClearanceSchedule, 'updatedByUid' | 'updatedAt'>>
  >(DEFAULT_CLEARANCE_SCHEDULES);
  const [slotLocks, setSlotLocks] = useState<ClearanceSlotLock[]>([]);
  const [appointments, setAppointments] = useState<ClearanceAppointment[]>([]);
  const [clearances, setClearances] = useState<ClearanceRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const [calendarEvents, setCalendarEvents] = useState<CalendarBusyEvent[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarLastSyncedAt, setCalendarLastSyncedAt] = useState<string>('');

  const initialOfficeParam = searchParams.get('office') as ClearanceOfficeKey | null;
  const [selectedOffice, setSelectedOffice] = useState<ClearanceOfficeKey>(
    initialOfficeParam && CLEARANCE_OFFICES.some((o) => o.key === initialOfficeParam)
      ? initialOfficeParam
      : 'library'
  );
  const [didAutoSelectOffice, setDidAutoSelectOffice] = useState(Boolean(initialOfficeParam));

  const [timePreference, setTimePreference] = useState<TimeWindowPreference>('all');
  const [meetingMode, setMeetingMode] = useState<AppointmentMeetingMode>('in_person');
  const [notes, setNotes] = useState('');
  const [selectedDateStr, setSelectedDateStr] = useState<string>('');

  const [rescheduleTarget, setRescheduleTarget] = useState<ClearanceAppointment | null>(null);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [bannerMessage, setBannerMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;

    const unsubSchedules = onSnapshot(
      collection(db, 'clearanceSchedules'),
      (snap) => {
        const merged = { ...DEFAULT_CLEARANCE_SCHEDULES };
        snap.docs.forEach((d) => {
          const data = d.data() as ClearanceSchedule;
          if (data.officeKey && merged[data.officeKey]) {
            merged[data.officeKey] = {
              ...merged[data.officeKey],
              ...data,
              id: d.id,
            };
          }
        });
        setSchedulesMap(merged);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clearanceSchedules')
    );

    const unsubLocks = onSnapshot(
      collection(db, 'clearanceSlotLocks'),
      (snap) => {
        setSlotLocks(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ClearanceSlotLock));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clearanceSlotLocks')
    );

    const unsubAppts = onSnapshot(
      query(collection(db, 'clearanceAppointments'), where('uid', '==', uid)),
      (snap) => {
        setAppointments(
          sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ClearanceAppointment))
        );
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clearanceAppointments')
    );

    const unsubClearance = onSnapshot(
      query(collection(db, 'clearanceRequests'), where('uid', '==', uid)),
      (snap) => {
        const list = sortByCreatedDesc(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ClearanceRequest)
        );
        setClearances(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clearanceRequests')
    );

    return () => {
      unsubSchedules();
      unsubLocks();
      unsubAppts();
      unsubClearance();
    };
  }, [authReady, firebaseUser]);

  const activeClearance = useMemo(
    () => clearances.find((c) => c.status !== 'rejected') || clearances[0] || null,
    [clearances]
  );

  // Auto-select first pending/hold office from student's clearance if no URL param was given
  useEffect(() => {
    if (didAutoSelectOffice || !activeClearance) return;
    const firstPending = CLEARANCE_OFFICES.find(
      (o) => activeClearance[o.statusField] !== 'approved'
    );
    if (firstPending) {
      setSelectedOffice(firstPending.key);
    }
    setDidAutoSelectOffice(true);
  }, [activeClearance, didAutoSelectOffice]);

  const activeSchedule = useMemo(
    () => schedulesMap[selectedOffice] || DEFAULT_CLEARANCE_SCHEDULES[selectedOffice],
    [schedulesMap, selectedOffice]
  );

  useEffect(() => {
    if (!activeSchedule.allowVirtual && meetingMode === 'virtual') {
      setMeetingMode('in_person');
    }
  }, [activeSchedule.allowVirtual, meetingMode]);

  const syncCalendarAvailability = useCallback(
    async (explicitToken?: string) => {
      const token = explicitToken || getCalendarAccessToken();
      if (!token) return;
      setCalendarLoading(true);
      setErrorMessage('');
      try {
        const now = new Date();
        const max = new Date(now.getTime() + 15 * 24 * 60 * 60_000);
        const events = await fetchGoogleCalendarEvents(
          token,
          now.toISOString(),
          max.toISOString()
        );
        setCalendarEvents(events);
        setCalendarLastSyncedAt(
          new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
        );
      } catch (err) {
        if (err instanceof CalendarAuthError) {
          disconnectCalendarSession();
          setCalendarEvents([]);
          setErrorMessage(err.message);
        } else {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to scan Google Calendar availability.'
          );
        }
      } finally {
        setCalendarLoading(false);
      }
    },
    [getCalendarAccessToken, disconnectCalendarSession]
  );

  useEffect(() => {
    if (calendarConnected) {
      void syncCalendarAvailability();
    } else {
      setCalendarEvents([]);
      setCalendarLastSyncedAt('');
    }
  }, [calendarConnected, syncCalendarAvailability]);

  const handleConnectCalendar = async () => {
    setErrorMessage('');
    try {
      const token = await connectGoogleCalendar();
      await syncCalendarAvailability(token);
      setBannerMessage('Google Calendar connected. Busy times are now automatically excluded from clearance slots.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to connect Google Calendar.'
      );
    }
  };

  const targetOfficeForGrid: ClearanceOfficeKey = rescheduleTarget
    ? rescheduleTarget.officeKey
    : selectedOffice;

  const gridSchedule = useMemo(
    () => schedulesMap[targetOfficeForGrid] || DEFAULT_CLEARANCE_SCHEDULES[targetOfficeForGrid],
    [schedulesMap, targetOfficeForGrid]
  );

  const generatedSlots = useMemo(
    () =>
      generateClearanceSlots({
        schedule: gridSchedule,
        daysAhead: 14,
        slotLocks,
        myAppointments: appointments,
        calendarEvents,
        ignoreAppointmentId: rescheduleTarget?.id,
      }),
    [gridSchedule, slotLocks, appointments, calendarEvents, rescheduleTarget]
  );

  const slotsByDate = useMemo(() => {
    const groups = new Map<string, { dayLabel: string; slots: GeneratedClearanceSlot[] }>();
    for (const s of generatedSlots) {
      const existing = groups.get(s.dateStr);
      if (existing) {
        existing.slots.push(s);
      } else {
        groups.set(s.dateStr, { dayLabel: s.dayLabel, slots: [s] });
      }
    }
    return Array.from(groups.entries()).map(([dateStr, val]) => ({
      dateStr,
      dayLabel: val.dayLabel,
      slots: val.slots,
    }));
  }, [generatedSlots]);

  useEffect(() => {
    if (slotsByDate.length === 0) {
      setSelectedDateStr('');
      return;
    }
    if (!slotsByDate.some((d) => d.dateStr === selectedDateStr)) {
      setSelectedDateStr(slotsByDate[0].dateStr);
    }
  }, [slotsByDate, selectedDateStr]);

  const earliestRecommendedSlot = useMemo(
    () => pickEarliestAvailableSlot(generatedSlots, timePreference),
    [generatedSlots, timePreference]
  );

  const activeDateGroup = useMemo(
    () => slotsByDate.find((d) => d.dateStr === selectedDateStr) || slotsByDate[0] || null,
    [slotsByDate, selectedDateStr]
  );

  const activeBookingsCount = useMemo(
    () =>
      appointments.filter((a) => a.status === 'scheduled' || a.status === 'rescheduled').length,
    [appointments]
  );

  const syncedBookingsCount = useMemo(
    () =>
      appointments.filter(
        (a) =>
          (a.status === 'scheduled' || a.status === 'rescheduled') && a.calendarSynced
      ).length,
    [appointments]
  );

  const buildCalendarSummary = (officeLabel: string, refCode: string) =>
    `Clearance Session: ${officeLabel} (${refCode})`;

  const buildCalendarDescription = (params: {
    officeLabel: string;
    refCode: string;
    studentName: string;
    studentId: string;
    meetingMode: AppointmentMeetingMode;
    clearanceRef?: string;
    notes?: string;
  }) => {
    const lines = [
      `Smart Campus Care System Departmental Clearance Appointment`,
      `Reference: ${params.refCode}`,
      `Office: ${params.officeLabel}`,
      `Student: ${params.studentName} (${params.studentId})`,
      `Format: ${params.meetingMode === 'virtual' ? 'Virtual Video Session' : 'In-Person Office Check-In'}`,
    ];
    if (params.clearanceRef) lines.push(`Clearance File: ${params.clearanceRef}`);
    if (params.notes) lines.push(`Notes: ${params.notes}`);
    return lines.join('\n');
  };

  const handleConfirmBook = async (slot: GeneratedClearanceSlot) => {
    if (!firebaseUser || !profile) return;
    setBusyAction(true);
    setErrorMessage('');

    const apptId = `apt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const referenceCode = generateReferenceCode('APT');
    const schedule = schedulesMap[selectedOffice] || DEFAULT_CLEARANCE_SCHEDULES[selectedOffice];
    const eventLocation =
      meetingMode === 'virtual'
        ? `Virtual Session · ${schedule.officeLabel}`
        : schedule.location;
    const cleanNotes = notes.trim().slice(0, FIELD_LIMITS.appointmentNotes.max);

    let calendarSynced = false;
    let calendarEventId = '';
    let calendarEventLink = '';

    const token = getCalendarAccessToken();
    if (token) {
      try {
        const createdCal = await createGoogleCalendarEvent(token, {
          summary: buildCalendarSummary(schedule.officeLabel, referenceCode),
          location: eventLocation,
          description: buildCalendarDescription({
            officeLabel: schedule.officeLabel,
            refCode: referenceCode,
            studentName: profile.fullName,
            studentId: profile.studentId,
            meetingMode,
            clearanceRef: activeClearance?.referenceCode,
            notes: cleanNotes,
          }),
          startIso: slot.startIso,
          endIso: slot.endIso,
        });
        calendarSynced = true;
        calendarEventId = createdCal.id;
        calendarEventLink = createdCal.htmlLink;
      } catch (err) {
        if (err instanceof CalendarAuthError) {
          disconnectCalendarSession();
          setErrorMessage(
            'Your appointment was booked in the portal, but Google Calendar authorization expired. Reconnect Google Calendar and click "Add to Calendar".'
          );
        } else {
          setErrorMessage(
            err instanceof Error
              ? `Booked in portal, though Google Calendar sync failed: ${err.message}`
              : 'Booked in portal, though Google Calendar sync failed.'
          );
        }
      }
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'clearanceSlotLocks', slot.slotLockId), {
      officeKey: schedule.officeKey,
      dateStr: slot.dateStr,
      startIso: slot.startIso,
      bookedByUid: firebaseUser.uid,
      appointmentId: apptId,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'clearanceAppointments', apptId), {
      uid: firebaseUser.uid,
      referenceCode,
      slotLockId: slot.slotLockId,
      clearanceRequestId: activeClearance?.id || '',
      clearanceRefCode: activeClearance?.referenceCode || '',
      studentName: profile.fullName.slice(0, FIELD_LIMITS.fullName.max),
      studentId: profile.studentId.slice(0, FIELD_LIMITS.studentId.max),
      studentEmail: (firebaseUser.email || profile.email).slice(0, 160),
      department: profile.department.slice(0, FIELD_LIMITS.department.max),
      officeKey: schedule.officeKey,
      officeLabel: schedule.officeLabel,
      dateStr: slot.dateStr,
      startIso: slot.startIso,
      endIso: slot.endIso,
      timeLabel: slot.timeLabel,
      location: eventLocation.slice(0, FIELD_LIMITS.appointmentLocation.max),
      meetingMode,
      notes: cleanNotes,
      status: 'scheduled',
      calendarSynced,
      calendarEventId,
      calendarEventLink,
      officerNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setConfirmModal(null);
      setNotes('');
      setBannerMessage(
        calendarSynced
          ? `Booked ${schedule.officeLabel} on ${slot.dayLabel} (${slot.timeLabel}) and added to your Google Calendar.`
          : `Booked ${schedule.officeLabel} on ${slot.dayLabel} (${slot.timeLabel}). Connect Google Calendar to sync it to your calendar.`
      );
      if (token) {
        void syncCalendarAvailability(token);
      }
    } catch (err) {
      // Clean up orphan calendar event if Firestore lock failed (e.g. race condition)
      if (token && calendarEventId) {
        void deleteGoogleCalendarEvent(token, calendarEventId).catch(() => undefined);
      }
      setErrorMessage(
        'That slot was just reserved by another student or could not be saved. Please choose the next available slot.'
      );
      handleFirestoreError(err, OperationType.WRITE, `clearanceAppointments/${apptId}`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmReschedule = async (
    appt: ClearanceAppointment,
    newSlot: GeneratedClearanceSlot
  ) => {
    if (!firebaseUser) return;
    setBusyAction(true);
    setErrorMessage('');

    let calendarSynced = appt.calendarSynced;
    let calendarEventId = appt.calendarEventId || '';
    let calendarEventLink = appt.calendarEventLink || '';

    const token = getCalendarAccessToken();
    if (token && appt.calendarEventId) {
      try {
        const updated = await updateGoogleCalendarEvent(token, appt.calendarEventId, {
          startIso: newSlot.startIso,
          endIso: newSlot.endIso,
          description: buildCalendarDescription({
            officeLabel: appt.officeLabel,
            refCode: appt.referenceCode,
            studentName: appt.studentName,
            studentId: appt.studentId,
            meetingMode: appt.meetingMode,
            clearanceRef: appt.clearanceRefCode,
            notes: appt.notes,
          }),
        });
        calendarSynced = true;
        calendarEventId = updated.id;
        calendarEventLink = updated.htmlLink || calendarEventLink;
      } catch (err) {
        if (err instanceof CalendarAuthError) {
          disconnectCalendarSession();
        }
        setErrorMessage(
          err instanceof Error
            ? `Portal appointment rescheduled, though Google Calendar update failed: ${err.message}`
            : 'Portal appointment rescheduled, though Google Calendar update failed.'
        );
      }
    } else if (token && !appt.calendarEventId) {
      try {
        const created = await createGoogleCalendarEvent(token, {
          summary: buildCalendarSummary(appt.officeLabel, appt.referenceCode),
          location: appt.location,
          description: buildCalendarDescription({
            officeLabel: appt.officeLabel,
            refCode: appt.referenceCode,
            studentName: appt.studentName,
            studentId: appt.studentId,
            meetingMode: appt.meetingMode,
            clearanceRef: appt.clearanceRefCode,
            notes: appt.notes,
          }),
          startIso: newSlot.startIso,
          endIso: newSlot.endIso,
        });
        calendarSynced = true;
        calendarEventId = created.id;
        calendarEventLink = created.htmlLink;
      } catch {
        // Best-effort sync
      }
    }

    const batch = writeBatch(db);
    if (appt.slotLockId !== newSlot.slotLockId) {
      batch.delete(doc(db, 'clearanceSlotLocks', appt.slotLockId));
      batch.set(doc(db, 'clearanceSlotLocks', newSlot.slotLockId), {
        officeKey: appt.officeKey,
        dateStr: newSlot.dateStr,
        startIso: newSlot.startIso,
        bookedByUid: firebaseUser.uid,
        appointmentId: appt.id,
        createdAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'clearanceAppointments', appt.id), {
      slotLockId: newSlot.slotLockId,
      dateStr: newSlot.dateStr,
      startIso: newSlot.startIso,
      endIso: newSlot.endIso,
      timeLabel: newSlot.timeLabel,
      meetingMode: appt.meetingMode,
      notes: appt.notes || '',
      status: 'rescheduled',
      calendarSynced,
      calendarEventId,
      calendarEventLink,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setConfirmModal(null);
      setRescheduleTarget(null);
      setBannerMessage(
        `Appointment ${appt.referenceCode} moved to ${newSlot.dayLabel} (${newSlot.timeLabel}).`
      );
      if (token) {
        void syncCalendarAvailability(token);
      }
    } catch (err) {
      setErrorMessage('Unable to reschedule to that slot. Please select another open slot.');
      handleFirestoreError(err, OperationType.WRITE, `clearanceAppointments/${appt.id}`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmCancel = async (appt: ClearanceAppointment) => {
    if (!firebaseUser) return;
    setBusyAction(true);
    setErrorMessage('');

    const token = getCalendarAccessToken();
    if (token && appt.calendarEventId) {
      try {
        await deleteGoogleCalendarEvent(token, appt.calendarEventId);
      } catch (err) {
        if (err instanceof CalendarAuthError) {
          disconnectCalendarSession();
        }
        setErrorMessage(
          err instanceof Error
            ? `Cancelled in portal, though Google Calendar deletion failed: ${err.message}`
            : 'Cancelled in portal, though Google Calendar removal failed.'
        );
      }
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'clearanceAppointments', appt.id), {
      status: 'cancelled',
      notes: appt.notes || '',
      calendarSynced: false,
      updatedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'clearanceSlotLocks', appt.slotLockId));

    try {
      await batch.commit();
      setConfirmModal(null);
      setBannerMessage(
        `Appointment ${appt.referenceCode} cancelled and the ${appt.officeLabel} slot has been released.`
      );
      if (token) {
        void syncCalendarAvailability(token);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `clearanceAppointments/${appt.id}`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmSyncExisting = async (appt: ClearanceAppointment) => {
    setBusyAction(true);
    setErrorMessage('');
    try {
      let token = getCalendarAccessToken();
      if (!token) {
        token = await connectGoogleCalendar();
      }
      const created = await createGoogleCalendarEvent(token, {
        summary: buildCalendarSummary(appt.officeLabel, appt.referenceCode),
        location: appt.location,
        description: buildCalendarDescription({
          officeLabel: appt.officeLabel,
          refCode: appt.referenceCode,
          studentName: appt.studentName,
          studentId: appt.studentId,
          meetingMode: appt.meetingMode,
          clearanceRef: appt.clearanceRefCode,
          notes: appt.notes,
        }),
        startIso: appt.startIso,
        endIso: appt.endIso,
      });

      await updateDoc(doc(db, 'clearanceAppointments', appt.id), {
        calendarSynced: true,
        calendarEventId: created.id,
        calendarEventLink: created.htmlLink,
        updatedAt: serverTimestamp(),
      });
      setConfirmModal(null);
      setBannerMessage(`Added ${appt.officeLabel} (${appt.referenceCode}) to your Google Calendar.`);
      void syncCalendarAvailability(token);
    } catch (err) {
      if (err instanceof CalendarAuthError) {
        disconnectCalendarSession();
      }
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to sync appointment to Google Calendar.'
      );
    } finally {
      setBusyAction(false);
    }
  };

  const formatDateDisplay = (dateStr: string) => {
    const parsed = new Date(`${dateStr}T12:00:00`);
    return Number.isNaN(parsed.getTime())
      ? dateStr
      : parsed.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
  };

  return (
    <PortalLayout
      title="Clearance Session Scheduler"
      subtitle="Automatically match open departmental clearance windows against your real Google Calendar availability."
      primaryAction={{ label: 'Clearance Progress', to: '/clearance/progress' }}
    >
      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 mb-6">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Bookings</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {activeBookingsCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Calendar Synced</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {syncedBookingsCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Office Slots</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {generatedSlots.filter((s) => s.status === 'available').length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Calendar Conflicts Skipped</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {generatedSlots.filter((s) => s.status === 'calendar_conflict').length}
          </p>
        </div>
      </div>

      {/* Feedback Banners */}
      {bannerMessage && (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 px-4 py-3 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{bannerMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMessage('')}
            className="underline shrink-0 font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 px-4 py-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-200 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage('')}
            className="underline shrink-0 font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Google Calendar Connection Bar */}
      <section
        aria-label="Google Calendar integration status"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-800 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Google Calendar Conflict Detection &amp; Auto-Sync
            </h2>
          </div>
          {calendarConnected ? (
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Connected as <span className="font-semibold text-slate-900 dark:text-white">{calendarAccountEmail || firebaseUser?.email}</span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{calendarEvents.length} upcoming calendar events scanned</span>
              {calendarLastSyncedAt ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>Checked at {calendarLastSyncedAt}</span>
                </>
              ) : null}
            </p>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Connect Google Calendar to automatically skip busy times on your schedule and create calendar reminders when booking.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {calendarConnected ? (
            <>
              <button
                type="button"
                disabled={calendarLoading}
                onClick={() => void syncCalendarAvailability()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${calendarLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{calendarLoading ? 'Scanning...' : 'Refresh Calendar'}</span>
              </button>
              <button
                type="button"
                onClick={disconnectCalendarSession}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Disconnect Session
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={connectingCalendar}
              onClick={() => void handleConnectCalendar()}
              className="inline-flex items-center gap-2.5 px-4 py-2 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-800 dark:text-white border border-slate-300 dark:border-slate-700 rounded-lg shadow-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <GoogleLogoIcon />
              <span>{connectingCalendar ? 'Connecting...' : 'Connect Google Calendar'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Main Split: Automated Scheduler + Booked Appointments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Automated Session Finder & Slot Matrix */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {rescheduleTarget
                  ? `Reschedule ${rescheduleTarget.officeLabel} (${rescheduleTarget.referenceCode})`
                  : 'Automated Slot Matcher'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {rescheduleTarget
                  ? 'Pick a new conflict-free slot below to move your existing appointment.'
                  : 'Choose an office and time window, or let the scheduler pick your earliest conflict-free slot.'}
              </p>
            </div>
            {rescheduleTarget && (
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Exit Reschedule
              </button>
            )}
          </div>

          {/* Office & Preference Controls */}
          {!rescheduleTarget && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="appt-office"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Clearance Office
                </label>
                <select
                  id="appt-office"
                  value={selectedOffice}
                  onChange={(e) => setSelectedOffice(e.target.value as ClearanceOfficeKey)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  {CLEARANCE_OFFICES.map((o) => {
                    const officeState = activeClearance
                      ? activeClearance[o.statusField]
                      : null;
                    return (
                      <option key={o.key} value={o.key}>
                        {o.label}
                        {officeState ? ` (${officeState.replace(/_/g, ' ')})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Session Format
                </span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setMeetingMode('in_person')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      meetingMode === 'in_person'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>In-Person</span>
                  </button>
                  <button
                    type="button"
                    disabled={!gridSchedule.allowVirtual}
                    onClick={() => setMeetingMode('virtual')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap disabled:opacity-45 ${
                      meetingMode === 'virtual'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{gridSchedule.allowVirtual ? 'Virtual' : 'In-Person Only'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Office Schedule Metadata & Time Window Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-y border-slate-100 dark:border-slate-800 text-xs">
            <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
              <p className="font-medium text-slate-900 dark:text-white">{gridSchedule.location}</p>
              <p className="tabular-nums">
                Hours: {String(gridSchedule.startHour).padStart(2, '0')}:00–{String(gridSchedule.endHour).padStart(2, '0')}:00
                <span aria-hidden="true"> · </span>
                {gridSchedule.slotMinutes}-minute sessions
                <span aria-hidden="true"> · </span>
                {gridSchedule.weekdaysOnly ? 'Mon–Fri' : 'Daily'}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
              {(
                [
                  { id: 'all', label: 'Any Time' },
                  { id: 'morning', label: 'Morning' },
                  { id: 'afternoon', label: 'Afternoon' },
                ] as const
              ).map((pref) => (
                <button
                  key={pref.id}
                  type="button"
                  onClick={() => setTimePreference(pref.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    timePreference === pref.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {pref.label}
                </button>
              ))}
            </div>
          </div>

          {!rescheduleTarget && (
            <div>
              <label
                htmlFor="appt-notes"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Session Preparation Note (Optional)
              </label>
              <input
                id="appt-notes"
                type="text"
                maxLength={FIELD_LIMITS.appointmentNotes.max}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Returning lab locker key and verifying final hold"
                className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          )}

          {/* Recommended Earliest Conflict-Free Slot Box */}
          <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-blue-300">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Automated Earliest Conflict-Free Match</span>
              </div>
              {!gridSchedule.enabled ? (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Online appointment scheduling is currently paused for {gridSchedule.officeLabel}.
                </p>
              ) : earliestRecommendedSlot ? (
                <p className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                  {earliestRecommendedSlot.dayLabel} · {earliestRecommendedSlot.timeLabel}
                </p>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  No open slots match your selected time window over the next 14 days. Try choosing &ldquo;Any Time&rdquo;.
                </p>
              )}
            </div>

            {gridSchedule.enabled && earliestRecommendedSlot && (
              <button
                type="button"
                onClick={() =>
                  setConfirmModal(
                    rescheduleTarget
                      ? {
                          type: 'reschedule',
                          appointment: rescheduleTarget,
                          newSlot: earliestRecommendedSlot,
                        }
                      : { type: 'book', slot: earliestRecommendedSlot }
                  )
                }
                className="px-4 py-2.5 text-xs font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
              >
                {rescheduleTarget ? 'Use Earliest Slot' : 'Auto-Book This Slot'}
              </button>
            )}
          </div>

          {/* Date Selector & Slot Grid */}
          {gridSchedule.enabled && slotsByDate.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {slotsByDate.map((day) => {
                  const openCount = day.slots.filter((s) => s.status === 'available').length;
                  const active = day.dateStr === activeDateGroup?.dateStr;
                  return (
                    <button
                      key={day.dateStr}
                      type="button"
                      onClick={() => setSelectedDateStr(day.dateStr)}
                      className={`px-3 py-2 rounded-lg border text-left transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                      }`}
                    >
                      <span className="block text-xs font-semibold">{day.dayLabel}</span>
                      <span
                        className={`block text-[11px] tabular-nums ${
                          active ? 'opacity-85' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {openCount} open
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeDateGroup && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeDateGroup.slots.map((slot) => {
                    const isAvailable = slot.status === 'available';
                    const matchesWindow =
                      timePreference === 'all' ||
                      (timePreference === 'morning' && slot.hour < 12) ||
                      (timePreference === 'afternoon' && slot.hour >= 12);

                    return (
                      <button
                        key={slot.slotLockId}
                        type="button"
                        disabled={!isAvailable}
                        onClick={() =>
                          setConfirmModal(
                            rescheduleTarget
                              ? {
                                  type: 'reschedule',
                                  appointment: rescheduleTarget,
                                  newSlot: slot,
                                }
                              : { type: 'book', slot }
                          )
                        }
                        className={`p-3 rounded-lg border text-left transition-colors flex flex-col justify-between gap-1 ${
                          isAvailable
                            ? matchesWindow
                              ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-blue-700 dark:hover:border-blue-400'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 opacity-80 hover:opacity-100'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/50 opacity-65 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                            {slot.timeLabel}
                          </span>
                          <span
                            className={`text-[11px] font-semibold whitespace-nowrap ${
                              slot.status === 'available'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : slot.status === 'calendar_conflict'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {slot.status === 'available'
                              ? 'Available'
                              : slot.status === 'calendar_conflict'
                                ? 'Calendar Busy'
                                : slot.status === 'self_conflict'
                                  ? 'Your Overlap'
                                  : 'Booked'}
                          </span>
                        </div>
                        {slot.conflictReason && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {slot.conflictReason}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right: My Scheduled Clearance Sessions Ledger */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                My Clearance Sessions
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {appointments.length} total
            </span>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : appointments.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                No clearance sessions booked yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                Use the automated matcher to reserve a slot with any pending clearance office and add it to Google Calendar.
              </p>
              {earliestRecommendedSlot && (
                <button
                  type="button"
                  onClick={() => setConfirmModal({ type: 'book', slot: earliestRecommendedSlot })}
                  className="inline-flex px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg whitespace-nowrap"
                >
                  Book Earliest Available Session
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {appointments.map((appt) => {
                const isActive = appt.status === 'scheduled' || appt.status === 'rescheduled';
                return (
                  <div key={appt.id} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                            {appt.referenceCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">
                            {appt.meetingMode === 'virtual' ? 'Virtual' : 'In-Person'}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                          {appt.officeLabel}
                        </p>
                      </div>
                      <StatusText status={appt.status} />
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      <p className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        <span>
                          {formatDateDisplay(appt.dateStr)} · {appt.timeLabel}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        <span>{appt.location}</span>
                      </p>
                      {appt.notes && (
                        <p className="text-slate-500 dark:text-slate-400">Note: {appt.notes}</p>
                      )}
                      {appt.officerNote && (
                        <p className="text-blue-800 dark:text-blue-300 font-medium">
                          Officer: {appt.officerNote}
                        </p>
                      )}
                    </div>

                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        {appt.calendarSynced ? (
                          appt.calendarEventLink ? (
                            <a
                              href={appt.calendarEventLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                            >
                              <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Open in Google Calendar</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                              <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Synced to Calendar</span>
                            </span>
                          )
                        ) : isActive ? (
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ type: 'sync_existing', appointment: appt })}
                            className="inline-flex items-center gap-1 font-semibold text-blue-800 dark:text-blue-400 hover:underline whitespace-nowrap"
                          >
                            <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Add to Google Calendar</span>
                          </button>
                        ) : (
                          <span className="text-slate-400">Not synced</span>
                        )}
                      </div>

                      {isActive && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleTarget(appt);
                              setSelectedDateStr(appt.dateStr);
                            }}
                            className="px-2.5 py-1.5 font-medium border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ type: 'cancel', appointment: appt })}
                            className="px-2.5 py-1.5 font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">Need to review office sign-offs?</span>
            <Link to="/clearance/progress" className="font-semibold text-blue-800 dark:text-blue-400 hover:underline">
              Clearance Progress
            </Link>
          </div>
        </section>
      </div>

      {/* Explicit Confirmation Modal (Required before Workspace Calendar API Create/Update/Delete) */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="appt-confirm-title"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3
                id="appt-confirm-title"
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              >
                {confirmModal.type === 'book'
                  ? 'Confirm Clearance Appointment'
                  : confirmModal.type === 'reschedule'
                    ? 'Confirm Appointment Reschedule'
                    : confirmModal.type === 'sync_existing'
                      ? 'Confirm Google Calendar Event Creation'
                      : 'Confirm Appointment Cancellation'}
              </h3>
              <button
                type="button"
                onClick={() => !busyAction && setConfirmModal(null)}
                aria-label="Close confirmation dialog"
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {confirmModal.type === 'book' && (
              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                <p>
                  You are reserving a departmental clearance session with{' '}
                  <strong className="text-slate-900 dark:text-white">{gridSchedule.officeLabel}</strong>.
                </p>
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <p className="font-semibold text-slate-900 dark:text-white tabular-nums">
                    {confirmModal.slot.dayLabel} · {confirmModal.slot.timeLabel}
                  </p>
                  <p>
                    Format: {meetingMode === 'virtual' ? 'Virtual Session' : gridSchedule.location}
                  </p>
                  <p>
                    Google Calendar:{' '}
                    {calendarConnected
                      ? `Will create an event on ${calendarAccountEmail || 'your primary calendar'} with 30m & 60m reminders.`
                      : 'Not connected (booking will be saved in the campus portal only).'}
                  </p>
                </div>
              </div>
            )}

            {confirmModal.type === 'reschedule' && (
              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                <p>
                  Moving appointment{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {confirmModal.appointment.referenceCode}
                  </strong>{' '}
                  for {confirmModal.appointment.officeLabel}:
                </p>
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 tabular-nums">
                  <p>
                    Previous: {formatDateDisplay(confirmModal.appointment.dateStr)} ·{' '}
                    {confirmModal.appointment.timeLabel}
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    New Time: {confirmModal.newSlot.dayLabel} · {confirmModal.newSlot.timeLabel}
                  </p>
                  {confirmModal.appointment.calendarSynced && (
                    <p>
                      This will update the linked event time on your Google Calendar.
                    </p>
                  )}
                </div>
              </div>
            )}

            {confirmModal.type === 'cancel' && (
              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                <p>
                  Are you sure you want to cancel appointment{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {confirmModal.appointment.referenceCode}
                  </strong>
                  ?
                </p>
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 tabular-nums">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {confirmModal.appointment.officeLabel}
                  </p>
                  <p>
                    {formatDateDisplay(confirmModal.appointment.dateStr)} ·{' '}
                    {confirmModal.appointment.timeLabel}
                  </p>
                  <p>
                    The reserved slot will be released for other students
                    {confirmModal.appointment.calendarSynced
                      ? ' and the linked Google Calendar event will be deleted.'
                      : '.'}
                  </p>
                </div>
              </div>
            )}

            {confirmModal.type === 'sync_existing' && (
              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                <p>
                  Add your booked {confirmModal.appointment.officeLabel} clearance session (
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {confirmModal.appointment.referenceCode}
                  </strong>
                  ) to your primary Google Calendar?
                </p>
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1 tabular-nums">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {formatDateDisplay(confirmModal.appointment.dateStr)} ·{' '}
                    {confirmModal.appointment.timeLabel}
                  </p>
                  <p>{confirmModal.appointment.location}</p>
                </div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Keep Unchanged
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => {
                  if (confirmModal.type === 'book') {
                    void handleConfirmBook(confirmModal.slot);
                  } else if (confirmModal.type === 'reschedule') {
                    void handleConfirmReschedule(confirmModal.appointment, confirmModal.newSlot);
                  } else if (confirmModal.type === 'sync_existing') {
                    void handleConfirmSyncExisting(confirmModal.appointment);
                  } else {
                    void handleConfirmCancel(confirmModal.appointment);
                  }
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-lg text-white whitespace-nowrap disabled:opacity-60 ${
                  confirmModal.type === 'cancel'
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500'
                }`}
              >
                {busyAction
                  ? 'Processing...'
                  : confirmModal.type === 'book'
                    ? 'Confirm & Book Session'
                    : confirmModal.type === 'reschedule'
                      ? 'Confirm Reschedule'
                      : confirmModal.type === 'sync_existing'
                        ? 'Create Calendar Event'
                        : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}

import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  AppointmentStatus,
  CLEARANCE_OFFICES,
  ClearanceAppointment,
  ClearanceOfficeKey,
  ClearanceOfficeStatus,
  ClearanceRequest,
  ClearanceSchedule,
  Complaint,
  ComplaintStatus,
  DEFAULT_CLEARANCE_SCHEDULES,
  FIELD_LIMITS,
} from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';
import { StatusText } from '../components/StatusText';

export function DepartmentDashboardPage() {
  const { firebaseUser, profile, staffRoleRecord, authReady, isDepartment, sendStudentNotification } = useAuth();
  const [selectedOfficeKey, setSelectedOfficeKey] = useState<ClearanceOfficeKey>('library');
  const [clearances, setClearances] = useState<ClearanceRequest[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [appointments, setAppointments] = useState<ClearanceAppointment[]>([]);
  const [schedulesMap, setSchedulesMap] = useState<
    Record<string, Omit<ClearanceSchedule, 'updatedByUid' | 'updatedAt'>>
  >(DEFAULT_CLEARANCE_SCHEDULES);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [scheduleSavedMsg, setScheduleSavedMsg] = useState('');

  useEffect(() => {
    const dept = staffRoleRecord?.department || profile?.department;
    const matched = CLEARANCE_OFFICES.find((o) => o.departmentMatch === dept);
    if (matched) setSelectedOfficeKey(matched.key);
  }, [staffRoleRecord, profile]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isDepartment) return;

    const u1 = onSnapshot(
      query(collection(db, 'clearanceRequests'), orderBy('createdAt', 'desc')),
      (s) => setClearances(s.docs.map((d) => ({ id: d.id, ...d.data() }) as ClearanceRequest)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'clearanceRequests')
    );

    const u2 = onSnapshot(
      query(collection(db, 'complaints'), orderBy('createdAt', 'desc')),
      (s) => setComplaints(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Complaint)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'complaints')
    );

    const u3 = onSnapshot(
      query(collection(db, 'clearanceAppointments'), orderBy('createdAt', 'desc')),
      (s) =>
        setAppointments(
          s.docs.map((d) => ({ id: d.id, ...d.data() }) as ClearanceAppointment)
        ),
      (err) => handleFirestoreError(err, OperationType.LIST, 'clearanceAppointments')
    );

    const u4 = onSnapshot(
      collection(db, 'clearanceSchedules'),
      (s) => {
        const merged = { ...DEFAULT_CLEARANCE_SCHEDULES };
        s.docs.forEach((d) => {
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

    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [authReady, firebaseUser, isDepartment]);

  const activeOffice =
    CLEARANCE_OFFICES.find((o) => o.key === selectedOfficeKey) || CLEARANCE_OFFICES[0];

  const activeClearances = useMemo(
    () => clearances.filter((c) => !['approved', 'rejected'].includes(c.status)),
    [clearances]
  );

  const officeAppointments = useMemo(
    () => appointments.filter((a) => a.officeKey === activeOffice.key),
    [appointments, activeOffice.key]
  );

  const activeSchedule =
    schedulesMap[activeOffice.key] || DEFAULT_CLEARANCE_SCHEDULES[activeOffice.key];

  const deptComplaints = useMemo(() => {
    const deptName = staffRoleRecord?.department || profile?.department;
    if (!deptName) return complaints;
    const matching = complaints.filter((c) => c.department === deptName);
    return matching.length > 0 ? matching : complaints;
  }, [complaints, staffRoleRecord, profile]);

  const signOffClearance = async (
    req: ClearanceRequest,
    nextStatus: ClearanceOfficeStatus,
    note: string
  ) => {
    setSavingId(req.id);
    const updatedState = {
      libraryStatus: req.libraryStatus,
      financeStatus: req.financeStatus,
      housingStatus: req.housingStatus,
      academicStatus: req.academicStatus,
      labStatus: req.labStatus,
      [activeOffice.statusField]: nextStatus,
    };

    const allApproved =
      updatedState.libraryStatus === 'approved' &&
      updatedState.financeStatus === 'approved' &&
      updatedState.housingStatus === 'approved' &&
      updatedState.academicStatus === 'approved' &&
      updatedState.labStatus === 'approved';
    const anyReviewed = [
      updatedState.libraryStatus,
      updatedState.financeStatus,
      updatedState.housingStatus,
      updatedState.academicStatus,
      updatedState.labStatus,
    ].some((s) => s !== 'pending');

    const overallStatus = allApproved ? 'approved' : anyReviewed ? 'in_progress' : 'pending';

    try {
      await updateDoc(doc(db, 'clearanceRequests', req.id), {
        [activeOffice.statusField]: nextStatus,
        [activeOffice.noteField]: note.slice(0, FIELD_LIMITS.note.max),
        status: overallStatus,
        updatedAt: serverTimestamp(),
      });
      await sendStudentNotification({
        recipientUid: req.uid,
        category: 'clearance',
        entityId: req.id,
        referenceCode: req.referenceCode,
        title: `Clearance Update (${req.referenceCode})`,
        message: `${activeOffice.label} set status to ${nextStatus.replace(/_/g, ' ')}.${note ? ` Remarks: ${note}` : ''}`,
        status: overallStatus,
        linkPath: '/clearance/progress',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `clearanceRequests/${req.id}`);
    } finally {
      setSavingId(null);
    }
  };

  const respondComplaint = async (id: string, status: ComplaintStatus, assignedTo: string, note: string) => {
    setSavingId(id);
    const target = complaints.find((c) => c.id === id);
    try {
      await updateDoc(doc(db, 'complaints', id), {
        status,
        assignedTo: assignedTo.slice(0, 120),
        resolutionNote: note.slice(0, FIELD_LIMITS.staffNote.max),
        updatedAt: serverTimestamp(),
      });
      if (target) {
        await sendStudentNotification({
          recipientUid: target.uid,
          category: 'complaint',
          entityId: target.id,
          referenceCode: target.referenceCode,
          title: `Complaint ${target.referenceCode} Updated`,
          message: `"${target.subject}" updated to ${status.replace(/_/g, ' ')}.${note ? ` Response: ${note}` : ''}`,
          status,
          linkPath: '/complaints',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `complaints/${id}`);
    } finally {
      setSavingId(null);
    }
  };

  const updateAppointmentStatus = async (
    appt: ClearanceAppointment,
    nextStatus: AppointmentStatus,
    officerNote: string
  ) => {
    setSavingId(appt.id);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'clearanceAppointments', appt.id), {
        status: nextStatus,
        officerNote: officerNote.slice(0, FIELD_LIMITS.note.max),
        updatedAt: serverTimestamp(),
      });
      if (nextStatus === 'cancelled') {
        batch.delete(doc(db, 'clearanceSlotLocks', appt.slotLockId));
      }
      await batch.commit();

      await sendStudentNotification({
        recipientUid: appt.uid,
        category: 'clearance',
        entityId: appt.clearanceRequestId || appt.id,
        referenceCode: appt.referenceCode,
        title: `Session ${appt.referenceCode} (${appt.officeLabel})`,
        message: `Clearance session on ${appt.dateStr} (${appt.timeLabel}) marked ${nextStatus.replace(/_/g, ' ')}.${officerNote ? ` Note: ${officerNote}` : ''}`,
        status: nextStatus,
        linkPath: '/clearance/appointments',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `clearanceAppointments/${appt.id}`);
    } finally {
      setSavingId(null);
    }
  };

  const saveOfficeSchedule = async (
    next: Omit<ClearanceSchedule, 'updatedByUid' | 'updatedAt'>
  ) => {
    if (!firebaseUser) return;
    setSavingId(`schedule_${next.officeKey}`);
    setScheduleSavedMsg('');
    try {
      await setDoc(doc(db, 'clearanceSchedules', next.officeKey), {
        officeKey: next.officeKey,
        officeLabel: next.officeLabel,
        location: next.location.trim().slice(0, FIELD_LIMITS.appointmentLocation.max),
        startHour: next.startHour,
        endHour: next.endHour,
        slotMinutes: next.slotMinutes,
        allowVirtual: next.allowVirtual,
        weekdaysOnly: next.weekdaysOnly,
        enabled: next.enabled,
        updatedByUid: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });
      setScheduleSavedMsg(`${next.officeLabel} session availability updated.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `clearanceSchedules/${next.officeKey}`);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <PortalLayout
      title="Department Officer Dashboard"
      subtitle="Process departmental clearance sign-offs, manage clearance session schedules, and respond to department complaints."
      primaryAction={{ label: 'Campus Notices', to: '/announcements' }}
    >
      {/* Office Switcher */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Active Clearance Signatory Office</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{activeOffice.label}</p>
        </div>
        <select
          aria-label="Select signatory office"
          value={selectedOfficeKey}
          onChange={(e) => {
            setSelectedOfficeKey(e.target.value as ClearanceOfficeKey);
            setScheduleSavedMsg('');
          }}
          className="px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          {CLEARANCE_OFFICES.map((office) => (
            <option key={office.key} value={office.key}>
              {office.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Clearance Sign-off Queue */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Clearance Sign-Off Queue ({activeClearances.length})
            </h2>
          </div>

          {activeClearances.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No active clearance requests pending sign-off.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeClearances.map((clr) => (
                <DeptClearanceRow
                  key={`${clr.id}:${activeOffice.key}`}
                  req={clr}
                  officeStatus={clr[activeOffice.statusField] as ClearanceOfficeStatus}
                  officeNote={(clr[activeOffice.noteField] as string | undefined) || ''}
                  busy={savingId === clr.id}
                  onSave={(nextStatus, note) => signOffClearance(clr, nextStatus, note)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Department Complaints Queue */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Department Complaints ({deptComplaints.length})
            </h2>
          </div>

          {deptComplaints.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No complaints routed to your department.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {deptComplaints.map((c) => (
                <DeptComplaintRow
                  key={c.id}
                  complaint={c}
                  busy={savingId === c.id}
                  onSave={(status, note) =>
                    respondComplaint(c.id, status, profile?.fullName || 'Department Officer', note)
                  }
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Clearance Session Bookings & Office Schedule Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start mt-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {activeOffice.label} Booked Sessions ({officeAppointments.length})
            </h2>
          </div>

          {officeAppointments.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">
              No student clearance sessions booked for {activeOffice.label} yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {officeAppointments.map((appt) => (
                <DeptAppointmentRow
                  key={appt.id}
                  appointment={appt}
                  busy={savingId === appt.id}
                  onSave={(status, note) => updateAppointmentStatus(appt, status, note)}
                />
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white pb-3 border-b border-slate-200 dark:border-slate-800">
            Session Availability Rules ({activeOffice.label})
          </h2>
          {scheduleSavedMsg && (
            <p className="p-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-200">
              {scheduleSavedMsg}
            </p>
          )}
          <DeptScheduleForm
            key={activeOffice.key}
            schedule={activeSchedule}
            busy={savingId === `schedule_${activeOffice.key}`}
            onSave={saveOfficeSchedule}
          />
        </section>
      </div>
    </PortalLayout>
  );
}

function DeptClearanceRow({
  req,
  officeStatus,
  officeNote,
  busy,
  onSave,
}: {
  req: ClearanceRequest;
  officeStatus: ClearanceOfficeStatus;
  officeNote: string;
  busy: boolean;
  onSave: (status: ClearanceOfficeStatus, note: string) => Promise<void>;
}) {
  const [status, setStatus] = useState<ClearanceOfficeStatus>(officeStatus);
  const [note, setNote] = useState(officeNote);

  return (
    <div className="p-6 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {req.studentName} · <span className="font-mono text-xs">{req.studentId}</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono">{req.referenceCode}</span> · {req.department} · {req.graduationTerm}
          </p>
        </div>
        <StatusText status={officeStatus} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as ClearanceOfficeStatus)}
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="hold">On Hold</option>
        </select>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Office remarks or hold reason"
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => onSave(status, note)}
          className="px-4 py-2 text-xs font-semibold bg-blue-800 text-white rounded-lg disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Submit Sign-Off'}
        </button>
      </div>
    </div>
  );
}

function DeptComplaintRow({
  complaint,
  busy,
  onSave,
}: {
  complaint: Complaint;
  busy: boolean;
  onSave: (status: ComplaintStatus, note: string) => Promise<void>;
}) {
  const [status, setStatus] = useState<ComplaintStatus>(complaint.status);
  const [note, setNote] = useState(complaint.resolutionNote || '');

  return (
    <div className="p-5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs text-slate-500">{complaint.referenceCode}</span>
        <StatusText status={complaint.status} />
      </div>
      <p className="text-sm font-semibold text-slate-900 dark:text-white">{complaint.subject}</p>
      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{complaint.description}</p>
      {complaint.status !== 'closed' && (
        <div className="flex flex-col gap-2 pt-2">
          <div className="flex gap-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ComplaintStatus)}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="submitted">Submitted</option>
              <option value="in_review">In Review</option>
              <option value="assigned">Assigned</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Official department response..."
              className="flex-1 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => onSave(status, note)}
            className="self-end px-3.5 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg disabled:opacity-60"
          >
            {busy ? 'Saving...' : 'Save Response'}
          </button>
        </div>
      )}
    </div>
  );
}

function DeptAppointmentRow({
  appointment,
  busy,
  onSave,
}: {
  appointment: ClearanceAppointment;
  busy: boolean;
  onSave: (status: AppointmentStatus, note: string) => Promise<void>;
}) {
  const [status, setStatus] = useState<AppointmentStatus>(appointment.status);
  const [note, setNote] = useState(appointment.officerNote || '');
  const lockedTerminal = appointment.status === 'cancelled' || appointment.status === 'completed';

  return (
    <div className="p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {appointment.studentName} · <span className="font-mono text-xs">{appointment.studentId}</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            <span className="font-mono">{appointment.referenceCode}</span> · {appointment.dateStr} · {appointment.timeLabel} ·{' '}
            {appointment.meetingMode === 'virtual' ? 'Virtual' : 'In-Person'}
          </p>
          {appointment.notes && (
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Student note: {appointment.notes}
            </p>
          )}
        </div>
        <StatusText status={appointment.status} />
      </div>

      {!lockedTerminal && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
            className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
          >
            <option value="scheduled">Scheduled</option>
            <option value="rescheduled">Rescheduled</option>
            <option value="completed">Completed</option>
            <option value="no_show">No Show</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Session check-in or follow-up note"
            className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void onSave(status, note)}
            className="px-3.5 py-2 text-xs font-semibold bg-blue-800 text-white rounded-lg disabled:opacity-60 whitespace-nowrap"
          >
            {busy ? 'Updating...' : 'Update Session'}
          </button>
        </div>
      )}
    </div>
  );
}

function DeptScheduleForm({
  schedule,
  busy,
  onSave,
}: {
  schedule: Omit<ClearanceSchedule, 'updatedByUid' | 'updatedAt'>;
  busy: boolean;
  onSave: (next: Omit<ClearanceSchedule, 'updatedByUid' | 'updatedAt'>) => Promise<void>;
}) {
  const [location, setLocation] = useState(schedule.location);
  const [startHour, setStartHour] = useState(schedule.startHour);
  const [endHour, setEndHour] = useState(schedule.endHour);
  const [slotMinutes, setSlotMinutes] = useState(schedule.slotMinutes);
  const [allowVirtual, setAllowVirtual] = useState(schedule.allowVirtual);
  const [weekdaysOnly, setWeekdaysOnly] = useState(schedule.weekdaysOnly);
  const [enabled, setEnabled] = useState(schedule.enabled);

  useEffect(() => {
    setLocation(schedule.location);
    setStartHour(schedule.startHour);
    setEndHour(schedule.endHour);
    setSlotMinutes(schedule.slotMinutes);
    setAllowVirtual(schedule.allowVirtual);
    setWeekdaysOnly(schedule.weekdaysOnly);
    setEnabled(schedule.enabled);
  }, [schedule]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({
          ...schedule,
          location,
          startHour,
          endHour: Math.max(startHour + 1, endHour),
          slotMinutes,
          allowVirtual,
          weekdaysOnly,
          enabled,
        });
      }}
      className="space-y-4 text-xs"
    >
      <div>
        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
          Office Room / Desk Location
        </label>
        <input
          type="text"
          required
          minLength={3}
          maxLength={FIELD_LIMITS.appointmentLocation.max}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        />
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Opens
          </label>
          <select
            value={startHour}
            onChange={(e) => {
              const nextStart = Number(e.target.value);
              setStartHour(nextStart);
              if (endHour <= nextStart) setEndHour(Math.min(20, nextStart + 1));
            }}
            className="w-full px-2.5 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
          >
            {[7, 8, 9, 10, 11, 12, 13].map((h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, '0')}:00
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Closes
          </label>
          <select
            value={endHour}
            onChange={(e) => setEndHour(Number(e.target.value))}
            className="w-full px-2.5 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
          >
            {[12, 13, 14, 15, 16, 17, 18, 19, 20]
              .filter((h) => h > startHour)
              .map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Slot Length
          </label>
          <select
            value={slotMinutes}
            onChange={(e) => setSlotMinutes(Number(e.target.value))}
            className="w-full px-2.5 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
          >
            {[15, 30, 45, 60].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2 pt-1">
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={allowVirtual}
            onChange={(e) => setAllowVirtual(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>Allow virtual video clearance sessions</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={weekdaysOnly}
            onChange={(e) => setWeekdaysOnly(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>Weekdays only (Monday – Friday)</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>Accept automated student bookings</span>
        </label>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full py-2.5 px-4 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg disabled:opacity-60 whitespace-nowrap"
      >
        {busy ? 'Saving Schedule...' : 'Save Office Availability'}
      </button>
    </form>
  );
}

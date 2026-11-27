import {
  ClearanceAppointment,
  ClearanceSchedule,
  ClearanceSlotLock,
} from '../types/campus';

// Strictly in-memory token cache (never persisted to localStorage or sessionStorage)
let cachedCalendarAccessToken: string | null = null;
let cachedCalendarEmail: string | null = null;

export function setInMemoryCalendarToken(token: string | null, email?: string | null) {
  cachedCalendarAccessToken = token;
  if (email !== undefined) {
    cachedCalendarEmail = email;
  }
  if (!token) {
    cachedCalendarEmail = null;
  }
}

export function getInMemoryCalendarToken(): string | null {
  return cachedCalendarAccessToken;
}

export function getInMemoryCalendarEmail(): string | null {
  return cachedCalendarEmail;
}

export function clearInMemoryCalendarToken() {
  cachedCalendarAccessToken = null;
  cachedCalendarEmail = null;
}

export class CalendarAuthError extends Error {
  constructor(message = 'Google Calendar authorization expired. Please reconnect Google Calendar.') {
    super(message);
    this.name = 'CalendarAuthError';
  }
}

export interface CalendarBusyEvent {
  id: string;
  summary: string;
  startMs: number;
  endMs: number;
  startIso: string;
  endIso: string;
  htmlLink?: string;
}

export interface GeneratedClearanceSlot {
  slotLockId: string;
  dateStr: string;
  dayLabel: string;
  startMs: number;
  endMs: number;
  startIso: string;
  endIso: string;
  timeLabel: string;
  hour: number;
  status: 'available' | 'taken' | 'self_conflict' | 'calendar_conflict';
  conflictReason?: string;
}

export type TimeWindowPreference = 'all' | 'morning' | 'afternoon';

interface GoogleCalendarApiEvent {
  id?: string;
  summary?: string;
  status?: string;
  transparency?: string;
  htmlLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

function parseGoogleEventRange(ev: GoogleCalendarApiEvent): {
  startMs: number;
  endMs: number;
  startIso: string;
  endIso: string;
} | null {
  const startRaw = ev.start?.dateTime || ev.start?.date;
  const endRaw = ev.end?.dateTime || ev.end?.date;
  if (!startRaw || !endRaw) return null;

  // All-day events have YYYY-MM-DD (treat transparent/all-day gracefully: skip transparent events)
  if (ev.transparency === 'transparent') return null;

  const startMs = ev.start?.dateTime
    ? Date.parse(startRaw)
    : new Date(`${startRaw}T00:00:00`).getTime();
  const endMs = ev.end?.dateTime
    ? Date.parse(endRaw)
    : new Date(`${endRaw}T00:00:00`).getTime();

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return null;
  }

  return {
    startMs,
    endMs,
    startIso: new Date(startMs).toISOString(),
    endIso: new Date(endMs).toISOString(),
  };
}

export async function fetchGoogleCalendarEvents(
  accessToken: string,
  timeMinIso: string,
  timeMaxIso: string
): Promise<CalendarBusyEvent[]> {
  const params = new URLSearchParams({
    timeMin: timeMinIso,
    timeMax: timeMaxIso,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (res.status === 401 || res.status === 403) {
    clearInMemoryCalendarToken();
    throw new CalendarAuthError();
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Unable to read Google Calendar events (${res.status}). ${errText}`.trim());
  }

  const data = (await res.json()) as { items?: GoogleCalendarApiEvent[] };
  const items = data.items || [];

  const events: CalendarBusyEvent[] = [];
  for (const item of items) {
    if (item.status === 'cancelled') continue;
    const range = parseGoogleEventRange(item);
    if (!range) continue;
    events.push({
      id: item.id || `${range.startMs}`,
      summary: item.summary || 'Busy Calendar Event',
      startMs: range.startMs,
      endMs: range.endMs,
      startIso: range.startIso,
      endIso: range.endIso,
      htmlLink: item.htmlLink,
    });
  }
  return events;
}

export interface CreateCalendarEventPayload {
  summary: string;
  location: string;
  description: string;
  startIso: string;
  endIso: string;
}

export async function createGoogleCalendarEvent(
  accessToken: string,
  payload: CreateCalendarEventPayload
): Promise<{ id: string; htmlLink: string }> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: payload.summary,
        location: payload.location,
        description: payload.description,
        start: {
          dateTime: payload.startIso,
          timeZone,
        },
        end: {
          dateTime: payload.endIso,
          timeZone,
        },
        reminders: {
          useDefault: false,
          overrides: [
            { method: 'popup', minutes: 30 },
            { method: 'email', minutes: 60 },
          ],
        },
      }),
    }
  );

  if (res.status === 401 || res.status === 403) {
    clearInMemoryCalendarToken();
    throw new CalendarAuthError();
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Unable to add event to Google Calendar (${res.status}). ${errText}`.trim());
  }

  const created = (await res.json()) as { id?: string; htmlLink?: string };
  if (!created.id) {
    throw new Error('Google Calendar did not return an event ID.');
  }
  return {
    id: created.id,
    htmlLink: created.htmlLink || '',
  };
}

export async function updateGoogleCalendarEvent(
  accessToken: string,
  eventId: string,
  payload: Partial<CreateCalendarEventPayload>
): Promise<{ id: string; htmlLink: string }> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const body: Record<string, unknown> = {};
  if (payload.summary !== undefined) body.summary = payload.summary;
  if (payload.location !== undefined) body.location = payload.location;
  if (payload.description !== undefined) body.description = payload.description;
  if (payload.startIso !== undefined) {
    body.start = { dateTime: payload.startIso, timeZone };
  }
  if (payload.endIso !== undefined) {
    body.end = { dateTime: payload.endIso, timeZone };
  }

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );

  if (res.status === 401 || res.status === 403) {
    clearInMemoryCalendarToken();
    throw new CalendarAuthError();
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Unable to update Google Calendar event (${res.status}). ${errText}`.trim());
  }

  const updated = (await res.json()) as { id?: string; htmlLink?: string };
  return {
    id: updated.id || eventId,
    htmlLink: updated.htmlLink || '',
  };
}

export async function deleteGoogleCalendarEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (res.status === 404 || res.status === 410) {
    return;
  }

  if (res.status === 401 || res.status === 403) {
    clearInMemoryCalendarToken();
    throw new CalendarAuthError();
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Unable to remove Google Calendar event (${res.status}). ${errText}`.trim());
  }
}

export function formatLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatSlotTimeLabel(start: Date, end: Date): string {
  const fmt = (d: Date) =>
    d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  return `${fmt(start)} – ${fmt(end)}`;
}

export function generateClearanceSlots(params: {
  schedule: Omit<ClearanceSchedule, 'updatedByUid' | 'updatedAt'>;
  daysAhead: number;
  slotLocks: ClearanceSlotLock[];
  myAppointments: ClearanceAppointment[];
  calendarEvents: CalendarBusyEvent[];
  ignoreAppointmentId?: string;
}): GeneratedClearanceSlot[] {
  const {
    schedule,
    daysAhead,
    slotLocks,
    myAppointments,
    calendarEvents,
    ignoreAppointmentId,
  } = params;

  if (!schedule.enabled) return [];

  const lockSet = new Set(
    slotLocks
      .filter((l) => l.officeKey === schedule.officeKey && l.appointmentId !== ignoreAppointmentId)
      .map((l) => l.id)
  );

  const activeSelfAppts = myAppointments.filter(
    (a) =>
      a.id !== ignoreAppointmentId &&
      (a.status === 'scheduled' || a.status === 'rescheduled')
  );

  const slots: GeneratedClearanceSlot[] = [];
  const nowPlusBufferMs = Date.now() + 15 * 60_000;
  const baseToday = new Date();

  for (let offset = 0; offset < daysAhead; offset++) {
    const day = new Date(
      baseToday.getFullYear(),
      baseToday.getMonth(),
      baseToday.getDate() + offset
    );
    const weekday = day.getDay();
    if (schedule.weekdaysOnly && (weekday === 0 || weekday === 6)) {
      continue;
    }

    const dateStr = formatLocalDateStr(day);
    const compactDate = dateStr.replace(/-/g, '');
    const dayLabel = day.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

    const totalStartMinutes = schedule.startHour * 60;
    const totalEndMinutes = schedule.endHour * 60;
    const step = schedule.slotMinutes;

    for (let m = totalStartMinutes; m + step <= totalEndMinutes; m += step) {
      const hour = Math.floor(m / 60);
      const min = m % 60;
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, min, 0, 0);
      const end = new Date(start.getTime() + step * 60_000);
      const startMs = start.getTime();
      const endMs = end.getTime();

      if (startMs <= nowPlusBufferMs) {
        continue;
      }

      const hhmm = `${String(hour).padStart(2, '0')}${String(min).padStart(2, '0')}`;
      const slotLockId = `${schedule.officeKey}_${compactDate}_${hhmm}`;

      let status: GeneratedClearanceSlot['status'] = 'available';
      let conflictReason: string | undefined;

      if (lockSet.has(slotLockId)) {
        status = 'taken';
        conflictReason = 'Reserved by another student';
      } else {
        const selfOverlap = activeSelfAppts.find((appt) => {
          const aStart = Date.parse(appt.startIso);
          const aEnd = Date.parse(appt.endIso);
          return !Number.isNaN(aStart) && !Number.isNaN(aEnd) && aStart < endMs && aEnd > startMs;
        });

        if (selfOverlap) {
          status = 'self_conflict';
          conflictReason = `Overlaps your ${selfOverlap.officeLabel} session (${selfOverlap.timeLabel})`;
        } else {
          const calOverlap = calendarEvents.find(
            (ev) => ev.startMs < endMs && ev.endMs > startMs
          );
          if (calOverlap) {
            status = 'calendar_conflict';
            conflictReason = `Google Calendar conflict: ${calOverlap.summary}`;
          }
        }
      }

      slots.push({
        slotLockId,
        dateStr,
        dayLabel,
        startMs,
        endMs,
        startIso: start.toISOString(),
        endIso: end.toISOString(),
        timeLabel: formatSlotTimeLabel(start, end),
        hour,
        status,
        conflictReason,
      });
    }
  }

  return slots;
}

export function pickEarliestAvailableSlot(
  slots: GeneratedClearanceSlot[],
  preference: TimeWindowPreference
): GeneratedClearanceSlot | null {
  const available = slots.filter((s) => s.status === 'available');
  if (available.length === 0) return null;

  if (preference === 'morning') {
    return available.find((s) => s.hour < 12) || null;
  }
  if (preference === 'afternoon') {
    return available.find((s) => s.hour >= 12) || null;
  }
  return available[0];
}

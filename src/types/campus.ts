export type UserRole = 'student' | 'staff' | 'department' | 'admin';

export type ComplaintPriority = 'low' | 'medium' | 'high' | 'urgent';
export type ComplaintStatus = 'submitted' | 'in_review' | 'assigned' | 'resolved' | 'closed';

export type ProblemUrgency = 'low' | 'medium' | 'high' | 'critical';
export type ProblemStatus = 'reported' | 'dispatched' | 'in_progress' | 'fixed' | 'closed';

export type ClearanceOfficeStatus = 'pending' | 'approved' | 'hold';
export type ClearanceOverallStatus = 'pending' | 'in_progress' | 'approved' | 'rejected';
export type ClearanceOfficeKey = 'library' | 'finance' | 'housing' | 'academic' | 'lab';
export type AppointmentStatus = 'scheduled' | 'rescheduled' | 'completed' | 'cancelled' | 'no_show';
export type AppointmentMeetingMode = 'in_person' | 'virtual';

export type DocumentDeliveryMethod = 'digital_pdf' | 'registrar_pickup';
export type DocumentRequestStatus = 'requested' | 'processing' | 'ready' | 'collected' | 'rejected';

export type LostFoundType = 'lost' | 'found';
export type LostFoundStatus = 'open' | 'claim_pending' | 'claimed' | 'closed';

export type AnnouncementCategory = 'academic' | 'facilities' | 'registrar' | 'safety' | 'events';
export type AnnouncementPriority = 'normal' | 'important' | 'urgent';
export type AnnouncementAudience = 'all' | 'students' | 'staff';

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  studentId: string;
  department: string;
  program?: string;
  phone?: string;
  residence?: string;
  role: UserRole;
  notifyEmail: boolean;
  notifySms: boolean;
  highContrast?: boolean;
  screenReaderOptimized?: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface StaffRoleRecord {
  uid: string;
  role: 'staff' | 'department';
  department: string;
  assignedBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AdminInvite {
  id: string;
  inviteCode: string;
  email: string;
  department: string;
  invitedByUid: string;
  invitedByName: string;
  status: 'pending' | 'accepted' | 'revoked';
  acceptedByUid?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Complaint {
  id: string;
  uid: string;
  referenceCode: string;
  studentName: string;
  studentId: string;
  department: string;
  category: string;
  subject: string;
  description: string;
  desiredResolution?: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  assignedTo?: string;
  resolutionNote?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface CampusProblem {
  id: string;
  uid: string;
  referenceCode: string;
  reporterName: string;
  building: string;
  locationDetail: string;
  category: string;
  urgency: ProblemUrgency;
  title: string;
  description: string;
  status: ProblemStatus;
  assignedStaff?: string;
  staffNote?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ClearanceRequest {
  id: string;
  uid: string;
  referenceCode: string;
  studentName: string;
  studentId: string;
  department: string;
  graduationTerm: string;
  reason: string;
  status: ClearanceOverallStatus;
  libraryStatus: ClearanceOfficeStatus;
  libraryNote?: string;
  financeStatus: ClearanceOfficeStatus;
  financeNote?: string;
  housingStatus: ClearanceOfficeStatus;
  housingNote?: string;
  academicStatus: ClearanceOfficeStatus;
  academicNote?: string;
  labStatus: ClearanceOfficeStatus;
  labNote?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ClearanceSchedule {
  id: string;
  officeKey: ClearanceOfficeKey;
  officeLabel: string;
  location: string;
  startHour: number;
  endHour: number;
  slotMinutes: number;
  allowVirtual: boolean;
  weekdaysOnly: boolean;
  enabled: boolean;
  updatedByUid: string;
  updatedAt: unknown;
}

export interface ClearanceSlotLock {
  id: string;
  officeKey: ClearanceOfficeKey;
  dateStr: string;
  startIso: string;
  bookedByUid: string;
  appointmentId: string;
  createdAt: unknown;
}

export interface ClearanceAppointment {
  id: string;
  uid: string;
  referenceCode: string;
  slotLockId: string;
  clearanceRequestId?: string;
  clearanceRefCode?: string;
  studentName: string;
  studentId: string;
  studentEmail: string;
  department: string;
  officeKey: ClearanceOfficeKey;
  officeLabel: string;
  dateStr: string;
  startIso: string;
  endIso: string;
  timeLabel: string;
  location: string;
  meetingMode: AppointmentMeetingMode;
  notes?: string;
  status: AppointmentStatus;
  calendarSynced: boolean;
  calendarEventId?: string;
  calendarEventLink?: string;
  officerNote?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface DocumentRequest {
  id: string;
  uid: string;
  referenceCode: string;
  studentName: string;
  studentId: string;
  documentType: string;
  copies: number;
  deliveryMethod: DocumentDeliveryMethod;
  purpose: string;
  status: DocumentRequestStatus;
  staffNote?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface LostFoundItem {
  id: string;
  uid: string;
  itemType: LostFoundType;
  reporterName: string;
  title: string;
  category: string;
  location: string;
  dateOccurred: string;
  description: string;
  contactHint: string;
  imageUrl?: string;
  status: LostFoundStatus;
  claimedByUid?: string;
  claimedByName?: string;
  claimNote?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Announcement {
  id: string;
  authorUid: string;
  authorName: string;
  title: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  summary: string;
  body: string;
  targetAudience: AnnouncementAudience;
  published: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export type FaqCategory =
  | 'clearance'
  | 'documents'
  | 'complaints'
  | 'facilities'
  | 'campus_life'
  | 'account';

export interface FaqTopic {
  id: string;
  authorUid: string;
  question: string;
  answer: string;
  category: FaqCategory;
  actionLabel?: string;
  actionPath?: string;
  displayOrder: number;
  published: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export type FeedbackServiceType =
  | 'clearance'
  | 'document_request'
  | 'complaint_resolution'
  | 'campus_problem'
  | 'lost_found';

export interface ServiceFeedback {
  id: string;
  uid: string;
  studentName: string;
  studentId: string;
  department: string;
  serviceType: FeedbackServiceType;
  referenceCode?: string;
  rating: number;
  comment: string;
  wouldRecommend: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export const FEEDBACK_SERVICE_LABELS: Record<FeedbackServiceType, string> = {
  clearance: 'Clearance Workflow',
  document_request: 'Document Requests',
  complaint_resolution: 'Complaints & Tracking',
  campus_problem: 'Campus Problem Reports',
  lost_found: 'Lost & Found',
};

export type NotificationCategory = 'clearance' | 'document' | 'complaint';

export interface CampusNotification {
  id: string;
  recipientUid: string;
  createdByUid: string;
  category: NotificationCategory;
  entityId: string;
  referenceCode: string;
  title: string;
  message: string;
  status: string;
  linkPath: string;
  read: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface LiveAlert {
  id: string;
  dedupeKey: string;
  category: NotificationCategory;
  referenceCode: string;
  title: string;
  message: string;
  status: string;
  linkPath: string;
  timestamp: number;
}

export const CAMPUS_DEPARTMENTS = [
  'Computer Science & Engineering',
  'Business & Economics',
  'Natural & Applied Sciences',
  'Humanities & Social Sciences',
  'Architecture & Design',
  'Registrar & Academic Records',
  'Bursar & Student Finance',
  'Library & Information Services',
  'Student Housing & Residence Life',
  'Campus Facilities & Maintenance',
  'IT & Network Services',
  'Student Affairs & Welfare',
] as const;

export const CAMPUS_BUILDINGS = [
  'Northgate Library',
  'University Student Union',
  'Science & Engineering Hall',
  'Humanities Hall',
  'Main Lecture Complex',
  'Oakwood Residence Hall',
  'Cedar Courtyard Suites',
  'Athletic & Wellness Center',
  'Administration & Registrar Building',
  'Campus Quadrangle & Grounds',
] as const;

export const PROBLEM_CATEGORIES = [
  'Electrical & Lighting',
  'Plumbing & Water',
  'HVAC & Climate',
  'Wi-Fi & Campus IT',
  'Structural & Furniture',
  'Safety & Access Control',
  'Sanitation & Grounds',
] as const;

export const COMPLAINT_CATEGORIES = [
  'Academic Grading & Assessment',
  'Administrative Delay',
  'Billing & Fee Dispute',
  'Housing & Residence Issue',
  'Library or Lab Access',
  'Staff or Service Conduct',
  'Accessibility & Accommodations',
] as const;

export const DOCUMENT_TYPES = [
  'Official Academic Transcript',
  'Enrollment Verification Letter',
  'Bona Fide Student Certificate',
  'Tuition & Fee Statement',
  'Degree Audit Summary',
  'Character & Conduct Certificate',
] as const;

export const LOST_FOUND_CATEGORIES = [
  'Electronics & Devices',
  'ID Cards & Keys',
  'Bags & Backpacks',
  'Books & Notebooks',
  'Eyewear & Accessories',
  'Water Bottles & Apparel',
  'Other Personal Items',
] as const;

export const CLEARANCE_OFFICES = [
  { key: 'library', label: 'University Library', statusField: 'libraryStatus', noteField: 'libraryNote', departmentMatch: 'Library & Information Services' },
  { key: 'finance', label: 'Bursar & Finance', statusField: 'financeStatus', noteField: 'financeNote', departmentMatch: 'Bursar & Student Finance' },
  { key: 'housing', label: 'Student Housing', statusField: 'housingStatus', noteField: 'housingNote', departmentMatch: 'Student Housing & Residence Life' },
  { key: 'academic', label: 'Academic Department', statusField: 'academicStatus', noteField: 'academicNote', departmentMatch: 'Registrar & Academic Records' },
  { key: 'lab', label: 'Labs & Equipment', statusField: 'labStatus', noteField: 'labNote', departmentMatch: 'Natural & Applied Sciences' },
] as const;

export const DEFAULT_CLEARANCE_SCHEDULES: Record<
  ClearanceOfficeKey,
  Omit<ClearanceSchedule, 'updatedByUid' | 'updatedAt'>
> = {
  library: {
    id: 'library',
    officeKey: 'library',
    officeLabel: 'University Library',
    location: 'Northgate Library · Circulation & Clearance Desk 2',
    startHour: 9,
    endHour: 16,
    slotMinutes: 30,
    allowVirtual: true,
    weekdaysOnly: true,
    enabled: true,
  },
  finance: {
    id: 'finance',
    officeKey: 'finance',
    officeLabel: 'Bursar & Finance',
    location: 'Admin & Registrar Building · Room 112 (Bursar Window)',
    startHour: 9,
    endHour: 16,
    slotMinutes: 30,
    allowVirtual: true,
    weekdaysOnly: true,
    enabled: true,
  },
  housing: {
    id: 'housing',
    officeKey: 'housing',
    officeLabel: 'Student Housing',
    location: 'University Student Union · Residence Life Suite 204',
    startHour: 9,
    endHour: 16,
    slotMinutes: 30,
    allowVirtual: false,
    weekdaysOnly: true,
    enabled: true,
  },
  academic: {
    id: 'academic',
    officeKey: 'academic',
    officeLabel: 'Academic Department',
    location: 'Admin & Registrar Building · Room 104 (Academic Records)',
    startHour: 9,
    endHour: 17,
    slotMinutes: 30,
    allowVirtual: true,
    weekdaysOnly: true,
    enabled: true,
  },
  lab: {
    id: 'lab',
    officeKey: 'lab',
    officeLabel: 'Labs & Equipment',
    location: 'Science & Engineering Hall · Equipment Return Bay 108',
    startHour: 10,
    endHour: 16,
    slotMinutes: 30,
    allowVirtual: false,
    weekdaysOnly: true,
    enabled: true,
  },
};

export const FIELD_LIMITS = {
  fullName: { min: 2, max: 120 },
  studentId: { min: 2, max: 40 },
  department: { min: 2, max: 80 },
  program: { min: 0, max: 100 },
  phone: { min: 0, max: 32 },
  residence: { min: 0, max: 80 },
  subject: { min: 4, max: 160 },
  complaintDesc: { min: 10, max: 3000 },
  desiredResolution: { min: 0, max: 1000 },
  problemTitle: { min: 4, max: 160 },
  problemDesc: { min: 10, max: 2000 },
  locationDetail: { min: 2, max: 120 },
  purpose: { min: 3, max: 500 },
  itemTitle: { min: 3, max: 120 },
  itemDesc: { min: 5, max: 1500 },
  contactHint: { min: 2, max: 160 },
  itemImageUrl: { min: 0, max: 300 },
  note: { min: 0, max: 500 },
  staffNote: { min: 0, max: 1500 },
  announcementTitle: { min: 4, max: 160 },
  announcementSummary: { min: 10, max: 400 },
  announcementBody: { min: 10, max: 4000 },
  faqQuestion: { min: 6, max: 200 },
  faqAnswer: { min: 10, max: 2000 },
  faqActionLabel: { min: 0, max: 60 },
  faqActionPath: { min: 0, max: 120 },
  feedbackComment: { min: 0, max: 1000 },
  feedbackRefCode: { min: 0, max: 32 },
  appointmentLocation: { min: 3, max: 160 },
  appointmentNotes: { min: 0, max: 500 },
} as const;

export function generateReferenceCode(prefix: string): string {
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  const timePart = Date.now().toString().slice(-4);
  return `${prefix}-${timePart}${randomPart}`;
}

export function formatTimestamp(value: unknown): string {
  if (!value) return 'Pending';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const d = (value as { toDate: () => Date }).toDate();
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  if (value instanceof Date) {
    return value.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  return String(value);
}

export function formatDateTime(value: unknown): string {
  if (!value) return 'Just now';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const d = (value as { toDate: () => Date }).toDate();
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  return String(value);
}

function getTimestampMillis(value: unknown): number {
  if (!value) return Date.now();
  if (typeof value === 'object' && value !== null && 'toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function sortByCreatedDesc<T extends { createdAt?: unknown }>(items: T[]): T[] {
  return [...items].sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
}


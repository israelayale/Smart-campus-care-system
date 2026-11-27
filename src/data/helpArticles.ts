export interface HelpArticle {
  id: string;
  title: string;
  topic: string;
  summary: string;
  keywords: string[];
  steps: string[];
  contactOffice: string;
  actionLabel: string;
  actionPath: string;
}

export const PORTAL_HELP_ARTICLES: HelpArticle[] = [
  {
    id: 'help-clearance-workflow',
    title: 'How Five-Office Graduation & Transfer Clearance Works',
    topic: 'Clearance',
    summary:
      'Learn how clearance routes through Library, Bursar, Housing, Academic Department, and Labs, and how holds are resolved.',
    keywords: [
      'clearance',
      'graduation',
      'transfer',
      'library',
      'bursar',
      'finance',
      'housing',
      'lab',
      'hold',
      'sign-off',
      'approve',
    ],
    steps: [
      'Open Clearance Request from the sidebar or Student Dashboard and confirm your student ID, department, graduation term, and clearance reason.',
      'Once submitted, your request enters pending review across all five university offices simultaneously: University Library, Bursar & Finance, Student Housing, Academic Department, and Labs & Equipment.',
      'Track individual office approvals and officer notes in real time on the Clearance Progress page.',
      'If any office places a hold, review the officer note for required items (such as an unreturned book or lab key) and resolve it directly with that office so they can update your status to Approved.',
    ],
    contactOffice: 'Registrar & Academic Records · Admin Building Room 104',
    actionLabel: 'Open Clearance Progress',
    actionPath: '/clearance/progress',
  },
  {
    id: 'help-clearance-appointments',
    title: 'Automated Clearance Session Booking & Google Calendar Sync',
    topic: 'Clearance Sessions',
    summary:
      'Automatically find conflict-free departmental clearance slots matched against your Google Calendar and sync reminders.',
    keywords: [
      'appointment',
      'booking',
      'schedule',
      'calendar',
      'google calendar',
      'session',
      'reschedule',
      'slot',
      'clearance session',
    ],
    steps: [
      'Open Clearance Sessions from the sidebar or directly from any pending office row on Clearance Progress.',
      'Click Connect Google Calendar to allow conflict scanning against your existing classes and meetings.',
      'Choose your preferred time window (Morning, Afternoon, or Any Time) and click Auto-Book This Slot to reserve the earliest conflict-free time.',
      'Your appointment is reserved exclusively for you and synced with Google Calendar reminders; you can reschedule or cancel anytime from the My Clearance Sessions ledger.',
    ],
    contactOffice: 'Registrar & Departmental Clearance Desks',
    actionLabel: 'Open Clearance Sessions',
    actionPath: '/clearance/appointments',
  },
  {
    id: 'help-document-orders',
    title: 'Ordering Official Transcripts & Enrollment Verification Letters',
    topic: 'Documents',
    summary:
      'Understand processing timelines, digital PDF delivery vs. registrar pickup, and copy limits for official records.',
    keywords: [
      'document',
      'transcript',
      'enrollment',
      'verification',
      'certificate',
      'degree audit',
      'fee statement',
      'pdf',
      'pickup',
      'registrar',
    ],
    steps: [
      'Navigate to Document Request and select the document type (Official Academic Transcript, Enrollment Verification Letter, Bona Fide Certificate, Tuition Statement, or Degree Audit).',
      'Choose between Digital PDF delivery or Registrar Window Pickup and specify between 1 and 10 copies along with the purpose.',
      'Monitor your request lifecycle in the Document Request history table: Requested → Processing → Ready → Collected.',
      'You will receive a real-time Status Alert as soon as Registrar staff mark your document Ready or attach pickup instructions.',
    ],
    contactOffice: 'Office of the University Registrar · Service Counter B',
    actionLabel: 'Go to Document Request',
    actionPath: '/documents',
  },
  {
    id: 'help-complaint-tracking',
    title: 'Submitting & Tracking Formal Student Complaints',
    topic: 'Complaints',
    summary:
      'How formal academic, billing, housing, or conduct complaints are assigned to department officers and tracked.',
    keywords: [
      'complaint',
      'grievance',
      'grading',
      'billing',
      'appeal',
      'department',
      'withdraw',
      'follow-up',
      'reference code',
      'cmp',
    ],
    steps: [
      'Use Submit Complaint to route your concern directly to the responsible academic or administrative department with a clear subject and desired resolution.',
      'Save your generated reference code (CMP-...) to follow progress in My Complaints & Tracking.',
      'While a complaint is still in Submitted status, you can append a follow-up note or withdraw and close it from the detail panel.',
      'When a department officer updates the stage (In Review, Assigned, Resolved, or Closed), an instant notification appears in your Alerts inbox.',
    ],
    contactOffice: 'Student Affairs & Ombuds Desk · Student Union 210',
    actionLabel: 'View My Complaints',
    actionPath: '/complaints',
  },
  {
    id: 'help-campus-problems',
    title: 'Reporting Facilities, Wi-Fi & Campus Safety Issues',
    topic: 'Campus Maintenance',
    summary:
      'Report broken equipment, HVAC outages, network dead zones, or access hazards for fast staff dispatch.',
    keywords: [
      'problem',
      'maintenance',
      'wifi',
      'wi-fi',
      'network',
      'electrical',
      'plumbing',
      'hvac',
      'safety',
      'repair',
      'building',
      'prb',
    ],
    steps: [
      'Open Report Campus Problem and choose the affected building, room or floor detail, category, and urgency level.',
      'For active safety or access control hazards, select High or Critical urgency so Campus Staff see it at the top of their dispatch queue.',
      'Track technician dispatch stages (Reported → Dispatched → In Progress → Fixed) inside My Complaints & Tracking under the Campus Problems tab.',
    ],
    contactOffice: 'Campus Facilities & IT Dispatch · Operations Annex',
    actionLabel: 'Report Campus Problem',
    actionPath: '/report-problem',
  },
  {
    id: 'help-lost-and-found',
    title: 'Posting & Claiming Items on the Lost & Found Board',
    topic: 'Lost & Found',
    summary:
      'How to post misplaced or found campus items, submit ownership claims, and complete staff verification.',
    keywords: [
      'lost',
      'found',
      'id card',
      'keys',
      'laptop',
      'backpack',
      'claim',
      'security desk',
    ],
    steps: [
      'Open Lost & Found and filter by Lost or Found items across campus buildings and dates.',
      'If you spot your item, select Claim Item and provide a brief verification note describing unique markings or contents.',
      'Once your claim is pending, bring your student ID to the designated campus desk listed in the contact hint to finalize handover.',
    ],
    contactOffice: 'Campus Safety & Security Desk · Main Quad Gatehouse',
    actionLabel: 'Browse Lost & Found',
    actionPath: '/lost-found',
  },
  {
    id: 'help-alerts-profile',
    title: 'Managing Real-Time Status Alerts & Profile Settings',
    topic: 'Account & Alerts',
    summary:
      'Configure your department, residence hall, notification preferences, and light or dark portal appearance.',
    keywords: [
      'alert',
      'notification',
      'bell',
      'email',
      'sms',
      'profile',
      'settings',
      'dark mode',
      'theme',
      'student id',
      'password',
    ],
    steps: [
      'Click the Alerts button in the top navigation bar at any time to review unread status updates for clearances, documents, and complaints.',
      'Visit Profile & Settings to update your full name, student ID, academic department, phone number, or residence hall.',
      'Toggle email and SMS status alert preferences or switch between light and dark display themes from Profile & Settings.',
    ],
    contactOffice: 'IT & Network Services Helpdesk · Library Lower Level',
    actionLabel: 'Open Profile & Settings',
    actionPath: '/settings',
  },
];

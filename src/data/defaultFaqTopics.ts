import { FaqCategory, FaqTopic } from '../types/campus';

export const FAQ_CATEGORY_LABELS: Record<FaqCategory, string> = {
  clearance: 'Clearance',
  documents: 'Documents',
  complaints: 'Complaints',
  facilities: 'Facilities',
  campus_life: 'Campus Life',
  account: 'Account & Alerts',
};

export const FAQ_CATEGORY_OPTIONS: { value: FaqCategory; label: string }[] = [
  { value: 'clearance', label: 'Clearance' },
  { value: 'documents', label: 'Documents' },
  { value: 'complaints', label: 'Complaints' },
  { value: 'facilities', label: 'Facilities' },
  { value: 'campus_life', label: 'Campus Life' },
  { value: 'account', label: 'Account & Alerts' },
];

export type SeedFaqTopicInput = Omit<FaqTopic, 'authorUid' | 'createdAt' | 'updatedAt'>;

export const DEFAULT_FAQ_TOPICS: SeedFaqTopicInput[] = [
  {
    id: 'faq_clearance_hold_resolution',
    question: 'Why is one of my five clearance offices marked "On Hold" and how do I clear it?',
    answer:
      'An "On Hold" status means that specific unit (Library, Bursar, Housing, Academic Department, or Labs) has an open obligation such as unreturned books, a pending balance, or missing lab equipment. Open Clearance Progress to read the officer note attached to that office, settle the item directly with the unit, and your sign-off updates automatically once verified.',
    category: 'clearance',
    actionLabel: 'Check Clearance Progress',
    actionPath: '/clearance/progress',
    displayOrder: 1,
    published: true,
  },
  {
    id: 'faq_document_turnaround',
    question: 'How long do official transcripts and enrollment letters take to process?',
    answer:
      'Digital PDF documents (Enrollment Verification Letters and Bona Fide Certificates) typically transition to "Ready" within 1–2 business days. Official Academic Transcripts and stamped Registrar Pickup copies take 3–5 business days. You will receive an automatic alert in your dashboard and notification bell as soon as your status changes to Ready.',
    category: 'documents',
    actionLabel: 'View Document Requests',
    actionPath: '/documents',
    displayOrder: 2,
    published: true,
  },
  {
    id: 'faq_complaint_tracking_withdrawal',
    question: 'How can I track a submitted complaint or withdraw an issue resolved offline?',
    answer:
      'Every complaint receives a unique reference code (for example CMP-4821ABCD) that updates in real time as officers move your ticket from Submitted to In Review, Assigned, and Resolved. If the issue is resolved independently before review begins, open My Complaints & Tracking to view remarks or manage eligible open tickets.',
    category: 'complaints',
    actionLabel: 'Open My Complaints',
    actionPath: '/complaints',
    displayOrder: 3,
    published: true,
  },
  {
    id: 'faq_facilities_urgent_reporting',
    question: 'Should I use Report Campus Problem or Submit Complaint for Wi-Fi, HVAC, or safety hazards?',
    answer:
      'Use Report Campus Problem for physical infrastructure, residence hall maintenance, classroom equipment, lighting, plumbing, or campus Wi-Fi outages so Facilities & IT crews can dispatch a technician directly to the building and room. Reserve Submit Complaint for academic grading, billing disputes, or administrative service issues.',
    category: 'facilities',
    actionLabel: 'Report Campus Problem',
    actionPath: '/report-problem',
    displayOrder: 4,
    published: true,
  },
  {
    id: 'faq_lost_found_claim_process',
    question: 'How do I claim a found ID card, laptop, or personal item listed on Lost & Found?',
    answer:
      'Open the Lost & Found board and click Claim Item on any matching listing to submit a brief verification note (such as a serial detail, case color, or sticker description). Campus Student Affairs reviews verification details before releasing the item at the Student Union Welcome Desk.',
    category: 'campus_life',
    actionLabel: 'Browse Lost & Found',
    actionPath: '/lost-found',
    displayOrder: 5,
    published: true,
  },
  {
    id: 'faq_profile_alerts_setup',
    question: 'How do real-time alerts and Student ID profile updates work?',
    answer:
      'Status updates from campus officers trigger instant toast notifications and appear in your header notification bell as well as the Status Alerts feed on your dashboard. Keep your Student ID, department, and residence up to date in Profile & Settings so requests route accurately to the right department.',
    category: 'account',
    actionLabel: 'Update Profile & Settings',
    actionPath: '/profile',
    displayOrder: 6,
    published: true,
  },
];

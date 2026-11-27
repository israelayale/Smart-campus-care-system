import { useEffect, useState } from 'react';
import { Download, Star } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  AdminInvite,
  CAMPUS_DEPARTMENTS,
  CampusProblem,
  CLEARANCE_OFFICES,
  ClearanceOfficeStatus,
  ClearanceRequest,
  Complaint,
  ComplaintStatus,
  DocumentRequest,
  DocumentRequestStatus,
  FaqCategory,
  FaqTopic,
  FEEDBACK_SERVICE_LABELS,
  FIELD_LIMITS,
  formatTimestamp,
  ProblemStatus,
  ServiceFeedback,
  StaffRoleRecord,
  UserProfile,
  UserRole,
} from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';
import { StatusText } from '../components/StatusText';
import { downloadCsv, getDateStamp } from '../utils/csvExport';
import { DEFAULT_FAQ_TOPICS, FAQ_CATEGORY_LABELS, FAQ_CATEGORY_OPTIONS } from '../data/defaultFaqTopics';

type AdminTab = 'complaints' | 'problems' | 'documents' | 'clearance' | 'faqs' | 'feedback' | 'users';

export function AdminDashboardPage() {
  const { firebaseUser, profile, authReady, isAdmin, sendStudentNotification } = useAuth();
  const [tab, setTab] = useState<AdminTab>('complaints');

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [problems, setProblems] = useState<CampusProblem[]>([]);
  const [documents, setDocuments] = useState<DocumentRequest[]>([]);
  const [clearances, setClearances] = useState<ClearanceRequest[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [adminInvites, setAdminInvites] = useState<AdminInvite[]>([]);
  const [faqs, setFaqs] = useState<FaqTopic[]>([]);
  const [feedbacks, setFeedbacks] = useState<ServiceFeedback[]>([]);
  const [staffRoles, setStaffRoles] = useState<Record<string, StaffRoleRecord>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [noticeBanner, setNoticeBanner] = useState('');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDept, setInviteDept] = useState<string>('Registrar & Academic Records');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');
  const [faqCategory, setFaqCategory] = useState<FaqCategory>('clearance');
  const [faqActionLabel, setFaqActionLabel] = useState('');
  const [faqActionPath, setFaqActionPath] = useState('');
  const [creatingFaq, setCreatingFaq] = useState(false);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin) return;

    const u1 = onSnapshot(
      query(collection(db, 'complaints'), orderBy('createdAt', 'desc')),
      (s) => setComplaints(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Complaint)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'complaints')
    );
    const u2 = onSnapshot(
      query(collection(db, 'campusProblems'), orderBy('createdAt', 'desc')),
      (s) => setProblems(s.docs.map((d) => ({ id: d.id, ...d.data() }) as CampusProblem)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'campusProblems')
    );
    const u3 = onSnapshot(
      query(collection(db, 'documentRequests'), orderBy('createdAt', 'desc')),
      (s) => setDocuments(s.docs.map((d) => ({ id: d.id, ...d.data() }) as DocumentRequest)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'documentRequests')
    );
    const u4 = onSnapshot(
      query(collection(db, 'clearanceRequests'), orderBy('createdAt', 'desc')),
      (s) => setClearances(s.docs.map((d) => ({ id: d.id, ...d.data() }) as ClearanceRequest)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'clearanceRequests')
    );
    const u5 = onSnapshot(
      query(collection(db, 'users'), orderBy('createdAt', 'desc')),
      (s) => setUsers(s.docs.map((d) => d.data() as UserProfile)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );
    const u6 = onSnapshot(
      collection(db, 'staffRoles'),
      (s) => {
        const map: Record<string, StaffRoleRecord> = {};
        s.docs.forEach((d) => {
          map[d.id] = d.data() as StaffRoleRecord;
        });
        setStaffRoles(map);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'staffRoles')
    );
    const u7 = onSnapshot(
      query(collection(db, 'adminInvites'), orderBy('createdAt', 'desc')),
      (s) => setAdminInvites(s.docs.map((d) => ({ id: d.id, ...d.data() }) as AdminInvite)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'adminInvites')
    );
    const u8 = onSnapshot(
      collection(db, 'faqTopics'),
      (s) =>
        setFaqs(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }) as FaqTopic)
            .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999))
        ),
      (err) => handleFirestoreError(err, OperationType.LIST, 'faqTopics')
    );
    const u9 = onSnapshot(
      query(collection(db, 'serviceFeedback'), orderBy('createdAt', 'desc')),
      (s) => setFeedbacks(s.docs.map((d) => ({ id: d.id, ...d.data() }) as ServiceFeedback)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'serviceFeedback')
    );

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
      u7();
      u8();
      u9();
    };
  }, [authReady, firebaseUser, isAdmin]);

  const updateComplaint = async (id: string, status: ComplaintStatus, assignedTo: string, resolutionNote: string) => {
    setSavingId(id);
    const target = complaints.find((c) => c.id === id);
    try {
      await updateDoc(doc(db, 'complaints', id), {
        status,
        assignedTo: assignedTo.slice(0, 120),
        resolutionNote: resolutionNote.slice(0, FIELD_LIMITS.staffNote.max),
        updatedAt: serverTimestamp(),
      });
      if (target) {
        await sendStudentNotification({
          recipientUid: target.uid,
          category: 'complaint',
          entityId: target.id,
          referenceCode: target.referenceCode,
          title: `Complaint ${target.referenceCode} Updated`,
          message: `Your complaint "${target.subject}" is now ${status.replace(/_/g, ' ')}.${resolutionNote ? ` Note: ${resolutionNote}` : ''}`,
          status,
          linkPath: '/complaints',
        });
      }
      setNoticeBanner('Complaint updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `complaints/${id}`);
    } finally {
      setSavingId(null);
    }
  };

  const updateProblem = async (id: string, status: ProblemStatus, assignedStaff: string, staffNote: string) => {
    setSavingId(id);
    try {
      await updateDoc(doc(db, 'campusProblems', id), {
        status,
        assignedStaff: assignedStaff.slice(0, 120),
        staffNote: staffNote.slice(0, FIELD_LIMITS.staffNote.max),
        updatedAt: serverTimestamp(),
      });
      setNoticeBanner('Facility report updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `campusProblems/${id}`);
    } finally {
      setSavingId(null);
    }
  };

  const updateDocument = async (id: string, status: DocumentRequestStatus, staffNote: string) => {
    setSavingId(id);
    const target = documents.find((d) => d.id === id);
    try {
      await updateDoc(doc(db, 'documentRequests', id), {
        status,
        staffNote: staffNote.slice(0, FIELD_LIMITS.note.max),
        updatedAt: serverTimestamp(),
      });
      if (target) {
        await sendStudentNotification({
          recipientUid: target.uid,
          category: 'document',
          entityId: target.id,
          referenceCode: target.referenceCode,
          title: `${target.documentType} (${target.referenceCode})`,
          message: `Document request status updated to ${status.replace(/_/g, ' ')}.${staffNote ? ` Registrar Note: ${staffNote}` : ''}`,
          status,
          linkPath: '/documents',
        });
      }
      setNoticeBanner('Document order status updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `documentRequests/${id}`);
    } finally {
      setSavingId(null);
    }
  };

  const updateClearanceOffice = async (
    req: ClearanceRequest,
    statusField: string,
    noteField: string,
    nextOfficeStatus: ClearanceOfficeStatus,
    note: string
  ) => {
    setSavingId(req.id);
    const updatedState = {
      libraryStatus: req.libraryStatus,
      financeStatus: req.financeStatus,
      housingStatus: req.housingStatus,
      academicStatus: req.academicStatus,
      labStatus: req.labStatus,
      [statusField]: nextOfficeStatus,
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
    const officeLabel = CLEARANCE_OFFICES.find((o) => o.statusField === statusField)?.label || 'Clearance Office';

    try {
      await updateDoc(doc(db, 'clearanceRequests', req.id), {
        [statusField]: nextOfficeStatus,
        [noteField]: note.slice(0, FIELD_LIMITS.note.max),
        status: overallStatus,
        updatedAt: serverTimestamp(),
      });
      await sendStudentNotification({
        recipientUid: req.uid,
        category: 'clearance',
        entityId: req.id,
        referenceCode: req.referenceCode,
        title: `Clearance Update (${req.referenceCode})`,
        message: `${officeLabel} marked as ${nextOfficeStatus.replace(/_/g, ' ')}. Overall clearance: ${overallStatus.replace(/_/g, ' ')}.`,
        status: overallStatus,
        linkPath: '/clearance/progress',
      });
      setNoticeBanner(`Updated clearance for ${req.studentName}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `clearanceRequests/${req.id}`);
    } finally {
      setSavingId(null);
    }
  };

  const handleRoleChange = async (targetUser: UserProfile, newRole: UserRole, newDept: string) => {
    if (!firebaseUser) return;
    setSavingId(targetUser.uid);
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: newRole,
        department: newDept.slice(0, FIELD_LIMITS.department.max),
        updatedAt: serverTimestamp(),
      });

      if (newRole === 'staff' || newRole === 'department') {
        if (staffRoles[targetUser.uid]) {
          await updateDoc(doc(db, 'staffRoles', targetUser.uid), {
            role: newRole,
            department: newDept.slice(0, FIELD_LIMITS.department.max),
            assignedBy: firebaseUser.uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'staffRoles', targetUser.uid), {
            uid: targetUser.uid,
            role: newRole,
            department: newDept.slice(0, FIELD_LIMITS.department.max),
            assignedBy: firebaseUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else if (staffRoles[targetUser.uid]) {
        await deleteDoc(doc(db, 'staffRoles', targetUser.uid));
      }

      if (newRole === 'admin') {
        await setDoc(doc(db, 'admins', targetUser.uid), {
          uid: targetUser.uid,
          email: targetUser.email,
          grantedBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      }
      setNoticeBanner(`Updated role for ${targetUser.fullName} to ${newRole}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${targetUser.uid}`);
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateAdminInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const normalizedEmail = inviteEmail.trim().toLowerCase().slice(0, 160);
    if (!normalizedEmail.includes('@') || normalizedEmail.length < 5) {
      setNoticeBanner('Please enter a valid Google email address for the new administrator.');
      return;
    }

    setCreatingInvite(true);
    const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
    const code = `ADM-${randomPart}`;
    try {
      await setDoc(doc(db, 'adminInvites', code), {
        inviteCode: code,
        email: normalizedEmail,
        department: inviteDept.slice(0, FIELD_LIMITS.department.max),
        invitedByUid: firebaseUser.uid,
        invitedByName: (profile?.fullName || firebaseUser.email || 'Campus Admin').slice(0, FIELD_LIMITS.fullName.max),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setInviteEmail('');
      setNoticeBanner(`Admin invite ${code} issued for ${normalizedEmail}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `adminInvites/${code}`);
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleRevokeInvite = async (invite: AdminInvite) => {
    setSavingId(invite.inviteCode);
    try {
      await updateDoc(doc(db, 'adminInvites', invite.inviteCode), {
        status: 'revoked',
        updatedAt: serverTimestamp(),
      });
      setNoticeBanner(`Revoked invite ${invite.inviteCode}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `adminInvites/${invite.inviteCode}`);
    } finally {
      setSavingId(null);
    }
  };

  const seedSampleNotices = async () => {
    if (!firebaseUser) return;
    const samples = [
      {
        id: 'ann_spring_clearance',
        title: 'Spring Semester Clearance Window Opens May 1',
        category: 'registrar',
        priority: 'important',
        summary: 'Graduating and transferring students may initiate their five-office clearance online beginning May 1.',
        body: 'All graduating seniors must clear Library, Bursar, Housing, Academic Department, and Lab accounts prior to May 20. Submit your Clearance Request in the portal to track each office live.',
        targetAudience: 'students',
      },
      {
        id: 'ann_library_hvac',
        title: 'Northgate Library East Wing Scheduled HVAC Maintenance',
        category: 'facilities',
        priority: 'normal',
        summary: 'Routine air-handling maintenance will occur Saturday 7:00 AM–11:00 AM on the 3rd floor.',
        body: 'Study rooms on the 1st and 2nd floors will remain open throughout the morning. Report any temperature or lighting anomalies through Report Campus Problem.',
        targetAudience: 'all',
      },
    ];
    try {
      for (const s of samples) {
        await setDoc(doc(db, 'announcements', s.id), {
          authorUid: firebaseUser.uid,
          authorName: 'Office of Campus Administration',
          title: s.title,
          category: s.category,
          priority: s.priority,
          summary: s.summary,
          body: s.body,
          targetAudience: s.targetAudience,
          published: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setNoticeBanner('Sample campus announcements published.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'announcements');
    }
  };

  const handleCreateFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const question = faqQuestion.trim().slice(0, FIELD_LIMITS.faqQuestion.max);
    const answer = faqAnswer.trim().slice(0, FIELD_LIMITS.faqAnswer.max);
    const actionLabel = faqActionLabel.trim().slice(0, FIELD_LIMITS.faqActionLabel.max);
    const actionPath = faqActionPath.trim().slice(0, FIELD_LIMITS.faqActionPath.max);

    if (question.length < FIELD_LIMITS.faqQuestion.min || answer.length < FIELD_LIMITS.faqAnswer.min) {
      setNoticeBanner('Please enter at least 6 characters for the FAQ question and 10 characters for the answer.');
      return;
    }

    setCreatingFaq(true);
    const faqId = `faq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'faqTopics', faqId), {
        authorUid: firebaseUser.uid,
        question,
        answer,
        category: faqCategory,
        ...(actionLabel ? { actionLabel } : {}),
        ...(actionPath ? { actionPath } : {}),
        displayOrder: faqs.length + 1,
        published: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFaqQuestion('');
      setFaqAnswer('');
      setFaqActionLabel('');
      setFaqActionPath('');
      setNoticeBanner('FAQ topic published to Student Dashboard.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `faqTopics/${faqId}`);
    } finally {
      setCreatingFaq(false);
    }
  };

  const handleToggleFaqPublished = async (faq: FaqTopic) => {
    setSavingId(faq.id);
    try {
      await updateDoc(doc(db, 'faqTopics', faq.id), {
        published: !faq.published,
        updatedAt: serverTimestamp(),
      });
      setNoticeBanner(faq.published ? 'FAQ topic hidden from Student Dashboard.' : 'FAQ topic published.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `faqTopics/${faq.id}`);
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteFaq = async (id: string) => {
    setSavingId(id);
    try {
      await deleteDoc(doc(db, 'faqTopics', id));
      setNoticeBanner('FAQ topic deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `faqTopics/${id}`);
    } finally {
      setSavingId(null);
    }
  };

  const seedDefaultFaqs = async () => {
    if (!firebaseUser) return;
    const existingIds = new Set(faqs.map((f) => f.id));
    const missingItems = DEFAULT_FAQ_TOPICS.filter((item) => !existingIds.has(item.id));
    if (missingItems.length === 0) {
      setNoticeBanner('All starter campus FAQ topics are already published.');
      return;
    }

    setSavingId('seed-faqs');
    try {
      for (const item of missingItems) {
        await setDoc(doc(db, 'faqTopics', item.id), {
          authorUid: firebaseUser.uid,
          question: item.question,
          answer: item.answer,
          category: item.category,
          ...(item.actionLabel ? { actionLabel: item.actionLabel } : {}),
          ...(item.actionPath ? { actionPath: item.actionPath } : {}),
          displayOrder: item.displayOrder,
          published: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setNoticeBanner(`Published ${missingItems.length} starter campus FAQ topics to Firestore.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'faqTopics');
    } finally {
      setSavingId(null);
    }
  };

  const handleExportCurrentTabCsv = () => {
    const stamp = getDateStamp();

    if (tab === 'complaints') {
      if (complaints.length === 0) {
        setNoticeBanner('No complaints available to export.');
        return;
      }
      const filename = `northgate-complaints-${stamp}.csv`;
      downloadCsv(filename, complaints, [
        { header: 'Reference Code', value: (r) => r.referenceCode },
        { header: 'Student Name', value: (r) => r.studentName },
        { header: 'Student ID', value: (r) => r.studentId },
        { header: 'Department', value: (r) => r.department },
        { header: 'Category', value: (r) => r.category },
        { header: 'Priority', value: (r) => r.priority },
        { header: 'Status', value: (r) => r.status },
        { header: 'Subject', value: (r) => r.subject },
        { header: 'Description', value: (r) => r.description },
        { header: 'Desired Resolution', value: (r) => r.desiredResolution || '' },
        { header: 'Assigned To', value: (r) => r.assignedTo || '' },
        { header: 'Resolution Note', value: (r) => r.resolutionNote || '' },
        { header: 'Submitted At', value: (r) => r.createdAt },
        { header: 'Updated At', value: (r) => r.updatedAt },
      ]);
      setNoticeBanner(`Exported ${complaints.length} complaint records to ${filename}.`);
      return;
    }

    if (tab === 'problems') {
      if (problems.length === 0) {
        setNoticeBanner('No facility problem reports available to export.');
        return;
      }
      const filename = `northgate-facility-problems-${stamp}.csv`;
      downloadCsv(filename, problems, [
        { header: 'Reference Code', value: (r) => r.referenceCode },
        { header: 'Reporter Name', value: (r) => r.reporterName },
        { header: 'Building', value: (r) => r.building },
        { header: 'Location Detail', value: (r) => r.locationDetail },
        { header: 'Category', value: (r) => r.category },
        { header: 'Urgency', value: (r) => r.urgency },
        { header: 'Status', value: (r) => r.status },
        { header: 'Title', value: (r) => r.title },
        { header: 'Description', value: (r) => r.description },
        { header: 'Assigned Staff', value: (r) => r.assignedStaff || '' },
        { header: 'Staff Note', value: (r) => r.staffNote || '' },
        { header: 'Reported At', value: (r) => r.createdAt },
        { header: 'Updated At', value: (r) => r.updatedAt },
      ]);
      setNoticeBanner(`Exported ${problems.length} facility problem reports to ${filename}.`);
      return;
    }

    if (tab === 'documents') {
      if (documents.length === 0) {
        setNoticeBanner('No document requests available to export.');
        return;
      }
      const filename = `northgate-document-requests-${stamp}.csv`;
      downloadCsv(filename, documents, [
        { header: 'Reference Code', value: (r) => r.referenceCode },
        { header: 'Student Name', value: (r) => r.studentName },
        { header: 'Student ID', value: (r) => r.studentId },
        { header: 'Document Type', value: (r) => r.documentType },
        { header: 'Copies', value: (r) => r.copies },
        { header: 'Delivery Method', value: (r) => r.deliveryMethod },
        { header: 'Purpose', value: (r) => r.purpose },
        { header: 'Status', value: (r) => r.status },
        { header: 'Registrar Note', value: (r) => r.staffNote || '' },
        { header: 'Requested At', value: (r) => r.createdAt },
        { header: 'Updated At', value: (r) => r.updatedAt },
      ]);
      setNoticeBanner(`Exported ${documents.length} document requests to ${filename}.`);
      return;
    }

    if (tab === 'clearance') {
      if (clearances.length === 0) {
        setNoticeBanner('No clearance requests available to export.');
        return;
      }
      const filename = `northgate-clearance-requests-${stamp}.csv`;
      downloadCsv(filename, clearances, [
        { header: 'Reference Code', value: (r) => r.referenceCode },
        { header: 'Student Name', value: (r) => r.studentName },
        { header: 'Student ID', value: (r) => r.studentId },
        { header: 'Department', value: (r) => r.department },
        { header: 'Graduation Term', value: (r) => r.graduationTerm },
        { header: 'Reason', value: (r) => r.reason },
        { header: 'Overall Status', value: (r) => r.status },
        { header: 'Library Status', value: (r) => r.libraryStatus },
        { header: 'Library Note', value: (r) => r.libraryNote || '' },
        { header: 'Finance Status', value: (r) => r.financeStatus },
        { header: 'Finance Note', value: (r) => r.financeNote || '' },
        { header: 'Housing Status', value: (r) => r.housingStatus },
        { header: 'Housing Note', value: (r) => r.housingNote || '' },
        { header: 'Academic Status', value: (r) => r.academicStatus },
        { header: 'Academic Note', value: (r) => r.academicNote || '' },
        { header: 'Labs Status', value: (r) => r.labStatus },
        { header: 'Labs Note', value: (r) => r.labNote || '' },
        { header: 'Submitted At', value: (r) => r.createdAt },
        { header: 'Updated At', value: (r) => r.updatedAt },
      ]);
      setNoticeBanner(`Exported ${clearances.length} clearance records to ${filename}.`);
      return;
    }

    if (tab === 'faqs') {
      if (faqs.length === 0) {
        setNoticeBanner('No published FAQ topics in Firestore available to export.');
        return;
      }
      const filename = `northgate-faq-topics-${stamp}.csv`;
      downloadCsv(filename, faqs, [
        { header: 'Order', value: (r) => r.displayOrder },
        { header: 'Category', value: (r) => FAQ_CATEGORY_LABELS[r.category] || r.category },
        { header: 'Published', value: (r) => (r.published ? 'Yes' : 'No') },
        { header: 'Question', value: (r) => r.question },
        { header: 'Answer', value: (r) => r.answer },
        { header: 'Action Label', value: (r) => r.actionLabel || '' },
        { header: 'Action Path', value: (r) => r.actionPath || '' },
        { header: 'Updated At', value: (r) => r.updatedAt },
      ]);
      setNoticeBanner(`Exported ${faqs.length} FAQ topics to ${filename}.`);
      return;
    }

    if (tab === 'feedback') {
      if (feedbacks.length === 0) {
        setNoticeBanner('No student service feedback ratings available to export.');
        return;
      }
      const filename = `northgate-service-feedback-${stamp}.csv`;
      downloadCsv(filename, feedbacks, [
        { header: 'Service Type', value: (r) => FEEDBACK_SERVICE_LABELS[r.serviceType] || r.serviceType },
        { header: 'Reference Code', value: (r) => r.referenceCode || '' },
        { header: 'Rating (1-5)', value: (r) => r.rating },
        { header: 'Would Recommend', value: (r) => (r.wouldRecommend ? 'Yes' : 'No') },
        { header: 'Student Name', value: (r) => r.studentName },
        { header: 'Student ID', value: (r) => r.studentId },
        { header: 'Department', value: (r) => r.department },
        { header: 'Comment', value: (r) => r.comment || '' },
        { header: 'Submitted At', value: (r) => r.createdAt },
      ]);
      setNoticeBanner(`Exported ${feedbacks.length} service feedback ratings to ${filename}.`);
      return;
    }

    if (users.length === 0) {
      setNoticeBanner('No registered user profiles available to export.');
      return;
    }
    const filename = `northgate-users-${stamp}.csv`;
    downloadCsv(filename, users, [
      { header: 'University ID', value: (r) => r.studentId },
      { header: 'Full Name', value: (r) => r.fullName },
      { header: 'Email', value: (r) => r.email },
      { header: 'Role', value: (r) => r.role },
      { header: 'Department', value: (r) => r.department },
      { header: 'Program', value: (r) => r.program || '' },
      { header: 'Phone', value: (r) => r.phone || '' },
      { header: 'Residence / Office', value: (r) => r.residence || '' },
      { header: 'Registered At', value: (r) => r.createdAt },
    ]);
    setNoticeBanner(`Exported ${users.length} user profiles to ${filename}.`);
  };

  const handleExportAllRequestsCsv = () => {
    interface UnifiedAuditRow {
      recordType: string;
      referenceCode: string;
      requesterName: string;
      studentId: string;
      unitOrLocation: string;
      categoryOrType: string;
      priorityOrUrgency: string;
      status: string;
      summary: string;
      notesOrDetails: string;
      createdAt: unknown;
      updatedAt: unknown;
    }

    const unifiedRows: UnifiedAuditRow[] = [
      ...complaints.map((c) => ({
        recordType: 'Complaint',
        referenceCode: c.referenceCode,
        requesterName: c.studentName,
        studentId: c.studentId,
        unitOrLocation: c.department,
        categoryOrType: c.category,
        priorityOrUrgency: c.priority,
        status: c.status,
        summary: c.subject,
        notesOrDetails: c.resolutionNote || c.description,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
      ...problems.map((p) => ({
        recordType: 'Facility Problem',
        referenceCode: p.referenceCode,
        requesterName: p.reporterName,
        studentId: '',
        unitOrLocation: `${p.building} (${p.locationDetail})`,
        categoryOrType: p.category,
        priorityOrUrgency: p.urgency,
        status: p.status,
        summary: p.title,
        notesOrDetails: p.staffNote || p.description,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
      ...documents.map((d) => ({
        recordType: 'Document Request',
        referenceCode: d.referenceCode,
        requesterName: d.studentName,
        studentId: d.studentId,
        unitOrLocation: d.deliveryMethod,
        categoryOrType: `${d.documentType} (${d.copies} copies)`,
        priorityOrUrgency: 'standard',
        status: d.status,
        summary: d.purpose,
        notesOrDetails: d.staffNote || '',
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      })),
      ...clearances.map((cl) => ({
        recordType: 'Clearance Request',
        referenceCode: cl.referenceCode,
        requesterName: cl.studentName,
        studentId: cl.studentId,
        unitOrLocation: cl.department,
        categoryOrType: `${cl.graduationTerm} · ${cl.reason}`,
        priorityOrUrgency: 'standard',
        status: cl.status,
        summary: `Lib:${cl.libraryStatus} | Fin:${cl.financeStatus} | Hsg:${cl.housingStatus} | Acad:${cl.academicStatus} | Lab:${cl.labStatus}`,
        notesOrDetails: [cl.libraryNote, cl.financeNote, cl.housingNote, cl.academicNote, cl.labNote]
          .filter(Boolean)
          .join(' ; '),
        createdAt: cl.createdAt,
        updatedAt: cl.updatedAt,
      })),
    ];

    if (unifiedRows.length === 0) {
      setNoticeBanner('No student requests or complaint reports available to export yet.');
      return;
    }

    const filename = `northgate-all-requests-complaints-${getDateStamp()}.csv`;
    downloadCsv(filename, unifiedRows, [
      { header: 'Record Type', value: (r) => r.recordType },
      { header: 'Reference Code', value: (r) => r.referenceCode },
      { header: 'Requester Name', value: (r) => r.requesterName },
      { header: 'Student ID', value: (r) => r.studentId },
      { header: 'Department / Location', value: (r) => r.unitOrLocation },
      { header: 'Category / Type', value: (r) => r.categoryOrType },
      { header: 'Priority / Urgency', value: (r) => r.priorityOrUrgency },
      { header: 'Status', value: (r) => r.status },
      { header: 'Summary', value: (r) => r.summary },
      { header: 'Details / Officer Notes', value: (r) => r.notesOrDetails },
      { header: 'Submitted At', value: (r) => r.createdAt },
      { header: 'Updated At', value: (r) => r.updatedAt },
    ]);
    setNoticeBanner(`Exported ${unifiedRows.length} total request & complaint records to ${filename}.`);
  };

  const tabExportLabel =
    tab === 'complaints'
      ? 'Export Complaints CSV'
      : tab === 'problems'
        ? 'Export Facility CSV'
        : tab === 'documents'
          ? 'Export Documents CSV'
          : tab === 'clearance'
            ? 'Export Clearances CSV'
            : tab === 'faqs'
              ? 'Export FAQs CSV'
              : tab === 'feedback'
                ? 'Export Feedback CSV'
                : 'Export Users CSV';

  const avgFeedbackRating =
    feedbacks.length > 0
      ? (feedbacks.reduce((acc, item) => acc + item.rating, 0) / feedbacks.length).toFixed(1)
      : '0.0';
  const recommendRate =
    feedbacks.length > 0
      ? Math.round((feedbacks.filter((item) => item.wouldRecommend).length / feedbacks.length) * 100)
      : 0;

  const openComplaints = complaints.filter((c) => !['resolved', 'closed'].includes(c.status)).length;
  const openProblems = problems.filter((p) => !['fixed', 'closed'].includes(p.status)).length;
  const pendingClearances = clearances.filter((c) => c.status !== 'approved' && c.status !== 'rejected').length;
  const openDocuments = documents.filter((d) => !['collected', 'rejected'].includes(d.status)).length;

  return (
    <PortalLayout
      title="Admin Governance Dashboard"
      subtitle="Oversee university complaints, facility dispatches, registrar orders, departmental clearance, and role assignments."
      primaryAction={{ label: 'Publish Announcement', to: '/announcements' }}
    >
      {/* 4-Column Operations KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 mb-6">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Open Complaints</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{openComplaints}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Open Facility Issues</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{openProblems}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Clearances</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{pendingClearances}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Document Queue</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{openDocuments}</p>
        </div>
      </div>

      {noticeBanner && (
        <div className="mb-6 px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
          <span>{noticeBanner}</span>
          <button type="button" onClick={() => setNoticeBanner('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs + Quick Seed */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(
            [
              ['complaints', `Complaints (${complaints.length})`],
              ['problems', `Facility Problems (${problems.length})`],
              ['documents', `Documents (${documents.length})`],
              ['clearance', `Clearances (${clearances.length})`],
              ['faqs', `FAQ Topics (${faqs.length})`],
              ['feedback', `Service Feedback (${feedbacks.length})`],
              ['users', `Users & Roles (${users.length})`],
            ] as [AdminTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === key
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCurrentTabCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{tabExportLabel}</span>
          </button>
          <button
            type="button"
            onClick={handleExportAllRequestsCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Export All Requests CSV</span>
          </button>
          <button
            type="button"
            onClick={seedSampleNotices}
            className="px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Publish Sample Campus Notices
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
        {tab === 'complaints' &&
          (complaints.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No student complaints submitted yet.</p>
          ) : (
            complaints.map((c) => (
              <ComplaintAdminRow
                key={c.id}
                complaint={c}
                busy={savingId === c.id}
                onSave={updateComplaint}
              />
            ))
          ))}

        {tab === 'problems' &&
          (problems.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No campus problems reported yet.</p>
          ) : (
            problems.map((p) => (
              <ProblemAdminRow
                key={p.id}
                problem={p}
                busy={savingId === p.id}
                onSave={updateProblem}
              />
            ))
          ))}

        {tab === 'documents' &&
          (documents.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No document requests submitted yet.</p>
          ) : (
            documents.map((d) => (
              <DocumentAdminRow
                key={d.id}
                docRequest={d}
                busy={savingId === d.id}
                onSave={updateDocument}
              />
            ))
          ))}

        {tab === 'clearance' &&
          (clearances.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No clearance requests initiated yet.</p>
          ) : (
            clearances.map((clr) => (
              <div key={clr.id} className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {clr.studentName} · <span className="font-mono text-xs">{clr.studentId}</span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{clr.referenceCode}</span> · {clr.department} · {clr.graduationTerm}
                    </p>
                  </div>
                  <StatusText status={clr.status} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {CLEARANCE_OFFICES.map((office) => {
                    const currentStatus = clr[office.statusField] as ClearanceOfficeStatus;
                    const currentNote = (clr[office.noteField] as string | undefined) || '';
                    return (
                      <div
                        key={office.key}
                        className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 space-y-2"
                      >
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">{office.label}</p>
                        <select
                          aria-label={`${office.label} status`}
                          disabled={savingId === clr.id}
                          value={currentStatus}
                          onChange={(e) =>
                            updateClearanceOffice(
                              clr,
                              office.statusField,
                              office.noteField,
                              e.target.value as ClearanceOfficeStatus,
                              currentNote
                            )
                          }
                          className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded"
                        >
                          <option value="pending">Pending</option>
                          <option value="approved">Approved</option>
                          <option value="hold">On Hold</option>
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          ))}

        {tab === 'faqs' && (
          <div>
            <div className="p-6 bg-slate-50/70 dark:bg-slate-950/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Publish Student Dashboard FAQ Topic
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Manage dynamic help topics shown in the collapsible FAQ section on the student dashboard.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingId === 'seed-faqs'}
                  onClick={() => void seedDefaultFaqs()}
                  className="px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {savingId === 'seed-faqs' ? 'Publishing...' : 'Publish Starter Campus FAQs'}
                </button>
              </div>

              <form onSubmit={handleCreateFaq} className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    minLength={FIELD_LIMITS.faqQuestion.min}
                    maxLength={FIELD_LIMITS.faqQuestion.max}
                    value={faqQuestion}
                    onChange={(e) => setFaqQuestion(e.target.value)}
                    placeholder="Question students frequently ask..."
                    className="md:col-span-2 px-3.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                  <select
                    aria-label="FAQ category"
                    value={faqCategory}
                    onChange={(e) => setFaqCategory(e.target.value as FaqCategory)}
                    className="px-3.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  >
                    {FAQ_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  required
                  rows={3}
                  minLength={FIELD_LIMITS.faqAnswer.min}
                  maxLength={FIELD_LIMITS.faqAnswer.max}
                  value={faqAnswer}
                  onChange={(e) => setFaqAnswer(e.target.value)}
                  placeholder="Clear, actionable resolution steps..."
                  className="w-full px-3.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.faqActionLabel.max}
                    value={faqActionLabel}
                    onChange={(e) => setFaqActionLabel(e.target.value)}
                    placeholder="Optional button label (e.g. Check Clearance Progress)"
                    className="px-3.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.faqActionPath.max}
                    value={faqActionPath}
                    onChange={(e) => setFaqActionPath(e.target.value)}
                    placeholder="Optional portal path (e.g. /clearance/progress)"
                    className="px-3.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={creatingFaq}
                    className="px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg disabled:opacity-60 whitespace-nowrap"
                  >
                    {creatingFaq ? 'Publishing...' : 'Add FAQ Topic'}
                  </button>
                </div>
              </form>
            </div>

            {faqs.length === 0 ? (
              <p className="p-10 text-center text-sm text-slate-500">
                No custom FAQ topics stored in Firestore yet. Students see the built-in campus FAQ guide until topics are published here.
              </p>
            ) : (
              faqs.map((faq) => (
                <div key={faq.id} className="p-6 flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">#{faq.displayOrder}</span>
                      <span>· {FAQ_CATEGORY_LABELS[faq.category] || faq.category}</span>
                      <span>· {faq.published ? 'Published' : 'Hidden'}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{faq.question}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{faq.answer}</p>
                    {faq.actionPath && (
                      <p className="text-xs text-blue-800 dark:text-blue-400 font-mono">
                        Link: {faq.actionLabel || 'Open'} ({faq.actionPath})
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={savingId === faq.id}
                      onClick={() => void handleToggleFaqPublished(faq)}
                      className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {faq.published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      disabled={savingId === faq.id}
                      onClick={() => void handleDeleteFaq(faq.id)}
                      className="px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'feedback' && (
          <div>
            <div className="p-6 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Student Service Experience Ratings
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Real-time satisfaction ratings submitted by students for clearance, document requests, and support workflows.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-6 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Average Rating</span>
                  <span className="font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
                    {avgFeedbackRating} / 5.0
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Helpful Workflow Rate</span>
                  <span className="font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
                    {recommendRate}%
                  </span>
                </div>
              </div>
            </div>

            {feedbacks.length === 0 ? (
              <p className="p-10 text-center text-sm text-slate-500">
                No student service ratings have been submitted yet.
              </p>
            ) : (
              feedbacks.map((fb) => (
                <div key={fb.id} className="p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {FEEDBACK_SERVICE_LABELS[fb.serviceType] || fb.serviceType}
                      </span>
                      {fb.referenceCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{fb.referenceCode}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        {fb.studentName} ({fb.studentId})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimestamp(fb.createdAt)}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {fb.comment || 'No written comment provided.'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Workflow clarity: {fb.wouldRecommend ? 'Clear & helpful' : 'Needs improvement'} · {fb.department}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                    <Star className="w-4 h-4 fill-amber-500 text-amber-500 shrink-0" aria-hidden="true" />
                    <span>{fb.rating} / 5</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'users' && (
          <div>
            {/* Issue Administrator Invitation */}
            <div className="p-6 bg-slate-50/70 dark:bg-slate-950/40 space-y-4">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Invite New Administrator
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Generate a single-use invite code tied to an administrator&apos;s Google email for Admin Sign Up.
                </p>
              </div>
              <form onSubmit={handleCreateAdminInvite} className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="new.admin@university.edu"
                  className="px-3.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <select
                  aria-label="Invited administrator unit"
                  value={inviteDept}
                  onChange={(e) => setInviteDept(e.target.value)}
                  className="px-3.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  {CAMPUS_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={creatingInvite}
                  className="px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg disabled:opacity-60 whitespace-nowrap"
                >
                  {creatingInvite ? 'Issuing Invite...' : 'Generate Admin Invite Code'}
                </button>
              </form>

              {adminInvites.length > 0 && (
                <div className="pt-2 divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                  {adminInvites.slice(0, 6).map((inv) => (
                    <div key={inv.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          {inv.inviteCode}
                        </span>{' '}
                        <span className="text-slate-500 dark:text-slate-400">
                          · {inv.email} · {inv.department}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <StatusText status={inv.status === 'accepted' ? 'approved' : inv.status === 'revoked' ? 'rejected' : 'pending'} />
                        {inv.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(inv.inviteCode);
                                setCopiedCode(inv.inviteCode);
                                setTimeout(() => setCopiedCode(null), 2000);
                              }}
                              className="text-blue-800 dark:text-blue-400 font-medium hover:underline"
                            >
                              {copiedCode === inv.inviteCode ? 'Copied' : 'Copy Code'}
                            </button>
                            <button
                              type="button"
                              disabled={savingId === inv.inviteCode}
                              onClick={() => void handleRevokeInvite(inv)}
                              className="text-red-700 dark:text-red-400 font-medium hover:underline"
                            >
                              Revoke
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {users.length === 0 ? (
              <p className="p-10 text-center text-sm text-slate-500">No registered user profiles yet.</p>
            ) : (
              users.map((u) => (
                <UserRoleRow
                  key={u.uid}
                  user={u}
                  busy={savingId === u.uid}
                  onSave={handleRoleChange}
                />
              ))
            )}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}

function ComplaintAdminRow({
  complaint,
  busy,
  onSave,
}: {
  complaint: Complaint;
  busy: boolean;
  onSave: (id: string, status: ComplaintStatus, assignedTo: string, note: string) => Promise<void>;
}) {
  const [status, setStatus] = useState<ComplaintStatus>(complaint.status);
  const [assignedTo, setAssignedTo] = useState(complaint.assignedTo || '');
  const [note, setNote] = useState(complaint.resolutionNote || '');

  return (
    <div className="p-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{complaint.referenceCode}</span> · {complaint.studentName} ({complaint.studentId}) · {complaint.department} · {formatTimestamp(complaint.createdAt)}
          </p>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{complaint.subject}</h3>
        </div>
        <StatusText status={complaint.status} />
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-300">{complaint.description}</p>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as ComplaintStatus)}
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          <option value="submitted">Submitted</option>
          <option value="in_review">In Review</option>
          <option value="assigned">Assigned</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
        <input
          type="text"
          value={assignedTo}
          onChange={(e) => setAssignedTo(e.target.value)}
          placeholder="Assign officer / team"
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Resolution remarks"
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => onSave(complaint.id, status, assignedTo, note)}
          className="px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Update Case'}
        </button>
      </div>
    </div>
  );
}

function ProblemAdminRow({
  problem,
  busy,
  onSave,
}: {
  problem: CampusProblem;
  busy: boolean;
  onSave: (id: string, status: ProblemStatus, assignedStaff: string, note: string) => Promise<void>;
}) {
  const [status, setStatus] = useState<ProblemStatus>(problem.status);
  const [assignedStaff, setAssignedStaff] = useState(problem.assignedStaff || '');
  const [note, setNote] = useState(problem.staffNote || '');

  return (
    <div className="p-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{problem.referenceCode}</span> · {problem.building} ({problem.locationDetail}) · Urgency: {problem.urgency}
          </p>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{problem.title}</h3>
        </div>
        <StatusText status={problem.status} />
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-300">{problem.description}</p>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as ProblemStatus)}
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          <option value="reported">Reported</option>
          <option value="dispatched">Dispatched</option>
          <option value="in_progress">In Progress</option>
          <option value="fixed">Fixed</option>
          <option value="closed">Closed</option>
        </select>
        <input
          type="text"
          value={assignedStaff}
          onChange={(e) => setAssignedStaff(e.target.value)}
          placeholder="Assigned technician / crew"
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Dispatch / repair notes"
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => onSave(problem.id, status, assignedStaff, note)}
          className="px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Update Dispatch'}
        </button>
      </div>
    </div>
  );
}

function DocumentAdminRow({
  docRequest,
  busy,
  onSave,
}: {
  docRequest: DocumentRequest;
  busy: boolean;
  onSave: (id: string, status: DocumentRequestStatus, note: string) => Promise<void>;
}) {
  const [status, setStatus] = useState<DocumentRequestStatus>(docRequest.status);
  const [note, setNote] = useState(docRequest.staffNote || '');

  return (
    <div className="p-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{docRequest.referenceCode}</span> · {docRequest.studentName} ({docRequest.studentId}) · {docRequest.copies} copies ({docRequest.deliveryMethod})
          </p>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{docRequest.documentType}</h3>
        </div>
        <StatusText status={docRequest.status} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as DocumentRequestStatus)}
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          <option value="requested">Requested</option>
          <option value="processing">Processing</option>
          <option value="ready">Ready</option>
          <option value="collected">Collected</option>
          <option value="rejected">Rejected</option>
        </select>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Registrar pickup / verification note"
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => onSave(docRequest.id, status, note)}
          className="px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Update Order'}
        </button>
      </div>
    </div>
  );
}

function UserRoleRow({
  user,
  busy,
  onSave,
}: {
  user: UserProfile;
  busy: boolean;
  onSave: (user: UserProfile, role: UserRole, dept: string) => Promise<void>;
}) {
  const [role, setRole] = useState<UserRole>(user.role);
  const [department, setDepartment] = useState(user.department);

  return (
    <div className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          {user.fullName} · <span className="font-mono text-xs">{user.studentId}</span>
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {user.email} · Current Role: <strong className="capitalize">{user.role}</strong>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="User role"
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole)}
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          <option value="student">Student</option>
          <option value="staff">Staff</option>
          <option value="department">Department Officer</option>
          <option value="admin">Administrator</option>
        </select>

        <select
          aria-label="Assigned department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          {CAMPUS_DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <button
          type="button"
          disabled={busy}
          onClick={() => onSave(user, role, department)}
          className="px-4 py-2 text-xs font-semibold bg-blue-800 text-white rounded-lg disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Assign Role'}
        </button>
      </div>
    </div>
  );
}

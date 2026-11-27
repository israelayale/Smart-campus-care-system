import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  User,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  calendarProvider,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  clearInMemoryCalendarToken,
  getInMemoryCalendarEmail,
  getInMemoryCalendarToken,
  setInMemoryCalendarToken,
} from '../utils/googleCalendar';
import {
  CampusNotification,
  CLEARANCE_OFFICES,
  ClearanceRequest,
  Complaint,
  DocumentRequest,
  FIELD_LIMITS,
  LiveAlert,
  NotificationCategory,
  sortByCreatedDesc,
  StaffRoleRecord,
  UserProfile,
  UserRole,
} from '../types/campus';

interface RegisterProfileInput {
  fullName: string;
  studentId: string;
  department: string;
  program?: string;
  phone?: string;
  residence?: string;
}

interface UpdateProfileInput extends RegisterProfileInput {
  notifyEmail: boolean;
  notifySms: boolean;
  highContrast?: boolean;
  screenReaderOptimized?: boolean;
}

interface RegisterAdminInput {
  fullName: string;
  staffId: string;
  department: string;
  phone?: string;
  officeLocation?: string;
  inviteCode?: string;
}

export interface SendNotificationInput {
  recipientUid: string;
  category: NotificationCategory;
  entityId: string;
  referenceCode: string;
  title: string;
  message: string;
  status: string;
  linkPath: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  staffRoleRecord: StaffRoleRecord | null;
  authReady: boolean;
  profileLoaded: boolean;
  effectiveRole: UserRole;
  isAdmin: boolean;
  isBootstrapAdmin: boolean;
  isStaff: boolean;
  isDepartment: boolean;
  isStaffOrDept: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  highContrast: boolean;
  screenReaderOptimized: boolean;
  toggleHighContrast: () => Promise<void>;
  toggleScreenReaderOptimized: () => Promise<void>;
  calendarConnected: boolean;
  calendarAccountEmail: string | null;
  connectingCalendar: boolean;
  connectGoogleCalendar: () => Promise<string>;
  disconnectCalendarSession: () => void;
  getCalendarAccessToken: () => string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  registerProfile: (input: RegisterProfileInput) => Promise<void>;
  registerAdminAccount: (input: RegisterAdminInput) => Promise<void>;
  updateUserProfile: (input: UpdateProfileInput) => Promise<void>;
  notifications: CampusNotification[];
  unreadCount: number;
  liveAlerts: LiveAlert[];
  dismissLiveAlert: (id: string) => void;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  sendStudentNotification: (input: SendNotificationInput) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [staffRoleRecord, setStaffRoleRecord] = useState<StaffRoleRecord | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);

  const [notifications, setNotifications] = useState<CampusNotification[]>([]);
  const [liveAlerts, setLiveAlerts] = useState<LiveAlert[]>([]);
  const seenDedupeKeysRef = useRef<Set<string>>(new Set());
  const [calendarConnected, setCalendarConnected] = useState<boolean>(() =>
    Boolean(getInMemoryCalendarToken())
  );
  const [calendarAccountEmail, setCalendarAccountEmail] = useState<string | null>(() =>
    getInMemoryCalendarEmail()
  );
  const [connectingCalendar, setConnectingCalendar] = useState(false);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('campus_theme') === 'dark' ? 'dark' : 'light';
    }
    return 'light';
  });

  const [highContrast, setHighContrast] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('campus_high_contrast') === 'true';
    }
    return false;
  });

  const [screenReaderOptimized, setScreenReaderOptimized] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('campus_sr_optimized') === 'true';
    }
    return false;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('campus_theme', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('high-contrast', highContrast);
    localStorage.setItem('campus_high_contrast', String(highContrast));
  }, [highContrast]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('sr-optimized', screenReaderOptimized);
    localStorage.setItem('campus_sr_optimized', String(screenReaderOptimized));
  }, [screenReaderOptimized]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const toggleHighContrast = useCallback(async () => {
    const nextValue = !highContrast;
    setHighContrast(nextValue);
    if (firebaseUser && profile) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          highContrast: nextValue,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    }
  }, [highContrast, firebaseUser, profile]);

  const toggleScreenReaderOptimized = useCallback(async () => {
    const nextValue = !screenReaderOptimized;
    setScreenReaderOptimized(nextValue);
    if (firebaseUser && profile) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          screenReaderOptimized: nextValue,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    }
  }, [screenReaderOptimized, firebaseUser, profile]);

  const pushLiveAlert = useCallback((alert: Omit<LiveAlert, 'id' | 'timestamp'>) => {
    if (seenDedupeKeysRef.current.has(alert.dedupeKey)) {
      return;
    }
    seenDedupeKeysRef.current.add(alert.dedupeKey);
    const id = `alert_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setLiveAlerts((prev) => [{ ...alert, id, timestamp: Date.now() }, ...prev].slice(0, 4));
  }, []);

  const dismissLiveAlert = useCallback((id: string) => {
    setLiveAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setIsAdminDoc(false);
        setStaffRoleRecord(null);
        setNotifications([]);
        setLiveAlerts([]);
        seenDedupeKeysRef.current.clear();
        clearInMemoryCalendarToken();
        setCalendarConnected(false);
        setCalendarAccountEmail(null);
        setProfileLoaded(true);
      } else {
        setProfileLoaded(false);
      }
    });
    return () => unsub();
  }, []);

  // User profile & role listeners
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const uid = firebaseUser.uid;
    const userPath = `users/${uid}`;

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile(data);
          if (typeof data.highContrast === 'boolean') {
            setHighContrast(data.highContrast);
          }
          if (typeof data.screenReaderOptimized === 'boolean') {
            setScreenReaderOptimized(data.screenReaderOptimized);
          }
        } else {
          setProfile(null);
        }
        setProfileLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, userPath);
      }
    );

    const unsubAdmin = onSnapshot(
      doc(db, 'admins', uid),
      (snap) => {
        setIsAdminDoc(snap.exists());
      },
      () => {
        setIsAdminDoc(false);
      }
    );

    const unsubStaff = onSnapshot(
      doc(db, 'staffRoles', uid),
      (snap) => {
        if (snap.exists()) {
          setStaffRoleRecord(snap.data() as StaffRoleRecord);
        } else {
          setStaffRoleRecord(null);
        }
      },
      () => {
        setStaffRoleRecord(null);
      }
    );

    return () => {
      unsubUser();
      unsubAdmin();
      unsubStaff();
    };
  }, [authReady, firebaseUser]);

  // Real-time notifications inbox + live status change listeners
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;

    let initialNotifsLoaded = false;
    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('recipientUid', '==', uid)),
      (snap) => {
        const list = sortByCreatedDesc(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as CampusNotification)
        );
        setNotifications(list);

        if (!initialNotifsLoaded) {
          initialNotifsLoaded = true;
          return;
        }

        snap.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const n = { id: change.doc.id, ...change.doc.data() } as CampusNotification;
            if (!n.read) {
              pushLiveAlert({
                dedupeKey: `${n.category}:${n.entityId}:${n.status}`,
                category: n.category,
                referenceCode: n.referenceCode,
                title: n.title,
                message: n.message,
                status: n.status,
                linkPath: n.linkPath,
              });
            }
          }
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    // Live diff watcher for student's clearance requests
    const prevClearanceMap = new Map<string, ClearanceRequest>();
    let initialClearanceLoaded = false;
    const unsubClearance = onSnapshot(
      query(collection(db, 'clearanceRequests'), where('uid', '==', uid)),
      (snap) => {
        if (!initialClearanceLoaded) {
          snap.docs.forEach((d) => {
            prevClearanceMap.set(d.id, { id: d.id, ...d.data() } as ClearanceRequest);
          });
          initialClearanceLoaded = true;
          return;
        }

        snap.docChanges().forEach((change) => {
          const next = { id: change.doc.id, ...change.doc.data() } as ClearanceRequest;
          const prev = prevClearanceMap.get(change.doc.id);
          prevClearanceMap.set(change.doc.id, next);

          if (change.type === 'modified' && prev) {
            const changedOffices = CLEARANCE_OFFICES.filter(
              (o) => prev[o.statusField] !== next[o.statusField]
            );
            if (changedOffices.length > 0 || prev.status !== next.status) {
              const officeSummary = changedOffices
                .map((o) => `${o.label}: ${formatStatusLabel(String(next[o.statusField]))}`)
                .join(', ');
              const message =
                officeSummary ||
                `Overall clearance status updated to ${formatStatusLabel(next.status)}.`;
              pushLiveAlert({
                dedupeKey: `clearance:${next.id}:${next.status}`,
                category: 'clearance',
                referenceCode: next.referenceCode,
                title: `Clearance Update (${next.referenceCode})`,
                message,
                status: next.status,
                linkPath: '/clearance/progress',
              });
            }
          }
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clearanceRequests')
    );

    // Live diff watcher for student's document requests
    const prevDocMap = new Map<string, DocumentRequest>();
    let initialDocsLoaded = false;
    const unsubDocs = onSnapshot(
      query(collection(db, 'documentRequests'), where('uid', '==', uid)),
      (snap) => {
        if (!initialDocsLoaded) {
          snap.docs.forEach((d) => {
            prevDocMap.set(d.id, { id: d.id, ...d.data() } as DocumentRequest);
          });
          initialDocsLoaded = true;
          return;
        }

        snap.docChanges().forEach((change) => {
          const next = { id: change.doc.id, ...change.doc.data() } as DocumentRequest;
          const prev = prevDocMap.get(change.doc.id);
          prevDocMap.set(change.doc.id, next);

          if (change.type === 'modified' && prev && prev.status !== next.status) {
            pushLiveAlert({
              dedupeKey: `document:${next.id}:${next.status}`,
              category: 'document',
              referenceCode: next.referenceCode,
              title: `${next.documentType} (${next.referenceCode})`,
              message: `Status changed from ${formatStatusLabel(prev.status)} to ${formatStatusLabel(next.status)}.${next.staffNote ? ` Note: ${next.staffNote}` : ''}`,
              status: next.status,
              linkPath: '/documents',
            });
          }
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'documentRequests')
    );

    // Live diff watcher for student's complaints
    const prevComplaintMap = new Map<string, Complaint>();
    let initialComplaintsLoaded = false;
    const unsubComplaints = onSnapshot(
      query(collection(db, 'complaints'), where('uid', '==', uid)),
      (snap) => {
        if (!initialComplaintsLoaded) {
          snap.docs.forEach((d) => {
            prevComplaintMap.set(d.id, { id: d.id, ...d.data() } as Complaint);
          });
          initialComplaintsLoaded = true;
          return;
        }

        snap.docChanges().forEach((change) => {
          const next = { id: change.doc.id, ...change.doc.data() } as Complaint;
          const prev = prevComplaintMap.get(change.doc.id);
          prevComplaintMap.set(change.doc.id, next);

          if (change.type === 'modified' && prev && prev.status !== next.status) {
            pushLiveAlert({
              dedupeKey: `complaint:${next.id}:${next.status}`,
              category: 'complaint',
              referenceCode: next.referenceCode,
              title: `Complaint ${next.referenceCode}`,
              message: `"${next.subject}" moved to ${formatStatusLabel(next.status)}.`,
              status: next.status,
              linkPath: '/complaints',
            });
          }
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'complaints')
    );

    return () => {
      unsubNotifs();
      unsubClearance();
      unsubDocs();
      unsubComplaints();
    };
  }, [authReady, firebaseUser, pushLiveAlert]);

  const isBootstrapAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email === BOOTSTRAP_ADMIN_EMAIL;

  const isAdmin = isBootstrapAdmin || isAdminDoc;
  const isStaff = isAdmin || staffRoleRecord?.role === 'staff';
  const isDepartment = isAdmin || staffRoleRecord?.role === 'department';
  const isStaffOrDept = isAdmin || Boolean(staffRoleRecord);

  const effectiveRole: UserRole = isAdmin
    ? 'admin'
    : staffRoleRecord?.role === 'department'
      ? 'department'
      : staffRoleRecord?.role === 'staff'
        ? 'staff'
        : profile?.role || 'student';

  const unreadCount = notifications.filter((n) => !n.read).length;

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const connectGoogleCalendar = useCallback(async (): Promise<string> => {
    setConnectingCalendar(true);
    try {
      const result = await signInWithPopup(auth, calendarProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;
      if (!token) {
        throw new Error('Google Calendar permission was not granted. Please approve calendar access to sync.');
      }
      const accountEmail = result.user.email || firebaseUser?.email || null;
      setInMemoryCalendarToken(token, accountEmail);
      setCalendarConnected(true);
      setCalendarAccountEmail(accountEmail);
      return token;
    } finally {
      setConnectingCalendar(false);
    }
  }, [firebaseUser]);

  const disconnectCalendarSession = useCallback(() => {
    clearInMemoryCalendarToken();
    setCalendarConnected(false);
    setCalendarAccountEmail(null);
  }, []);

  const getCalendarAccessToken = useCallback(() => {
    const token = getInMemoryCalendarToken();
    if (!token && calendarConnected) {
      setCalendarConnected(false);
      setCalendarAccountEmail(null);
    }
    return token;
  }, [calendarConnected]);

  const logout = async () => {
    clearInMemoryCalendarToken();
    setCalendarConnected(false);
    setCalendarAccountEmail(null);
    await signOut(auth);
  };

  const registerProfile = async (input: RegisterProfileInput) => {
    if (!firebaseUser) throw new Error('You must sign in first.');
    const uid = firebaseUser.uid;
    const email = (firebaseUser.email || '').trim().slice(0, 160);
    const payload = {
      uid,
      email,
      fullName: input.fullName.trim().slice(0, FIELD_LIMITS.fullName.max),
      studentId: input.studentId.trim().slice(0, FIELD_LIMITS.studentId.max),
      department: input.department.trim().slice(0, FIELD_LIMITS.department.max),
      program: (input.program || '').trim().slice(0, FIELD_LIMITS.program.max),
      phone: (input.phone || '').trim().slice(0, FIELD_LIMITS.phone.max),
      residence: (input.residence || '').trim().slice(0, FIELD_LIMITS.residence.max),
      role: isBootstrapAdmin ? 'admin' : 'student',
      notifyEmail: true,
      notifySms: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'users', uid), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
    }
  };

  const registerAdminAccount = async (input: RegisterAdminInput) => {
    if (!firebaseUser) throw new Error('You must sign in with Google first.');
    if (!firebaseUser.emailVerified) {
      throw new Error('Your Google account email must be verified before registering as an administrator.');
    }

    const uid = firebaseUser.uid;
    const email = (firebaseUser.email || '').trim().toLowerCase().slice(0, 160);
    const fullName = input.fullName.trim().slice(0, FIELD_LIMITS.fullName.max);
    const studentId = input.staffId.trim().slice(0, FIELD_LIMITS.studentId.max);
    const department = input.department.trim().slice(0, FIELD_LIMITS.department.max);
    const phone = (input.phone || '').trim().slice(0, FIELD_LIMITS.phone.max);
    const residence = (input.officeLocation || '').trim().slice(0, FIELD_LIMITS.residence.max);

    if (isBootstrapAdmin) {
      const batch = writeBatch(db);
      if (!isAdminDoc) {
        batch.set(doc(db, 'admins', uid), {
          uid,
          email,
          grantedBy: 'bootstrap',
          createdAt: serverTimestamp(),
        });
      }
      if (profile) {
        batch.update(doc(db, 'users', uid), {
          fullName,
          studentId,
          department,
          program: 'Campus Administration',
          phone,
          residence,
          role: 'admin',
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'users', uid), {
          uid,
          email,
          fullName,
          studentId,
          department,
          program: 'Campus Administration',
          phone,
          residence,
          role: 'admin',
          notifyEmail: true,
          notifySms: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      }
      return;
    }

    const normalizedCode = (input.inviteCode || '').trim().toUpperCase();
    if (!/^[a-zA-Z0-9_-]{6,40}$/.test(normalizedCode)) {
      throw new Error('Enter a valid Admin Invite Code issued by an existing campus administrator.');
    }

    const inviteRef = doc(db, 'adminInvites', normalizedCode);
    let inviteSnap;
    try {
      inviteSnap = await getDoc(inviteRef);
    } catch {
      throw new Error('This invite code is invalid, already used, or assigned to a different email address.');
    }

    if (!inviteSnap.exists()) {
      throw new Error('Admin invite code not found. Please confirm the code with your administrator.');
    }

    const inviteData = inviteSnap.data() as { status?: string; email?: string };
    if (inviteData.status !== 'pending') {
      throw new Error('This admin invite code has already been used or revoked.');
    }
    if ((inviteData.email || '').toLowerCase() !== email) {
      throw new Error(`This invite is issued for ${inviteData.email}. Switch to that Google account to accept it.`);
    }

    const batch = writeBatch(db);
    if (!isAdminDoc) {
      batch.set(doc(db, 'admins', uid), {
        uid,
        email,
        grantedBy: normalizedCode,
        createdAt: serverTimestamp(),
      });
    }

    if (profile) {
      batch.update(doc(db, 'users', uid), {
        fullName,
        studentId,
        department,
        program: 'Campus Administration',
        phone,
        residence,
        role: 'admin',
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'users', uid), {
        uid,
        email,
        fullName,
        studentId,
        department,
        program: 'Campus Administration',
        phone,
        residence,
        role: 'admin',
        notifyEmail: true,
        notifySms: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(inviteRef, {
      status: 'accepted',
      acceptedByUid: uid,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `adminInvites/${normalizedCode}`);
    }
  };

  const updateUserProfile = async (input: UpdateProfileInput) => {
    if (!firebaseUser) throw new Error('You must sign in first.');
    const uid = firebaseUser.uid;
    const payload = {
      fullName: input.fullName.trim().slice(0, FIELD_LIMITS.fullName.max),
      studentId: input.studentId.trim().slice(0, FIELD_LIMITS.studentId.max),
      department: input.department.trim().slice(0, FIELD_LIMITS.department.max),
      program: (input.program || '').trim().slice(0, FIELD_LIMITS.program.max),
      phone: (input.phone || '').trim().slice(0, FIELD_LIMITS.phone.max),
      residence: (input.residence || '').trim().slice(0, FIELD_LIMITS.residence.max),
      notifyEmail: Boolean(input.notifyEmail),
      notifySms: Boolean(input.notifySms),
      highContrast: typeof input.highContrast === 'boolean' ? input.highContrast : highContrast,
      screenReaderOptimized:
        typeof input.screenReaderOptimized === 'boolean'
          ? input.screenReaderOptimized
          : screenReaderOptimized,
      updatedAt: serverTimestamp(),
    };

    try {
      await updateDoc(doc(db, 'users', uid), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const markNotificationRead = useCallback(async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, 'notifications', n.id), {
          read: true,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'notifications');
    }
  }, [notifications]);

  const sendStudentNotification = useCallback(
    async (input: SendNotificationInput) => {
      if (!firebaseUser || !isStaffOrDept) return;
      const id = `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      try {
        await setDoc(doc(db, 'notifications', id), {
          recipientUid: input.recipientUid,
          createdByUid: firebaseUser.uid,
          category: input.category,
          entityId: input.entityId,
          referenceCode: input.referenceCode.slice(0, 32),
          title: input.title.trim().slice(0, 160),
          message: input.message.trim().slice(0, 600),
          status: input.status.slice(0, 40),
          linkPath: input.linkPath.slice(0, 120),
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
      }
    },
    [firebaseUser, isStaffOrDept]
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        staffRoleRecord,
        authReady,
        profileLoaded,
        effectiveRole,
        isAdmin,
        isBootstrapAdmin,
        isStaff,
        isDepartment,
        isStaffOrDept,
        theme,
        toggleTheme,
        highContrast,
        screenReaderOptimized,
        toggleHighContrast,
        toggleScreenReaderOptimized,
        calendarConnected,
        calendarAccountEmail,
        connectingCalendar,
        connectGoogleCalendar,
        disconnectCalendarSession,
        getCalendarAccessToken,
        signInWithGoogle,
        logout,
        registerProfile,
        registerAdminAccount,
        updateUserProfile,
        notifications,
        unreadCount,
        liveAlerts,
        dismissLiveAlert,
        markNotificationRead,
        markAllNotificationsRead,
        sendStudentNotification,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

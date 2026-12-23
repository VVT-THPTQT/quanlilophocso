import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  UserRole,
  User,
  School,
  ClassInfo,
  Student,
  AttendanceRecord,
  AttendanceSession,
  CompetitionRule,
  CompetitionLog,
  Violation,
  Achievement,
  NotificationItem,
  AssignmentItem,
  AuditLog,
  ClassRuleConfig,
  UserAccount,
  ClassOfficerRole,
  ClassOfficerAppointment,
  Teacher,
  AuthSession,
  ClassSubjectTeacher,
} from '../types';
import { StorageService } from '../services/storage';
import { FirebaseSyncService, FirebaseSyncStatus } from '../services/firebaseSyncService';
import { formatFriendlyFirestoreError } from '../firebase';

interface AppContextType {
  // Auth & Session
  currentUser: User | null;
  currentStudent: Student | null;
  activeRole: UserRole;
  isLoggedIn: boolean;
  selectedStudentForPortal: Student | null;
  loginAs: (
    role: UserRole,
    studentId?: string,
    customName?: string,
    targetClassId?: string,
    verifiedPhone?: string,
    parentType?: 'Cha' | 'Mẹ' | 'Người giám hộ'
  ) => void;
  logout: () => void;
  setSelectedStudentForPortal: (student: Student | null) => void;

  // Active Navigation
  activeTab: string;
  setActiveTab: (tab: string) => void;

  // Domain Entities
  school: School;
  classInfo: ClassInfo;
  allClasses: ClassInfo[];
  teachers: Teacher[];
  students: Student[];
  allStudents: Student[];
  accounts: UserAccount[];
  attendance: AttendanceRecord[];
  rules: CompetitionRule[];
  competitionLogs: CompetitionLog[];
  violations: Violation[];
  achievements: Achievement[];
  notifications: NotificationItem[];
  assignments: AssignmentItem[];
  auditLogs: AuditLog[];
  ruleConfig: ClassRuleConfig;

  // Cloud Sync & Device Persistence
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedTime: string | null;
  syncCloudNow: () => Promise<{ success: boolean; message: string }>;
  firebaseSyncStatus: FirebaseSyncStatus;
  connectFirebaseCloud: () => Promise<{ success: boolean; message: string }>;
  disconnectFirebaseCloud: () => Promise<void>;
  isSyncDevicesModalOpen: boolean;
  setIsSyncDevicesModalOpen: (open: boolean) => void;
  autoSaveMessage: string | null;
  lastAutoSavedAt: string | null;
  triggerAutoSaveNotice: (msg: string) => void;

  // Permissions & Score Editing Control
  canCurrentUserEditScores: boolean;
  allowTeachersEditScores: boolean;
  setTeacherScoreEditPermission: (teacherId: string, canEdit: boolean) => void;
  setAllTeachersScoreEditPermission: (canEdit: boolean) => void;

  // Teacher (GVCN & GVBM) Management Actions (Admin & BGH)
  addTeacher: (teacherData: Omit<Teacher, 'id'>, initialPassword?: string) => Teacher;
  bulkAddTeachers: (teachersData: Omit<Teacher, 'id'>[]) => { addedCount: number; updatedCount: number; teachers: Teacher[] };
  updateTeacher: (teacher: Teacher) => void;
  deleteTeacher: (teacherId: string) => void;

  // Class Subject Teachers (GV Bộ Môn Từng Lớp) Management (Admin & BGH)
  classSubjectTeachers: ClassSubjectTeacher[];
  addClassSubjectTeacher: (record: Omit<ClassSubjectTeacher, 'id'>) => ClassSubjectTeacher;
  updateClassSubjectTeacher: (record: ClassSubjectTeacher) => void;
  deleteClassSubjectTeacher: (id: string) => void;
  initDefaultSubjectTeachersForClass: (classId: string, className: string, forceReset?: boolean) => ClassSubjectTeacher[];
  copySubjectTeachersFromClass: (sourceClassId: string, targetClassId: string) => ClassSubjectTeacher[];
  batchAssignSubjectTeacher: (params: {
    targetClassIds: string[];
    subjectName: string;
    subjectCode?: string;
    teacherName: string;
    gender?: 'Nam' | 'Nữ';
    phoneNumber?: string;
    email?: string;
    notes?: string;
    canEditScores?: boolean;
    academicYear?: string;
  }) => { count: number; updatedClasses: string[] };
  quickReplaceTeacherAcrossClasses: (params: {
    subjectName: string;
    newTeacherName: string;
    gender?: 'Nam' | 'Nữ';
    phoneNumber?: string;
    email?: string;
    targetClassIds?: string[];
    grade?: number;
  }) => { count: number };

  // Password & Account Management Actions
  updateAccountPassword: (accountIdOrUsername: string, newPassword: string, updatedBy?: string) => Promise<boolean>;
  bulkResetStudentPasswords: (classId?: string, defaultPassword?: string, updatedBy?: string) => number;
  bulkSetClassPassword: (options: {
    classId?: string;
    strategy: 'custom' | 'studentCode' | 'dob' | 'random' | 'default';
    customPassword?: string;
    roles?: ('HOCSINH' | 'CANBOLOP')[];
    updatedBy?: string;
  }) => number;
  bulkSetStaffPassword: (options: {
    targetRole: 'BGH' | 'GVCN' | 'BCH';
    strategy: 'custom' | 'classCode' | 'phone' | 'random';
    customPassword?: string;
    updatedBy?: string;
  }) => number;
  addAccount: (account: Omit<UserAccount, 'id'>) => void;
  updateAccount: (accountId: string, updates: Partial<UserAccount>) => boolean;
  deleteAccount: (accountId: string) => void;

  // Actions
  refreshAllData: () => void;
  resetToDemoData: () => void;
  resetScoringData: () => Promise<void>;
  
  // Class & Grade Management (BGH & System Administration)
  addClass: (classData: Omit<ClassInfo, 'id'>) => void;
  updateClass: (classData: ClassInfo) => void;
  deleteClass: (classId: string) => Promise<{ success: boolean; message: string }>;
  selectClassForManagement: (classId: string) => void;
  resetClassesToDemo: () => void;

  // Student Actions
  addStudent: (data: Omit<Student, 'id' | 'totalScore' | 'weeklyScore' | 'monthlyScore'>) => void;
  bulkAddStudents: (
    studentsList: Omit<Student, 'id' | 'totalScore' | 'weeklyScore' | 'monthlyScore'>[],
    passwordOption?: {
      type: 'custom' | 'studentCode' | 'dob' | 'random' | 'default';
      customPassword?: string;
    },
    mode?: 'replace' | 'append'
  ) => Student[];
  updateStudent: (student: Student) => void;
  deleteStudent: (studentId: string) => void;
  deleteStudents: (studentIds: string[]) => void;
  deduplicateClassStudents: (classId?: string) => Student[];
  restoreDefaultRoster: (targetClassId?: string) => Student[];
  
  // Attendance Actions
  saveAttendanceForDate: (records: AttendanceRecord[]) => void;
  recordSingleAttendance: (record: AttendanceRecord) => void;
  quickCheckInAllPresent: (date: string, session?: AttendanceSession) => void;
  syncAllAttendanceScoresWithQD88: () => { totalUpdated: number; message: string };

  // Competition Actions
  addScoreLog: (log: Omit<CompetitionLog, 'id' | 'createdAt'>) => void;
  addCompetitionScore: (log: Omit<CompetitionLog, 'id' | 'createdAt'>) => void;
  batchAddCompetitionScores: (logs: (Omit<CompetitionLog, 'id' | 'createdAt'> & { id?: string; reportId?: string })[]) => void;
  updateCompetitionScore: (log: CompetitionLog) => void;
  deleteCompetitionLog: (logId: string) => void;
  applyWeeklyScores: (studentScores: { studentId: string; weeklyScore: number; deltaPoints?: number }[], weekTitle?: string) => void;
  addRule: (rule: Omit<CompetitionRule, 'id'>) => void;
  updateRule: (rule: CompetitionRule) => void;
  deleteRule: (ruleId: string) => void;
  resetRulesToDecision88: () => void;

  // Violation Actions
  addViolation: (violation: Omit<Violation, 'id' | 'createdAt'>) => void;
  batchAddViolations: (violations: Omit<Violation, 'id' | 'createdAt'>[]) => void;
  approveViolation: (violationId: string) => void;
  rejectViolation: (violationId: string) => void;
  updateViolation: (violation: Violation) => void;
  deleteViolation: (violationId: string) => void;
  appealViolation: (violationId: string, reason: string, by?: string) => void;
  respondToAppeal: (violationId: string, accepted: boolean, note: string, by?: string) => void;

  // Achievement Actions
  addAchievement: (achievement: Omit<Achievement, 'id' | 'createdAt'>) => void;
  batchAddAchievements: (achievements: Omit<Achievement, 'id' | 'createdAt'>[]) => void;
  approveAchievement: (achievementId: string) => void;
  rejectAchievement: (achievementId: string) => void;
  updateAchievement: (achievement: Achievement) => void;
  deleteAchievement: (achievementId: string) => void;

  // Notification & Assignment Actions
  addNotification: (notification: Omit<NotificationItem, 'id' | 'readBy'>) => void;
  markNotificationAsRead: (notificationId: string) => void;
  deleteNotification: (notificationId: string) => void;
  toggleNotificationCompleted: (notificationId: string) => void;

  addAssignment: (assignment: Omit<AssignmentItem, 'id' | 'completedBy'>) => void;
  toggleAssignmentComplete: (assignmentId: string, studentId: string, note?: string) => void;
  toggleCompleteAssignment: (assignmentId: string, studentId: string, note?: string) => void;
  toggleAssignmentCompleted: (assignmentId: string) => void;
  deleteAssignment: (assignmentId: string) => void;
  deleteAssignments: (assignmentIds: string[]) => void;

  // GVCN Filter Settings: Lọc bỏ thông tin đã thực hiện xong
  filterCompletedInfo: boolean;
  setFilterCompletedInfo: (hide: boolean) => void;

  // Settings Actions
  updateClassInfo: (classInfo: ClassInfo) => void;
  updateSchool: (school: School) => void;
  updateRuleConfig: (config: ClassRuleConfig) => void;

  // Class Officer Appointments & Access Control
  officerAppointments: ClassOfficerAppointment[];
  appointOfficer: (role: ClassOfficerRole, studentId: string, responsibilities?: string) => void;
  removeOfficer: (role: ClassOfficerRole) => void;
  isCurrentUserOfficer: boolean;
  canAccessOfficerReport: boolean;
  isOfficerAppointmentModalOpen: boolean;
  setIsOfficerAppointmentModalOpen: (open: boolean) => void;

  // Modal Triggers
  isViolationOpen: boolean;
  setIsViolationOpen: (open: boolean) => void;
  isAchievementOpen: boolean;
  setIsAchievementOpen: (open: boolean) => void;
  isAddScoreOpen: boolean;
  setIsAddScoreOpen: (open: boolean) => void;
  isFirebaseModalOpen: boolean;
  setIsFirebaseModalOpen: (open: boolean) => void;
  isClassOfficerModalOpen: boolean;
  setIsClassOfficerModalOpen: (open: boolean) => void;
  isShareModalOpen: boolean;
  setIsShareModalOpen: (open: boolean) => void;
  isTeacherProfileModalOpen: boolean;
  setIsTeacherProfileModalOpen: (open: boolean) => void;
  isAdminPasswordModalOpen: boolean;
  setIsAdminPasswordModalOpen: (open: boolean) => void;

  // Teacher (GVCN) Profile Self-Update Actions
  updateGVCNProfile: (data: {
    teacherId?: string;
    classId?: string;
    className?: string;
    fullName: string;
    phoneNumber?: string;
    email?: string;
    subject?: string;
    gender?: 'Nam' | 'Nữ';
    room?: string;
    slogan?: string;
    notes?: string;
    password?: string;
  }) => Promise<{ success: boolean; message: string }>;

  // Admin Self Password & Profile Update Actions
  updateAdminPassword: (
    newPassword: string,
    profileUpdates?: { fullName?: string; phoneNumber?: string; email?: string }
  ) => Promise<{ success: boolean; message: string }>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>('GVCN');
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [selectedStudentForPortal, setSelectedStudentForPortal] = useState<Student | null>(null);
  const [isViolationOpen, setIsViolationOpen] = useState<boolean>(false);
  const [isAchievementOpen, setIsAchievementOpen] = useState<boolean>(false);
  const [isAddScoreOpen, setIsAddScoreOpen] = useState<boolean>(false);
  const [isFirebaseModalOpen, setIsFirebaseModalOpen] = useState<boolean>(false);
  const [isClassOfficerModalOpen, setIsClassOfficerModalOpen] = useState<boolean>(false);
  const [isOfficerAppointmentModalOpen, setIsOfficerAppointmentModalOpen] = useState<boolean>(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [isSyncDevicesModalOpen, setIsSyncDevicesModalOpen] = useState<boolean>(false);
  const [isTeacherProfileModalOpen, setIsTeacherProfileModalOpen] = useState<boolean>(false);
  const [isAdminPasswordModalOpen, setIsAdminPasswordModalOpen] = useState<boolean>(false);

  // States
  const [school, setSchool] = useState<School>(StorageService.getSchool());
  const [classInfo, setClassInfo] = useState<ClassInfo>(StorageService.getClassInfo());
  const [allClasses, setAllClasses] = useState<ClassInfo[]>(StorageService.getAllClasses());
  const [teachers, setTeachers] = useState<Teacher[]>(StorageService.getTeachers());
  const [classSubjectTeachers, setClassSubjectTeachers] = useState<ClassSubjectTeacher[]>(() =>
    StorageService.getClassSubjectTeachers()
  );
  const [allStudents, setAllStudents] = useState<Student[]>(StorageService.getStudents());
  const [accounts, setAccounts] = useState<UserAccount[]>(StorageService.getAccounts());
  const [officerAppointments, setOfficerAppointments] = useState<ClassOfficerAppointment[]>(
    StorageService.getOfficerAppointments()
  );
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(StorageService.getAttendance());
  const [rules, setRules] = useState<CompetitionRule[]>(StorageService.getRules());
  const [competitionLogs, setCompetitionLogs] = useState<CompetitionLog[]>(StorageService.getCompetitionLogs());
  const [violations, setViolations] = useState<Violation[]>(StorageService.getViolations());
  const [achievements, setAchievements] = useState<Achievement[]>(StorageService.getAchievements());
  const [notifications, setNotifications] = useState<NotificationItem[]>(StorageService.getNotifications());
  const [assignments, setAssignments] = useState<AssignmentItem[]>(StorageService.getAssignments());
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(StorageService.getAuditLogs());
  const [ruleConfig, setRuleConfig] = useState<ClassRuleConfig>(StorageService.getRuleConfig());
  const [filterCompletedInfo, setFilterCompletedInfoState] = useState<boolean>(() =>
    StorageService.getFilterCompletedInfo()
  );

  const setFilterCompletedInfo = useCallback((hide: boolean) => {
    StorageService.setFilterCompletedInfo(hide);
    setFilterCompletedInfoState(hide);
  }, []);

  // Cloud Sync state
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>(
    StorageService.getSyncMeta().status
  );
  const [lastSyncedTime, setLastSyncedTime] = useState<string | null>(
    StorageService.getSyncMeta().lastSyncedAt
  );
  const [firebaseSyncStatus, setFirebaseSyncStatus] = useState<FirebaseSyncStatus>(() =>
    FirebaseSyncService.getStatus()
  );

  const connectFirebaseCloud = useCallback(async () => {
    const res = await FirebaseSyncService.signInWithGoogle();
    return res;
  }, []);

  const disconnectFirebaseCloud = useCallback(async () => {
    await FirebaseSyncService.signOutGoogle();
  }, []);

  // Auto-Save notification feedback state
  const [autoSaveMessage, setAutoSaveMessage] = useState<string | null>(null);
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState<string | null>(
    StorageService.getSyncMeta().lastSyncedAt || new Date().toLocaleTimeString('vi-VN')
  );

  const autoSaveTimeoutRef = useRef<any>(null);
  const triggerAutoSaveNotice = useCallback((msg: string) => {
    setAutoSaveMessage(msg);
    const nowTime = new Date().toLocaleTimeString('vi-VN');
    setLastAutoSavedAt(nowTime);
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    autoSaveTimeoutRef.current = setTimeout(() => {
      setAutoSaveMessage(null);
    }, 4000);
  }, []);

  // Filter students for the active classInfo
  const students = React.useMemo(() => {
    if (!classInfo || !classInfo.id) return [];
    return (allStudents || []).filter(
      (s) => s.classId === classInfo.id || (!s.classId && classInfo.id === 'cls-11a2')
    );
  }, [allStudents, classInfo?.id]);

  // Reload all states from StorageService (stable reference, zero render loops)
  const refreshAllData = useCallback(() => {
    setSchool(StorageService.getSchool());
    const currentClass = StorageService.getClassInfo();
    setClassInfo(currentClass);
    setAllClasses(StorageService.getAllClasses());
    setTeachers(StorageService.getTeachers());
    setClassSubjectTeachers(StorageService.getClassSubjectTeachers());
    const loadedStudents = StorageService.getStudents();
    setAllStudents((prev) => {
      if (
        prev &&
        prev.length === loadedStudents.length &&
        prev.every(
          (s, i) =>
            s.id === loadedStudents[i].id &&
            s.totalScore === loadedStudents[i].totalScore &&
            s.weeklyScore === loadedStudents[i].weeklyScore &&
            s.monthlyScore === loadedStudents[i].monthlyScore &&
            s.officerRole === loadedStudents[i].officerRole &&
            s.fullName === loadedStudents[i].fullName &&
            s.group === loadedStudents[i].group
        )
      ) {
        return prev;
      }
      return loadedStudents;
    });
    setAccounts(StorageService.getAccounts());
    setOfficerAppointments(StorageService.getOfficerAppointments());
    setAttendance(StorageService.getAttendance());
    setRules(StorageService.getRules());
    setCompetitionLogs(StorageService.getCompetitionLogs());
    setViolations(StorageService.getViolations());
    setAchievements(StorageService.getAchievements());
    setNotifications(StorageService.getNotifications());
    setAssignments(StorageService.getAssignments());
    setAuditLogs(StorageService.getAuditLogs());
    setRuleConfig(StorageService.getRuleConfig());

    const meta = StorageService.getSyncMeta();
    setCloudSyncStatus(meta.status);
    setLastSyncedTime(meta.lastSyncedAt);

    // Synchronize GVCN session info if modified
    const currentSession = StorageService.getAuthSession();
    if (currentSession && (currentSession.user || currentSession.currentUser)) {
      const sessUser = currentSession.user || currentSession.currentUser;
      if (sessUser.role === 'GVCN') {
        setCurrentUser((prev) => {
          if (!prev || prev.role !== 'GVCN') return sessUser;
          if (
            prev.fullName !== sessUser.fullName ||
            prev.phoneNumber !== sessUser.phoneNumber ||
            prev.email !== sessUser.email
          ) {
            return { ...prev, ...sessUser };
          }
          return prev;
        });
      }
    }

    // Sync selected student if any without triggering re-render loops
    setSelectedStudentForPortal((prev) => {
      if (!prev) return null;
      const updated = loadedStudents.find((s) => s.id === prev.id);
      if (!updated) return prev;
      if (
        prev.fullName === updated.fullName &&
        prev.totalScore === updated.totalScore &&
        prev.weeklyScore === updated.weeklyScore &&
        prev.monthlyScore === updated.monthlyScore &&
        prev.officerRole === updated.officerRole
      ) {
        return prev;
      }
      return updated;
    });
  }, []);

  // Initial load, Session Restoration & URL Auto-Sync
  useEffect(() => {
    // 0. Tự động kiểm tra làm mới dữ liệu điểm cộng/trừ thi đua theo QĐ 88 (bắt đầu lại từ 100đ gốc)
    try {
      StorageService.checkAndApplyCleanScoringMigration();
    } catch (e) {
      console.warn('Scoring migration on load error:', e);
    }

    // 0. Ensure officer appointments, student profiles, and accounts are 100% consistent across all classes
    try {
      StorageService.syncOfficerAppointmentsWithStudentsAndAccounts();
      setAccounts(StorageService.getAccounts());
      setAllStudents(StorageService.getStudents());
      setOfficerAppointments(StorageService.getOfficerAppointments());
    } catch (e) {
      console.warn('Sync officer appointments on load error:', e);
    }

    // 1. Restore authenticated session (Mobile & Desktop persistence without resetting!)
    const savedSession = StorageService.getAuthSession();
    const restoredUser = savedSession ? (savedSession.user || savedSession.currentUser) : null;
    const restoredRole = savedSession ? (savedSession.role || savedSession.activeRole) : null;
    if (savedSession && restoredUser && restoredRole) {
      setCurrentUser(restoredUser);
      setActiveRole(restoredRole);
      setIsLoggedIn(true);
      if (savedSession.activeTab) {
        setActiveTab(savedSession.activeTab);
      }
      if (savedSession.selectedClassId) {
        const foundClass = StorageService.getAllClasses().find(
          (c) => c.id === savedSession.selectedClassId || c.name === savedSession.selectedClassId
        );
        if (foundClass) {
          setClassInfo(foundClass);
        }
      }
      if (savedSession.selectedStudentId) {
        const foundStudent = StorageService.getStudents().find((s) => s.id === savedSession.selectedStudentId);
        if (foundStudent) {
          setSelectedStudentForPortal(foundStudent);
        }
      }
    }

    // 2. Check if URL contains share/sync payload
    if (typeof window !== 'undefined') {
      try {
        let syncData: string | null = null;

        // Check hash e.g. #share?syncData=...
        if (window.location.hash.includes('syncData=')) {
          const hashQuery = window.location.hash.split('?')[1] || window.location.hash.slice(1);
          const params = new URLSearchParams(hashQuery);
          syncData = params.get('syncData');
        } else if (window.location.search.includes('syncData=')) {
          // Check search params
          const params = new URLSearchParams(window.location.search);
          syncData = params.get('syncData');
        }

        if (syncData) {
          const result = StorageService.importSharePayload(syncData);
          if (result.success) {
            console.log('Auto-synced class data from share link:', result.message);
          }
        }
      } catch (err) {
        console.error('Error importing sync data from URL on load:', err);
      }
    }

    refreshAllData();

    // 2b. Bridge Firebase Cloud Firestore On-Demand + Cache Multi-Device Sync (NO onSnapshot)
    FirebaseSyncService.configureBridge(
      () => StorageService.getFullSyncPayload(),
      (remoteState) => {
        StorageService.mergeRemoteStateDirectly(remoteState);
        refreshAllData();
      }
    );
    const unsubFirebaseStatus = FirebaseSyncService.subscribeStatus((st) => {
      setFirebaseSyncStatus(st);
      const meta = StorageService.getSyncMeta();
      const hasPersistentServer =
        meta.persistent === true &&
        (meta.storage === 'redis' ||
          meta.storage === 'vercel-blob' ||
          meta.storage === 'firebase-rtdb' ||
          meta.storage === 'disk');
      if (st.quotaExceeded || st.error) {
        // Keep synced status green if Vercel persistent server storage (Redis/Blob) is active
        setCloudSyncStatus(hasPersistentServer ? 'synced' : 'error');
      } else if (st.connected && st.isAuthorized) {
        setCloudSyncStatus(st.syncing ? 'syncing' : 'synced');
        if (st.lastSyncedAt) setLastSyncedTime(st.lastSyncedAt);
      }
    });
    const unsubFirebaseAuth = FirebaseSyncService.subscribeAuth();

    // 3. Initial sync with Vercel / Node server backend (always runs once to detect persistent Redis/Blob/Disk storage)
    let lastKnownServerTs = 0;
    let serverHasPersistentBackend = false;

    StorageService.syncWithCloudServer()
      .then((res) => {
        refreshAllData();
        const isServerPersistent =
          res.success &&
          res.persistent !== false &&
          res.storage !== 'vercel-tmp';
        serverHasPersistentBackend = isServerPersistent;
        if (isServerPersistent) {
          setCloudSyncStatus('synced');
          setLastSyncedTime(new Date().toISOString());
        } else if (!FirebaseSyncService.isActive()) {
          setCloudSyncStatus(res.persistent === false ? 'error' : 'idle');
        }
      })
      .catch(() => {
        if (!FirebaseSyncService.isActive()) {
          setCloudSyncStatus('idle');
        }
      });

    // 3b. Lightweight cross-device auto-pull ONLY when server persistent storage (Redis/Blob/Disk) is active.
    // NEVER calls Firestore — uses tiny 60-byte /api/sync/check endpoint every 20s while tab is visible.
    const checkServerForUpdates = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (StorageService.hasPendingLocalChanges()) return;
      try {
        const res = await fetch(`/api/sync/check?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const info = await res.json();
        const isPersistent =
          info?.persistent === true &&
          info?.storage &&
          info.storage !== 'vercel-tmp';
        serverHasPersistentBackend = isPersistent;
        if (!isPersistent) return;

        const remoteTs = Number(info?.timestamp || 0);
        if (remoteTs > 0 && lastKnownServerTs > 0 && remoteTs > lastKnownServerTs) {
          const pullRes = await StorageService.syncWithCloudServer();
          if (pullRes.success) {
            lastKnownServerTs = remoteTs;
            refreshAllData();
            setCloudSyncStatus('synced');
            setLastSyncedTime(info.lastUpdated || new Date().toISOString());
          }
        } else if (remoteTs > 0 && lastKnownServerTs === 0) {
          lastKnownServerTs = remoteTs;
        }
      } catch {
        // ignore transient network glitches
      }
    };

    const serverCheckInterval = window.setInterval(() => {
      if (serverHasPersistentBackend) {
        checkServerForUpdates().catch(() => {});
      }
    }, 20000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && serverHasPersistentBackend) {
        checkServerForUpdates().catch(() => {});
      }
    };

    // Cross-tab and local mutation listeners (NO background Firestore polling storms)
    const handleStorageChange = () => {
      refreshAllData();
    };

    const handleCloudSyncing = () => {
      setCloudSyncStatus('syncing');
    };

    const handleCloudPushed = (e: any) => {
      const failed = e?.detail?.success === false || e?.detail?.persistent === false;
      setCloudSyncStatus(failed ? 'error' : 'synced');
      if (e?.detail?.success !== false) {
        const time = e?.detail?.timestamp || new Date().toISOString();
        setLastSyncedTime(time);
      }
    };

    const handleOnline = () => {
      if (StorageService.hasPendingLocalChanges()) {
        StorageService.scheduleCloudSync(1500);
      } else if (serverHasPersistentBackend) {
        checkServerForUpdates().catch(() => {});
      }
    };

    const handleOffline = () => {
      setCloudSyncStatus('error');
    };

    const handleLocalMutation = () => {
      if (FirebaseSyncService.isQuotaCoolingDown() && !serverHasPersistentBackend) return;
      setCloudSyncStatus('syncing');
      StorageService.scheduleCloudSync(1500);
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('so_thi_dua_storage_synced', handleStorageChange);
    window.addEventListener('so_thi_dua_cloud_syncing', handleCloudSyncing);
    window.addEventListener('so_thi_dua_cloud_pushed', handleCloudPushed);
    window.addEventListener('so_thi_dua_local_mutation', handleLocalMutation);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(serverCheckInterval);
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('so_thi_dua_storage_synced', handleStorageChange);
      window.removeEventListener('so_thi_dua_cloud_syncing', handleCloudSyncing);
      window.removeEventListener('so_thi_dua_cloud_pushed', handleCloudPushed);
      window.removeEventListener('so_thi_dua_local_mutation', handleLocalMutation);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      unsubFirebaseStatus();
      unsubFirebaseAuth();
    };
  }, [refreshAllData]);

  // Auth Functions
  const loginAs = (
    role: UserRole,
    studentId?: string,
    customName?: string,
    targetClassId?: string,
    verifiedPhone?: string,
    parentType?: 'Cha' | 'Mẹ' | 'Người giám hộ'
  ) => {
    let activeClass = classInfo;
    if (targetClassId) {
      const found = (allClasses || []).find((c) => c.id === targetClassId || c.classCode === targetClassId || c.name === targetClassId);
      if (found) {
        activeClass = found;
        try {
          StorageService.saveClassInfo(found);
        } catch (e) {
          console.error('Error saving class info in loginAs:', e);
        }
        setClassInfo(found);
      }
    }

    const currentClassStudents = allStudents.filter(
      (s) => s.classId === activeClass.id || (!s.classId && activeClass.id === 'cls-11a2')
    );

    setActiveRole(role);
    setIsLoggedIn(true);

    let resolvedUser: User;
    let targetTab = 'dashboard';
    let targetStudent: Student | null = null;

    if (role === 'GVCN') {
      resolvedUser = {
        id: `user-gvcn-${activeClass.id}`,
        username: activeClass.classCode || `gvcn_${activeClass.name.toLowerCase()}`,
        fullName: customName || activeClass.homeroomTeacher || 'VÕ VĂN TRIẾT',
        role: 'GVCN',
        classId: activeClass.id,
        className: activeClass.name,
        phoneNumber: activeClass.teacherPhone,
        email: activeClass.teacherEmail,
      };
      targetTab = 'dashboard';
      setCurrentUser(resolvedUser);
      setActiveTab(targetTab);
    } else if (role === 'CANBOLOP') {
      // 1. Look for appointed student if studentId matches or if customName matches role
      const classAppointments = StorageService.getOfficerAppointments(activeClass.id);
      let targetAppointment: ClassOfficerAppointment | undefined;

      if (studentId) {
        targetAppointment = classAppointments.find(
          (a) => a.studentId === studentId || a.studentCode?.toLowerCase() === studentId.toLowerCase()
        );
      }
      if (!targetAppointment && customName) {
        targetAppointment = classAppointments.find(
          (a) => a.role === customName || a.studentName.trim().toLowerCase() === customName.trim().toLowerCase()
        );
      }
      if (!targetAppointment && classAppointments.length > 0) {
        targetAppointment = classAppointments[0];
      }

      const matchedStudent = targetAppointment
        ? allStudents.find((s) => s.id === targetAppointment?.studentId) ||
          allStudents.find((s) => targetAppointment?.studentCode && s.studentCode?.toLowerCase() === targetAppointment.studentCode.toLowerCase()) ||
          allStudents.find((s) => s.id === studentId || s.studentCode?.toLowerCase() === studentId?.toLowerCase())
        : allStudents.find((s) => s.id === studentId || s.studentCode?.toLowerCase() === studentId?.toLowerCase()) ||
          (customName ? allStudents.find((s) => s.fullName.trim().toLowerCase() === customName.trim().toLowerCase()) : null) ||
          currentClassStudents.find((s) => s.officerRole) ||
          currentClassStudents[0] ||
          allStudents[0];

      targetStudent = matchedStudent || null;

      if (targetStudent) {
        if (targetStudent.classId) {
          const matchedClass = allClasses.find((c) => c.id === targetStudent.classId);
          if (matchedClass) {
            activeClass = matchedClass;
            StorageService.saveClassInfo(matchedClass);
            setClassInfo(matchedClass);
          }
        }
        setSelectedStudentForPortal(targetStudent);
        const resolvedOfficerRole =
          targetAppointment?.role ||
          targetStudent.officerRole ||
          StorageService.getStudentOfficerRole(activeClass.id, targetStudent.id) ||
          (customName as any) ||
          'Lớp trưởng';

        resolvedUser = {
          id: `user-cb-${targetStudent.id}`,
          username: `canbo_${targetStudent.studentCode.toLowerCase()}`,
          fullName: targetStudent.fullName,
          studentCode: targetStudent.studentCode,
          role: 'CANBOLOP',
          officerRole: resolvedOfficerRole,
          studentId: targetStudent.id,
          classId: targetStudent.classId || activeClass.id,
          className: activeClass.name,
        };

        // Guarantee active appointment exists so the user has full officer privileges
        try {
          const currentApps = StorageService.getOfficerAppointments(activeClass.id);
          const hasApp = currentApps.some((a) => a.studentId === targetStudent?.id || a.role === resolvedOfficerRole);
          if (!hasApp) {
            StorageService.appointOfficer({
              classId: activeClass.id,
              role: resolvedOfficerRole as ClassOfficerRole,
              studentId: targetStudent.id,
              appointedBy: activeClass.homeroomTeacher || 'GVCN',
              responsibilities: `Đảm nhiệm chức danh ${resolvedOfficerRole}`,
            });
          }
        } catch {
          // ignore error in sync
        }
      } else {
        resolvedUser = {
          id: `user-cb-${Date.now()}`,
          username: 'canbolop',
          fullName: customName || 'Cán bộ lớp',
          role: 'CANBOLOP',
          classId: activeClass.id,
          className: activeClass.name,
        };
      }
      targetTab = 'officer_portal';
      setCurrentUser(resolvedUser);
      setActiveTab(targetTab);
    } else if (role === 'HOCSINH') {
      const matchedStudent =
        allStudents.find((s) => s.id === studentId || s.studentCode?.toLowerCase() === studentId?.toLowerCase()) ||
        (customName ? allStudents.find((s) => s.fullName.trim().toLowerCase() === customName.trim().toLowerCase()) : null) ||
        currentClassStudents.find((s) => s.id === studentId) ||
        currentClassStudents[0] ||
        allStudents[0];

      targetStudent = matchedStudent || null;

      if (targetStudent) {
        if (targetStudent.classId) {
          const matchedClass = allClasses.find((c) => c.id === targetStudent.classId);
          if (matchedClass) {
            activeClass = matchedClass;
            StorageService.saveClassInfo(matchedClass);
            setClassInfo(matchedClass);
          }
        }
        setSelectedStudentForPortal(targetStudent);
        const appointedRole =
          StorageService.getStudentOfficerRole(activeClass.id, targetStudent.id) || targetStudent.officerRole;

        resolvedUser = {
          id: `user-hs-${targetStudent.id}`,
          username: targetStudent.studentCode.toLowerCase(),
          fullName: customName || targetStudent.fullName,
          studentCode: targetStudent.studentCode,
          role: 'HOCSINH',
          officerRole: appointedRole,
          studentId: targetStudent.id,
          classId: targetStudent.classId || activeClass.id,
          className: activeClass.name,
        };
      } else {
        const studentFullName = customName || 'Học sinh';
        resolvedUser = {
          id: `user-hs-${Date.now()}`,
          username: studentId || 'hs_user',
          fullName: studentFullName,
          studentCode: studentId || 'HS11A201',
          role: 'HOCSINH',
          studentId: studentId || 'hs_user',
          classId: activeClass.id,
          className: activeClass.name,
        };
      }
      targetTab = 'student_portal';
      setCurrentUser(resolvedUser);
      setActiveTab(targetTab);
    } else if (role === 'PHUHUYNH') {
      const matchedStudent =
        allStudents.find((s) => s.id === studentId || s.studentCode?.toLowerCase() === studentId?.toLowerCase()) ||
        (customName ? allStudents.find((s) => s.fullName.trim().toLowerCase() === customName.trim().toLowerCase()) : null) ||
        currentClassStudents.find((s) => s.id === studentId) ||
        currentClassStudents[0] ||
        allStudents[0];

      targetStudent = matchedStudent || null;

      if (targetStudent) {
        if (targetStudent.classId) {
          const matchedClass = allClasses.find((c) => c.id === targetStudent.classId);
          if (matchedClass) {
            activeClass = matchedClass;
            StorageService.saveClassInfo(matchedClass);
            setClassInfo(matchedClass);
          }
        }
        setSelectedStudentForPortal(targetStudent);
        const resolvedParentTitle = customName
          ? customName
          : parentType
          ? `Phụ huynh (${parentType}: ${parentType === 'Cha' ? targetStudent.fatherName : targetStudent.motherName || ''} - em ${targetStudent.fullName})`
          : `Phụ huynh em ${targetStudent.fullName}`;

        resolvedUser = {
          id: `user-ph-${targetStudent.id}`,
          username: `ph_${targetStudent.studentCode.toLowerCase()}`,
          fullName: resolvedParentTitle,
          studentCode: targetStudent.studentCode,
          role: 'PHUHUYNH',
          studentId: targetStudent.id,
          classId: targetStudent.classId || activeClass.id,
          className: activeClass.name,
          phoneNumber: verifiedPhone || '',
          parentType: parentType,
          parentName: parentType === 'Cha' ? targetStudent.fatherName : parentType === 'Mẹ' ? targetStudent.motherName : undefined,
          isPhoneVerified: !!verifiedPhone,
        };
      } else {
        resolvedUser = {
          id: `user-ph-${Date.now()}`,
          username: 'phuhuynh',
          fullName: 'Phụ huynh học sinh',
          role: 'PHUHUYNH',
          classId: activeClass.id,
          className: activeClass.name,
          phoneNumber: verifiedPhone || '',
          parentType: parentType,
          isPhoneVerified: !!verifiedPhone,
        };
      }
      targetTab = 'parent_portal';
      setCurrentUser(resolvedUser);
      setActiveTab(targetTab);
    } else if (role === 'BCH') {
      resolvedUser = {
        id: 'user-bch',
        username: 'bch_doantruong',
        fullName: customName || 'BCH Đoàn Trường - Ban Thi Đua Cờ Đỏ',
        role: 'BCH',
        schoolId: school.id,
      };
      targetTab = 'bch_portal';
      setCurrentUser(resolvedUser);
      setActiveTab(targetTab);
    } else if (role === 'BGH') {
      resolvedUser = {
        id: 'user-bgh',
        username: 'bgh_hieutruong',
        fullName: customName || 'Thầy Nguyễn Trọng Tín (Hiệu Trưởng)',
        role: 'BGH',
        schoolId: school.id,
      };
      targetTab = 'bgh_portal';
      setCurrentUser(resolvedUser);
      setActiveTab(targetTab);
    } else if (role === 'ADMIN') {
      resolvedUser = {
        id: 'user-admin',
        username: 'admin_hethong',
        fullName: 'Quản trị viên Hệ thống THPT',
        role: 'ADMIN',
      };
      targetTab = 'admin_portal';
      setCurrentUser(resolvedUser);
      setActiveTab(targetTab);
    } else {
      resolvedUser = {
        id: `user-${Date.now()}`,
        username: 'user',
        fullName: customName || 'Người dùng',
        role,
      };
      setCurrentUser(resolvedUser);
    }

    // Persist active session across device refreshes, mobile & desktop
    try {
      StorageService.saveAuthSession({
        currentUser: resolvedUser,
        activeRole: role,
        isLoggedIn: true,
        lastActive: new Date().toISOString(),
        user: resolvedUser,
        role,
        activeTab: targetTab,
        selectedClassId: activeClass.id,
        selectedStudentId: targetStudent?.id,
        savedAt: new Date().toISOString(),
      });
    } catch (e) {
      console.error('Error saving auth session in loginAs:', e);
    }

    // Immediately refresh all data from localStorage cache, then do a scoped on-demand read if stale
    refreshAllData();
    if (FirebaseSyncService.isActive()) {
      FirebaseSyncService.syncScopeOnDemand({ classId: activeClass.id }).catch(() => {});
    } else {
      StorageService.syncWithCloudServer()
        .then((res) => {
          if (res.updated) refreshAllData();
        })
        .catch(() => {});
    }
  };

  const logout = () => {
    StorageService.clearAuthSession();
    setIsLoggedIn(false);
    setCurrentUser(null);
    setSelectedStudentForPortal(null);
    setActiveTab('dashboard');
  };

  const resetToDemoData = () => {
    // Đã vô hiệu hóa chức năng làm mới để tránh mất tài liệu hoặc báo cáo của người dùng
    console.warn('Chức năng làm mới app đã được vô hiệu hóa để bảo vệ an toàn tài liệu và báo cáo.');
  };

  const resetScoringData = useCallback(async () => {
    await StorageService.resetScoringData();
    setViolations([]);
    setAchievements([]);
    setCompetitionLogs([]);
    setAllStudents((prev) =>
      prev.map((s) => ({
        ...s,
        totalScore: 100,
        weeklyScore: 100,
        monthlyScore: 100,
        conduct: 'Tốt',
        conductAssessment: 'Đạt chuẩn rèn luyện',
      }))
    );
    const nowStr = new Date().toLocaleTimeString('vi-VN');
    triggerAutoSaveNotice(`Đã làm mới toàn bộ điểm cộng/trừ và nhật ký thi đua về 100đ ban đầu (${nowStr})`);
  }, [triggerAutoSaveNotice]);

  // Class Officer Appointments & Role Verification
  const appointOfficer = useCallback(
    (role: ClassOfficerRole, studentId: string, responsibilities?: string) => {
      StorageService.appointOfficer({
        classId: classInfo.id,
        role,
        studentId,
        appointedBy: currentUser?.fullName || classInfo.homeroomTeacher || 'VÕ VĂN TRIẾT (GVCN)',
        responsibilities,
      });
      refreshAllData();
      const nowStr = new Date().toLocaleTimeString('vi-VN');
      triggerAutoSaveNotice(`Đã tự lưu & đồng bộ bổ nhiệm ${role} lúc ${nowStr}`);
    },
    [classInfo.id, classInfo.homeroomTeacher, currentUser?.fullName, refreshAllData, triggerAutoSaveNotice]
  );

  const removeOfficer = useCallback(
    (role: ClassOfficerRole) => {
      StorageService.removeOfficerAppointment(
        classInfo.id,
        role,
        currentUser?.fullName || classInfo.homeroomTeacher || 'VÕ VĂN TRIẾT (GVCN)'
      );
      refreshAllData();
      const nowStr = new Date().toLocaleTimeString('vi-VN');
      triggerAutoSaveNotice(`Đã tự lưu & đồng bộ miễn nhiệm ${role} lúc ${nowStr}`);
    },
    [classInfo.id, classInfo.homeroomTeacher, currentUser?.fullName, refreshAllData, triggerAutoSaveNotice]
  );

  const isCurrentUserOfficer = React.useMemo(() => {
    if (!currentUser) return false;
    // System managers, homeroom teachers, and youth union supervisors have administrative oversight
    if (['GVCN', 'BGH', 'ADMIN', 'BCH'].includes(currentUser.role)) return true;

    // For CANBOLOP or HOCSINH: check active appointment signed by the class's Homeroom Teacher
    const targetClassId = currentUser.classId || classInfo.id;
    const targetClass = (allClasses || []).find((c) => c.id === targetClassId) || classInfo;
    const currentTeacher = targetClass?.homeroomTeacher || classInfo?.homeroomTeacher || '';

    const classAppointments = (officerAppointments || []).filter(
      (a) => a.classId === targetClassId || (!a.classId && targetClassId === 'cls-11a2')
    );

    const normalize = (name: string = '') =>
      name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/gvcn|\(|\)|thầy|cô|\s+/g, '')
        .trim();

    const normTeacher = normalize(currentTeacher);

    const match = classAppointments.find((a) => {
      const isStudentMatch =
        (currentUser.studentId && a.studentId === currentUser.studentId) ||
        (currentUser.studentCode && a.studentCode?.toLowerCase() === currentUser.studentCode.toLowerCase());
      if (!isStudentMatch) return false;

      // Verify appointed by the correct homeroom teacher
      if (!normTeacher) return true;
      const normAppointed = normalize(a.appointedBy);
      return normAppointed.includes(normTeacher) || normTeacher.includes(normAppointed);
    });

    return !!match;
  }, [currentUser, officerAppointments, classInfo, allClasses]);

  const canAccessOfficerReport = isCurrentUserOfficer;

  // Student CRUD
  const addStudent = (data: Omit<Student, 'id' | 'totalScore' | 'weeklyScore' | 'monthlyScore'>) => {
    StorageService.addStudent(data);
    refreshAllData();
  };

  const bulkAddStudents = (
    studentsList: Omit<Student, 'id' | 'totalScore' | 'weeklyScore' | 'monthlyScore'>[],
    passwordOption?: {
      type: 'custom' | 'studentCode' | 'dob' | 'random' | 'default';
      customPassword?: string;
    },
    mode: 'replace' | 'append' = 'replace'
  ) => {
    const created = StorageService.addStudents(studentsList, passwordOption, mode);
    refreshAllData();
    triggerAutoSaveNotice(`Đã lưu ${created.length} học sinh vào hệ thống`);
    return created;
  };

  const updateStudent = (student: Student) => {
    StorageService.updateStudent(student);
    refreshAllData();
  };

  const deleteStudent = (studentId: string) => {
    StorageService.deleteStudent(studentId);
    refreshAllData();
  };

  const deleteStudents = (studentIds: string[]) => {
    StorageService.deleteStudents(studentIds);
    refreshAllData();
  };

  const deduplicateClassStudents = (targetClassId?: string) => {
    const cleaned = StorageService.deduplicateClass(targetClassId || classInfo.id);
    refreshAllData();
    triggerAutoSaveNotice('Đã lọc và chỉ giữ 1 học sinh duy nhất cho mỗi em trong lớp');
    return cleaned;
  };

  const restoreDefaultRoster = (targetClassId?: string) => {
    const cId = targetClassId || classInfo.id || 'cls-11a2';
    const restored = StorageService.restoreDefaultRoster(cId);
    refreshAllData();
    triggerAutoSaveNotice(`Đã khôi phục danh sách học sinh chính thức của lớp`);
    return restored;
  };

  // Attendance
  const saveAttendanceForDate = (records: AttendanceRecord[]) => {
    StorageService.recordAttendanceForDate(records);
    refreshAllData();
    triggerAutoSaveNotice(`Đã lưu dữ liệu điểm danh (${records.length} học sinh)`);
  };

  const recordSingleAttendance = (record: AttendanceRecord) => {
    StorageService.recordAttendanceForDate([record]);
    refreshAllData();
    triggerAutoSaveNotice(`Đã lưu trạng thái điểm danh học sinh`);
  };

  const quickCheckInAllPresent = (date: string, session: AttendanceSession = 'morning') => {
    const records: AttendanceRecord[] = students.map((s) => ({
      id: `att-${date}-${session}-${s.id}`,
      classId: classInfo.id,
      studentId: s.id,
      date,
      session,
      status: 'present',
      recordedBy: currentUser?.fullName || classInfo.homeroomTeacher || 'GVCN',
      updatedAt: new Date().toISOString(),
    }));
    StorageService.recordAttendanceForDate(records);
    refreshAllData();
    const sessionName = session === 'afternoon' ? 'Buổi Chiều' : 'Buổi Sáng';
    triggerAutoSaveNotice(`Đã điểm danh tất cả ${records.length} học sinh có mặt ${sessionName} ngày ${date}`);
  };

  const syncAllAttendanceScoresWithQD88 = () => {
    const res = StorageService.syncAllAttendanceScoresWithQD88();
    refreshAllData();
    triggerAutoSaveNotice(res.message);
    return res;
  };

  // Competition
  const addScoreLog = (log: Omit<CompetitionLog, 'id' | 'createdAt'>) => {
    StorageService.addCompetitionScore(log);
    refreshAllData();
  };

  const batchAddCompetitionScores = (
    logs: (Omit<CompetitionLog, 'id' | 'createdAt'> & { id?: string; reportId?: string })[]
  ) => {
    StorageService.batchAddCompetitionScores(logs);
    refreshAllData();
    triggerAutoSaveNotice(`Đã ghi nhận điểm thi đua cho ${logs.length} học sinh`);
  };

  const applyWeeklyScores = (
    studentScores: { studentId: string; weeklyScore: number; deltaPoints?: number }[],
    weekTitle = 'Tuần'
  ) => {
    StorageService.applyWeeklyScores(studentScores, weekTitle);
    refreshAllData();
  };

  const addRule = (rule: Omit<CompetitionRule, 'id'>) => {
    StorageService.addRule(rule);
    refreshAllData();
  };

  const updateRule = (rule: CompetitionRule) => {
    StorageService.updateRule(rule);
    refreshAllData();
  };

  const deleteRule = (ruleId: string) => {
    StorageService.deleteRule(ruleId);
    refreshAllData();
  };

  const resetRulesToDecision88 = () => {
    StorageService.resetRulesToDecision88();
    refreshAllData();
  };

  // Violations
  const addViolation = (violation: Omit<Violation, 'id' | 'createdAt'>) => {
    StorageService.addViolation(violation);
    refreshAllData();
  };

  const batchAddViolations = (violations: Omit<Violation, 'id' | 'createdAt'>[]) => {
    StorageService.batchAddViolations(violations);
    refreshAllData();
    triggerAutoSaveNotice(`Đã ghi nhận vi phạm cho ${violations.length} học sinh`);
  };

  const approveViolation = (violationId: string) => {
    StorageService.approveViolation(violationId, currentUser?.fullName || 'VÕ VĂN TRIẾT (GVCN)');
    refreshAllData();
  };

  const rejectViolation = (violationId: string) => {
    StorageService.rejectViolation(violationId);
    refreshAllData();
  };

  const updateViolation = (violation: Violation) => {
    StorageService.updateViolation(violation);
    refreshAllData();
  };

  const deleteViolation = (violationId: string) => {
    StorageService.deleteViolation(violationId);
    refreshAllData();
  };

  const appealViolation = (violationId: string, reason: string, by?: string) => {
    StorageService.appealViolation(violationId, reason, by || currentUser?.fullName || 'GVCN');
    refreshAllData();
  };

  const respondToAppeal = (violationId: string, accepted: boolean, note: string, by?: string) => {
    StorageService.respondToAppeal(violationId, accepted, note, by || currentUser?.fullName || 'BCH Đoàn Trường');
    refreshAllData();
  };

  // Achievements
  const addAchievement = (achievement: Omit<Achievement, 'id' | 'createdAt'>) => {
    StorageService.addAchievement(achievement);
    refreshAllData();
  };

  const batchAddAchievements = (achievements: Omit<Achievement, 'id' | 'createdAt'>[]) => {
    StorageService.batchAddAchievements(achievements);
    refreshAllData();
    triggerAutoSaveNotice(`Đã ghi nhận khen thưởng cho ${achievements.length} học sinh`);
  };

  const approveAchievement = (achievementId: string) => {
    StorageService.approveAchievement(achievementId, currentUser?.fullName || 'VÕ VĂN TRIẾT (GVCN)');
    refreshAllData();
  };

  const rejectAchievement = (achievementId: string) => {
    StorageService.rejectAchievement(achievementId);
    refreshAllData();
  };

  const updateAchievement = (achievement: Achievement) => {
    StorageService.updateAchievement(achievement);
    refreshAllData();
  };

  const deleteAchievement = (achievementId: string) => {
    StorageService.deleteAchievement(achievementId);
    refreshAllData();
  };

  // Notifications & Assignments
  const addNotification = (notification: Omit<NotificationItem, 'id' | 'readBy'>) => {
    StorageService.addNotification(notification);
    refreshAllData();
  };

  const markNotificationAsRead = (notificationId: string) => {
    if (!currentUser) return;
    StorageService.markNotificationRead(notificationId, currentUser.id);
    refreshAllData();
  };

  const deleteNotification = (notificationId: string) => {
    StorageService.deleteNotification(notificationId);
    refreshAllData();
  };

  const toggleNotificationCompleted = (notificationId: string) => {
    const teacherName = currentUser?.fullName || classInfo?.homeroomTeacher || 'Võ Văn Triết (GVCN)';
    StorageService.toggleNotificationCompleted(notificationId, teacherName);
    refreshAllData();
  };

  const addAssignment = (assignment: Omit<AssignmentItem, 'id' | 'completedBy'>) => {
    StorageService.addAssignment(assignment);
    refreshAllData();
  };

  const toggleAssignmentComplete = (assignmentId: string, studentId: string, note?: string) => {
    StorageService.toggleStudentAssignment(assignmentId, studentId, note);
    refreshAllData();
  };

  const toggleAssignmentCompleted = (assignmentId: string) => {
    const teacherName = currentUser?.fullName || classInfo?.homeroomTeacher || 'Võ Văn Triết (GVCN)';
    StorageService.toggleAssignmentCompleted(assignmentId, teacherName);
    refreshAllData();
  };

  const deleteAssignment = (assignmentId: string) => {
    StorageService.deleteAssignment(assignmentId);
    refreshAllData();
  };

  const deleteAssignments = (assignmentIds: string[]) => {
    StorageService.deleteAssignments(assignmentIds);
    refreshAllData();
  };

  // Class & Grade Management (BGH & System Administration)
  const addClass = (classData: Omit<ClassInfo, 'id'>) => {
    StorageService.addClass(classData);
    refreshAllData();
  };

  const updateClass = (classData: ClassInfo) => {
    const nowIso = new Date().toISOString();
    const timestampedClass: ClassInfo = {
      ...classData,
      teacherUpdatedAt: nowIso,
      updatedAt: nowIso,
    };
    StorageService.updateClass(timestampedClass);
    if (classInfo.id === timestampedClass.id || classInfo.name === timestampedClass.name) {
      setClassInfo(timestampedClass);
    }
    setAllClasses((prev) =>
      prev.map((c) => (c.id === timestampedClass.id || c.name === timestampedClass.name ? { ...c, ...timestampedClass } : c))
    );
    if (
      currentUser?.role === 'GVCN' &&
      (currentUser.classId === timestampedClass.id || currentUser.className === timestampedClass.name)
    ) {
      const updatedUser: User = {
        ...currentUser,
        fullName: timestampedClass.homeroomTeacher || currentUser.fullName,
        phoneNumber: timestampedClass.teacherPhone,
        email: timestampedClass.teacherEmail,
      };
      setCurrentUser(updatedUser);
      const session = StorageService.getAuthSession();
      if (session) {
        StorageService.saveAuthSession({ ...session, user: updatedUser });
      }
    }
    refreshAllData();
    StorageService.pushToCloudServer().catch((e) => console.warn('Background push after updateClass:', e));
  };

  const deleteClass = async (classId: string): Promise<{ success: boolean; message: string }> => {
    const res = await StorageService.deleteClass(classId);
    refreshAllData();
    return res;
  };

  const selectClassForManagement = (classId: string) => {
    const freshClasses = StorageService.getAllClasses();
    const target =
      freshClasses.find((c) => c.id === classId || c.classCode === classId || c.name === classId) ||
      allClasses.find((c) => c.id === classId || c.classCode === classId || c.name === classId);
    if (target) {
      StorageService.saveClassInfo(target);
      setClassInfo(target);
      if (currentUser?.role === 'GVCN') {
        const updatedUser: User = {
          ...currentUser,
          classId: target.id,
          className: target.name,
          fullName: target.homeroomTeacher || currentUser.fullName,
          phoneNumber: target.teacherPhone,
          email: target.teacherEmail,
        };
        setCurrentUser(updatedUser);
        const session = StorageService.getAuthSession();
        if (session) {
          StorageService.saveAuthSession({ ...session, user: updatedUser, selectedClassId: target.id });
        }
      } else {
        const session = StorageService.getAuthSession();
        if (session) {
          StorageService.saveAuthSession({ ...session, selectedClassId: target.id });
        }
      }
      refreshAllData();
      // On-demand scoped read for the newly selected class (hits localStorage cache first)
      if (FirebaseSyncService.isActive()) {
        FirebaseSyncService.syncScopeOnDemand({ classId: target.id }).catch(() => {});
      }
    }
  };

  // Teacher (GVCN & Bộ môn) Management Actions (Admin & BGH)
  const addTeacher = (teacherData: Omit<Teacher, 'id'>, initialPassword?: string): Teacher => {
    const newTeacher = StorageService.addTeacher(
      teacherData,
      initialPassword,
      currentUser?.fullName || 'Ban Giám Hiệu'
    );
    refreshAllData();
    return newTeacher;
  };

  const bulkAddTeachers = useCallback((teachersData: Omit<Teacher, 'id'>[]) => {
    const res = StorageService.bulkAddTeachers(teachersData, currentUser?.fullName || 'Ban Giám Hiệu');
    refreshAllData();
    triggerAutoSaveNotice(`Đã cập nhật danh sách giáo viên (${res.addedCount} thêm mới, ${res.updatedCount} cập nhật)`);
    return res;
  }, [currentUser?.fullName, refreshAllData, triggerAutoSaveNotice]);

  const updateTeacher = (teacher: Teacher) => {
    StorageService.updateTeacher(teacher, currentUser?.fullName || 'Ban Giám Hiệu');
    const targetClassId = teacher.classId || teacher.assignedClassId;
    const targetClassName = teacher.className || teacher.assignedClassName;
    if (
      classInfo.id === targetClassId ||
      classInfo.name === targetClassName ||
      classInfo.homeroomTeacher === teacher.fullName
    ) {
      setClassInfo({
        ...classInfo,
        homeroomTeacher: teacher.fullName,
        teacherPhone: teacher.phoneNumber !== undefined ? teacher.phoneNumber : classInfo.teacherPhone,
        teacherEmail: teacher.email !== undefined ? teacher.email : classInfo.teacherEmail,
      });
    }
    if (
      currentUser?.role === 'GVCN' &&
      (currentUser.classId === targetClassId ||
        currentUser.className === targetClassName ||
        currentUser.fullName === teacher.fullName)
    ) {
      const updatedUser: User = {
        ...currentUser,
        fullName: teacher.fullName,
        phoneNumber: teacher.phoneNumber !== undefined ? teacher.phoneNumber : currentUser.phoneNumber,
        email: teacher.email !== undefined ? teacher.email : currentUser.email,
      };
      setCurrentUser(updatedUser);
      const session = StorageService.getAuthSession();
      if (session) {
        StorageService.saveAuthSession({ ...session, user: updatedUser });
      }
    }
    refreshAllData();
  };

  const deleteTeacher = (teacherId: string) => {
    StorageService.deleteTeacher(teacherId, currentUser?.fullName || 'Ban Giám Hiệu');
    refreshAllData();
  };

  // Class Subject Teachers Management (GV Bộ Môn Từng Lớp)
  const addClassSubjectTeacher = useCallback((record: Omit<ClassSubjectTeacher, 'id'>): ClassSubjectTeacher => {
    const created = StorageService.addClassSubjectTeacher(record, currentUser?.fullName || 'BGH / Quản trị viên');
    refreshAllData();
    triggerAutoSaveNotice(`Đã thêm GVBM ${created.teacherName} môn ${created.subjectName} (${created.className})`);
    return created;
  }, [currentUser?.fullName, refreshAllData, triggerAutoSaveNotice]);

  const updateClassSubjectTeacher = useCallback((record: ClassSubjectTeacher) => {
    StorageService.updateClassSubjectTeacher(record, currentUser?.fullName || 'BGH / Quản trị viên');
    refreshAllData();
    triggerAutoSaveNotice(`Đã cập nhật GVBM ${record.teacherName} môn ${record.subjectName}`);
  }, [currentUser?.fullName, refreshAllData, triggerAutoSaveNotice]);

  const deleteClassSubjectTeacher = useCallback((id: string) => {
    StorageService.deleteClassSubjectTeacher(id, currentUser?.fullName || 'BGH / Quản trị viên');
    refreshAllData();
    triggerAutoSaveNotice('Đã xóa phân công giáo viên bộ môn');
  }, [currentUser?.fullName, refreshAllData, triggerAutoSaveNotice]);

  const initDefaultSubjectTeachersForClass = useCallback((classId: string, className: string, forceReset = false): ClassSubjectTeacher[] => {
    const list = StorageService.initDefaultSubjectTeachersForClass(classId, className, forceReset);
    refreshAllData();
    triggerAutoSaveNotice(`Đã khởi tạo danh sách 15 môn chuẩn cho lớp ${className}`);
    return list;
  }, [refreshAllData, triggerAutoSaveNotice]);

  const copySubjectTeachersFromClass = useCallback((sourceClassId: string, targetClassId: string): ClassSubjectTeacher[] => {
    const copied = StorageService.copySubjectTeachersFromClass(sourceClassId, targetClassId, currentUser?.fullName || 'BGH / Quản trị viên');
    refreshAllData();
    triggerAutoSaveNotice(`Đã sao chép phân công môn học thành công (${copied.length} môn)`);
    return copied;
  }, [currentUser?.fullName, refreshAllData, triggerAutoSaveNotice]);

  const batchAssignSubjectTeacher = useCallback((params: {
    targetClassIds: string[];
    subjectName: string;
    subjectCode?: string;
    teacherName: string;
    gender?: 'Nam' | 'Nữ';
    phoneNumber?: string;
    email?: string;
    notes?: string;
    canEditScores?: boolean;
    academicYear?: string;
  }) => {
    const res = StorageService.batchAssignSubjectTeacher({
      ...params,
      operator: currentUser?.fullName || 'BGH / Quản trị viên',
    });
    refreshAllData();
    triggerAutoSaveNotice(`Đã phân công GVBM ${params.teacherName} môn ${params.subjectName} cho ${res.count} lớp`);
    return res;
  }, [currentUser?.fullName, refreshAllData, triggerAutoSaveNotice]);

  const quickReplaceTeacherAcrossClasses = useCallback((params: {
    subjectName: string;
    newTeacherName: string;
    gender?: 'Nam' | 'Nữ';
    phoneNumber?: string;
    email?: string;
    targetClassIds?: string[];
    grade?: number;
  }) => {
    const res = StorageService.quickReplaceTeacherAcrossClasses({
      ...params,
      operator: currentUser?.fullName || 'BGH / Quản trị viên',
    });
    refreshAllData();
    triggerAutoSaveNotice(`Đã thay thế GV môn ${params.subjectName} thành ${params.newTeacherName} trên ${res.count} lớp`);
    return res;
  }, [currentUser?.fullName, refreshAllData, triggerAutoSaveNotice]);

  // Score editing permissions logic
  const allowTeachersEditScores = ruleConfig?.allowTeachersEditScores !== false;

  const canCurrentUserEditScores = useMemo(() => {
    if (!currentUser) return true; // GVCN Thầy Võ Văn Triết không bị khóa khi ở chế độ xem mặc định
    if (currentUser.role === 'ADMIN' || currentUser.role === 'BGH' || currentUser.role === 'GVCN') return true;
    if (allowTeachersEditScores) return true;
    const currentTeacher = teachers.find(
      (t) => t.id === currentUser.id || (t.classId && currentUser.classId && t.classId === currentUser.classId) || t.fullName === currentUser.fullName
    );
    return Boolean(currentTeacher?.canEditScores);
  }, [currentUser, allowTeachersEditScores, teachers]);

  const setTeacherScoreEditPermission = (teacherId: string, canEdit: boolean) => {
    StorageService.setTeacherScoreEditPermission(teacherId, canEdit);
    refreshAllData();
  };

  const setAllTeachersScoreEditPermission = (canEdit: boolean) => {
    StorageService.setAllTeachersScoreEditPermission(canEdit);
    refreshAllData();
  };

  // GVCN Self Profile Update
  const updateGVCNProfile = async (data: {
    teacherId?: string;
    classId?: string;
    className?: string;
    fullName: string;
    phoneNumber?: string;
    email?: string;
    subject?: string;
    gender?: 'Nam' | 'Nữ';
    room?: string;
    slogan?: string;
    notes?: string;
    password?: string;
  }): Promise<{ success: boolean; message: string }> => {
    const res = await StorageService.updateGVCNProfile(data);

    const cleanFullName = data.fullName.trim();
    const cleanPhone = data.phoneNumber !== undefined ? data.phoneNumber.trim() : undefined;
    const cleanEmail = data.email !== undefined ? data.email.trim() : undefined;
    const cleanRoom = data.room !== undefined ? data.room.trim() : undefined;
    const cleanSlogan = data.slogan !== undefined ? data.slogan.trim() : undefined;
    const nowIso = new Date().toISOString();

    // Update classInfo state in React immediately
    setClassInfo((prev) => {
      const match = !data.classId || prev.id === data.classId || (data.className && prev.name === data.className);
      if (match) {
        return {
          ...prev,
          homeroomTeacher: cleanFullName || prev.homeroomTeacher,
          teacherPhone: cleanPhone !== undefined ? cleanPhone : prev.teacherPhone,
          teacherEmail: cleanEmail !== undefined ? cleanEmail : prev.teacherEmail,
          room: cleanRoom !== undefined && cleanRoom !== '' ? cleanRoom : prev.room,
          slogan: cleanSlogan !== undefined && cleanSlogan !== '' ? cleanSlogan : prev.slogan,
          teacherUpdatedAt: nowIso,
          updatedAt: nowIso,
        };
      }
      return prev;
    });

    // Update allClasses state in React immediately
    setAllClasses((prev) =>
      prev.map((c) => {
        const match = (data.classId && c.id === data.classId) || (data.className && c.name === data.className);
        if (match) {
          return {
            ...c,
            homeroomTeacher: cleanFullName || c.homeroomTeacher,
            teacherPhone: cleanPhone !== undefined ? cleanPhone : c.teacherPhone,
            teacherEmail: cleanEmail !== undefined ? cleanEmail : c.teacherEmail,
            room: cleanRoom !== undefined && cleanRoom !== '' ? cleanRoom : c.room,
            slogan: cleanSlogan !== undefined && cleanSlogan !== '' ? cleanSlogan : c.slogan,
            teacherUpdatedAt: nowIso,
            updatedAt: nowIso,
          };
        }
        return c;
      })
    );

    // Update teachers list in React immediately
    setTeachers((prev) =>
      prev.map((t) => {
        const match =
          (data.teacherId && t.id === data.teacherId) ||
          (data.classId && (t.classId === data.classId || t.assignedClassId === data.classId)) ||
          (data.className && (t.className === data.className || t.assignedClassName === data.className));
        if (match) {
          return {
            ...t,
            fullName: cleanFullName || t.fullName,
            phoneNumber: cleanPhone !== undefined ? cleanPhone : t.phoneNumber,
            email: cleanEmail !== undefined ? cleanEmail : t.email,
          };
        }
        return t;
      })
    );

    // Update currentUser state immediately in React so UI reflects changes instantly
    if (currentUser && currentUser.role === 'GVCN') {
      const updatedUser: User = {
        ...currentUser,
        fullName: cleanFullName || currentUser.fullName,
        phoneNumber: cleanPhone !== undefined ? cleanPhone : currentUser.phoneNumber,
        email: cleanEmail !== undefined ? cleanEmail : currentUser.email,
      };
      setCurrentUser(updatedUser);
      const session = StorageService.getAuthSession();
      if (session) {
        StorageService.saveAuthSession({
          ...session,
          currentUser: updatedUser,
          user: updatedUser,
        });
      }
    }

    refreshAllData();

    // Push full state to cloud server immediately to persist on disk and broadcast
    try {
      await StorageService.pushToCloudServer();
    } catch (e) {
      console.warn('Background cloud push after updateGVCNProfile:', e);
    }

    triggerAutoSaveNotice(`Đã lưu thông tin GVCN ${data.fullName} lên máy chủ`);
    return res;
  };

  // Admin Self Password & Profile Update
  const updateAdminPassword = async (
    newPassword: string,
    profileUpdates?: { fullName?: string; phoneNumber?: string; email?: string }
  ): Promise<{ success: boolean; message: string }> => {
    if (!newPassword || newPassword.trim().length < 6) {
      return { success: false, message: 'Mật khẩu mới phải có ít nhất 6 ký tự.' };
    }

    const cleanPass = newPassword.trim();
    const accountsList = StorageService.getAccounts();
    const adminAcc = accountsList.find(
      (a) => a.role === 'ADMIN' || (a.username && a.username.toLowerCase() === 'admin') || a.id === 'acc-admin'
    );

    const adminId = adminAcc ? adminAcc.id : 'acc-admin';
    const currentFullName = profileUpdates?.fullName?.trim() || adminAcc?.fullName || 'Quản trị viên Hệ thống';
    const currentPhone = profileUpdates?.phoneNumber !== undefined ? profileUpdates.phoneNumber.trim() : adminAcc?.phoneNumber || '0919566710';
    const currentEmail = profileUpdates?.email !== undefined ? profileUpdates.email.trim() : adminAcc?.email || 'votrietqt@gmail.com';

    // 1. Send password update directly to backend server endpoint to persist to disk immediately
    try {
      await fetch('/api/sync/update-account-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: adminId,
          username: 'admin',
          newPassword: cleanPass,
          fullName: currentFullName,
          phoneNumber: currentPhone,
          email: currentEmail,
          updatedBy: 'Admin (Quản trị viên)',
          role: 'ADMIN',
        }),
      });
    } catch (e) {
      console.warn('Lỗi gọi update-account-password cho admin:', e);
    }

    // 2. Update locally in StorageService with full timestamp
    StorageService.updateAccount(
      adminId,
      {
        password: cleanPass,
        fullName: currentFullName,
        phoneNumber: currentPhone,
        email: currentEmail,
        role: 'ADMIN',
        username: 'admin',
      },
      'Admin (Quản trị viên)'
    );

    // 3. Update currentUser state in React
    if (currentUser && (currentUser.role === 'ADMIN' || currentUser.username === 'admin')) {
      const updatedUser: User = {
        ...currentUser,
        fullName: currentFullName,
        phoneNumber: currentPhone,
        email: currentEmail,
      };
      setCurrentUser(updatedUser);
      const session = StorageService.getAuthSession();
      if (session) {
        StorageService.saveAuthSession({ ...session, user: updatedUser, currentUser: updatedUser });
      }
    }

    // 4. Push unified state to cloud so cloud_sync_state.json contains the new password and full timestamp
    try {
      await StorageService.pushToCloudServer();
    } catch (e) {
      console.warn('Lỗi pushToCloudServer sau khi đổi mật khẩu admin:', e);
    }

    refreshAllData();
    triggerAutoSaveNotice('Đã đổi mật khẩu Quản trị viên (Admin) thành công!');

    return {
      success: true,
      message: 'Đã đổi mật khẩu Admin thành công và đồng bộ vĩnh viễn trên máy chủ!',
    };
  };

  // Cloud Sync Service (Hybrid: tries persistent Vercel/Node backend + compact Firebase Firestore)
  const syncCloudNow = useCallback(async (): Promise<{ success: boolean; message: string }> => {
    setCloudSyncStatus('syncing');
    try {
      let firebaseErrorMsg: string | null = null;

      // 1. If Firebase Firestore is connected, attempt compact compressed shard sync
      if (FirebaseSyncService.isActive()) {
        const activeClassId = StorageService.getClassInfo()?.id || 'cls-11a2';
        const fbRes = await FirebaseSyncService.syncManually(activeClassId);
        refreshAllData();
        if (fbRes.success) {
          // Also mirror quietly to server backend if persistent Redis/Blob is connected
          StorageService.pushToCloudServer().catch(() => {});
          const timeStr = fbRes.timestamp || new Date().toISOString();
          setCloudSyncStatus('synced');
          setLastSyncedTime(timeStr);
          return {
            success: true,
            message: fbRes.message,
          };
        }
        firebaseErrorMsg = formatFriendlyFirestoreError(fbRes.message);
      }

      // 2. Sync via Server API (Upstash Redis / Vercel Blob / Firebase RTDB / Node Disk)
      // Automatically rescues sync even if Firebase free daily quota is temporarily exhausted!
      const pushRes = await StorageService.pushToCloudServer();
      const pullRes = await StorageService.syncWithCloudServer();
      refreshAllData();
      const isServerPersistent =
        pushRes.success &&
        pushRes.persistent !== false &&
        pullRes.persistent !== false &&
        pushRes.storage !== 'vercel-tmp';

      if (isServerPersistent) {
        const timeStr = pushRes.timestamp || new Date().toISOString();
        setCloudSyncStatus('synced');
        setLastSyncedTime(timeStr);
        const backendLabel =
          pushRes.storage === 'redis'
            ? 'Upstash Redis / Vercel KV'
            : pushRes.storage === 'vercel-blob'
            ? 'Vercel Blob'
            : pushRes.storage === 'firebase-rtdb'
            ? 'Firebase Realtime DB'
            : 'Máy chủ đám mây';
        return {
          success: true,
          message: `Đã đồng bộ đa thiết bị thành công qua ${backendLabel}!`,
        };
      }

      setCloudSyncStatus('error');
      return {
        success: false,
        message:
          firebaseErrorMsg ||
          pushRes.warning ||
          'Trên Vercel cần kết nối Upstash Redis / Vercel Blob (hoặc đăng nhập Google Firebase) để đồng bộ đa thiết bị.',
      };
    } catch (err: any) {
      setCloudSyncStatus('error');
      return {
        success: false,
        message: formatFriendlyFirestoreError(err),
      };
    }
  }, [refreshAllData]);

  const resetClassesToDemo = () => {
    StorageService.resetClassesToDemo();
    refreshAllData();
  };

  // Settings
  const updateClassInfo = (newClassInfo: ClassInfo) => {
    const nowIso = new Date().toISOString();
    const timestampedClass: ClassInfo = {
      ...newClassInfo,
      teacherUpdatedAt: nowIso,
      updatedAt: nowIso,
    };
    StorageService.saveClassInfo(timestampedClass);
    setClassInfo(timestampedClass);

    // Update allClasses in state immediately
    setAllClasses((prev) =>
      prev.map((c) => (c.id === timestampedClass.id || c.name === timestampedClass.name ? { ...c, ...timestampedClass } : c))
    );

    // Update teachers list in state immediately
    setTeachers((prev) =>
      prev.map((t) => {
        const match =
          (t.classId && t.classId === timestampedClass.id) ||
          (t.assignedClassId && t.assignedClassId === timestampedClass.id) ||
          (t.className && t.className === timestampedClass.name);
        if (match) {
          return {
            ...t,
            fullName: timestampedClass.homeroomTeacher || t.fullName,
            phoneNumber: timestampedClass.teacherPhone !== undefined ? timestampedClass.teacherPhone : t.phoneNumber,
            email: timestampedClass.teacherEmail !== undefined ? timestampedClass.teacherEmail : t.email,
          };
        }
        return t;
      })
    );

    if (currentUser && currentUser.role === 'GVCN') {
      const updatedUser: User = {
        ...currentUser,
        fullName: timestampedClass.homeroomTeacher || currentUser.fullName,
        phoneNumber: timestampedClass.teacherPhone !== undefined ? timestampedClass.teacherPhone : currentUser.phoneNumber,
        email: timestampedClass.teacherEmail !== undefined ? timestampedClass.teacherEmail : currentUser.email,
      };
      setCurrentUser(updatedUser);
      StorageService.saveAuthSession({
        currentUser: updatedUser,
        activeRole: 'GVCN',
        isLoggedIn: true,
        lastActive: nowIso,
        user: updatedUser,
        role: 'GVCN',
        selectedClassId: timestampedClass.id,
      });
    }

    refreshAllData();

    // Push full state to cloud server asynchronously so it is written to disk immediately
    StorageService.pushToCloudServer().catch((e) => {
      console.warn('Background cloud push after updateClassInfo:', e);
    });

    const nowStr = new Date().toLocaleTimeString('vi-VN');
    triggerAutoSaveNotice(`Đã tự lưu & đồng bộ thông tin GVCN ${timestampedClass.homeroomTeacher} (Lớp ${timestampedClass.name}) lúc ${nowStr}`);
  };

  const updateSchool = (newSchool: School) => {
    StorageService.saveSchool(newSchool);
    setSchool(newSchool);
    refreshAllData();
  };

  const updateRuleConfig = (newConfig: ClassRuleConfig) => {
    StorageService.saveRuleConfig(newConfig);
    setRuleConfig(newConfig);
    refreshAllData();
  };

  const updateCompetitionScore = (log: CompetitionLog) => {
    StorageService.updateCompetitionScore(log);
    refreshAllData();
  };

  const deleteCompetitionLog = (logId: string) => {
    StorageService.deleteCompetitionScore(logId);
    refreshAllData();
  };

  // Password & Account Management
  const updateAccountPassword = async (accountIdOrUsername: string, newPassword: string, updatedBy?: string): Promise<boolean> => {
    const operator =
      updatedBy ||
      (currentUser
        ? currentUser.role === 'ADMIN'
          ? 'Admin (Quản trị viên)'
          : currentUser.role === 'BGH'
          ? `BGH (${currentUser.fullName || 'Ban Giám Hiệu'})`
          : `GVCN ${currentUser.fullName || classInfo.homeroomTeacher || 'Chủ nhiệm'}`
        : `GVCN ${classInfo.homeroomTeacher || 'Chủ nhiệm'}`);
    const success = await StorageService.updateAccountPassword(accountIdOrUsername, newPassword, operator);
    if (success) {
      if (
        currentUser &&
        (currentUser.id === accountIdOrUsername ||
          currentUser.username?.toLowerCase() === accountIdOrUsername.toLowerCase() ||
          ((currentUser.role === 'ADMIN' || currentUser.username === 'admin') &&
            (accountIdOrUsername === 'acc-admin' || accountIdOrUsername.toLowerCase() === 'admin')))
      ) {
        const updatedUser = { ...currentUser, password: newPassword.trim() };
        setCurrentUser(updatedUser);
      }
      refreshAllData();
    }
    return success;
  };

  const bulkResetStudentPasswords = (classId?: string, defaultPassword = '123456', updatedBy?: string): number => {
    const operator =
      updatedBy ||
      (currentUser
        ? currentUser.role === 'ADMIN'
          ? 'Admin (Quản trị viên)'
          : currentUser.role === 'BGH'
          ? `BGH (${currentUser.fullName || 'Ban Giám Hiệu'})`
          : `GVCN ${currentUser.fullName || classInfo.homeroomTeacher || 'Chủ nhiệm'}`
        : `GVCN ${classInfo.homeroomTeacher || 'Chủ nhiệm'}`);
    const count = StorageService.bulkResetStudentPasswords(classId, defaultPassword, operator);
    refreshAllData();
    return count;
  };

  const bulkSetClassPassword = (options: {
    classId?: string;
    strategy: 'custom' | 'studentCode' | 'dob' | 'random' | 'default';
    customPassword?: string;
    roles?: ('HOCSINH' | 'CANBOLOP')[];
    updatedBy?: string;
  }): number => {
    const operator =
      options.updatedBy ||
      (currentUser
        ? currentUser.role === 'ADMIN'
          ? 'Admin (Quản trị viên)'
          : currentUser.role === 'BGH'
          ? `BGH (${currentUser.fullName || 'Ban Giám Hiệu'})`
          : `GVCN ${currentUser.fullName || classInfo.homeroomTeacher || 'Chủ nhiệm'}`
        : `GVCN ${classInfo.homeroomTeacher || 'Chủ nhiệm'}`);
    const count = StorageService.bulkSetClassPassword({ ...options, updatedBy: operator });
    refreshAllData();
    return count;
  };

  const bulkSetStaffPassword = (options: {
    targetRole: 'BGH' | 'GVCN' | 'BCH';
    strategy: 'custom' | 'classCode' | 'phone' | 'random';
    customPassword?: string;
    updatedBy?: string;
  }): number => {
    const operator =
      options.updatedBy ||
      (currentUser
        ? currentUser.role === 'BGH'
          ? `BGH (${currentUser.fullName || 'Ban Giám Hiệu'})`
          : 'Admin (Quản trị viên)'
        : 'Admin (Quản trị viên)');
    const count = StorageService.bulkSetStaffPassword({ ...options, updatedBy: operator });
    refreshAllData();
    return count;
  };

  const addAccount = (accountData: Omit<UserAccount, 'id'>) => {
    const operator =
      currentUser?.role === 'BGH'
        ? `BGH (${currentUser.fullName || 'Ban Giám Hiệu'})`
        : currentUser?.fullName
        ? `${currentUser.fullName} (${currentUser.role})`
        : 'Admin (Quản trị viên)';
    StorageService.addAccount(accountData, operator);
    refreshAllData();
  };

  const updateAccount = (accountId: string, updates: Partial<UserAccount>): boolean => {
    const operator =
      currentUser?.role === 'BGH'
        ? `BGH (${currentUser.fullName || 'Ban Giám Hiệu'})`
        : currentUser?.fullName
        ? `${currentUser.fullName} (${currentUser.role})`
        : 'Admin (Quản trị viên)';
    const success = StorageService.updateAccount(accountId, updates, operator);
    if (success) {
      refreshAllData();
    }
    return success;
  };

  const deleteAccount = (accountId: string) => {
    const operator =
      currentUser?.role === 'BGH'
        ? `BGH (${currentUser.fullName || 'Ban Giám Hiệu'})`
        : currentUser?.fullName
        ? `${currentUser.fullName} (${currentUser.role})`
        : 'Admin (Quản trị viên)';
    StorageService.deleteAccount(accountId, operator);
    refreshAllData();
  };

  const currentStudent = React.useMemo<Student | null>(() => {
    // 1. If currently logged in as a student, class officer, or parent:
    if (currentUser) {
      if (currentUser.role === 'HOCSINH' || currentUser.role === 'CANBOLOP' || currentUser.role === 'PHUHUYNH') {
        // Priority 1: Match by studentId in allStudents
        if (currentUser.studentId) {
          const found = allStudents.find((s) => s.id === currentUser.studentId);
          if (found) return found;
        }
        // Priority 2: Match by studentCode in allStudents
        if (currentUser.studentCode) {
          const found = allStudents.find(
            (s) => s.studentCode?.toLowerCase() === currentUser.studentCode?.toLowerCase()
          );
          if (found) return found;
        }
        // Priority 3: Match by username in allStudents
        if (currentUser.username) {
          const cleanUsername = currentUser.username.replace(/^(canbo_|ph_|user-hs-)/i, '').toLowerCase();
          const found = allStudents.find(
            (s) => s.studentCode?.toLowerCase() === cleanUsername || s.id === currentUser.username
          );
          if (found) return found;
        }
        // Priority 4: Match by fullName
        if (currentUser.fullName) {
          const cleanName = currentUser.fullName.replace(/^Phụ huynh em\s+/i, '').trim().toLowerCase();
          const found = allStudents.find((s) => s.fullName.trim().toLowerCase() === cleanName);
          if (found) return found;
        }
        // Priority 5: Match by account in accounts storage
        const matchedAcc = accounts.find(
          (a) => a.id === currentUser.id || a.username.toLowerCase() === currentUser.username?.toLowerCase()
        );
        if (matchedAcc) {
          if (matchedAcc.studentId) {
            const found = allStudents.find((s) => s.id === matchedAcc.studentId);
            if (found) return found;
          }
          if (matchedAcc.studentCode) {
            const found = allStudents.find((s) => s.studentCode?.toLowerCase() === matchedAcc.studentCode?.toLowerCase());
            if (found) return found;
          }
          if (matchedAcc.fullName) {
            const found = allStudents.find((s) => s.fullName.trim().toLowerCase() === matchedAcc.fullName.trim().toLowerCase());
            if (found) return found;
          }
        }
        // Priority 6: Construct matching student directly from currentUser
        const cleanFullName = currentUser.fullName.replace(/^Phụ huynh em\s+/i, '').trim();
        return {
          id: currentUser.studentId || currentUser.id || 'hs-current',
          studentCode: currentUser.studentCode || currentUser.username?.toUpperCase() || 'HS11A201',
          fullName: cleanFullName,
          gender: 'Nam',
          dob: '2008-01-01',
          group: 'Tổ 1',
          classId: currentUser.classId || classInfo?.id || 'cls-11a2',
          phoneNumber: currentUser.phoneNumber || '',
          email: currentUser.email || '',
          address: 'Quốc Thái, An Phú, An Giang',
          fatherName: '',
          fatherPhone: '',
          motherName: '',
          motherPhone: '',
          note: '',
          status: 'Đang học',
          totalScore: 100,
          weeklyScore: 0,
          monthlyScore: 0,
          avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        };
      }
    }

    // 2. For GVCN / BGH / Admin viewing a student's detail:
    if (selectedStudentForPortal) {
      const found = allStudents.find((s) => s.id === selectedStudentForPortal.id);
      if (found) return found;
      return selectedStudentForPortal;
    }

    return students[0] || allStudents[0] || null;
  }, [currentUser, selectedStudentForPortal, allStudents, students, accounts, classInfo.id]);

  return (
    <AppContext.Provider
      value={{
        currentUser,
        currentStudent,
        activeRole,
        isLoggedIn,
        selectedStudentForPortal,
        loginAs,
        logout,
        setSelectedStudentForPortal,
        activeTab,
        setActiveTab,
        school,
        classInfo,
        allClasses,
        teachers,
        students,
        allStudents,
        accounts,
        attendance,
        rules,
        competitionLogs,
        violations,
        achievements,
        notifications,
        assignments,
        auditLogs,
        ruleConfig,
        refreshAllData,
        resetToDemoData,
        resetScoringData,
        updateAccountPassword,
        bulkResetStudentPasswords,
        bulkSetClassPassword,
        bulkSetStaffPassword,
        addAccount,
        updateAccount,
        deleteAccount,
        addClass,
        updateClass,
        deleteClass,
        selectClassForManagement,
        resetClassesToDemo,
        addTeacher,
        bulkAddTeachers,
        updateTeacher,
        deleteTeacher,
        classSubjectTeachers,
        addClassSubjectTeacher,
        updateClassSubjectTeacher,
        deleteClassSubjectTeacher,
        initDefaultSubjectTeachersForClass,
        copySubjectTeachersFromClass,
        batchAssignSubjectTeacher,
        quickReplaceTeacherAcrossClasses,
        canCurrentUserEditScores,
        allowTeachersEditScores,
        setTeacherScoreEditPermission,
        setAllTeachersScoreEditPermission,
        cloudSyncStatus,
        lastSyncedTime,
        syncCloudNow,
        firebaseSyncStatus,
        connectFirebaseCloud,
        disconnectFirebaseCloud,
        isSyncDevicesModalOpen,
        setIsSyncDevicesModalOpen,
        autoSaveMessage,
        lastAutoSavedAt,
        triggerAutoSaveNotice,
        addStudent,
        bulkAddStudents,
        updateStudent,
        deleteStudent,
        deleteStudents,
        deduplicateClassStudents,
        restoreDefaultRoster,
        saveAttendanceForDate,
        recordSingleAttendance,
        quickCheckInAllPresent,
        syncAllAttendanceScoresWithQD88,
        addScoreLog,
        addCompetitionScore: addScoreLog,
        batchAddCompetitionScores,
        updateCompetitionScore,
        deleteCompetitionLog,
        applyWeeklyScores,
        addRule,
        updateRule,
        deleteRule,
        resetRulesToDecision88,
        addViolation,
        batchAddViolations,
        approveViolation,
        rejectViolation,
        updateViolation,
        deleteViolation,
        appealViolation,
        respondToAppeal,
        addAchievement,
        batchAddAchievements,
        approveAchievement,
        rejectAchievement,
        updateAchievement,
        deleteAchievement,
        addNotification,
        markNotificationAsRead,
        deleteNotification,
        toggleNotificationCompleted,
        addAssignment,
        toggleAssignmentComplete,
        toggleCompleteAssignment: toggleAssignmentComplete,
        toggleAssignmentCompleted,
        deleteAssignment,
        deleteAssignments,
        filterCompletedInfo,
        setFilterCompletedInfo,
        updateClassInfo,
        updateSchool,
        updateRuleConfig,
        officerAppointments,
        appointOfficer,
        removeOfficer,
        isCurrentUserOfficer,
        canAccessOfficerReport,
        isOfficerAppointmentModalOpen,
        setIsOfficerAppointmentModalOpen,
        isViolationOpen,
        setIsViolationOpen,
        isAchievementOpen,
        setIsAchievementOpen,
        isAddScoreOpen,
        setIsAddScoreOpen,
        isFirebaseModalOpen,
        setIsFirebaseModalOpen,
        isClassOfficerModalOpen,
        setIsClassOfficerModalOpen,
        isShareModalOpen,
        setIsShareModalOpen,
        isTeacherProfileModalOpen,
        setIsTeacherProfileModalOpen,
        isAdminPasswordModalOpen,
        setIsAdminPasswordModalOpen,
        updateGVCNProfile,
        updateAdminPassword,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
